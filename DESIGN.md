# markart.dev design system

**Thesis:** everything is made of dust. One canvas of dots sits behind the whole site and turns into whatever you are looking at: my name, a globe, my home server, a galaxy, a year of commits. The colours come from one of my wallpapers, and so does everything printed on top. It should feel like moving through one place, not like opening pages.

How the parts work and how to add a page is in [README.md](README.md). This file is about how it looks.

## The dust

- **A shape means something.** It shows what the page is about, drawn from what the project really is: the board and its screen for labscreen, the ray-cast eye for glare. A page without a shape gets loose dust, which is fine for a page about nothing in particular.
- **Shapes are code** (the files in `dust/`), not pictures or models. They stay small, are sharp at any size, and take any wallpaper's colours.
- **A logo takes the wallpaper's colours too**, not its own (`dust/marks.js`). Parts with different colours in the real one get different ones here, and a white sign on a coloured plate becomes a bright one on a dim plate.
- **The one picture is the wallpaper itself** (`dust/picture.js`, on `/wallpapers/` and in the picker): a dot for every pixel of its small copy, in the picture's own colours, on paper as well. How big and how bright its dots have to be for that is worked out backwards from what should be seen in the end.
- **Words are never set on top of a bright shape.** `Dust.room()` gives the dust the free part of the window to stand in, and it fades behind anything in `Dust.dim()`.
- **A shape sways a little, and turns when dragged.** The next one stands as it was drawn. Give it a `turn` of its own (`TURN` in `dust/dust.js` for those in `dust/shapes.js`) only if the default sway doesn't suit it.
- **Words are written in, not turned.** Drag through the greeting (or "say hi", or `/start/`) and it's a finger in the dust on a window: the dots go out of its way and lie along the line, and a few seconds after the last one they drift back (`write` in `dust/dust.js`). A click blows a few away. On a phone the finger sets out sideways; up and down it scrolls.
- **The greeting is there from the first moment.** The dust needs its scripts, the wallpaper and a few hundred milliseconds. Until then the same letters stand in the same place, plain and in the same colours (`.hello-title` in `home.css`), and then their dots come loose from them. Without the dust they stay.
- **The site has to be complete without the dust.** Then `<html>` has the class `no-dust`, and the wallpaper itself is shown, faded into the ground colour.

### The dust answers the page

Parts of a shape can have names: `part('gaming-pc')` before their dots, or `piece = named('gaming-pc')` in `dust/shapes.js` itself. Anything on the page with `data-dust="gaming-pc"` lights that part up and dims the rest, while it is pointed at or has the keyboard focus. Several names go in with spaces between them. A name in the outline lights all that its section is about. Contributions are named by their day (`2026-12-10`) or month, and by what they are: `hour-8`, `repo-mste` (the list is at the top of `dust/year.js`).

- **It has to show something true:** the number that was rolled, the days a bar counts.
- **Pointing is choosing** in the lists of projects and write-ups: a row is chosen once a moving mouse has been on it for 70 ms, and one click opens its page. While the mouse is heading right, to the details, it has to stop on a row for 160 ms: the ones it crosses on the way are not meant. The wheel and the arrow keys go on from there, also when they take the rows along under a mouse at rest.
- **Projects and research begin with all of them**, the small ones going round (`wheel` in `dust/things.js`), as big as the room lets them be. Point at one and they wait, its row is marked and it says its name; a click opens its page, a tap on a phone chooses it. Asking for the section while you are in it (the bar, its number, the first row) brings them back. The numbers beside them are counted from the page. The small ones in elsewhere answer like that too.
- **An open tool in the about section is a ring too** (`dust/tools.js`): exactly what is in its list, going round the tool's logo. Pointing at a tool shows just the logo, but while a list is open the dust stays with that. Point at a row and its small one comes forward, point at that and the row is marked; a click opens the page. On a phone a strip of it comes to the tool you tapped. There the first tap on a small one says its name and the second opens it.
- **It works the other way round too** (`linesAt` in `dust/dust.js`). Point at a part of the shape and the lines with its name in `data-dust` are marked (`.is-told`), those that name the fewest things; click it (or tap it, on a phone) and the page goes to the first of them. On the pages in elsewhere it goes there by itself once the pointer stays on the part (`goTo`), unless they are in plain view or you are typing. So a part gets a name when something on the page is about it, and the text says which. In projects and research it marks the numbers beside the shape of the one you chose, and a click opens its page. In activity and on `/stats/` a block of a tower says which commit it is and gets a ring, and what counts it is marked: the day's square, its hour, its repo. A click opens the day at that commit, or goes to the repo. In contact the words of the letter stand for the line you write them on, the envelope for the button.
- **The globe in the about section can be turned** (`dust/globe.js`). The place you take hold of stays under the pointer, it runs on when you let go and comes back after a while; a click brings a place to the middle. Point at it and it holds still and says what time it is there: in the UK, at both ends of Russia (it has eleven time zones, and the page doesn't say where in it), and anywhere else by the sun, as that is all the globe itself knows.
- **The terminal's answers are in the dust** (`showNow` in `term.js`). The first of these that is there: what the line at the prompt will show, what the last answer is about, what `dust`, `plot`, `figlet` or a game made of it. A name in the answer shows its thing while you point at it, and a thing in the dust marks its name and opens it. Snake has the whole window: the words step back until it is over.
- **A name for the whole of a shape** (`whole` in `dust/shapes.js`), like a book from the shelf, marks its line but lights nothing up, as there is nothing to tell it from.
- **On `/homeserver/` it is the way a request takes** (`dust/server.js`): from a browser past the DNS to the router, the laptop, the disk and back, each time for another service, and first for the one you point at. When the answer is back, the browser shows whose it is.
- **On `/local-ai/` it is the Mac Studio and what the models on it write** (`dust/local.js`): the three jobs of the night with their times, a chat and a picture. One after the other is written again line by line, and the one you point at is next. The news is an issue of news.markart.dev with today's date. The inbox works the same way (`inbox`), and its five sheets have the numbers of the list on the page. The exam specs are 1,034 real points, subject by subject (`specs`): the numbers are counted in the vault, so change them in `SPECS` when it changes.
- **On `/dice-bot/` it is what the bot throws** (`dust/dice.js`): a coin, two dice, or a die with as many sides as you ask for. Up to 120 it really has that many, each with its number, and two opposite ones add up to the same; with more it is all but a ball. It lands on what the chat says, and a click on it sends the same command again. Point at an older reply and that throw comes back.
- **On `/start/` the dust says what is in the box** once you stop typing (`answer` in `start/start.js`): a sum and what it comes to, or where Enter goes, as a logo or as the name of the link in the greeting's place. `news` goes to news.markart.dev, and lights the news sheet over the Mac from `/local-ai/`; so does the link beside the date. Only the letters change, the wallpaper round them stays where it is. A click on it copies the answer, or goes there. Typing never waits for any of this.
- **The 404 is sand** (`dust/drift.js`). Sweep over it or click it and what you blow off drifts away; leave it alone and the wind brings it back. A mouse can turn it as well, a finger only sweeps.
- **On `/labscreen/` it is the printed panel with the Raspberry Pi behind it** (`dust/gear.js`), as measured in its STL files. Drag it round to see the back, or point at a line about a part and it comes apart. A click on the display goes on to the next thing the program can show. Like the real one it draws its page again every ten seconds, and what a click brought up goes with that.
- **A finger taps instead.** Where the shape has scrolled away on a phone, a strip of it comes to the line you tapped, and goes when you scroll on. Until then the line stays marked. A small shape in elsewhere says its name at the first tap and opens its page at the second.
- **On a phone it has weight** (`feel` in `dust/dust.js`). Turn the phone and the shape stays behind for a moment, move or tip it and the dots lag, shake it and the shape comes apart until you hold still (and on `/dice-bot/` it is thrown again). Android hands a page these numbers without a question, but only over https or on localhost. An iPhone asks first, and this site never makes it ask, so there the dust just doesn't feel anything. Nothing is kept or sent, the sensors are only on while the dust is in view, and reduced motion leaves them off.
- **A hint that says "click" or "point at"** has the word for a finger in `data-tap`.
- **What only makes sense with the dust** has the class `for-dust`, a sentence about it or a thing to try with it: without WebGL or JavaScript it is left out.
- **What you point at, the dust turns into**, on every page (`become` in `dust/dust.js`). `data-shape` on anything names the shape: a logo, the books, the time on a clock; several take turns. A link to another page needs nothing, it shows that page, and one to a tool's list shows its ring. It waits 110 ms, or 260 on something among words, and until the pointer slows down, so what it only crosses changes nothing. When the pointer leaves, what belongs there comes back, also a plot or a hand of cards. Tab does the same, and on a phone a tap, unless what you tap does something of its own. What moves there moves by itself, and holds still with reduced motion.
- **On `/tennis/` numbers are rounded in the dust** (`dust/precise.js`). Point at one, in the demo, the tables or the text (`data-round="9.996 10.0"`), and first all of it is there, then what is rounded away drops off. The decimal point is a ball too. Click the big one and it bounces as high as a real one would.
- **On `/shelf/` you can take things down** (`dust/shelf.js`). What a line shows stays while the pointer is on the line or in the dust, and a click on a spine takes that one off the shelf. A click on a book turns its page, Chainsaw Man from right to left, and one beside it puts it back. On a phone it is a tap, or a swipe, and with the keyboard Enter on its title in the list, or ← and →. The Rust in the book is real code.
- **A part comes before a page.** Pointing at a link with `data-dust` lights that part if it is in the shape that is there, and otherwise in the shape of the page it goes to, like the MacBook on `/uses/`. `data-shape=""` keeps a link from turning into its page.
- **A name can say more than which part.** On `/devices/` (`dust/devices.js`) `data-dust="main-laptop arch"` brings the main laptop to the front with Arch's logo on its screen. A shape finds out what is pointed at with `lit()`; a name it knows nothing about changes nothing.

What a script can ask for:

| Call | What it does |
|---|---|
| `Dust.show(name)` | the shape that belongs here from now on |
| `Dust.visit(name)` | another one, only for now. `Dust.visit()` brings back the one that belongs here, with what was lit in it |
| `Dust.under(x, y)` | what is at that point of the window: the name of a part, `''` for the rest of the shape, `null` for none of it |
| `Dust.hold(names)` | keeps parts lit while something is open (a day's popup), until another shape belongs there or the page closes |
| `Dust.remake(name, what)` | makes a shape again from something new, like what a demo worked out |
| `Dust.roll()` `Dust.drop()` | the die and the ad blocker's board |
| `Dust.peek(url, sorted)` | another wallpaper than this tab's in its picture, until `Dust.peek()` or another page. `sorted`: with its colours fallen out of it, into heaps |
| `Dust.thrown` | what the coin and the other dice land on: `{ shape: 'coin', came: 'head' }` |
| `Dust.print` `Dust.paid` | what two demos hand to their shapes: a number for each answer of the browser, and over how long a text the weights are spread |
| `Dust.letters` | the text in a demo about the small language model, and what the model made of each letter. What is in it stands at the top of `dust/letters.js`. `Dust.letterAt(x, y)` is the letter at that point of the window |
| `Desk.tip(text, event)` | a small label beside the pointer that goes along with it, until `Desk.tip()`: which day, which part. Screen readers don't hear it, so it only says what the page says as well |

What a demo answers stands in something with `aria-live="polite"`. A screen reader then reads it out once your typing or the slider rests, and not while the page opens (`start` in `desk.js`). What prints line after line, like a shell, has `role="log"` as well and is read out as it comes.

### Shapes built from something real

Prefer this to made-up detail. The shapes that read their page's HTML are in `READS` in `dust/dust.js`; a demo hands its own in with `Dust.remake()`.

From the page:

- shelf: the titles on it, and what you point at comes forward
- elsewhere: as many spines on its shelf, the time, how much of today has run through the glass, the contributions of the last six months, and the wallpaper you have
- solutions: a piece of the cube for each, with its own code on it (`dust/cube.js`). Click a piece and its code opens
- facial-sentiment: the network is drawn from its table of layers, and is there while you read that (`demos/layers.js`). The face pulls the faces a line names, like `data-dust="surprised"` (`dust/faces.js`)
- agent-debate: two heads full of what they said, a bead for every word of it. A line about a round, a paragraph or a rule tells that part again, and with every concession the heads come nearer (`dust/skills.js`, `demos/skills.js`)
- prompt-expander: a dash for every word of the prompt, in the order it is written. A line about a part of it has that part written again, and a single line stands clear of the others (the same two files)
- uses: the desktop from `/markdots/`, on the wallpaper you have, with the time in the UK and the last half year of contributions, and a workspace for each section (`SCREENS` in `dust/uses.js`, in the same order). The editor on the second, and the note and its graph on the fourth, are the page itself. Every line shows its logo. What has none (the bars, picom, the AUR) is the desktop with that very thing large in front of it (`CLOSE` in the same file): never something that looks like an official logo

From a screenshot:

- devices: the main laptop's screen is its real desktop (`projects/markdots.webp`), and the clock on it tells the time

From a demo:

- P vs NP: the tree is a search the solver made, and the light goes through it in the order it went (`dust/search.js`). Point at a branch and it says what was tried there and what came of it; a click stops the light there, and the slider in the demo walks it on
- n-body: the galaxy turns into its bodies (`dust/gravity.js`). Take the heavy one above them and throw it in, and its path is drawn, or that of any you click. Each stage of the project has a shape with its own numbers, and the demo's buttons bring them up
- Shannon: every letter goes down the funnel and shrinks from the 8 bits it is stored in to the bits it cost, so the funnel ends as narrow as the text you typed got. Point at a letter, there or on the page, and you see what it cost (`dust/letters.js`)
- tiny-lm: the demo's text, with the model's three blocks over the letter it is reading, and on top the one it expects next. The dust comes from the letters each block looks at, by its real weights. A number in the table lifts the letters by what that probe says of them (the same file)
- anti-fingerprinting: two ridges for each of your browser's answers, with breaks that come from it. An answer that everyone gives closes its two (`dust/print.js`)
- scaling laws: point at the demo and every model goes up by its weights, with a ring round the smallest. Click one and the slider goes to where it is the smallest (`dust/scaling.js`)
- mste: the editor on the page as it is at this moment: what you type, select or find, its prompts and its help, in the colours you set. Click in its text and the cursor goes there, click a key in its help bar and it is pressed. A key you point at in the text is pressed on a copy, in the dust only (`data-keys`, `dust/curses.js`)
- vibe: what vibe shows with the command you put together, inside a clock that tells the right time. Its rim is lit for as long as the machine stays awake, and dragging it sets the time. A way to run vibe, or a line of its log, shows there while you point at it (`dust/curses.js`)
- labscreen: the colour test and the stack you put together are on its display while you are at them
- learn-linux: the tree is the disk of its practice shell, with the way to where you are lit and under it what is in there: a ring for a directory, a bead for a file. What you type or point at in the terminal lights up. A click on a part types the command for it, or its name into the line you have begun
- handheld-gps: the display says what the one on the page says, in the same colour, and its button is that button too. Without a fix there is no pin
- shellfish: the animal is out, half in or shut behind its hood, by the risk of the command in the box, or of the badge or example you point at (`data-mood` on the demo, `dust/shellfish.js`)
- `table`: the hand being played in the terminal's blackjack, and it can be played there: the shoe, your cards and the chips do what the lines of the program do. On `/blackjack-rust/` it has the dealer's turn, the recorded game, or the rule you point at
- `snake`: the game being played in the terminal, as it is this moment. Without one (`dust snake`) it plays by itself
- `figlet`: the words you gave it in the terminal
- glare: while the demo runs, its eye and the one in the dust look round, blink and get angry together
- tennis: the number you point at, printed the way it says there
- `letter`: what you are writing in contact. Send it and it goes into its envelope and is off

From the project or the world:

- globes: day and night where they are now. Nothing goes round one as a line: no ring, no orbit
- now: how much of today is left, in sand that really runs (`dust/now.js`). Click the glass or drag it upside down and it turns over, then it runs until it shows the time again. At midnight it turns over for the new day
- activity and stats: a tower for each day in `/contributions.json`, and in it a block for each contribution, with the commits from `/stats.json`. With the line graph it has the days you picked, or a tower for every month
- handheld-gps: how high each system's satellites fly, how far their orbits are tilted and how fast they go round, next to each other. The wires are the ones in the table
- pico-adblocker: every drop is a domain, from the board's list or from the examples on the page
- labscreen, mste: their real screens. In a ring labscreen is a simpler drawing (`tiny` in `dust/gear.js`), as nobody could read it at 90 px
- markdots: the desktop of its screenshots, on this site's wallpaper and in its colours. `data-wal="torii"` on a line of its page puts that picture and the colours pywal made from it on everything while you point at it, `any` takes another one each time (`dust/markdots.js`)
- glare, pico-adblocker: the eye and the LED keep the timings from their source
- unixporn-dots: the picture I submitted, in its own colours. Point at it, on the page or in the dust, and you see it up close; pointing at the merge hangs it in its place. What runs in its windows has a shape as well: `cmatrix`, `asciiquarium` and `pipes` (`dust/rice.js`)
- markfolio: the page as it was, with the builds before it behind. Point at "rebuilt every day" and the days go by; point at its theming and each new one has another wallpaper's colours (`dust/folio.js`)
- wallpapers: which pixels gave each colour of the palette
- tennis: a patch as big as my pull request is in it
- markart-dev: a bead for every shape. It says which one when you point at it, and a click turns the dust into that for a while (`dust/beads.js`, `demos/beads.js`)

## Colour

`theme.js` sets the colours of the wallpaper on `<html>`; the rest are in `:root` in `style.css`.

| Token | What |
|---|---|
| `--c0` to `--c4` | five colours from the wallpaper, dark to light |
| `--ac`, `--accent` | the most vibrant of them: links, the main button, the selection, the chosen thing, the contribution graph |
| `--bg` | the ground, also from the wallpaper |
| `--text`, `--muted`, `--muted-soft` | three strengths of text |
| `--surface`, `--border` | mixed from the text colour, for hovers and hairlines |
| `--well` | something sunk into the page: code, inputs. In a demo in the light theme it is lighter than the panel |
| `--bg-elev` | what lies on top of the page. Lighter than the page in both themes |
| `--good`, `--warn`, `--bad` | the same in every wallpaper |

- Things in a row take turns with `--c0` to `--c4` through `--c`, and so do the sections of a page. The rule under "things in a row" in `style.css` lists who does.
- `tools/wallpapers/build.mjs` works the colours out ahead of time, once for dark and once for light, so they can be read on the ground in both, and told apart where they stand side by side. To change how, change `wallpapers/extract.js` and run it again. The table in `theme.js` is written by it: don't edit that by hand.
- A wallpaper that isn't in the table yet has the first one's colours until `tools/wallpapers/build.mjs` has run.
- The site follows the system's light or dark until you pick one. Terminals, chats and glare's eye stay dark in both.

## Type

- **Onest** (variable) for all words, in English and Russian. Headings are 700, big and tight: from `-0.035em` for the small ones to `-0.05em` for a page's title.
- **JetBrains Mono** only for what really is a terminal, code or a path. It is not decoration.
- Text sizes are in `rem` and switch points in `em`, never `px`, so the site follows the text size set in the visitor's browser. Columns that hold labels are in `rem` too.
- Nothing above a heading: no small labels in capitals, no numbers, no `//`.
- Curly quotes and apostrophes in running text; code and terminals keep straight ones. `&nbsp;` between a number and its unit.
- Headings balance their lines, and `text-wrap: pretty` keeps a last word from standing alone.

## Layout

- **No boxes.** Things are held apart by space, a hairline above (`1px solid var(--border)`), or a 2px line in their own colour for numbers. If something needs a fill, it is `--surface`, without a border.
- **Two layouts.** `html.desk` is the big one: 900×540 or more, and wider than it is tall. `html:not(.desk)` is one scrolling column with the dust above it. `theme.js` sets the class before the first paint. With larger text it takes a larger window.
- **Home, big:** words stand at the sides (`.side-l`, `.side-r`, `.side-b`) and the shape has the middle. One section is on screen at a time. A year of commits runs along the bottom of every section but activity.
- **A page, big:** the dust on the left with the outline under it, the page on the right (`--page-w`), scrolling by itself.
- **On a phone all six sections are in the bar**, in a row of their own, so you don't have to swipe to find them. The row above it slides away while you scroll down and is back as soon as you turn round (`scrolls-on` in `desk.js`), and the dust gets the room that leaves.
- **A name says little on its own.** Beside each project stands what it is, in the few words of `PROJECTS` in `desk.js`; on a phone those are a list under the numbers. The commit graph is for the chosen row and for a list sorted by a number.
- **Very big screens** show everything larger: `--z` is 1.1 from 1800×940, 1.25 from 2200×1180 and 1.6 from 3000×1750. Anything that measures in window pixels goes through `Desk.zoom()`, and so does the sharpness of a canvas. Upright ones have a single column, so there it is the root text that grows, from 1600 px high.
- **Very wide ones** (over 11:5) keep the words near the middle: `--side` is what stays empty on each side. `--m`, the margin, has it in it; a panel or a button at the window's right edge adds it.
- **Short ones:** check 1366×768. `home.css` has a `max-height: 50em` block for it.
- **On paper** everything is black on white, all seven sections in a row, and charts keep their bars.

## Motion

- The dust is the transition. Words only fade and shift a few pixels, quickly, with `--ease-out`.
- Nothing bounces, and nothing moves for its own sake.
- What leaves goes at once or quickly, and nothing re-wraps while it moves.
- Whatever you can press dims while it is pressed (one rule in `style.css`).
- `prefers-reduced-motion`: the dust stands still and changes at once, and all transitions are off.

## A page

`project-template.html` has all of it. The bones:

```html
<body data-ws="projects">
  <header class="bar">…</header>
  <main class="win win-doc" id="main">
    <div class="win-head">…</div>
    <span class="win-progress"></span>
    <div class="win-scroll"><div class="doc"><article>…</article><footer class="doc-foot">…</footer></div></div>
  </main>
```

- The class names (`win`, `ws`) are older than this design. They mean "page" and "section".
- Three or more h2s get an outline beside the page.
- A page has to look the same opened beside the dust as opened directly. Beside the dust, `home.css` is still there. So its rules must start from `:where(main).home` or a class only the home page has.

## Parts

- **Terminal:** output lines are `.term-o` (`.dim`, `.err`), names you can click are `.term-link`.
- **Tools in the about section:** the results come from `#stack-map`. An entry is only there if the project's own page says it uses that tool.
- **The bar:** point at a section's name and the dust turns into what a click on it brings (`shapesIn` in `desk.js`), so with the click that only glides to its place. The wallpaper's name, the clock and the last push have a `data-shape` as well.
- **Search:** what is chosen shows in the dust beside the box, if there is room for it, and the words step back meanwhile (`html.choosing`). Closing it puts everything back.
- **Wallpaper picker:** its backdrop is see-through, so picking one recolours the site visibly behind it. Point at one and the dust is that picture; pick it and what was there comes back in its colours. The page hears `wallpaper-change`. `window.__wall` at the end of `theme.js` is what other scripts use.
- **Wallpapers page:** point at a tile and the dust is that picture, at "get colours" and its colours fall out of it into heaps, at one of its colours and the dots that gave it light up. Click a colour and it is copied and stays lit, in the dust as well. The accent can be a colour made to go with the picture, and a palette with too few hues is filled up: those say "not in the picture".
- **Notifications:** `Desk.notify({ app, title, body, timeout })`, top right, or over the dust where words on the home page reach that high.

## Rules of thumb

- Real words, real numbers, real pictures. No made-up ones to fill a space.
- Page-only styles go in that page's `<style>` in `<head>`; anything used twice belongs in `style.css`.
- Look at it in a bright wallpaper (sakura, light) and a grey one (dark-bright-mountains) before calling it done.
