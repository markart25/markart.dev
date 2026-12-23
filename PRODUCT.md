# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Mixed audience, confirmed by Mark: friends, other developers (Linux / ricing / open-source crowd) and possibly future employers. A visitor usually arrives from a GitHub profile, a Discord link or a shared URL, skims the home page, then opens one or two project or research pages.

## Product Purpose
markart.dev is Mark's personal portfolio: a UK GCSE student who builds things with Linux, code and electronics. It records what he has shipped (projects), what he has investigated (research write-ups), what he has contributed to other repos, and what he is doing now. Success means a visitor leaves knowing who Mark is, what he has built, and that it is real work.

## Positioning
The whole site is one canvas of dust that turns into each thing Mark has made as you move through it. It recolours itself from a wallpaper every visit, the way Mark's own Hyprland/pywal desktop does. It should feel like an experience, not a website.

## Operating Context
Static HTML, CSS and vanilla JS with no build step. Served by nginx in a Docker image built by GitHub Actions and run on Mark's home server behind Nginx Proxy Manager (Cloudflare only handles DNS). GitHub contribution data is refreshed into `contributions.json` at build time, and live events come from the public GitHub API.

## Capabilities and Constraints
- No framework, no bundler; each page is a hand-written `index.html` in its own folder.
- Shared styles in `style.css`, the home page's in `home.css`.
- Script cache-busting via `?v=N` query strings.
- Must keep working: the dust and its no-WebGL fallback, wallpaper rotation + its colours + the picker, GitHub contribution grid / stats / activity feed, prev/next navigation, copy buttons, reading time, page transitions, keyboard shortcuts.

## Brand Commitments
- Wallpaper-driven colours (theme.js) must survive.
- Terminal / neofetch flavour (Arch, Hyprland, kitty, neovim) must survive.
- GitHub activity section must survive.
- Easter eggs (Konami, shortcuts, asleep clock) are optional and may be reworked.
- Voice: lowercase-friendly, plain, slightly dry first person ("hi, i'm mark.").
- Must not read as a generic AI-made dark dev portfolio, or as loud, childish or gimmicky. Rich rather than minimal.

## Evidence on Hand
Real project pages with screenshots in `projects/`, 15 wallpapers, avatar, 88×31 badges, Simple Icons SVGs, real GitHub contribution data. Two merged upstream PRs (gurgeous/tennis #95, unixporn-dots #62). No testimonials, employers or metrics; do not invent any.

## Product Principles
1. Show it, don't describe it: the dust draws what each project is.
2. Real work first: projects and research are the substance; decoration serves them.
3. Honest and specific: no inflated claims, no invented numbers.
4. Zero build step stays: anyone can read the source.
