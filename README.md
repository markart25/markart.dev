# markart.dev

My personal portfolio site. The whole thing is made of dust: 160,000 dots on one WebGL canvas that turn into a different shape for every section and page, in the colours of a wallpaper. Plain HTML, CSS and vanilla JS: no build step, no dependencies, no framework.

## How it works

**The dust** (`dust/dust.js`) is one canvas behind every page. Every dot has a place it wants to be, and the graphics card moves them all there: a vertex shader works out the next positions and writes them into a buffer (WebGL 2 transform feedback), so the page's own thread only has to work out a new shape now and then. The shapes are code too, in `dust/shapes.js`: a rack for the home server, a galaxy for the n-body write-up, my year of commits for the activity section. Drag one to turn it. Phones get 70,000 dots.

**The home page** has seven sections: `~`, about, projects, research, activity, elsewhere and contact. On a big screen one of them fills the window at a time, and scrolling, the arrow keys, `j`/`k`, `1`–`7` or the bar move between them; projects and research have a step for every row in their list. On a page `j`/`k` and `gg`/`G` scroll, `{`/`}` go from heading to heading and `p`/`n` to the project before or after. On phones and small windows the sections stack into a normal scrolling page with the dust above each one.

**Every other page** opens beside the dust without a reload: `desk.js` fetches it, puts its `<main>` next to the canvas and updates the address, so the dust can turn from one shape into the next. Each page is still a real file that works by itself. If anything goes wrong (or there is no JavaScript), the link is an ordinary link.

**Without a graphics card** (no WebGL 2, or only a software renderer), or in a browser that keeps pages from reading a canvas (Tor Browser), there is no canvas: the wallpaper itself is shown behind the words. With reduced motion the dust stands still and changes at once.

### Things you can do

| | |
|---|---|
| **Just the dust** | `f` hides the words. |
| **Light and dark** | The half-circle in the bar, or `d`. It follows the system until you pick one. |
| **Terminal** | Under the fastfetch on `~` is a small working shell: `help`, `ls`, `cd projects`, `open mste`, `cat mste` / `cat about.md` (a summary), `tree`, `ls -l projects`, `git log` and `cal` (dates, commits and a calendar in the heatmap's colours, from `stats.json`), `grep`, `man markart`, `wal -p`/`-l`/`<name>`, `dust <name>` (any shape on the site), `fortune` (real lines quoted from pages on the site), `cowsay`, `snake` (arrows/WASD/hjkl, swipe on phones, best score kept in localStorage) and `blackjack` (a port of `blackjack-rust`'s `main.rs` with the same rules and messages; chips kept in localStorage). `\|`, `;`, `&&`, `<`, `>/dev/null`, quotes, `$USER` and `$(…)` work as in a shell (`fortune \| cowsay`, `git log \| head -3`). Tab completes, ↑/↓ walks history, Ctrl+R searches it. `t` jumps to it from anywhere. |
| **Stats** | "open /stats" in the activity section, the `GitHub` line in fastfetch and `stats/` in elsewhere all open `/stats/`: commits by hour and weekday, contributions by month, languages, every repo and the PRs merged upstream, drawn from `stats.json`. Every chart has a "show the numbers" table. |
| **Demos** | Some pages have a live block (`<figure class="demo">`, scripts in `demos/`): the n-body write-up runs the stage 5 simulation, times it at doubling sizes and does the prototype’s two-body test, the scaling-laws write-up works out which model is smallest once its weights are sent too, the Shannon write-up measures any text three ways, the GPS page has its screen and button, dice-bot answers its real commands, tennis has a `--sigs` slider, `/glare/` runs glare's Rust as WebAssembly, mste's config recolours an mste, shellfish shows what a reply is turned into before it is typed, labscreen draws its `--test` pattern as four kinds of panel would show it and judges a stack, the P vs NP write-up solves random 3-SAT live, the anti-fingerprinting write-up reads the visitor's own browser, and `/homeserver/` shows the machine's uptime from `/server.json` (a static file the container writes when it starts; see `docker/40-server-json.sh`). The ones that show a program run its own code or a port of it; the P vs NP, first Shannon and fingerprint ones were written for their pages. |
| **Tech stack** | Click a tool in the about section to see which projects and write-ups use it. |
| **Search** | `/` or Ctrl+K searches every page, section and action. `?` lists all the shortcuts. |
| **Contact** | The form opens the visitor's mail app with the subject and message filled in (a plain `mailto:`, nothing is sent from the site). |
| **Wallpaper** | Click the five colours in the bar (or `Shift`+`W`, or `wal -p`) for the picker; picking one recolours the site live behind it. `w` (or `wal`) rolls a random one. **Copy link** (`c` in the picker, or `wal -s`) copies a link to the current page with `?wall=<name>` on it, so whoever opens it sees the same colours. |

Notifications (copying an email, a new wallpaper, a first-visit hello) show up top right.

## Structure

```
.
├── index.html            # the home page: seven sections
├── home.css              # everything only the home page uses
├── style.css             # shared: colours, type, bar, pages, tables, demos, overlays
│
├── dust/dust.js          # the canvas: moving the dots, turning shapes, colours, fading behind words
├── dust/shapes.js        # what the dust turns into, one function per page or section
├── dust/land.png         # a small land/sea map for the globe (Natural Earth, public domain)
├── theme.js              # in <head>: wallpaper, its colours, light/dark, big or small layout, image fades (window.__wall, __theme)
├── desk.js               # every page: opening pages without a reload, outline + reading progress, bar clock,
│                         #   search, shortcuts sheet, wallpaper picker, notifications
├── home.js               # home: moving between sections and rows (wheel/keys/swipe), counts, uptime, sparklines
├── term.js               # home: the terminal (incl. snake, blackjack, tree, git log, cal, man, fortune, cowsay)
├── stack.js              # home: tools → projects (data lives in #stack-map in index.html)
├── github.js             # home: contributions (heatmap or line graph, 7 days to lifetime), GitHub tiles and
│                         #   activity feed (sorted, same-day runs merged)
├── badges.js             # home: the 88x31 badge strip
├── effects.js            # copy-to-clipboard, lightbox, back-to-top, Konami, contact form
├── copy.js               # copy buttons on <pre> blocks
├── prev-next.js          # previous / next links on project pages, commit log, size over time
├── research-nav.js       # previous / next links on research pages
├── reading.js            # "n min read" on documents
│
├── mste/ markdots/ …     # project pages (clean URLs: each is a folder with index.html)
├── research/<slug>/      # research write-ups
├── now/ uses/ devices/ shelf/ solutions/ start/
├── demos/                # one small script per interactive demo; casts/ has the terminal recordings
├── glare/                # project page + glare.js + glare.wasm (built by tools/glare/build.sh)
├── stats/                # /stats/: index.html + stats.js, drawn from stats.json + contributions.json
├── resources/            # one page listing every resource; each also has its own page in resources/<slug>/
├── 404.html              # "cd: no such file or directory"
├── project-template.html # blank page to copy for a new project
│
├── fonts/                # self-hosted Onest + JetBrains Mono (variable woff2, both SIL Open Font License)
├── icons/                # Simple Icons SVGs for the tools in the about section
├── badges/               # 88x31 web badges
├── projects/             # screenshots; projects/thumbs/ holds small webp copies
├── wallpaper.jpg         # the original wallpaper (still in the rotation)
├── wallpapers/           # the rest of the pool theme.js picks from; thumbs/ = 480×300 webp for the picker,
│                         #   screen/ = big webp for browsers without the dust;
│                         #   also the /wallpapers/ page: index.html + gallery.js + palettes.json
├── og/                   # 1200×630 link-preview images, every page in every wallpaper (og:image)
├── tools/og/             # generator for og/ (not deployed): card.html template + build.mjs
├── tools/stats/          # build.mjs: writes stats.json from the GitHub API (not deployed)
├── tools/wallpapers/     # build.mjs: writes wallpapers/palettes.json and the colours in theme.js (not deployed)
├── tools/site/           # build.mjs: writes search.json, updated.json and txt/ from the pages (run in CI and by hand);
│                         # smoke.sh tests the built image; sweep.mjs, sweep-checks.js and sweep-webkit.py compare browsers
├── tools/record/         # rec.py + one script per program: records a real terminal session into demos/casts/*.json
├── tools/research/       # probe.py, scaling.py: the experiments behind two research pages, their output in results/;
│                         #   export.py: the Shannon model for the browser (not deployed)
├── docker/               # 40-server-json.sh: run by the nginx image at start-up, writes /server.json; walls.conf: link previews
├── nginx.conf Dockerfile # the image; .github/workflows/docker.yml builds, tests and pushes it
├── tools/glare/          # Rust wrapper crate + build.sh: glare -> glare/glare.wasm (not deployed)
├── contributions.json    # refreshed by CI
├── stats.json            # refreshed by CI (tools/stats/build.mjs)
├── DESIGN.md             # the design system: colours, type, layout, the dust
└── PRODUCT.md            # who the site is for and what it should do
```

## Adding things

**A project**
1. Copy `project-template.html` to `<slug>/index.html` and fill it in. Its slug is in the `<head>` and the `.win-head` too.
2. Add a row to the project list in the projects section of `index.html` (rows after the `upstream/` line count as merged PRs):
   ```html
   <a class="prow" href="/<slug>/" data-slug="<slug>" data-repo="<repo>">…</a>
   ```
3. Add a matching `<div class="pv" data-slug="<slug>">` beside it: the title, a few facts and the links shown when the row is chosen.
4. Give it a shape: `SHAPES['/<slug>/'] = () => build([...])` in `dust/shapes.js` (the top of that file explains how). A page without one gets loose dust, but its link preview can't be drawn.
5. Add it to `PROJECTS` in `desk.js` so search and the terminal know about it, and to `ORDER` in `prev-next.js`.
6. If it uses one of the tools in the about section, add it to `#stack-map` in `index.html`. Add a line to the timeline there, and, if it has a public repo, map it in `REPO` in `prev-next.js` (its commit log), `REPO_OF` in `term.js` (for `ls -l projects`) and `PAGES` in `stats/stats.js`.
7. Add the page to `sitemap.xml`, then make its link preview (see below).

**A research write-up:** same idea, under `research/<slug>/`. Add an `<a class="prow rrow">` row and its `.pv` in the research section, an entry in `RESEARCH` in `desk.js` and `ORDER` in `research-nav.js`, its shape, its line in `sitemap.xml` and its link preview.

The counts on the home page (fastfetch's Projects/Research lines, "9 pages") are worked out from the markup by `home.js`, so there's nothing to update by hand.

**A page in the elsewhere section:** copy one `<a class="rrow">` row in the `#elsewhere` section of `index.html`. Set `data-ws="elsewhere"` on the new page's `<body>` so closing it comes back there. `/start/` (a start page whose links live in the visitor's `localStorage`) is linked from there and nowhere else: its `noindex` tag also keeps it out of `search.json`, and it is left out of `sitemap.xml` and the search box on purpose. It also has `data-alone`, so it opens as a page of its own instead of beside the dust.

**A script on one page:** pages open and close without a reload, so anything that keeps running (a timer, a listener on `document`, an animation) should stop when its page closes: pass `window.Desk?.page?.signal` to `addEventListener`, or check it in the loop.

**Files worked out from the pages** (`node tools/site/build.mjs`, also run by the GitHub Action before each image build):

- `search.json`: every page's text split at its headings. The search box (`/`) searches it once you have typed three letters (two if no name matches) and links to the words with a text fragment; `grep` in the home terminal reads it too.
- `updated.json`: the day each page's `<article>` last changed in git. `desk.js` prints it in the footer.
- `txt/`: every page as plain text. `nginx.conf` sends curl, wget and httpie there, so `curl markart.dev` and `curl markart.dev/mste` both answer in text. `tools/site/text.mjs` lays it out: tables, lists, code, numbered links, and a line in place of a demo.
- `solutions/index.json`: one row per file in `solutions/files/`, named after the problem (`day3p2.py`, `4A.py`, `CSES1635.py`, `BIO2026-1A.py`). Drop a file in and run the script; `/solutions/` lists it. Puzzle inputs don't go in.
- `data-js-size`: how much script the home page loads, gzipped, written into the pages that mention it.
- `deploy.json`: the commit being built. Not committed; written in CI and shown on `/homeserver/`.

**Other things that are generated, not written:** each project on the home page has a commit sparkline (`home.js`), and each project page ends with a size-over-time chart and its own commit log (`prev-next.js`), all from `stats.json`. What each commit added and removed is cached in `tools/stats/lines-cache.json`, so the daily build only asks GitHub about new commits. `/research/shannon-entropy/` runs the Shannon project's real model: `model.bin` and `model.json` there come from `tools/research/export.py`, and `demos/shannon-model.js` is the forward pass; `/research/tiny-lm/` reads what is inside it with the probes in its `probe.json`, saved by `tools/research/probe.py`. The recordings on `/mste/` and `/blackjack-rust/` are played by `demos/termplay.js`. The hello text on the home page has the same words in Russian under it, dim (`.hello-lede-ru` in `index.html`); change one, change the other.

**Since you were last here:** `desk.js` keeps the time of the last visit in `localStorage` (`last-visit`, UK time, never sent anywhere) and compares it with `stats.json` and `updated.json`: project rows get a dot for new commits (counted beside the project too) or a ring if only the page changed, write-ups and pages in elsewhere get an "updated" tag, and one notification sums it up, once per tab session.

**Colour export:** "get colours" on `/wallpapers/` turns a wallpaper's accent and eight-colour palette into a kitty, Hyprland (`hyprland.lua`, or the older `hyprland.conf`), CSS or pywal-style JSON file (`wallpapers/gallery.js`, `FORMATS`).

**Save the eye:** `/glare/` can copy the frame on screen as plain text or save the canvas as a PNG (`glare/glare.js`).

**Share links for demos:** `demos/share.js` adds a "copy link" button to the n-body, SAT, Shannon model, ad-blocker and shellfish demos; the settings travel in the query string (`?bodies=800`, `?variables=30`, `?text=…`, `?domain=…&type=AAAA`, `?cmd=…`).

**vibe command builder:** `demos/vibe-builder.js` on `/vibe/` writes a `vibe …` command from the real arguments in `vibe.py` (`build_parser`). If vibe gains or loses a flag, update it by hand.

**shellfish's danger rules:** `demos/danger.js` on `/shellfish/` is `src/danger.rs` in JavaScript. When the rules change there, change them here and run `node tools/site/danger-check.mjs`: it puts the commands from the tests in `danger.rs` through the port.

**"We detected…":** `demos/os.js` shows the install note for the visitor's system on the mste, vibe, blackjack-rust and glare pages (`data-os-pick` blocks). It reads only what the browser reports and can't tell Linux distros apart.

**Changes since the last visit on /stats/:** `desk.js` exposes `Desk.since` on every page; `stats/stats.js` uses it to show "+N since you were here" under commits and public repos.

**Wallpaper copies:** `wallpapers/screen/` has a WebP copy of each wallpaper no wider than 2560px (4 MB for all fourteen, against 37 MB of originals, which stay for the "full size" links). It is what browsers without WebGL see behind the page. The dust itself only needs the small picture in `wallpapers/thumbs/`: round "hi, i'm mark" and "say hi" the loose dots are laid out like it. Make the copy with `magick in.jpg -auto-orient -resize '2560x>' -strip -quality 86 -define webp:method=6 wallpapers/screen/<name>.webp`.

**Testing the image before it ships:** the Action builds the image, runs `nginx -t`, starts the container and runs `tools/site/smoke.sh` against it (every page in the sitemap and the files it loads, clean URLs, the plain-text site for curl, hidden files, cache, gzip and security headers). The image is pushed only if every check passes; otherwise the home server keeps pulling the last good one. A script that fetches from a new address needs it in the `Content-Security-Policy` line of `nginx.conf`; the local Python server doesn't send that, but `smoke.sh` stops the build if it was forgotten.

**Checking other browsers:** `tools/site/sweep.mjs` opens every page in `sitemap.xml` at desktop and phone width in Chromium and Firefox (Playwright's test browsers), then runs the checks in `tools/site/sweep-checks.js` (sort the projects, search, run each demo, open the dialogs), a few things that need a real click or key press, and, in Chromium, every page once more set up as a touch-screen phone. `tools/site/sweep-webkit.py` runs the same sweep, checks and real clicks in the system's WebKitGTK, which is Safari's engine, on a hidden display (it needs `webkit2gtk-4.1`, `python-gobject` and `xorg-server-xvfb`, plus `xdotool` for the clicks; Playwright's own WebKit does not start on Arch). `node tools/site/sweep.mjs --report` prints where the engines disagree. The test browsers use the graphics card, because without one the site shows no dust. One limit: WebKit on Linux is not an iPhone.

**Sorting the projects list:** the sort menu reads each project's repo from `stats.json`, matched by `data-repo` on its `.prow`. A project with no `data-repo` sorts last as "no public repo", one that `stats.json` doesn’t have yet as "not counted yet".

**A resource:** copy one of the `resources/<slug>/` folders for its page (`data-back="/resources/"` on `<body>` makes closing it return to the list), then copy one `<section class="rs-item">` block in `resources/index.html`. Add it to `PAGES` in `desk.js` and to `sitemap.xml`, and run `node tools/og/build.mjs resources/<slug>`.

**A wallpaper:** drop it in `wallpapers/`, append the filename to `WALLPAPERS` in `theme.js`, make its big copy (see above), its thumbnail and its colours, then its link previews (`WALL=<name> node tools/og/build.mjs`) and `node tools/site/build.mjs`:
```sh
magick wallpapers/<name>.jpg -resize 480x300^ -gravity center -extent 480x300 +profile '!icc,*' -quality 72 wallpapers/thumbs/<name>.webp
node tools/wallpapers/build.mjs    # its colours, into theme.js and wallpapers/palettes.json (local server running, same env vars as the og tool)
```

**glare's WebAssembly:** `glare/glare.wasm` is committed. To rebuild it after changing glare (needs the `wasm32-unknown-unknown` target: `sudo pacman -S rust-wasm`):
```sh
tools/glare/build.sh               # GLARE=/path/to/glare if it isn't next to this repo
```
It copies `eye.rs` and `noise.rs` from the glare repo unchanged, cuts `Brain` out of its `main.rs`, and builds them with the small browser wrapper in `tools/glare/src/lib.rs`.

**A link preview:** every page has `og:image` pointing at `/og/<slug>.jpg` (research pages use `research-<slug>`). nginx changes that to `/og/<wallpaper>/<slug>.jpg` as it sends the page: the wallpaper in the link (`?wall=`), or a random one per page that changes daily (`docker/walls.conf`, written by `tools/site/build.mjs`). A new wallpaper needs both build scripts run. The home page's sections have their own: `/?ws=projects` gets `/og/<wallpaper>/home-projects.jpg`, with a title and description from `SECTIONS` in `tools/site/build.mjs`. The Action remakes the activity ones on every build, so their numbers are never more than about a day old. The local Python server doesn't do this part. After adding a page, or changing a title, description, tags or screenshot, regenerate its card with the local server running:
```sh
node tools/og/build.mjs <slug>     # or no argument for every page; home for the home page and its sections
```
It reads the page's `<title>`, description and `.meta` line and renders `tools/og/card.html`: the page's own dust shape beside the words, in every wallpaper's colours. The home page and its sections are pictures of the real thing. All fifteen wallpapers take a couple of minutes; `WALL=sakura` does just one. Needs Playwright (`PLAYWRIGHT_MODULE` / `CHROMIUM` env vars if it isn't installed globally).

**A fortune:** add `[line, page]` to `FORTUNES` in `term.js`. Keep them real lines from the site.

**Cache busting:** CSS and JS are linked with `?v=N`. Bump the number on every page when you change a file.

## Theming

`theme.js` picks a wallpaper per tab (`sessionStorage`) and takes its colours from the table at its top (`COLOURS`), worked out ahead of time by `tools/wallpapers/build.mjs`. A wallpaper that isn't in the table yet is measured in the browser with `wallpapers/extract.js`. On the server a new tab starts with the wallpaper in that page’s link preview, which changes daily; on `/start/`, and on the local Python server, it is random:
- Five of its colours, dark to light, become `--c0..--c4`: the dust, headings, rules and charts take turns with them.
- The most vibrant one becomes `--ac`, for links, buttons, the selection and the contribution grid. Both have a dark and a light version, made to be read on the background.

A `?wall=<name>` parameter (the filename without its extension; case, spaces and `_` don't matter, and a unique part like `?wall=totoro` works) overrides the random pick. The accent is worked out from the image the same way every time, so the same name always gives the same colours. `theme.js` keeps the current wallpaper's name in the address bar, so a link copied from there opens with the same one and its link preview shows it (not on `/start/`, where every new tab gets its own). Going back to a page doesn't bring back an old wallpaper. Unknown names are ignored. Other query parameters are kept. On the home page the address also names the section, as `?ws=projects`: a `#projects` link still opens it, but browsers never send that part to the server, so it couldn't have a preview.

## Deployment

Pushing to `main` triggers GitHub Actions, which builds a Docker image (nginx:alpine) and pushes it to GHCR (`ghcr.io/markart25/markart.dev:latest`). The site is served from that image on my home server: the router forwards ports 80 and 443 to Nginx Proxy Manager, and Cloudflare only handles DNS. The server checks GHCR for a new image every morning around 5am, pulls it and restarts the container, so a push goes live the next morning. The workflow also runs on its own daily at 01:17 UTC (refreshing `contributions.json` and `stats.json`). GitHub often starts it many hours late, so the morning check can pick up the previous day's refresh.

`stats.json` is built with the workflow's own `GITHUB_TOKEN`, so reading it costs a visitor none of GitHub's 60 requests an hour. Only the activity feed asks GitHub itself, once each time the home page loads. If GitHub has a bad moment the build keeps the last good copy. To refresh it locally:
```sh
GITHUB_TOKEN=$(gh auth token) node tools/stats/build.mjs
```
