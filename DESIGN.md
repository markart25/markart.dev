# markart.dev design system

**Thesis:** everything is made of dust. One canvas of dots sits behind the whole site and turns into whatever you are looking at: my name, a globe, a server rack, a galaxy, a year of commits. The colours come from one of my wallpapers, and so does everything printed on top. It should feel like moving through one place, not like opening pages.

There's no build step: plain HTML, `style.css` (shared), `home.css` (home only), and a few small scripts.

## The dust (`dust/dust.js`, `dust/shapes.js`)

- 160,000 dots on a big screen, 70,000 on a phone. Each has a target, a speed and a colour. The graphics card moves them (WebGL 2 transform feedback); JavaScript only works out new targets.
- **A shape means something.** It shows what the page is about, drawn from what the project really is: the board and its screen for labscreen, the ray-cast eye for glare. A page without a shape gets loose dust, which is fine for a page about nothing in particular.
- **Shapes are code**, not pictures or models, so they stay small, sharp at any size, and take any wallpaper's colours.
- The dust knows where the words are. `Dust.room()` gives it the free part of the window to stand in, and it fades behind anything in `Dust.dim()`. Words are never set on top of a bright shape.
- **The dust answers the page.** Parts of a shape can have names (`piece = named('gaming-pc')` in shapes.js). Anything on the page with `data-dust="gaming-pc"` (several names with spaces between) lights those parts up while it is pointed at or has the keyboard focus, and dims the rest. A finger taps it instead; further down a phone's page, where the shape has scrolled away, a strip of it comes to the line you tapped and goes when you scroll on. A hint that says "click" or "point at" has the finger's word in `data-tap`. Contribution days are named by their date. `Dust.roll()`, `Dust.drop()` and `Dust.peek()` do the same for the die, the ad blocker's board and the wallpapers page. It has to show something true: the number that was rolled, the days a bar counts.
- `Dust.hold(names)` keeps parts lit while something is open (a day's popup) or switched on (the GPS fix). It ends when the shape changes.
- Resting the pointer on a link to another page shows that page's shape, and leaving it brings the old one back (`desk.js`, big layout only). `data-dust` on the link lights a part of that shape: the MacBook on `/uses/`. `dust <name>` in the terminal shows any of them.
- Shapes built from something real. Prefer this to made-up detail. A page hands its own in with `Dust.remake(name, what)`; the ones read from their page's HTML are in `READS` in `dust.js`:
  - from the page: the titles on the shelf, a strand for each statement in agent-debate's real debate, a dash for each word of prompt-expander's real prompt
  - from a demo: the P vs NP tree is a search it made, the n-body galaxy turns into its bodies, the Shannon funnel ends as narrow as the text typed in got, the fingerprint takes its breaks from the visitor's own values, and `table` is the hand being played in the terminal's blackjack
  - from elsewhere: contribution towers from `/contributions.json`, labscreen's own demo screen, mste's screen as `mste.py` draws it (with the file from `projects/mste.png`), markdots' kitty and wofi windows as in its screenshots, the picture submitted to unixporn-dots (pointing at the merge hangs it in its place), a bead for every shape round the M on markart-dev, a patch on the tennis ball as big as my pull request is in tennis, the timings in the sources of glare (its eye) and pico-adblocker (its LED), and on `/now/` how much of today is left
- The globes have day and night where they are now, from the sun's real position.
- A shape sways a little and turns when dragged. Give it a way to move in `TURN` only if the default sway doesn't suit it.
- **No canvas** (no WebGL 2, a software renderer, or a browser that keeps pages from reading a canvas): `html.no-dust`, and the wallpaper itself is shown, faded into the ground colour. The site has to be complete without the dust.

## Colour (`theme.js`, tokens in `style.css :root`)

| Token | What |
|---|---|
| `--c0..--c4` | five colours from the wallpaper, dark to light |
| `--ac` / `--accent` | its most vibrant one: links, the main button, the selection, the chosen thing |
| `--bg`, `--text`, `--muted`, `--muted-soft` | the ground and three strengths of text |
| `--surface`, `--border`, `--well` | mixed from the text colour, for hovers, hairlines and sunk things (code, inputs) |
| `--good`, `--warn`, `--bad` | the same in every wallpaper |

- Things in a row take turns with `--c0..--c4` through `--c` (one rule in `style.css` lists who does). Sections of a page do too.
- The colours are worked out ahead of time by `tools/wallpapers/build.mjs` (with `wallpapers/extract.js`), once for dark and once for light, so they can be read on the ground in both.
- Dark is the default for people whose system says dark, light for the others; `d` switches. Terminals, chats and glare's eye stay dark in both.

## Type

- **Onest** (variable) for all words, in English and Russian. Headings are 700, tight (-0.035em), and big: `clamp(2.125rem, 3.5vw, 3.375rem)` on the home page.
- **JetBrains Mono** only for what really is a terminal, code or a path. It is not decoration.
- Text sizes are in `rem` and switch points in `em`, never `px`, so the site follows the text size set in the visitor's browser (16 px unless they changed it). Columns that hold labels are in `rem` too.
- Nothing above a heading: no small labels in capitals, no numbers, no `//`.
- Marks: curly quotes and apostrophes in running text (code and terminals keep straight ones), `&nbsp;` between a number and its unit. Headings balance their lines, and `text-wrap: pretty` keeps a last word from standing alone.

## Layout

- **No boxes.** Things are held apart by space, a hairline above (`1px solid var(--border)`), or a 2px line in their own colour for numbers. If something needs a fill, it is `--surface`, without a border.
- `html.desk` (900×540 or more, landscape) is the big layout; `html:not(.desk)` is one scrolling column with the dust above it. `theme.js` sets the class before the first paint.
- Big screens show everything larger: `--z` is 1.1 from 1800×940, 1.25 from 2200×1180 and 1.6 from 3000×1750, used as `zoom` on the bar, the sides, pages and pop-ups. Windows wider than 11:5 keep the words near the middle by growing `--m`. Anything that measures in window pixels goes through `Desk.zoom()`, and so does the sharpness of a canvas.
- On paper everything is black on white, all seven sections in a row, and charts keep their bars.
- **Home, big:** words stand at the sides (`.side-l`, `.side-r`, `.side-b`) and the shape has the middle. One section is on screen at a time; the others are `visibility: hidden`. A year of commits runs along the bottom of every section but activity.
- **A page, big:** the dust on the left with the outline under it, the page on the right (`--page-w`), scrolling by itself.
- Check short screens: at 1366×768 there is not much height, and `home.css` has a `max-height: 50em` block for it.

## Motion

- The dust is the transition. Words only fade and shift a few pixels, quickly, with `--ease-out`.
- Nothing bounces, and nothing moves for its own sake.
- What leaves goes at once or quickly, and nothing re-wraps while it moves. Whatever you can press dims while it is pressed (one rule in `style.css`).
- `prefers-reduced-motion`: the dust stands still and changes at once, and all transitions are off.

## A page

```html
<body class="sub" data-ws="projects">
  <header class="bar">…</header>
  <main class="win win-doc" id="main">
    <div class="win-head">…</div>
    <span class="win-progress"></span>
    <div class="win-scroll"><div class="doc"><article>…</article><footer class="doc-foot">…</footer></div></div>
  </main>
```

- The class names (`win`, `ws`) are older than this design. They mean "page" and "section".
- `desk.js` builds the outline when there are three or more h2s, and drives the reading progress.
- `desk.js` opens a page by putting its `<main>` beside the dust, together with the page's own `<style>` and scripts. A page has to look the same opened that way as opened directly, so rules in `home.css` must start from `:where(main).home` or a class only the home page has.
- `data-ws` is the section it belongs to (where closing it goes), `data-back` another page to go back to, `data-alone` a page that opens without the dust staying.

## Shell and overlays

- The terminal on `~` ends in a real `<input>`; output lines use `.term-o` (`.dim`, `.err`), listings are `.term-link`s.
- A tool in the about section is a `<button>`; its results come from `#stack-map`. Entries only exist where the project's own page says it uses that tool.
- The wallpaper picker has a see-through backdrop, so picking one recolours the site visibly behind it. `theme.js` exposes `window.__wall` (`list`, `current`, `set`, `reroll`, `thumb`, `find`, `slug`, `link`) and fires `wallpaper-change`.
- `Desk.notify({ app, title, body, timeout })` shows a notification, top right.
- What lies on top of the page (`--bg-elev`) is lighter than the page in both themes.

## Rules of thumb

- Real words, real numbers, real pictures. No made-up ones to fill a space.
- Page-only styles go in that page's `<style>` in `<head>`; anything used twice belongs in `style.css`.
- Look at it in a bright wallpaper (sakura, light) and a grey one (dark-bright-mountains) before calling it done.
