#!/usr/bin/env python3
"""tools/site/sweep-webkit.py — the sweep and checks of sweep.mjs, run in the
WebKit that is installed on this machine (WebKitGTK: Safari's engine, built
for Linux).

    python3 tools/site/sweep-webkit.py [--base http://127.0.0.1:4173]
                                       [--out DIR] [--only check,check] [--no-sweep]
    python3 tools/site/sweep-webkit.py --eval /glare/ "document.title" [--width 390] [--wait 3] [--shot file.png]

Why it exists: Playwright's own WebKit build is made for Ubuntu and does not
start on Arch (it wants libicu 74 and the old libxml2). Arch already has a
current WebKit for its GTK apps, so this drives that one directly through
python-gobject. It needs the packages python-gobject, webkit2gtk-4.1 and
xorg-server-xvfb, and starts itself on a hidden display (Xvfb), so no window
appears on the desktop.

It runs the same in-page file, sweep-checks.js, and writes
<out>/results-webkitgtk.json in the format `sweep.mjs --report` compares.

Real clicks and key presses (copy buttons, downloads, shortcuts) are made
with xdotool on that hidden display; without xdotool that part is skipped.

What it cannot do: touch, or a phone's pixel density. It is WebKit at a
phone's width, not an iPhone.
"""

import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time

if os.environ.get('SWEEP_DISPLAY') != 'hidden':
    # start again inside a private X display so nothing shows on the real one
    env = {k: v for k, v in os.environ.items() if k != 'WAYLAND_DISPLAY'}
    env.update(SWEEP_DISPLAY='hidden', GDK_BACKEND='x11')
    os.execvpe('xvfb-run', ['xvfb-run', '-a', '-s', '-screen 0 1600x1200x24', sys.executable, *sys.argv], env)

import cairo  # noqa: F401  (lets a page snapshot come back as a cairo surface)
import gi

gi.require_version('Gdk', '3.0')
gi.require_version('GdkX11', '3.0')
gi.require_version('Gtk', '3.0')
gi.require_version('WebKit2', '4.1')
from gi.repository import Gdk, GdkX11, GLib, Gtk, WebKit2  # noqa: E402,F401  (GdkX11 gives windows their X id)

ARGS = sys.argv[1:]


def opt(name, default):
    flag = f'--{name}'
    if flag in ARGS and ARGS.index(flag) + 1 < len(ARGS) and not ARGS[ARGS.index(flag) + 1].startswith('--'):
        return ARGS[ARGS.index(flag) + 1]
    return default


HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
BASE = opt('base', 'http://127.0.0.1:4173').rstrip('/')
OUT = opt('out', os.path.join(tempfile.gettempdir(), 'markart-sweep'))
ONLY = [n for n in opt('only', '').split(',') if n]
SIZES = {1440: (1440, 900), 390: (390, 844)}
CHECKS = open(os.path.join(HERE, 'sweep-checks.js'), encoding='utf-8').read()
PATHS = [p or '/' for p in re.findall(r'<loc>https?://[^/]+([^<]*)</loc>', open(os.path.join(ROOT, 'sitemap.xml'), encoding='utf-8').read())]
os.makedirs(OUT, exist_ok=True)

# Runs at the very start of every page: reports script errors, failed files
# and console.error back to this program.
HOOK = r"""
(() => {
  const send = (o) => { try { window.webkit.messageHandlers.sweep.postMessage(JSON.stringify(o)); } catch (e) {} };
  addEventListener('error', (e) => {
    const t = e.target;
    if (t && t !== window && (t.src || t.href)) send({ kind: 'failed to load', what: t.src || t.href });
    else send({ kind: 'script error', what: String(e.message || e.error || 'error') + (e.filename ? ' @ ' + e.filename.split('/').pop() + ':' + e.lineno : '') });
  }, true);
  addEventListener('unhandledrejection', (e) => send({ kind: 'script error', what: 'unhandled rejection: ' + String(e.reason && (e.reason.message || e.reason)) }));
  const real = console.error;
  console.error = function (...a) { send({ kind: 'console', what: a.map(String).join(' ') }); return real.apply(this, a); };
})();
"""


def short(url):
    return url.replace(BASE, '') + ('' if url.startswith(BASE) else ' (another site)')


class Browser:
    def __init__(self):
        self.errors, self.loaded, self.failed, self.downloads = [], False, None, []
        manager = WebKit2.UserContentManager()
        manager.add_script(WebKit2.UserScript.new(HOOK, WebKit2.UserContentInjectedFrames.ALL_FRAMES, WebKit2.UserScriptInjectionTime.START, None, None))
        manager.register_script_message_handler('sweep')
        manager.connect('script-message-received::sweep', self.on_message)
        # ephemeral: nothing is written to the home folder, storage lives in memory
        context = WebKit2.WebContext.new_ephemeral()
        context.connect('download-started', self.on_download)
        self.view = WebKit2.WebView(web_context=context, user_content_manager=manager)
        # Leave every WebKit setting at its default. Turning hardware acceleration
        # off looks harmless on a hidden display, but with it off the glare page's
        # WebAssembly never finished loading here: a problem made by the test,
        # not by the site.
        self.view.connect('load-changed', self.on_load)
        self.view.connect('load-failed', self.on_load_failed)
        self.view.connect('resource-load-started', self.on_resource)
        self.window = Gtk.Window()
        self.window.set_default_size(*SIZES[1440])
        self.window.add(self.view)
        self.window.show_all()
        GLib.timeout_add(40, lambda: True)  # keeps the loop turning while we wait

    # ---- signals ----
    def on_message(self, _manager, js_result):
        try:
            m = json.loads(js_result.get_js_value().to_string())
        except Exception:
            return
        what = str(m.get('what', '')).split('\n')[0][:200]
        self.errors.append(f"{m.get('kind')}: {short(what) if what.startswith('http') else what}")

    # a download is noted by the name the page gave it, then dropped: nothing is saved
    def on_download(self, _context, download):
        download.connect('decide-destination', self.on_destination)

    def on_destination(self, download, suggested):
        self.downloads.append(suggested)
        download.cancel()
        return True

    def on_load(self, _view, event):
        if event == WebKit2.LoadEvent.FINISHED:
            self.loaded = True

    def on_load_failed(self, _view, _event, uri, error):
        if 'cancel' not in error.message.lower():
            self.failed = f'{short(uri)}: {error.message}'
        return False

    def on_resource(self, _view, resource, _request):
        resource.connect('finished', self.on_resource_finished)
        resource.connect('failed', self.on_resource_failed)

    def on_resource_finished(self, resource):
        response = resource.get_response()
        code = response.get_status_code() if response else 0
        if code >= 400:
            self.errors.append(f'HTTP {code}: {short(resource.get_uri())}')

    def on_resource_failed(self, resource, error):
        if 'cancel' not in error.message.lower():
            self.errors.append(f'failed to load: {short(resource.get_uri())} {error.message}')

    # ---- driving ----
    def wait(self, done, seconds):
        end = time.monotonic() + seconds
        while not done():
            if time.monotonic() > end:
                return False
            Gtk.main_iteration_do(True)
        return True

    def pause(self, seconds):
        self.wait(lambda: False, seconds)

    def open(self, path, size):
        width, height = SIZES[size]
        self.window.resize(width, height)
        self.wait(lambda: self.view.get_allocated_width() == width, 3)
        self.errors, self.loaded, self.failed = [], False, None
        self.view.load_uri(BASE + path)
        if not self.wait(lambda: self.loaded or self.failed, 45):
            raise RuntimeError('the page did not finish loading')
        if self.failed:
            raise RuntimeError(self.failed)
        self.js(CHECKS + '\n;return 1;')

    def js(self, body, seconds=240):
        box = {}

        def done(view, result, _data):
            try:
                value = view.call_async_javascript_function_finish(result)
                box['value'] = value.to_string() if value is not None else 'null'
            except GLib.Error as e:
                box['error'] = e.message

        self.view.call_async_javascript_function(body, -1, None, None, None, None, done, None)
        if not self.wait(lambda: box, seconds):
            raise RuntimeError('the page did not answer in time')
        if 'error' in box:
            raise RuntimeError(box['error'].split('\n')[0])
        return box['value']

    def value(self, expression, seconds=240):
        return json.loads(self.js(f'const v = await ({expression}); return JSON.stringify(v === undefined ? null : v);', seconds))

    # ---- real input ----
    # Clicks and key presses go through the X server, so the page sees them as
    # a person's (the clipboard only works then). xdotool acts on whichever
    # display it is pointed at, so refuse unless this is the hidden one that
    # this program started for itself.
    def can_click(self):
        if not shutil.which('xdotool'):
            return 'xdotool is not installed'
        box = Gdk.Display.get_default().get_monitor(0).get_geometry()
        if os.environ.get('SWEEP_DISPLAY') != 'hidden' or (box.width, box.height) != (1600, 1200):
            return 'this is not the hidden display'
        return ''

    def xdo(self, *args):
        subprocess.run(['xdotool', *args], check=False, timeout=15, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    def focus(self):
        self.xdo('windowfocus', '--sync', str(self.window.get_window().get_xid()))
        self.pause(0.2)

    def click(self, selector, nth=0):
        at = self.value(f"(() => {{ const e = document.querySelectorAll({json.dumps(selector)})[{nth}]; if (!e) return null; e.scrollIntoView({{ block: 'center' }}); const r = e.getBoundingClientRect(); return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)]; }})()")
        if not at:
            raise RuntimeError(f'nothing to click at {selector}')
        self.pause(0.3)
        _, left, top = self.view.get_window().get_origin()
        self.xdo('mousemove', str(left + at[0]), str(top + at[1]))
        self.pause(0.15)
        self.xdo('click', '1')
        self.pause(0.5)

    def press(self, *keys):
        for key in keys:
            self.xdo('key', key)
            self.pause(0.4)

    def type(self, text):
        self.xdo('type', '--delay', '30', text)
        self.pause(0.4)

    def shot(self, path):
        box = {}

        def done(view, result, _data):
            try:
                box['surface'] = view.get_snapshot_finish(result)
            except GLib.Error as e:
                box['error'] = e.message

        self.view.get_snapshot(WebKit2.SnapshotRegion.VISIBLE, WebKit2.SnapshotOptions.NONE, None, done, None)
        self.wait(lambda: box, 15)
        if 'surface' in box:
            box['surface'].write_to_png(path)


def main():
    started = time.monotonic()
    b = Browser()
    if '--eval' in ARGS:  # for looking into one thing: --eval /path/ "expression" [--width 390] [--wait 3]
        path, expression = ARGS[ARGS.index('--eval') + 1], ARGS[ARGS.index('--eval') + 2]
        b.open(path, int(opt('width', '1440')))
        b.pause(float(opt('wait', '2')))
        try:
            print(json.dumps(b.value(expression), ensure_ascii=False, indent=1))
        except Exception as e:  # noqa: BLE001
            print('error:', e)
        if '--shot' in ARGS:
            b.shot(opt('shot', os.path.join(OUT, 'eval-webkitgtk.png')))
        print('page errors:', b.errors)
        return
    version = f'{WebKit2.get_major_version()}.{WebKit2.get_minor_version()}.{WebKit2.get_micro_version()}'
    result = {'engine': 'webkitgtk', 'version': version, 'sweep': {}, 'checks': {}, 'clicks': {}}
    b.open('/now/', 1440)
    result['userAgent'] = b.value('navigator.userAgent')
    meta = b.value('SWEEP_CHECKS.map((c) => ({ name: c.name, path: c.path, width: c.width, shot: !!c.shot, setup: c.setup ? c.setup.toString() : null }))')

    if '--no-sweep' not in ARGS and (not ONLY or 'sweep' in ONLY):
        for size in (1440, 390):
            pages = result['sweep'][str(size)] = {}
            for path in PATHS:
                try:
                    b.open(f'{path}?wall=sakura', size)
                    page = b.value('SWEEP_PAGE()')
                    pages[path] = {**page, 'errors': list(b.errors)}
                except Exception as e:  # noqa: BLE001
                    pages[path] = {'errors': [f'could not check: {e}'] + list(b.errors)}
            print(f'webkitgtk: swept {len(PATHS)} pages at {size}', flush=True)

    for c in meta:
        if ONLY and c['name'] not in ONLY:
            continue
        try:
            b.open('/now/', c['width'])
            b.value('(localStorage.clear(), sessionStorage.clear(), 1)')
            if c['setup']:
                b.value(f"(({c['setup']})(), 1)")
            b.open(c['path'], c['width'])
            value = b.value(f"SWEEP_CHECKS.find((x) => x.name === {json.dumps(c['name'])}).run()")
            if c['shot']:
                b.shot(os.path.join(OUT, f"{c['name']}-webkitgtk.png"))
            result['checks'][c['name']] = {**(value or {}), 'errors': list(b.errors)}
        except Exception as e:  # noqa: BLE001
            result['checks'][c['name']] = {'errors': [f'check failed to run: {e}'] + list(b.errors)}
        print(f"webkitgtk: {c['name']}", flush=True)

    # ---- things that only count with a real click or key press ----
    # The same five as in sweep.mjs, under the same names, so --report can compare them.
    def fresh():
        b.open('/now/', 1440)
        b.value('(localStorage.clear(), sessionStorage.clear(), 1)')

    def count(selector):
        return b.value(f'document.querySelectorAll({json.dumps(selector)}).length')

    def saved_as(selector):
        b.downloads.clear()
        b.click(selector)
        b.wait(lambda: b.downloads, 8)
        return b.downloads[0] if b.downloads else 'no download'

    def glare():
        b.open('/glare/?wall=sakura', 1440)
        b.pause(3)
        b.click('[data-save="text"]')
        b.pause(0.5)
        copied = b.value("document.querySelector('[data-save=\"text\"]').innerText")
        return {'copied': re.sub(r'\d+', '#', copied), 'saved': saved_as('[data-save="png"]')}

    def wallpapers():
        b.open('/wallpapers/?wall=sakura', 1440)
        b.pause(1.5)
        dialog_open = lambda: count('dialog.wg-dialog[open]') > 0  # noqa: E731
        here = lambda: b.value('location.pathname') == '/wallpapers/'  # noqa: E731
        accent = lambda: b.value("getComputedStyle(document.documentElement).getPropertyValue('--accent')")  # noqa: E731
        b.click('.wg-export', 3)
        b.wait(dialog_open, 5)
        b.click('.wg-dialog [data-copy]')
        copied = b.value("document.querySelector('.wg-dialog [data-copy]').innerText")
        saved = saved_as('.wg-dialog [data-save]')
        # shortcuts belong to the page behind: w picks another wallpaper, q closes the page
        wall = accent()
        b.press('w', 'q')
        b.pause(1.5)
        ignored = here() and dialog_open() and wall == accent()
        b.press('Escape')
        b.pause(1.5)
        only_the_dialog = here() and not dialog_open()
        b.press('Escape')
        b.pause(1.5)
        return {'copied': copied, 'saved': saved, 'shortcutsIgnored': ignored, 'escapeClosesOnlyTheDialog': only_the_dialog, 'secondEscapeClosesThePage': not here()}

    def adblock():
        b.open('/pico-adblocker/?wall=sakura&domain=ads.criteo.com', 1440)
        b.pause(1.2)
        b.click('#ab-demo .demo-share')
        b.pause(0.6)
        return {'told': b.value("[...document.querySelectorAll('.notify')].map((n) => n.innerText.replace(/\\s+/g, ' ').trim().slice(0, 90))")}

    def search():
        fresh()
        b.open('/?wall=sakura', 1440)
        b.pause(1.5)
        b.focus()
        b.press('slash')
        opened = count('.launch-input')
        b.type('sanitizer')
        b.wait(lambda: count('.launch-text') > 0, 6)
        rows = count('.launch-text')
        b.press('Return')
        b.pause(2.5)
        scrolled = b.value("scrollY > 200 || [...document.querySelectorAll('body *')].some((e) => e.scrollTop > 200)")
        return {'opened': bool(opened), 'rows': rows, 'landedOn': b.value('location.pathname'), 'scrolledToTheWords': scrolled}

    def keys():
        fresh()
        b.open('/?wall=sakura', 1440)
        b.pause(1.5)
        b.focus()
        b.press('4')
        b.pause(0.3)
        where = b.value("'#' + (new URLSearchParams(location.search).get('ws') || '')")
        b.press('question')
        sheet = b.value("[...document.querySelectorAll('.overlay.visible, .overlay.open, [class*=\"overlay\"].visible')].length > 0")
        b.press('Escape', '1')
        b.pause(0.3)
        b.click('#term-input')
        b.type('whoami')
        b.press('Return')
        b.pause(0.6)
        last = b.value("document.getElementById('term-out').innerText.split('\\n').map((l) => l.trim()).filter(Boolean).slice(-1)[0]")
        return {'hash': where, 'sheet': sheet, 'terminalAnswered': bool(last) and not last.startswith('>')}

    clicks = {
        'glare: copy as text, save as image': glare,
        'wallpapers: copy and download a colour scheme; keys stay in the dialog': wallpapers,
        'ad blocker: copy link': adblock,
        'search with the keyboard, Enter opens the result at the words': search,
        'keys: 4 goes to the fourth section, ? opens the shortcut sheet, typing in the terminal': keys,
    }
    if not ONLY or 'clicks' in ONLY:
        why_not = b.can_click()
        if why_not:
            print(f'webkitgtk: no real clicks ({why_not})', flush=True)
        for name, run in ({} if why_not else clicks).items():
            try:
                result['clicks'][name] = {**run(), 'errors': list(b.errors)}
            except Exception as e:  # noqa: BLE001
                result['clicks'][name] = {'errors': [f'could not run: {e}'] + list(b.errors)}
            print(f'webkitgtk: {name}', flush=True)

    file = os.path.join(OUT, 'results-webkitgtk.json')
    if ONLY and os.path.exists(file):  # a partial run updates the earlier results
        merged = json.load(open(file, encoding='utf-8'))
        merged['checks'].update(result['checks'])
        merged['sweep'] = result['sweep'] or merged.get('sweep', {})
        merged.setdefault('clicks', {}).update(result['clicks'])
        result = merged
    json.dump(result, open(file, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    print(f'webkitgtk {version}: done in {round(time.monotonic() - started)} s → {file}', flush=True)


main()
