# markart.dev

My personal portfolio site, built to look like my Hyprland desktop. Plain HTML, CSS and vanilla JS: no build step, no dependencies, no framework.

## How it works

The home page is a desktop with seven **workspaces**: `~`, about, projects, research, activity, elsewhere (a window for each of the other pages) and contact. On a big screen one workspace fills the window at a time. Scrolling, the arrow keys, `j`/`k`, `1`–`7` or the waybar switch between them, and the current windows close as the next ones pop open. On phones and small windows, the workspaces stack into a normal scrolling page.

Every subpage (projects, research, /now, /uses, …) is one maximised **document window**. Clicking a window on the desktop morphs it into that page, and closing the page (`q`, Esc, × or "← back") shrinks it back into the tile it came from. This uses cross-document View Transitions in Chrome/Edge (Safari 18.2+ should support it too). Firefox gets a JS fallback animation.

### Things you can do on the desktop

| | |
|---|---|
| **Fullscreen** | Double-click a title bar or press `f`. Esc exits. |
| **Overview** | `o` or the grid button in the bar zooms out to every workspace at once. Click one, or use the arrows + Enter. |
| **Terminal** | The terminal window on `~` is a tiny working shell: `help`, `ls`, `cd projects`, `open mste`, `cat mste` / `cat about.md` (a summary), `tree`, `ls -l projects` and `git log` (dates and commits from `stats.json`), `man markart`, `wal -p`/`-l`/`<name>`, `fortune` (real lines quoted from pages on the site), `cowsay`, `snake` (arrows/WASD/hjkl, swipe on phones, best score kept in localStorage) and `blackjack` (a port of `blackjack-rust`'s `main.rs` with the same rules and messages; chips kept in localStorage). Tab completes, ↑/↓ walks history. `t` jumps to it from anywhere. |
| **Stats** | The `~/stats` window on the activity workspace (headline numbers, a mini "when I commit" chart and top languages) opens `/stats/`, as do the graph window's "open /stats" button, the numbers beside the graph, the `GitHub` line in fastfetch and `stats/` in `~/elsewhere`. The page has: commits by hour and weekday, contributions by month, languages, every repo and the PRs merged upstream, drawn from `stats.json`. Every chart has a "show the numbers" table. |
| **Demos** | Some pages have a live block (`<figure class="demo">`, scripts in `demos/`): the n-body write-up runs the stage 5 simulation and times it at doubling sizes, the Shannon write-up measures any text three ways, the GPS page has its screen and button, dice-bot answers its real commands, tennis has a `--sigs` slider, `/glare/` runs glare's Rust as WebAssembly, the P vs NP write-up solves random 3-SAT live, the anti-fingerprinting write-up reads the visitor's own browser, and `/homeserver/` shows the machine's uptime from `/server.json` (a static file the container writes when it starts; see `docker/40-server-json.sh`). Each one is a port of the project's own code, and says so. |
| **Timeline** | The about window ends in a list of when each repo was created or PR merged (dates from `stats.json`). |
| **Tech stack** | Click a tool in the "tools I reach for" window (about workspace) to see which projects and write-ups use it. |
| **Search** | `/` or Ctrl+K opens a launcher for every page, workspace and action. `?` lists all the shortcuts. |
| **Projects** | Moving down the project list scrolls a strip of previews beside it; Enter or a click opens one. |
| **Contact** | The compose form opens the visitor's mail app with the subject and message filled in (a plain `mailto:`, nothing is sent from the site). |
| **Wallpaper** | Click the wallpaper module in the bar (or `Shift`+`W`, or `wal -p`) for the picker: every wallpaper as a thumbnail, and picking one re-themes the desktop live behind it. `w` (or `wal`) rolls a random one. **Copy link** (`c` in the picker, or `wal -s`) copies a link to the current page with `?wall=<name>` on it, so whoever opens it sees the same wallpaper and accent. |
| **Boot** | The first time a tab lands on the home page, a systemd-style boot log plays for about half a second before the desktop appears. Any key, click or scroll skips it; it never plays with reduced motion, on reload, or when you arrive from another page. |

Notifications (copying an email, a new wallpaper, a first-visit hello) show up mako-style, top right (bottom on phones).

Window title bars show only a path (`~/projects`, `~/research`, …), and the bar shows the focused window's path. Windows stay in their designed tiles: dragging them around was tried and removed.

## Structure

```
.
├── index.html            # the desktop: seven workspaces of windows
├── home.css              # desktop layouts + everything only the home page uses
├── style.css             # shared system: tokens, bar, windows, documents, overlays, transitions
│
├── desk.js               # every page: bar clock, launcher, keybinds sheet, notifications,
│                         #   window ↔ page morphs, document outline + reading progress
├── workspaces.js         # home: workspace switching (wheel/keys/swipe), project list → preview strip,
│                         #   counts (projects, write-ups), uptime, the draggable name
├── tiling.js             # home: fullscreen and the overview
├── boot.js               # home: the first-visit boot log
├── term.js               # home: the terminal (incl. snake, blackjack, tree, git log, man, fortune, cowsay)
├── stack.js              # home: tools → projects (data lives in #stack-map in index.html)
├── theme.js              # wallpaper + accent + 8-colour palette pulled from it (window.__wall API)
├── github.js             # contributions (heatmap or line graph, 7 days to lifetime), GitHub tiles and activity feed (sorted, same-day runs merged)
├── badges.js             # auto-scrolling 88x31 badge strip
├── effects.js            # image fades, copy-to-clipboard, lightbox, back-to-top, Konami, contact form
├── transition.js         # bfcache safety net (transitions themselves live in desk.js)
├── copy.js               # copy buttons on <pre> blocks
├── prev-next.js          # previous / next links on project pages
├── research-nav.js       # previous / next links on research pages
├── reading.js            # "n min read" on documents
│
├── mste/ markdots/ …     # project pages (clean URLs: each is a folder with index.html)
├── research/<slug>/      # research write-ups
├── now/ uses/ devices/ shelf/ solutions/
├── demos/                # one small script per interactive demo (nbody, entropy, gps, dice, sigs)
├── glare/                # project page + glare.js + glare.wasm (built by tools/glare/build.sh)
├── stats/                # /stats/: index.html + stats.js, drawn from stats.json + contributions.json
├── resources/            # tiled page: an intro window + one window per resource (.doc-tiles);
│                         #   each resource also has its own page in resources/<slug>/
├── 404.html              # "cd: no such file or directory"
├── project-template.html # blank document window to copy for a new project
│
├── fonts/                # self-hosted Mona Sans + JetBrains Mono (variable woff2)
├── icons/                # Simple Icons SVGs for the tools window
├── badges/               # 88x31 web badges
├── projects/             # screenshots; projects/thumbs/ holds the webp previews for the home page
├── wallpaper.jpg         # the original wallpaper (still in the rotation)
├── wallpapers/           # the rest of the pool theme.js picks from; thumbs/ = 480×300 webp for the picker;
│                         #   also the /wallpapers/ page: index.html + gallery.js + palettes.json
├── og/                   # 1200×630 link-preview images, every page in every wallpaper (og:image)
├── tools/og/             # generator for og/ (not deployed): card.html template + build.mjs
├── tools/stats/          # build.mjs: writes stats.json from the GitHub API (not deployed)
├── tools/wallpapers/     # build.mjs: writes wallpapers/palettes.json (not deployed)
├── tools/site/           # build.mjs: writes search.json, updated.json and curl.txt from the pages (run in CI and by hand);
│                         # smoke.sh tests the built image; sweep.mjs, sweep-checks.js and sweep-webkit.py compare browsers
├── tools/record/         # rec.py + one script per program: records a real terminal session into demos/casts/*.json
├── tools/research/       # probe.py, scaling.py: the experiments behind two research pages; results/ has their output (not deployed)
├── docker/               # 40-server-json.sh: run by the nginx image at start-up, writes /server.json
├── tools/glare/          # Rust wrapper crate + build.sh: glare -> glare/glare.wasm (not deployed)
├── contributions.json    # refreshed by CI
├── stats.json            # refreshed by CI (tools/stats/build.mjs)
├── DESIGN.md             # the design system: tokens, window anatomy, motion rules
└── PRODUCT.md            # who the site is for and what it should do
```

## Adding things

**A project**
1. Copy `project-template.html` to `<slug>/index.html` and fill it in. Change the path in its `.win-head` and `data-title` too.
2. Add a row to the project list in the projects workspace in `index.html` (rows after the `upstream/` line count as merged PRs):
   ```html
   <a class="prow" href="/<slug>/" data-slug="<slug>">…</a>
   ```
3. Add a matching `<article class="pv" data-slug="<slug>">` preview anywhere in the preview window; the strip orders itself to match the list. Screenshots go in `projects/` (and a ~1400px webp in `projects/thumbs/`).
4. Add it to `PROJECTS` in `desk.js` so search and the terminal know about it, and to `ORDER` in `prev-next.js`.
5. If it uses something in the tools window, add it to `#stack-map` in `index.html`.
   Add a line to the timeline in the about window, and, if it has a public repo, map it in `REPO_OF` in `term.js` (for `ls -l projects`) and in the repo → page table in `stats/stats.js`.
6. Copy the `og:` meta lines from the template, then make its link preview (see below).

**A research write-up:** same idea, under `research/<slug>/`. Add an `<a class="win win-r" … data-open>` tile in the research workspace and an entry in `RESEARCH` in `desk.js`. The grid adds columns by itself (two rows up to eight write-ups, then three).

The counts on the desktop ("12 items", fastfetch's Projects/Research lines, "6 write-ups") are worked out from the markup by `workspaces.js`, so there's nothing to update by hand.

**A page on the elsewhere workspace:** copy one `<a class="win win-r win-e">` block in the `#elsewhere` section of `index.html`. The grid is 5 × 2, the intro window plus nine pages, and it is full: a tenth page needs another row or column in `home.css`. Set `data-ws="elsewhere"` on the new page's `<body>` so closing it comes back here. `/start/` (a start page whose links live in the visitor's `localStorage`) is linked from here and nowhere else: its `noindex` tag also keeps it out of `search.json` and `txt/`, and it is left out of `sitemap.xml` and the launcher on purpose.

**Files worked out from the pages** (`node tools/site/build.mjs`, also run by the GitHub Action before each image build):

- `search.json`: every page's text split at its headings. The launcher (`/`) searches it once you have typed three letters and links to the words with a text fragment; `grep` in the home terminal reads it too.
- `updated.json`: the day each page's `<article>` last changed in git. `desk.js` prints it in the footer.
- `txt/`: every page as plain text. `nginx.conf` sends curl, wget and httpie there, so `curl markart.dev` and `curl markart.dev/mste` both answer in text.
- `solutions/index.json`: one row per file in `solutions/files/`, named after the problem (`day3p2.py`, `4A.py`, `CSES1635.py`, `BIO2026-1A.py`). Drop a file in and run the script; `/solutions/` lists it. Puzzle inputs don't go in.
- `deploy.json`: the commit being built. Not committed; written in CI and shown on `/homeserver/`.

**Other things that are generated, not written:** each project row has a commit sparkline (`workspaces.js`), and each project page ends with a size-over-time chart and its own commit log (`prev-next.js`), all from `stats.json`. What each commit added and removed is cached in `tools/stats/lines-cache.json`, so the daily build only asks GitHub about new commits. The slug-to-repo map is at the top of the commit-log block in `prev-next.js`. `/research/shannon-entropy/` runs the Shannon project's real model: `model.bin` and `model.json` there come from `tools/research/export.py`, and `demos/shannon-model.js` is the forward pass. The recordings on `/mste/` and `/blackjack-rust/` are played by `demos/termplay.js`. The hello text on the home page has the same words in Russian beside it, dim (`.hello-lede-ru` in `index.html`); change one, change the other.

**Since you were last here:** `desk.js` keeps the time of the last visit in `localStorage` (`last-visit`, UK time, never sent anywhere) and compares it with `stats.json` and `updated.json`: project rows get a dot, tiles get an "updated" tag, and one notification sums it up, once per tab session.

**Colour export:** "get colours" on `/wallpapers/` turns a wallpaper's accent and eight-colour palette into a kitty, Hyprland, CSS or pywal-style JSON file (`wallpapers/gallery.js`, `FORMATS`).

**Save the eye:** `/glare/` can copy the frame on screen as plain text or save the canvas as a PNG (`glare/glare.js`).

**Share links for demos:** `demos/share.js` adds a "copy link" button to the n-body, SAT, Shannon model and ad-blocker demos; the settings travel in the query string (`?bodies=800`, `?variables=30`, `?text=…`, `?domain=…`).

**vibe command builder:** `demos/vibe-builder.js` on `/vibe/` writes a `vibe …` command from the real arguments in `vibe.py` (`build_parser`). If vibe gains or loses a flag, update it by hand.

**"We detected…":** `demos/os.js` shows the install note for the visitor's system on the mste, vibe, blackjack-rust and glare pages (`data-os-pick` blocks). It reads only what the browser reports and can't tell Linux distros apart.

**Changes since the last visit on /stats/:** `desk.js` exposes `Desk.since` on every page; `stats/stats.js` uses it to show "+N since you were here" under commits and public repos.

**Wallpaper copies:** the page background is a WebP copy no wider than 2560px from `wallpapers/screen/` (4 MB for all fourteen, against 37 MB of originals, which stay for the "full size" links). The colours come from `wallpapers/palettes.json`, not from measuring the image in the browser. A new wallpaper needs both: a copy made with `magick in.jpg -auto-orient -resize '2560x>' -strip -quality 86 -define webp:method=6 wallpapers/screen/<name>.webp`, and an entry in `palettes.json`.

**Testing the image before it ships:** the Action builds the image, runs `nginx -t`, starts the container and runs `tools/site/smoke.sh` against it (pages, clean URLs, the plain-text site for curl, hidden files, cache and gzip headers). The image is pushed only if every check passes; otherwise the home server keeps pulling the last good one.

**Checking other browsers:** `tools/site/sweep.mjs` opens every page in `sitemap.xml` at desktop and phone width in Chromium and Firefox (Playwright's test browsers), then runs the checks in `tools/site/sweep-checks.js` (sort the projects, search, run each demo, open the dialogs), a few things that need a real click or key press, and every page once more set up as a touch-screen phone. `tools/site/sweep-webkit.py` runs the same sweep, checks and real clicks in the system's WebKitGTK, which is Safari's engine, on a hidden display (it needs `webkit2gtk-4.1`, `python-gobject` and `xorg-server-xvfb`, plus `xdotool` for the clicks; Playwright's own WebKit does not start on Arch). `node tools/site/sweep.mjs --report` prints where the engines disagree. Two limits: WebKit on Linux is not an iPhone, and neither Firefox's nor WebKit's test setup paints the blur behind windows, so that still needs a real browser.

**Sorting the projects list:** the sort menu reads each project's repo from `stats.json`, matched by `data-repo` on its `.prow`. A project with no `data-repo` sorts last as "no public repo".

**A resource:** copy one of the `resources/<slug>/` folders for its page (`data-back="/resources/"` on `<body>` makes closing it return to the list), then copy one `<section class="win rs-win">` block in `resources/index.html`; the page's grid makes room for it. Add it to `PAGES` in `desk.js` and to `sitemap.xml`, and run `node tools/og/build.mjs resources/<slug>`.

**A wallpaper:** drop it in `wallpapers/`, append the filename to `WALLPAPERS` in `theme.js`, and make its picker thumbnail:
```sh
magick wallpapers/<name>.jpg -resize 480x300^ -gravity center -extent 480x300 -quality 72 wallpapers/thumbs/<name>.webp
node tools/wallpapers/build.mjs    # its accent + palette for /wallpapers/ (local server running, same env vars as the og tool)
```

**glare's WebAssembly:** `glare/glare.wasm` is committed. To rebuild it after changing glare (needs the `wasm32-unknown-unknown` target: `sudo pacman -S rust-wasm`):
```sh
tools/glare/build.sh               # GLARE=/path/to/glare if it isn't next to this repo
```
It copies `eye.rs` and `noise.rs` from the glare repo unchanged, cuts `Brain` out of its `main.rs`, and builds them with the small browser wrapper in `tools/glare/src/lib.rs`.

**A link preview:** every page has `og:image` pointing at `/og/<slug>.jpg` (research pages use `research-<slug>`). nginx changes that to `/og/<wallpaper>/<slug>.jpg` as it sends the page: the wallpaper in the link (`?wall=`), or a random one per page that changes daily (`docker/walls.conf`, written by `tools/site/build.mjs`). A new wallpaper needs both build scripts run. The home page's workspaces have their own: `/?ws=projects` gets `/og/<wallpaper>/home-projects.jpg`, with a title and description from `WORKSPACES` in `tools/site/build.mjs`. The Action remakes the activity ones on every build, so their numbers are never more than about a day old. The local Python server doesn't do this part. After adding a page, or changing a title, description, tags or screenshot, regenerate its card with the local server running:
```sh
node tools/og/build.mjs <slug>     # or no argument for every page; home for the home page and its workspaces
```
It reads the page's `<title>`, description and `.meta` line, renders `tools/og/card.html` over one of the wallpapers, and uses the project's screenshot (`SHOTS` in `build.mjs`) or its preview art from the home page. Needs Playwright (`PLAYWRIGHT_MODULE` / `CHROMIUM` env vars if it isn't installed globally).

**A fortune:** add `[line, page]` to `FORTUNES` in `term.js`. Keep them real lines from the site.

**Cache busting:** CSS and JS are linked with `?v=N`. Bump the number on every page when you change a file.

## Theming

`theme.js` picks a wallpaper per tab (`sessionStorage`) and reads its colours from `wallpapers/palettes.json`, worked out ahead of time (it only samples the image on a canvas if that file can’t be read). On the server a new tab starts with the wallpaper in that page’s link preview, which changes daily; on `/start/`, and on the local Python server, it is random:
- The most vibrant colour becomes `--accent-r/g/b`, which drives the focus border, selection, links, the contribution grid and so on.
- The strongest hues become `--pal-0..7`, which are the colour blocks under fastfetch.

A `?wall=<name>` parameter (the filename without its extension; case, spaces and `_` don't matter, and a unique part like `?wall=totoro` works) overrides the random pick. The accent is worked out from the image the same way every time, so the same name always gives the same colours. `theme.js` keeps the current wallpaper's name in the address bar, so a link copied from there opens with the same one and its link preview shows it. Going back to a page doesn't bring back an old wallpaper. Unknown names are ignored. Other query parameters are kept. On the home page the address also names the workspace, as `?ws=projects`: a `#projects` link still opens it, but browsers never send that part to the server, so it couldn't have a preview.

## Deployment

Pushing to `main` triggers GitHub Actions, which builds a Docker image (nginx:alpine) and pushes it to GHCR (`ghcr.io/markart25/markart.dev:latest`). The site is served from that image on my home server: the router forwards ports 80 and 443 to Nginx Proxy Manager, and Cloudflare only handles DNS. The server checks GHCR for a new image every morning around 5am, pulls it and restarts the container, so a push goes live the next morning. The workflow also runs on its own daily at 04:17 UTC (refreshing `contributions.json` and `stats.json`). GitHub often starts it many hours late, so the morning check can pick up the previous day's refresh.

`stats.json` is built with the workflow's own `GITHUB_TOKEN`, so visitors never use up GitHub's 60-requests-an-hour limit. If GitHub has a bad moment the build keeps the committed copy. To refresh it locally:
```sh
GITHUB_TOKEN=$(gh auth token) node tools/stats/build.mjs
```
