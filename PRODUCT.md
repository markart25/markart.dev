# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Confirmed by Mark: friends, other developers (the Linux, ricing and open-source crowd) and possibly future employers. A visitor usually comes from a GitHub profile, a Discord link or a shared address, skims the home page, then opens one or two project or research pages.

## Product Purpose
markart.dev is the personal portfolio of Mark, a GCSE student in the UK who builds things with Linux, code and electronics. It records:

- what they have built (projects)
- what they have investigated (research write-ups)
- what they have contributed to other people's repos
- what they are doing now

It works if a visitor leaves knowing who Mark is, what they have built, and that it is real work.

## Positioning
The whole site is one canvas of dust that turns into each thing Mark has made as you move through it. It takes its colours from a wallpaper, the way Mark's own Hyprland and pywal desktop does. It should feel like an experience, not a website.

## Operating Context
Plain files, served by nginx from Mark's own home server. The GitHub numbers are refreshed once a day; only the activity feed comes straight from GitHub. README.md has the details.

## Capabilities and Constraints
- No framework, no bundler, no build step. Each page is a hand-written `index.html` in its own folder.
- Must keep working:
  - the dust, and the site without it
  - the wallpapers: a different one from day to day, their colours, the picker
  - the GitHub contribution graph, numbers and activity feed
  - pages that open beside the dust, previous and next links, keyboard shortcuts
  - copy buttons and reading time

## Brand Commitments
- Colours from the wallpaper must survive.
- The terminal and fastfetch flavour (Arch, Hyprland, kitty, neovim) must survive.
- The GitHub activity section must survive.
- Easter eggs (Konami, shortcuts, the clock that says when Mark is asleep) are optional and may be reworked.
- Voice: plain, slightly dry first person, lowercase is fine ("hi, i'm mark.").
- It must not read as a generic AI-made dark dev portfolio, or as loud, childish or gimmicky. Rich rather than minimal.

## Evidence on Hand
Project pages with screenshots (`projects/`), 15 wallpapers, an avatar, 88×31 badges, icons for the tools, and real GitHub data. Two pull requests merged into other people's repos: gurgeous/tennis #95 and unixporn-dots #62. No testimonials, employers or metrics: do not invent any.

## Product Principles
1. Show it, don't describe it: the dust draws what each project is.
2. Real work first: projects and research are the substance, decoration serves them.
3. Honest and specific: no inflated claims, no invented numbers.
4. No build step, so anyone can read the source.
