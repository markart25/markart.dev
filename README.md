# markart.dev

My personal portfolio site. Plain HTML, CSS and vanilla JS — no build step, no dependencies.

## Structure

```
.
├── index.html                 # home page (sidebar + hero, about, tech, projects, activity, contact)
├── mste/                      # project pages (clean URLs, each is a folder with index.html)
├── markdots/
├── dice-bot/
├── blackjack-rust/
├── homeserver/
├── devices/                   # machines I use
├── uses/                      # software I use
├── project-template.html      # blank page to copy for a new project
├── style.css                  # shared styles for project pages
├── copy.js                    # adds copy buttons to <pre> blocks
├── reveal.js                  # scroll-reveal fade-in for sections
├── theme.js                   # random wallpaper + auto-extracted accent colour
├── transition.js              # smooth cross-page navigation
├── github.js                  # contribution graph + stats + activity feed
├── badges.js                  # auto-scrolling 88x31 badge strip
├── icons/                     # Simple Icons SVGs for the tech stack pills
├── badges/                    # 88x31 web badges
├── projects/                  # screenshots used on project pages
├── wallpaper.jpg              # original wallpaper (still in rotation)
├── wallpapers/                # pool of wallpapers theme.js randomly picks from
├── avatar.jpg
└── favicon.ico, favicon-32.png, apple-touch-icon.png
```

To add a project: copy `project-template.html` into a new folder as `index.html`, fill it in, and add a card in the projects grid in `index.html`. For a screenshot drop it at `projects/<name>.png` and embed with the `.screenshot` figure block.

## Theming

`theme.js` picks a random wallpaper on each fresh visit (one per browser tab via `sessionStorage`), then samples the image's pixels on a canvas and extracts the most vibrant colour. That colour is written to `--accent-r/g/b` CSS variables, so links, hover states, section numbers, the gradient on "mark", the contribution grid and the stat numbers all shift to match the wallpaper.

To add more wallpapers: drop images into `wallpapers/` and append the filename to the `WALLPAPERS` array in `theme.js`.

## Page transitions

Chrome 126+ and Safari 18+ get native cross-document View Transitions via `@view-transition { navigation: auto; }`. Older browsers (including Firefox) fall back to a tiny JS fade in `transition.js`.

## Deployment

Pushed to `main` → GitHub Actions builds a Docker image and pushes it to GHCR (`ghcr.io/markart25/markart.dev:latest`). The site is served from that image on a home server behind Cloudflare and Nginx Proxy Manager. Pulling the new image and restarting the container is a manual step.
