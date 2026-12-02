# markart.dev

My personal portfolio site. Plain HTML and CSS — no build step, no dependencies.

## Structure

```
.
├── index.html              # home page (hero, about, tech stack, project grid, contact)
├── mste.html               # project pages
├── markdots.html
├── dice-bot.html
├── blackjack-rust.html
├── homeserver.html
├── project-template.html   # blank page to copy for a new project
├── style.css               # shared styles for project pages; colours are CSS variables at the top
├── copy.js                 # adds copy buttons to all <pre> blocks
├── icons/                  # Simple Icons SVGs for the tech stack pills
├── wallpaper.jpg           # background image
├── favicon.ico
├── favicon-32.png
└── apple-touch-icon.png
```

To add a project: copy `project-template.html`, fill it in, and add a card in the projects grid in `index.html`.

## Deployment

Pushed to `main` → GitHub Actions builds a Docker image and pushes it to GHCR (`ghcr.io/markart25/markart.dev:latest`). The site is served from that image on a home server behind Cloudflare and Nginx Proxy Manager. Pulling the new image and restarting the container is a manual step.
