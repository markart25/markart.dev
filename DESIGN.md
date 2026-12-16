# markart.dev design system

**Thesis:** markart.dev is Mark's Hyprland session. The wallpaper is the ground, the waybar floats along the top, and every piece of content lives in a tiled window. On the home page, workspaces replace scrolling. On subpages, a single maximised window holds the document.

There's no build step: plain HTML, `style.css` (shared), `home.css` (home only), and a few small scripts.

## World

| Layer | What it is | Where |
|---|---|---|
| Wallpaper | one per tab, the same one the page's link preview shows: random per page and day, or `?wall=<name>` from a shared link (`/start/` is random per tab); blurred/dimmed while rerolling | `body::before`, `--wallpaper` set by `theme.js` |
| Accent | worked out from the wallpaper ahead of time (`wallpapers/palettes.json`) | `--accent-r/g/b`, `--accent-2-*` (theme.js) |
| Palette | 8 colours from the wallpaper for the fastfetch blocks | `--pal-0..7` (theme.js) |
| Bar | floating waybar: workspaces, window title, modules | `.bar`, `view-transition-name: bar` |
| Windows | translucent charcoal, blur, 12px radius, 1px border | `.win`, `.win-head`, `.win-body` |
| Focus | rotating conic accent border on the focused window | `.win.is-focused::before`, `@property --border-angle` |

## Tokens (style.css `:root`)

- **Text:** `--text` #eeedf3, `--muted` #aeadbd, `--muted-soft` #8c8b9e. All of them pass AA on `--win-bg` over any wallpaper, because the window glass is dark and blurred.
- **Windows:** `--win-bg` rgba(14,14,20,.78), `--win-bg-strong` .9, `--win-blur` blur(22px) saturate(1.35) brightness(.78), `--win-border` white 10%.
- **Geometry:** `--gap-out` (screen edge), `--gap-in` (between windows), `--bar-h` 42px, `--desk-top` (where windows start).
- **Type:**
  - Mona Sans variable (weight 200–900, width 75–125%) for body and display.
  - JetBrains Mono for anything that's "system": paths, labels, the bar, and the dt/kicker text.
  - Big display type uses `font-stretch: 118–125%` and weight 800–900.
- **Radius:** `--radius-sm` 7px (controls), `--radius` 12px (windows), `--radius-lg` 14px.
- **Motion:**
  - `--ease-hypr` cubic-bezier(.05,.9,.1,1.05): Hyprland's default overshoot curve, used for every open/morph.
  - `--ease-in` is for closes, which are always faster than opens.
- Old token names (`--bg`, `--surface`, `--accent-soft`, …) are kept, so the inline `<style>` blocks on subpages still work.

## Window anatomy

```html
<div class="win" data-title="~/hello.md">
  <div class="win-head"><span class="wh-path">~/hello.md</span><span class="wh-right">…</span></div>
  <div class="win-body">…</div>
</div>
```

- `data-title` feeds the bar title when the window is focused (focus follows the mouse). Title bars show a path only, no app names: visitors don't know what yazi or glow are.
- No title-bar buttons on tiled windows, since Hyprland doesn't draw any. Only the document window gets "← back" and ×.
- Window contents still borrow from real tools (fastfetch, a file list with a preview, btop-style meters, a launcher grid, a git log, a compose form), without naming them.

## Home: workspaces (`home.css`, `workspaces.js`)

- `html.desk-mode` applies at ≥821px wide and ≥560px tall. It is set inline in `<head>`, so the first paint is already right.
- Only `.ws.is-active` is visible. The other workspaces are `visibility:hidden` and `inert`.
- **Switching:**
  - wheel/trackpad (accumulated, with the inertia tail swallowed), `j`/`k`, arrows, PgUp/PgDn, Space, `1`–`7`, swipe, or the bar;
  - current windows close (fast, ease-in), then the next ones pop open staggered (`--ease-hypr`).
- Without desk-mode (phones, short windows, no JS), the workspaces stack as an ordinary scrolling page with a small `N name` heading each. Named `grid-area`s only apply in desk-mode.
- Layouts per workspace are `grid-template-areas` in `home.css`. Research is the exception: `--rcols`/`--rrows` (set by `workspaces.js` from the tile count) size its grid, so more write-ups just add columns.
- **Project preview:** every `.pv` stays rendered in one vertical strip, offset by `--i` (its row) minus `--sel`; selecting a row transitions the strip instead of swapping cards.
- **Tiled subpages:** `.doc-tiles` (resources) is a grid of document windows instead of one maximised `.win-doc`; it carries `view-transition-name: win-main` so the open/close morph still works.

## Window → page morph (`desk.js`)

- **Open:**
  - clicking a window that opens a page (`a.win[data-open]`, a project row/preview) gives that window `view-transition-name: win-main` and its body `win-main-content`;
  - the other windows get `view-transition-class: wclose`;
  - the destination's `.win-doc` carries the same names, so the window stretches into the maximised document while its content crossfades.
- **Close** (`q`, Esc, ×, "← back"):
  - goes to `/#<workspace>`;
  - `workspaces.js` reads the `desk-vt` flag in sessionStorage, re-selects the tile it came from, and names it `win-main` so the document shrinks back into it;
  - the other windows pop back in (`wopen`).
- **Prev/next** between documents slides the content like a workspace switch (`html[data-vt]`).
- **Fallback:** without cross-document view transitions, a ghost window grows with WAAPI, or the page simply fades. `prefers-reduced-motion` disables all of it.

## Tiling, overview, shell (`tiling.js`, `term.js`, `stack.js`)

- **No moving windows.** Drag-to-swap existed briefly and was removed: swapped tiles broke layouts designed for their spot (a graph in a tall feed slot, etc.). Every window keeps its designed tile.
- **Fullscreen:**
  - `.win.is-fullscreen` spans `1 / 1 / -1 / -1` and the rest of the workspace fades out;
  - the window's path gets a `[fullscreen]` tag.
- **Overview:**
  - `html.overview` lays the workspaces out 4×2 (3 columns when there are six or fewer) with `translate(var(--ox), var(--oy)) scale(var(--os))`;
  - labels and frames divide by `--os` so they stay a readable size.
- **Shell:**
  - the fastfetch window ends in a real `<input>`;
  - output lines use `.term-o` (`.dim`, `.err`), and listings are `.term-link`s that open with the window morph.
- **Tools window:**
  - a tool is a `<button>`;
  - picking one shrinks the grid to a strip (`.is-filtered`) above a result list built from `#stack-map`;
  - entries only exist where the project's own page says it uses that tool.
- **Wallpaper picker:** an overlay with a see-through backdrop (`.wp-overlay`), so picking a thumbnail re-themes the desktop visibly behind it. `theme.js` exposes `window.__wall` (`list`, `current`, `set`, `reroll`, `thumb`, `find`, `slug`, `link`) and fires `wallpaper-change`. "copy link" (`Desk.copyWallLink`) copies `__wall.link()`.
- **Boot:** `html.booting` is decided in `<head>` (first page of the tab, home only, no reduced motion), so even the first paint is the dark boot layer. `boot.js` streams nine lines 42ms apart, holds 150ms, then fires `boot-done`; `workspaces.js` waits for it before popping the windows in.
- **Notifications:** `Desk.notify({ app, title, body, timeout })` adds mako-style cards at the top right, with a life bar that pauses on hover.

## Documents (every subpage)

```html
<body class="sub" data-ws="projects">
  <header class="bar">…</header>
  <main class="win win-doc" id="main">
    <div class="win-head">…</div>
    <span class="win-progress"></span>
    <div class="win-scroll"><div class="doc"><article>…</article><footer class="doc-foot">…</footer></div></div>
  </main>
```

- `.doc` is a 3-column grid with the article in the centre. `desk.js` builds the outline (`.doc-toc`) when there are 3 or more h2s, and drives reading progress.
- Article type:
  - h1 at 850/118%;
  - `// ` before `.meta`;
  - `## ` before h2.
- No gradient text and no one-sided colour bars.

## Rules of thumb

- New content goes in a window, and the window gets an app it would plausibly run in.
- Use the accent for focus, selection and primary actions only. Don't use it as decoration.
- Opens use `--ease-hypr`; closes are about 2× faster.
- Don't add new inline `<style>` blocks for things that belong in the shared system.
