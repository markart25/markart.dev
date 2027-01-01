# markart.dev

My personal portfolio site: [markart.dev](https://markart.dev). The whole thing is made of dust: 160,000 dots on one WebGL canvas that turn into a different shape for every section and page, in the colours of a wallpaper. Plain HTML, CSS and vanilla JS: no build step, no dependencies, no framework.

![The home page: "hi, i'm mark" written in dust, with a small terminal beside it](og/home.jpg)

This file is how the site works and how to change it. [DESIGN.md](DESIGN.md) is how it looks and the rules for that, [PRODUCT.md](PRODUCT.md) is what it is for.

## How it works

**The dust** (`dust/dust.js`) is one canvas behind every page. Every dot has a place it wants to be, and the graphics card moves them all there: a vertex shader works out the next positions and writes them into a buffer (WebGL 2 transform feedback). The page's own thread only has to work out a new shape now and then. The shapes are code too, in the files in `dust/`: the way a request takes to my home server, a galaxy for the n-body write-up, my year of commits for the activity section. Drag one to turn it. In the greeting a drag draws a line instead, like a finger in dust. Phones get 70,000 dots, and an Android phone moves them when you turn, move or shake it.

**The home page** has seven sections: `~`, about, projects, research, activity, elsewhere and contact. On a big screen one of them fills the window at a time, and projects and research have one step with all of them going round and then one for every row in their list. Pointing at a row chooses it too, and a click on the row or on its shape, big or small, opens the page. On phones and small windows the sections stack into a normal scrolling page with the dust above each one.

**Every other page** opens beside the dust without a reload. `desk.js` fetches it, puts its `<main>` next to the canvas and updates the address, so the dust can turn from one shape into the next. Each page is still a real file that works by itself. If anything goes wrong (or there is no JavaScript), the link is an ordinary link.

**Without the dust:** if there is no WebGL 2, only a software renderer, or a browser that keeps pages from reading a canvas (Tor Browser), the wallpaper itself is shown behind the words. With reduced motion the dust stands still and changes at once.

### Keys

| Key | What it does |
|---|---|
| `1`–`7`, scroll, arrows, `j` `k` | move through the home page |
| `j` `k` · `gg` `G` · `{` `}` | on a page: scroll · top and bottom · previous and next heading |
| `p` `n` | the project or write-up before and after this one |
| `q` or `Esc` | close the page |
| `/` or `Ctrl`+`K` | search every page, section and action |
| `t` | jump to the terminal |
| `w` · `Shift`+`W` | a random wallpaper · the wallpaper picker |
| `d` | light or dark (it follows the system until you pick one) |
| `f` | hide the words, just the dust |
| `?` | the full list |

### Things to try

- **Terminal**, under the fastfetch on `~`. A small working shell; `help` lists the commands.
  - `ls`, `cd projects`, `open mste`, `cat mste` (a summary), `tree`, `grep`, `man markart`
  - `git log`, `ls -l projects` and `cal` show real dates and commits
  - `wal` changes the wallpaper, `dust <name>` turns the dust into any shape on the site, `plot sin(x)*cos(y)` into a graph and `figlet hello` into words
  - the dust shows what an answer is about, and what a line will show before you press Enter. Point at a name in the answer, or at the thing in the dust, and click either one
  - `snake` (in the dust, as big as the window), `blackjack` (a port of my `blackjack-rust`, same rules and messages; you can play it on the table in the dust too), `fortune` (real lines from the site), `cowsay`
  - pipes, `;`, `&&`, quotes, `$USER` and `$(…)` work as in a shell: `fortune | cowsay`, `git log | head -3`
  - Tab completes, ↑/↓ walks the history, Ctrl+R searches it
- **Wallpapers.** Click the five coloured dots in the bar for the picker. "Copy link" there copies a link that opens the page in the same colours. "Get colours" on [/wallpapers/](https://markart.dev/wallpapers/) turns one into a kitty, Hyprland, CSS or pywal-style JSON file.
- **Tools.** Click one in the about section to see which projects and write-ups use it. The tags on the project pages lead there too: `/?tool=rust#about`.
- **[/stats/](https://markart.dev/stats/)**: when I commit, my languages, every repo and the PRs merged upstream. Every chart has its numbers in a table too.
- **Plain text.** `curl markart.dev` and `curl markart.dev/mste` answer in text.
- **Since you were last here.** Projects with new commits get a dot, or a ring if only the page changed. Changed write-ups and pages get an "updated" tag, and one notification sums it up. The date of your last visit stays in your browser.
- **Contact.** The dust is the letter you are writing. The form opens your mail app with it filled in; nothing is sent from the site.

### Demos

Many pages have a live block (`<figure class="demo">`, scripts in `demos/`). The ones that show a program run its own code or a port of it.

| Page | What it does |
|---|---|
| n-body | runs all five stages of the project. The last one, gravity, can be timed at doubling sizes and does the project's two-body test. A heavy body can be thrown in |
| Shannon entropy | measures any text three ways, then compresses it with the project's own trained model |
| tiny-lm | shows how far into its word the same model thinks each letter is |
| scaling laws | works out which model is smallest once its weights are sent too, and the plot in the dust goes along; click a ball there to go to where that one wins |
| P vs NP | solves random 3-SAT and times it, and the search can be walked through branch by branch |
| anti-fingerprinting | reads your own browser, and shows what is left of that with Firefox's resistFingerprinting on |
| glare | glare's Rust as WebAssembly, and the eye in the dust does the same; copy the frame as text or save it as a PNG |
| mste | is mste itself, to type in, and the screen in the dust is the same one; recolours one from its config, and plays a recording |
| blackjack-rust | plays the dealer's turn, and a recording, both on a table in the dust |
| shellfish | runs any command past its danger rules, and shows what a reply turns into before it is typed |
| vibe | writes a `vibe …` command, and the clock in the dust runs it; drag its rim to set the time |
| dice-bot | answers the bot's real commands, and the dust throws the same; click it, or shake an Android phone, and it is thrown again |
| labscreen | draws the `--test` pattern on four kinds of panel, and judges a stack; the display in the dust shows both |
| handheld GPS | has its screen and its button |
| pico-adblocker | checks a domain against the real blocklist |
| tennis | rounds numbers with a `--sigs` slider, in the dust as well |
| home server | shows the machine's uptime, and in the dust a request goes to the service you point at |
| this site | the dust draws the graph of a formula you type |

## Running it

There is nothing to install or build. From the repo root:

```sh
python3 -m http.server 4173        # then open http://127.0.0.1:4173
```

Some things only the real server does, because they are in `nginx.conf`: the plain-text site for `curl`, a link preview per wallpaper, the 404 page, the caching and the security headers. `/server.json` (the uptime on `/homeserver/`) is missing locally too, so that block stays hidden.

## Structure

```
.
├── index.html            # the home page: seven sections
├── home.css              # what only the home page uses
├── style.css             # shared: colours, type, bar, pages, tables, demos, overlays
│
├── theme.js              # in <head>: wallpaper, colours, light/dark, big or small layout
├── dust/dust.js          # the canvas: moving the dots, turning shapes, lighting up parts
├── dust/shapes.js        # what the dust turns into. MORE in it says what is in the files below, loaded when one is asked for
├── dust/things.js        # the rings of projects and research, and the lines of the first section
├── dust/school.js        # three more of my subjects, for the about section
├── dust/marks.js         # logos
├── dust/year.js          # my contributions: a tower a day, a block for each commit
├── dust/logo.js          # the M in the bar
├── dust/beads.js         # /markart-dev/: a bead for every shape there is
├── dust/terminal.js      # the terminal: snake, and the words of figlet
├── dust/cards.js         # the blackjack table, and playing on it
├── dust/uses.js          # /uses/: the desktop, with a workspace for each section, and the things there that have no logo
├── dust/tools.js         # what was made with a tool, going round its logo
├── dust/gear.js          # a drone, an ESP32 board, and labscreen's panel with what is behind it, measured in mm
├── dust/dice.js          # what dice-bot throws: a coin, two dice, a die with any number of sides
├── dust/signals.js       # the handheld GPS under its satellites, and the ad blocker's board
├── dust/server.js        # the home server, and a request on its way through it
├── dust/local.js         # the Mac Studio of /local-ai/ and what the models on it write, the inbox, and every point of the exam specs
├── dust/precise.js       # what has to be exactly on time: glare's eye, the tennis ball, and a number being rounded
├── dust/globe.js         # the globe of the about section: turning it by hand, the time where you point
├── dust/now.js           # the hourglass on /now/, and its sand
├── dust/shelf.js         # the shelf on /shelf/, and the two books on it to leaf through
├── dust/contact.js       # the letter you write in contact, and the front of an envelope
├── dust/picture.js       # a wallpaper as a picture, a dot for every pixel, and its colours in heaps
├── dust/faces.js         # the face on /facial-sentiment/, and the network that reads it
├── dust/cube.js          # the cube on /solutions/, made of the solutions
├── dust/shellfish.js     # the nautilus of shellfish, which goes by the risk of a command
├── dust/markdots.js      # the desktop of markdots, in the colours of any wallpaper
├── dust/rice.js          # the gallery on /unixporn-dots/ and my picture in it, and what runs in its windows
├── dust/folio.js         # my old portfolio on /markfolio/, being built again every day
├── dust/time.js          # a clock, and this month's page of the calendar
├── dust/curses.js        # mste's screen, and vibe's countdown in a clock
├── dust/elsewhere.js     # the nine small things under Elsewhere
├── dust/drift.js         # the 404, made of sand
├── dust/devices.js       # the machines on /devices/, and what is on their screens
├── dust/scaling.js       # the plot of the four models, and what their weights add to it
├── dust/letters.js       # the text on the two pages about the small language model: going down the funnel, and being read
├── dust/print.js         # a fingerprint with the breaks your browser gives it, and a crowd of them
├── dust/search.js        # the tree on P vs NP, and the light that goes through it
├── dust/gravity.js       # the galaxy on n-body, the bodies it turns into, and the stages of the project
├── dust/skills.js        # the debate and the prompt of the two skills in resources/, word by word
├── dust/land.png         # a small land/sea map for the globes (Natural Earth, public domain)
├── desk.js               # every page: opening pages, outline, bar clock, search, shortcuts,
│                         #   wallpaper picker, notifications
├── effects.js            # every page: copy on click, lightbox, back to top, contact form, Konami
├── home.js               # home: moving between sections and rows, counts, sparklines
├── term.js               # home: the terminal and its games
├── github.js             # home: contribution graph, GitHub numbers, activity feed
├── stack.js              # home: tools → projects (the data is #stack-map in index.html)
├── badges.js             # home: the 88×31 badge strip
├── prev-next.js          # projects and write-ups: previous / next, a project's commit log and size over time
├── reading.js            # "n min read"
├── copy.js               # a copy button on every code block, and colours if it is source code (class="src")
│
├── mste/ markdots/ …     # project pages: each is a folder with an index.html
├── research/<slug>/      # research write-ups
├── resources/            # things I've made for other people: a list, and a page for each
├── now/ uses/ devices/ shelf/ solutions/ start/ stats/
├── demos/                # one small script per demo; casts/ has the terminal recordings
├── glare/                # project page + glare.js + glare.wasm
├── 404.html              # "cd: no such file or directory"
├── project-template.html # blank page to copy for a new project
│
├── wallpaper.jpg         # the original wallpaper, still in the rotation
├── wallpapers/           # the others, and the /wallpapers/ page
│                         #   thumbs/ = 480×300, screen/ = up to 2560px wide
├── og/                   # link previews: every page in every wallpaper, 1200×630
├── projects/             # screenshots; thumbs/ has small copies
├── fonts/                # Onest + JetBrains Mono (both SIL Open Font License)
├── icons/ badges/        # Simple Icons for the tools and the dust, 88×31 web badges
│
├── tools/                # the scripts that make things; not in the image
├── docker/               # start-up script (writes /server.json), nginx's list of wallpapers
├── nginx.conf Dockerfile # the image
└── .github/workflows/docker.yml   # builds, tests and pushes it
```

## Adding things

After any of these, raise the [version numbers](#version-numbers) of the scripts and styles you changed, and run `node tools/site/build.mjs`.

### A project

1. Copy `project-template.html` to `<slug>/index.html`. Write the slug where it says `project-one`, and take the comments out.
2. In `index.html`, add a row to the list in the projects section. Rows after the `upstream/` line count as merged PRs.
   ```html
   <li><a class="prow" href="/<slug>/" data-slug="<slug>" data-repo="<repo>">…</a></li>
   ```
   `data-repo` is its GitHub repo, for the sparkline and the sort menu. Leave it out if there is no public one.
3. Beside the list, add its `<div class="pv" data-slug="<slug>">`: the title, a few facts and the links. This is what shows when the row is chosen. A fact with a logo can show it while you point at it (`<span data-shape="rust">Rust</span>`), and so does the GitHub button (`data-shape="github"`).
4. Give it a shape: `'/<slug>/': () => build([...])` in `SHAPES` in `dust/shapes.js`, whose top explains how, or a file of its own in `dust/`, named in `MORE` there. A page without one gets loose dust, but its link preview can't be drawn.
5. Add it to `PROJECTS` in `desk.js`, with a few words on what it is, for search, the terminal, previous / next and beside its name in the list. Where there is no room, what follows a comma or "for", "in", "on" and the like is left out there.
6. If it uses a tool from the about section, add it to `#stack-map` in `index.html`, and make its tag on the page a link: `/?tool=python#about`. It joins the tool's ring in the dust by itself. (A new tool also needs its name in `MORE` in `dust/shapes.js`, under `tools`, and its logo in `dust/marks.js`.)
7. If it has a public repo, put its name on the page too, `<article data-repo="<repo>">`, for the commit log and the size over time. Add a line to the timeline in the about section.
8. Add it to `sitemap.xml` and make its [link preview](#link-previews).

The counts on the home page ("15 built", "6 write-ups") are worked out from the markup: the rows, their buttons ("you can try here") and `#stack-map` ("with Python"). The ring of all projects takes a new one in by itself.

### A research write-up

The same idea, under `research/<slug>/`:

1. An `<a class="prow rrow">` row and its `.pv` in the research section of `index.html`.
2. An entry in `RESEARCH` in `desk.js`.
3. Its shape, its line in `sitemap.xml` and its link preview.

### A page in elsewhere

1. Copy one `<a class="rrow">` row in the elsewhere section of `index.html`.
2. Put `data-ws="elsewhere"` on the new page's `<body>`, so closing it comes back there.
3. Add it to `PAGES` in `desk.js`, or search and the terminal don't know it.
4. Its shape, and a small one in `DRAW` in `dust/elsewhere.js`: that section shows a small thing for every page, in the order of the list.
5. Its line in `sitemap.xml` and its link preview.

`/start/`, a start page for your browser, is the exception. It is linked from that list and nowhere else, so it is not in `PAGES` or `sitemap.xml`, and `noindex` keeps it out of `search.json`. `data-alone` on its `<body>` makes it open as a page of its own instead of beside the dust. A link on it shows its logo while you point at it, if its name or a part of its address is the name of one (`CALLED` in `start/start.js` has those that are called something else); any other is written out.

### Something to point at

`data-shape="rust"` on anything, on any page, turns the dust into that shape while it is pointed at, or tapped on a phone. Several names (`data-shape="arch gentoo"`) take turns, and each word in a line can have its own. The shapes are in the files in `dust/`, logos in `dust/marks.js`. Each name has to be in `MORE` in `dust/shapes.js` too, under its file, so that the file is only loaded when it's needed; a name that isn't there does nothing. Any page's shape works too (`data-shape="/mste/"`), but a link to that page needs nothing, and neither does a tag that leads to a tool: it shows that tool's ring. (`data-shape=""` keeps a link from doing it.)

A logo is one line in `dust/marks.js`, `logo('rust')`, and is cut out of `icons/rust.svg` (one path, 24×24). Where its parts should be told apart, `parts` says which of the path's closed loops belong together, and for each group its colour, how bright it is and how far it stands out. `badge([1])` is short for a sign (loop 1) on a plate. For anything that isn't free to use, like a character from a game or a book's cover, draw something of your own instead.

The logos are the projects' and companies' own, as [Simple Icons](https://simpleicons.org) 16.38.0 has them, and only stand for what they name. The drawings are CC0; the logos keep their owners' terms:

- **Under a free licence, the logo's own or its repository's:** [Rust](https://www.rust-lang.org/policies/media-guide) (CC BY-SA 4.0), [Debian](https://www.debian.org/logos/) and [Neovim](https://neovim.io) (CC BY-SA 3.0), [Gentoo](https://www.gentoo.org/inside-gentoo/foundation/name-logo-guidelines.html) (CC BY-SA 2.5), [Git](https://git-scm.com/community/logos) (by Jason Long, CC BY 3.0), [Bash](https://github.com/odb/official-bash-logo) (Free Software Foundation, Free Art License), [CSS](https://github.com/CSS-Next/logo.css) and [WebAssembly](https://github.com/carlosbaraza/web-assembly-logo) (CC0), [JavaScript](https://github.com/voodootikigod/logo.js), [Nginx Proxy Manager](https://github.com/NginxProxyManager/nginx-proxy-manager), [Ratatui](https://github.com/ratatui/ratatui) and [React](https://github.com/facebook/create-react-app) (MIT), [Vaultwarden](https://github.com/dani-garcia/vaultwarden) (AGPL 3.0). Tux is by Larry Ewing, made with The GIMP.
- **Trademarks, with their owners' rules:** [Arch Linux](https://wiki.archlinux.org/title/DeveloperWiki:TrademarkPolicy), [Arduino](https://www.arduino.cc/en/trademark), [Astro](https://astro.build/press), [C++](https://isocpp.org/home/terms-of-use), [Cloudflare](https://www.cloudflare.com/trademark/), [Discord](https://discord.com/branding), [Docker](https://www.docker.com/company/newsroom/media-resources/), [DuckDuckGo](https://duckduckgo.com/press), [Fedora](https://docs.fedoraproject.org/en-US/project/brand/), [Firefox](https://mozilla.design/firefox/logos-usage/), [GitHub](https://github.com/logos) and GitHub Actions, [HTML5](https://www.w3.org/html/logo/), [KDE](https://kde.org/stuff/clipart), [Nextcloud](https://nextcloud.com/trademarks/), [nginx](https://www.nginx.com/press/), [Obsidian](https://obsidian.md/brand), [OpenCV](https://opencv.org/resources/media-kit/), [Python](https://www.python.org/community/logos/), [PyTorch](https://github.com/pytorch/pytorch.github.io/blob/381117ec296f002b2de475402ef29cca6c55e209/assets/brand-guidelines/PyTorch-Brand-Guidelines.pdf), [Raspberry Pi](https://www.raspberrypi.org/trademark-rules), [TypeScript](https://www.typescriptlang.org/branding) and [Ubuntu](https://design.ubuntu.com/brand).
- **Their owners':** Advent of Code, Apple, Claude and Claude Code, Codeforces, Espressif, Hyprland, MicroPython, ntfy, Ollama, OpenBSD, Portainer and Vim.

### A resource

1. Copy one of the `resources/<slug>/` folders. `data-back="/resources/"` on its `<body>` makes closing it return to the list.
2. Copy a `<section class="rs-item">` in `resources/index.html`.
3. Change the `/resources/` row in `index.html`: how many there are is typed there.
4. Add it to `PAGES` in `desk.js`, give it a shape, add it to `sitemap.xml`, and make its link preview.

### A wallpaper

1. Put it in `wallpapers/` and its path in `WALLPAPERS` in `theme.js`. A photo still has what the camera wrote in it (serial numbers, the date, maybe the place): `jpegtran -copy icc -outfile <new> <old>` leaves that out and changes no pixel.
2. Make its small and big copies:
   ```sh
   magick wallpapers/<name>.jpg -resize 480x300^ -gravity center -extent 480x300 +profile '!icc,*' -quality 72 wallpapers/thumbs/<name>.webp
   magick wallpapers/<name>.jpg -auto-orient -resize '2560x>' -strip -quality 86 -define webp:method=6 wallpapers/screen/<name>.webp
   ```
   The small one is for the picker and the dust: round "hi, i'm mark" and "say hi" the loose dots are laid out like it. The big one is what browsers without the dust see. The original is only for the "full size" link.
3. Work out its colours, with the local server running (until then it has the first one's). This writes them into `theme.js` and `wallpapers/palettes.json`:
   ```sh
   node tools/wallpapers/build.mjs
   ```
4. Make its link previews (`WALL=<name>`, see below) and run `node tools/site/build.mjs`, so nginx knows the name.

### Small things

- **A solution:** drop the file in `solutions/files/<set>/`. Its name says what it is: `day3p2.py`, `4A.py` (Codeforces), `CSES1635.py`, `BIO2026-1A.py`. `/solutions/` lists it after the next site build, and the cube there gets a piece for it. Puzzle inputs don't go in.
- **A fortune:** add `[line, page]` to `FORTUNES` in `term.js`. Keep them real lines from the site.
- **A script on one page:** pages open and close without a reload, so anything that keeps running (a timer, a listener on `document`, an animation) has to stop when its page closes. Pass `window.Desk?.page?.signal` to `addEventListener`, or check it in the loop.
- **A script that fetches from a new address:** add the address to the `Content-Security-Policy` line in `nginx.conf`. It works locally without that, but the build stops.
- **A script written in a page itself:** browsers only run the ones whose hash is in `docker/walls.conf`, so run `node tools/site/build.mjs` after changing one. `onclick="…"` and the like never run on the real site: use `addEventListener`. `smoke.sh` looks for both.
- **"Copy link" on a demo:** `demos/share.js`. The settings go in the address, like `?bodies=800` or `?cmd=…`.
- **An install note for each system:** a `data-os-pick` block and `demos/os.js`, as on `/mste/`. It can't tell Linux distros apart.
- **A colour format** for "get colours": `FORMATS` in `wallpapers/gallery.js`.

### Link previews

Every page has an `og:image`, `/og/<slug>.jpg` (`research-<slug>` and `resources-<slug>` for those). After adding a page, or changing its title, description, tags, shape or screenshot, make it again with the local server running:

```sh
node tools/og/build.mjs <slug>               # one page
node tools/og/build.mjs home                 # the home page and its sections
node tools/og/build.mjs                      # everything, a few minutes
WALL=sakura node tools/og/build.mjs <slug>   # only one wallpaper
```

It draws `tools/og/card.html`: the page's shape beside its name, what the `<title>` says after the name (`mste: a nano-style…`) or else the description, and the `.meta` line, once for every wallpaper. The home page and its sections are pictures of the real thing. The words for the sections are in `SECTIONS` in `tools/site/build.mjs`.

It needs Playwright and its Chromium; the commands to install them are at the top of `tools/og/build.mjs`. If they aren't installed globally, say where they are with the `PLAYWRIGHT_MODULE` and `CHROMIUM` environment variables. `tools/wallpapers/build.mjs` uses the same two.

### Version numbers

CSS and JS are linked with `?v=N`, and browsers keep them for a week. When you change a file, raise its number on every page that has it, or people get the old one. The files that `dust/dust.js` loads itself go by its number, so for those raise that one. For `desk.js`, from 44 to 45:

```sh
grep -rl 'desk\.js?v=44' --include='*.html' . | xargs sed -i 's/desk\.js?v=44/desk.js?v=45/'
```

Two numbers are not only in the HTML: `demos/plot.js` in `term.js`, `desk.js` and `start/start.js`, and `glare.wasm` in `glare/glare.js`.

## Files that are made, not written

**`node tools/site/build.mjs`** works these out from the pages. The GitHub Action runs it too, before each image.

| File | What it is |
|---|---|
| `search.json` | the text of every page by heading, for the search box and `grep` in the terminal |
| `updated.json` | the day each page's `<article>` last changed in git, shown in its footer |
| `sitemap.xml` | only the dates in it. The script says so if a page is missing |
| `txt/` | every page as plain text, for `curl`, `wget` and `httpie` |
| `solutions/index.json` | one row per file in `solutions/files/`, with where each line begins and ends, for the cube in the dust |
| `docker/walls.conf` | which wallpaper a link preview gets, and which scripts written in a page may run, for nginx |
| `deploy.json` | the commit being built, shown on `/homeserver/`. Not committed |

It also writes how much script the home page loads into the pages that mention it (`data-js-size`), and how many shared scripts (`data-js-files`) and shapes (`data-shapes`) there are.

**The Action** refreshes `contributions.json` (from github-contributions-api.jogruber.de) and `stats.json` (from GitHub's API). The heatmap, the sparklines, `/stats/` and the commit logs all come from those two. To refresh them by hand:

```sh
GITHUB_TOKEN=$(gh auth token) node tools/stats/build.mjs
```

What each commit added and removed is remembered in `tools/stats/lines-cache.json`, so GitHub is only asked about new ones.

**By hand, when the project behind them changes:**

| File | Made by |
|---|---|
| `glare/glare.wasm` | `tools/glare/build.sh`, from the glare repo next to this one (or `GLARE=/path/to/glare`). Needs `sudo pacman -S rust-wasm` |
| `demos/casts/*.json` | `tools/record/`: records a real terminal session |
| the plain letters of the greeting (`--greeting` in `home.css`) | `tools/site/greeting.py`, from the site's own font, where the dust will write them |
| `model.bin`, `model.json` in `research/shannon-entropy/` | `tools/research/export.py`, from the Shannon project's model |
| `research/tiny-lm/probe.json` | `tools/research/probe.py` |
| `research/tiny-lm/read.json`, and the numbers in `dust/letters.js` | `tools/research/read.mjs`: that model and those probes, on the text in the demos |

`tools/research/scaling.py` trained the models for the scaling-laws page, and `tools/research/nbody.py` timed the n-body project. The numbers from all three experiments are in `tools/research/results/`.

**Copies to keep in step yourself:**

- The hello text on the home page is there twice, in English and in Russian (`.hello-lede` in `index.html`). One is shown at a time: Russian if the browser speaks it, and the button in the text changes over.
- `demos/vibe-builder.js` knows vibe's options from `build_parser` in `vibe.py`, and what it says once it runs. Its digits, badge and spinner are in `dust/curses.js`.
- `demos/danger.js` is shellfish's `src/danger.rs` in JavaScript. When the rules change there, change them here and run `node tools/site/danger-check.mjs`. It puts the commands from shellfish's own tests through the port. It looks for shellfish in `~/coding`; otherwise give it the path to `danger.rs`.
- `demos/mste.js` is the editor in `mste.py` in JavaScript. You type into it on `/mste/`, and it is the editor of the practice shell on `/resources/learn-linux/`. When mste changes, change it here and run `node tools/site/mste-check.mjs`. It plays the same random keys to both and compares every screen (`~/coding/mste/mste.py`, or give it the path).
- The exercises on `/resources/learn-linux/` are word for word the ones in the guide. `demos/practice.js` knows when each is done, and the lines that do it. The shell they run in, `demos/practice-shell.js`, is a small bash with the tools of its chapters, and `backup.sh` in its home directory is the script from chapter 10. `demos/practice-text.js` is its chapter 06: the tools for text from `head` to `awk`, with all their options. `demos/practice-users.js` is its chapter 04: `useradd`, `passwd`, `su`, `sudo` and the rest, which go by the `/etc/passwd`, `/etc/shadow`, `/etc/group` and `/etc/sudoers` on its disk. `demos/practice-pager.js` is `less`, `more` and `man`, which take over the terminal until you press `q`, or `Esc` twice. `demos/practice-files.js` is its chapters 02 and 03: the tools for files from `ls` to `tar`, with nearly all their options, and the archives they make are real ones. `demos/practice-packages.js` is its chapter 08: `apt`, `dpkg` and `pacman` with one list of packages behind them, and `htop`, `fastfetch` and `cowsay` once you install them. The versions, sizes and descriptions in that list are the ones Arch had in December 2026. `demos/practice-network.js` is chapter 09: a router, a second machine called pi to log in to, `ssh`, `scp`, `rsync`, `ufw` and the rest. pi is the same shell a second time, with a disk of its own. It really asks this site and GitHub's API, with `curl` for example. Nothing else leaves the page: what other sites answer is made up, and says so. `node tools/site/practice-check.mjs` types the lines in `practice-cases.txt` into it and into a real bash with the same files, and compares what both print and which files are left. It needs Linux with a line for you in `/etc/subuid`. `node tools/site/practice-random.mjs` does the same with random scripts, and `node tools/site/practice-jobs.mjs` with the sessions in `practice-jobs.txt`: jobs, signals, `Ctrl+Z` and what `pstree` shows. `node tools/site/practice-tools.mjs` compares the tools for text with the real ones: the lines in `practice-tools.txt`, then as many random calls as you like. `node tools/site/practice-pager.mjs` presses the same keys in the real `less` and `more` and in these, the ones in `practice-pager.txt` and random ones, and compares the two screens after each. It also looks whether you get out from everywhere in them. `node tools/site/practice-users.mjs` types the sessions in `practice-users.txt` into it and into the real `useradd`, `passwd`, `su`, `sudo` and so on, and compares the screens and what is in `/etc` after them. The real ones run in a sandbox with an `/etc` of its own, so your users stay as they are. `node tools/site/practice-guide.mjs` types every command the guide shows into it, and lists the ones it doesn't know; run it when the guide has changed. The services, the journal and the other processes of its machine are made up.
- Point at a directory in the dust on `/resources/learn-linux/` and it says what the guide's chapter 02 says it is for. Those words are in `FOR` in `demos/practice.js`: when the guide changes them, change them there.

## Which wallpaper you get

The first of these that there is:

1. The one in the link: `?wall=bluelake`. That is the filename without its extension. Case, spaces and `_` don't matter, and part of the name is enough (`?wall=totoro`). A name that doesn't exist is ignored.
2. The one this tab already has.
3. The one in the page's link preview. nginx picks it at random for each page, and it changes every day.
4. Any of them. That is what a new tab gets on `/start/` and on the local server.

The address bar always has the wallpaper's name in it, so a link copied from there opens in the same colours and its preview shows them. Only `/start/` leaves it out: as a browser's start page it would give every new tab the same one.

On the home page the address has the section too, as `?ws=projects`. A `#projects` link still works, but browsers never send that part to the server, so it can't have a preview of its own.

What the colours are for is in [DESIGN.md](DESIGN.md#colour).

## Deployment

A push to `main` starts the GitHub Action. It refreshes the GitHub numbers, builds a Docker image (`nginx:alpine` and the files), tests it and pushes it to `ghcr.io/markart25/markart.dev:latest`.

My home server looks for a new image every morning around 5am, pulls it and restarts the container. So **a push goes live the next morning**. The router forwards ports 80 and 443 to Nginx Proxy Manager, and Cloudflare only handles DNS.

The Action also runs by itself every day at 01:17 UTC, to keep the numbers fresh. GitHub often starts it hours late, so the site can be a day behind.

GitHub allows a visitor 60 requests an hour. The site uses one each time the home page loads, for the activity feed. Everything else comes from the files the Action made.

### When the build fails

The home server keeps the last good image, so the site stays up. Look at which step is red.

**These can't stop the build.** They leave a warning and keep the last good copy: `contributions.json`, `stats.json`, the site build, and the activity section's link previews. If the site build is the one that warns, run `node tools/site/build.mjs` yourself to see why. It stops when the HTML of the home page no longer looks the way it expects.

**These can:** building the image, `nginx -t`, `tools/site/smoke.sh`, and pushing the image (it tries three times). `smoke.sh` asks the running image for every page in the sitemap and every file they load, and checks the plain-text site, the hidden files, the caching and the headers. Its log has a line starting with `FAIL` for everything that is wrong.

The same test on any machine with Docker:

```sh
docker build -t site-test .
docker run -d --name site-test -p 8080:80 site-test
tools/site/smoke.sh http://127.0.0.1:8080
docker rm -f site-test
```

You can start the Action again by hand on GitHub ("Run workflow").

### Checking other browsers

With the local server running:

```sh
node tools/site/sweep.mjs             # Chromium and Firefox (Playwright's own)
python3 tools/site/sweep-webkit.py    # Safari's engine
node tools/site/sweep.mjs --report    # where they disagree
```

They open every page in `sitemap.xml` at desktop and phone width, use the demos, search and dialogs (`tools/site/sweep-checks.js`), and try a few real clicks and keys. Chromium does every page once more as a touch-screen phone.

- `sweep.mjs` needs `playwright-core`; `PLAYWRIGHT_MODULE` and `CHROMIUM` work here too.
- `sweep-webkit.py` uses the WebKitGTK of the system on a hidden display, because Playwright's WebKit doesn't start on Arch. It needs `webkit2gtk-4.1`, `python-gobject` and `xorg-server-xvfb`, and `xdotool` for the clicks.
- They need a graphics card, because without one the site shows no dust.
- WebKit on Linux is not an iPhone.
