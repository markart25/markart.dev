#!/usr/bin/env bash
# tools/site/smoke.sh — check a running copy of the site before it is published.
#
#   tools/site/smoke.sh http://127.0.0.1:8080
#
# The GitHub Action builds the image, starts it, and runs this against it.
# If any check fails the image is not pushed, so the home server keeps
# pulling the last good one. Each check is one request: the status code,
# and where it matters the content type, a header or a word in the body.

set -u
BASE="${1:?usage: smoke.sh <base url>}"
BROWSER="Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0"
fails=0
warns=0
fail() { echo "FAIL  $1"; fails=$((fails + 1)); }

# check <label> <user agent> <path> <want status> [<want content-type prefix>] [<word the body must contain>]
# With SOFT=1 in front it warns and doesn't fail
check() {
  local label="$1" agent="$2" path="$3" want="$4" type="${5:-}" word="${6:-}"
  local body; body="$(mktemp)"
  local got; got="$(curl -s -o "$body" -w '%{http_code} %{content_type}' -A "$agent" "$BASE$path")"
  local code="${got%% *}" ctype="${got#* }" why=""
  [ "$code" = "$want" ] || why="status $code, wanted $want"
  if [ -z "$why" ] && [ -n "$type" ] && [[ "$ctype" != "$type"* ]]; then why="content type '$ctype', wanted $type"; fi
  if [ -z "$why" ] && [ -n "$word" ] && ! grep -q -- "$word" "$body"; then why="body does not contain '$word'"; fi
  rm -f "$body"
  if [ -z "$why" ]; then echo "ok    $label ($path)"
  elif [ -n "${SOFT:-}" ]; then echo "warn  $label ($path): $why"; warns=$((warns + 1))
  else fail "$label ($path): $why"; fi
}

# check_header <label> <path> <header name> <text its value must contain> [<extra curl args>...]
check_header() {
  local label="$1" path="$2" name="$3" want="$4"; shift 4
  local value; value="$(curl -s -o /dev/null -D - -A "$BROWSER" "$@" "$BASE$path" | tr -d '\r' | grep -i "^$name:" | head -1)"
  if [[ "${value,,}" == *"${want,,}"* ]]; then echo "ok    $label ($path)"; else fail "$label ($path): '$name' is '${value:-missing}', wanted '$want'"; fi
}

# browsers get the HTML site
check "home page"            "$BROWSER" /                 200 text/html "<title>"
check "project page"         "$BROWSER" /mste/            200 text/html "mste"
check "stylesheet"           "$BROWSER" /style.css        200 text/css
check "stats data"           "$BROWSER" /stats.json       200 application/json
check "contribution data"    "$BROWSER" /contributions.json 200 application/json '"date"'
check "search index"         "$BROWSER" /search.json      200 application/json
check "wallpaper thumbnail"  "$BROWSER" /wallpapers/thumbs/bluelake.webp 200 image/webp
check "wallpaper copy"       "$BROWSER" /wallpapers/screen/bluelake.webp 200 image/webp
check "the eye's WebAssembly" "$BROWSER" /glare/glare.wasm  200
# Browsers only start a WebAssembly file while it downloads if it arrives with this
# type. With any other the eye still loads (glare.js falls back), so this only warns.
SOFT=1 check "WebAssembly type" "$BROWSER" /glare/glare.wasm 200 application/wasm
check "missing page"         "$BROWSER" /no-such-page     404 text/html "drifted off"
check "folder without a page" "$BROWSER" /fonts/          404 text/html "drifted off"
# written by the container when it starts (docker/40-server-json.sh). The
# home server page hides its status box without it, so this only warns.
SOFT=1 check "server facts"  "$BROWSER" /server.json      200 application/json "{"
# command-line clients get plain text
check "curl, home"           "curl/8.11.0" /              200 text/plain
check "curl, a page"         "curl/8.11.0" /mste          200 text/plain "mste"
check "curl, nested page"    "Wget/1.25.0" /research/nbody 200 text/plain
check "curl, start page"     "curl/8.11.0" /start/        200 text/plain "start page"
check "curl, a real file"    "curl/8.11.0" /stats.json    200 application/json
check "curl, missing page"   "curl/8.11.0" /no-such-page  404 text/plain "cd: no such file or directory: /no-such-page"
# repo-only and hidden files are not served
check "nginx.conf hidden"    "$BROWSER" /nginx.conf       404
check "template hidden"      "$BROWSER" /project-template.html 404
check "dotfiles hidden"      "$BROWSER" /.gitignore       404
check "docker dir hidden"    "$BROWSER" /docker/40-server-json.sh 404
check "tools hidden"         "$BROWSER" /tools/site/smoke.sh 404
# link previews: the wallpaper in the link, or a random one for the day
check "preview from the link" "$BROWSER" "/now/?wall=sakura" 200 text/html 'content="https://markart.dev/og/sakura/now.jpg"'
check "shared link in og:url" "$BROWSER" "/now/?wall=sakura" 200 text/html 'og:url" content="https://markart.dev/now/?wall=sakura"'
check "wallpaper for theme.js" "$BROWSER" "/?wall=sakura"  200 text/html '<html lang="en" data-wall="sakura">'
check "Discord's edge colour" "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)" "/now/?wall=sakura" 200 text/html '<meta name="theme-color" content="#a0f8dc">'
check "random preview"       "$BROWSER" /now/             200 text/html 'content="https://markart.dev/og/[a-z-][a-z-]*/now.jpg"'
check "part of a name"       "$BROWSER" "/now/?wall=totoro" 200 text/html 'content="https://markart.dev/og/my-neighbor-totoro-sunflowers/now.jpg"'
check "name with _ and .png" "$BROWSER" "/now/?wall=Beach_landscape.png" 200 text/html 'content="https://markart.dev/og/beach-landscape/now.jpg"'
check "name with spaces"     "$BROWSER" "/now/?wall=my%20neighbor" 200 text/html 'content="https://markart.dev/og/my-neighbor-totoro-sunflowers/now.jpg"'
check "unknown wallpaper"    "$BROWSER" "/now/?wall=nope404" 200 text/html 'content="https://markart.dev/og/[a-z-][a-z-]*/now.jpg"'
check "section preview"    "$BROWSER" "/?wall=sakura&ws=projects" 200 text/html 'og:image" content="https://markart.dev/og/sakura/home-projects.jpg"'
check "section, the other way round" "$BROWSER" "/?ws=research&wall=totoro" 200 text/html 'og:image" content="https://markart.dev/og/my-neighbor-totoro-sunflowers/home-research.jpg"'
check "activity picture has its day" "$BROWSER" "/?wall=sakura&ws=activity" 200 text/html 'og:image" content="https://markart.dev/og/sakura/home-activity.jpg?v=20[0-9-]*"'
check "section in og:url"  "$BROWSER" "/?wall=sakura&ws=projects" 200 text/html 'og:url" content="https://markart.dev/?wall=sakura&amp;ws=projects"'
check "section title"      "$BROWSER" "/?ws=projects"    200 text/html 'og:title" content="Things I’ve built · markart.dev"'
check "section text"       "$BROWSER" "/?ws=contact"     200 text/html 'twitter:description" content="Say hi by email'
check "unknown section"    "$BROWSER" "/?wall=sakura&ws=nope" 200 text/html 'og:image" content="https://markart.dev/og/sakura/home.jpg"'
check "home preview"         "$BROWSER" "/?wall=sakura"    200 text/html 'og:title" content="Mark · markart.dev"'
check "ws on another page"   "$BROWSER" "/now/?wall=sakura&ws=projects" 200 text/html 'og:url" content="https://markart.dev/now/?wall=sakura"'
check "section image"      "$BROWSER" /og/sakura/home-projects.jpg 200 image/jpeg
check "preview image"        "$BROWSER" /og/sakura/now.jpg 200 image/jpeg
check "preview not made yet" "$BROWSER" /og/no-such-wall/now.jpg 200 image/jpeg
check "missing preview"      "$BROWSER" /og/sakura/no-such-page.jpg 404
# headers
check_header "html not cached"        /                 Cache-Control no-cache
check_header "versioned asset cached" "/style.css?v=1"  Cache-Control max-age=604800
check_header "plain asset revalidates" /style.css       Cache-Control no-cache
check_header "model revalidates"       /research/shannon-entropy/model.bin Cache-Control no-cache
check_header "numbers revalidate"      /stats.json      Cache-Control no-cache
check_header "font used while checked"  /fonts/onest-latin.woff2 Cache-Control stale-while-revalidate
# nginx sends a folder asked for without its slash on to the one with it
check_header "added slash keeps https"  /mste           Location "location: /mste/"
check_header "text is compressed"     /style.css        Content-Encoding gzip -H "Accept-Encoding: gzip"
check_header "compressed behind a proxy" /stats.json    Content-Encoding gzip -H "Accept-Encoding: gzip" -H "Via: 1.1 test"
# one of each kind of file: a location in nginx.conf can lose the headers from above it
for path in / /style.css /stats.json /txt/index.txt /og/sakura/now.jpg /fonts/onest-latin.woff2 /research/shannon-entropy/model.bin /no-such-page; do
  check_header "type not guessed"      "$path"          X-Content-Type-Options nosniff
  check_header "referrer"              "$path"          Referrer-Policy strict-origin-when-cross-origin
  check_header "content policy"        "$path"          Content-Security-Policy "default-src 'self'"
done

# Every page in the sitemap, for a browser and for curl, and every file those
# pages load: if a build stopped half-way, some are missing
all="$(mktemp)"
pages="$(curl -s "$BASE/sitemap.xml" | grep -o '<loc>https://markart.dev[^<]*' | sed 's/.*markart\.dev//')"
for page in $pages; do
  curl -sf -A "$BROWSER" "$BASE$page" >> "$all" || fail "page in the sitemap ($page)"
  curl -sf -A "curl/8.11.0" -o /dev/null "$BASE$page" || fail "the same page for curl ($page)"
done
curl -s -A "$BROWSER" "$BASE/start/" "$BASE/no-such-page" >> "$all" # not in the sitemap
inline="$(perl -MDigest::SHA=sha256_base64 -0777 -ne 'print sha256_base64($1), "=\n" while /<script(?![^>]*(?: src=| type="application))[^>]*>(.*?)<\/script>/gs' "$all" | sort -u)"
files="$(grep -oE '(src|href)="/[^"?]+\.[a-z0-9]+["?]' "$all" | sed -E 's/^[a-z]+="//; s/["?]$//' | sort -u)"
for file in $files; do
  # scripts are kept, to read below
  if [[ "$file" == *.js ]]; then curl -sf "$BASE$file" >> "$all"; else curl -sf -o /dev/null "$BASE$file"; fi || fail "file the pages load ($file)"
done
echo "      looked at $(wc -w <<< "$pages") pages and $(wc -w <<< "$files") files"
[ -n "$pages" ] && [ -n "$files" ] || fail "nothing in the sitemap, or no files in its pages"
# data that is cut short would leave the pages that read it empty
for data in stats contributions search updated solutions/index; do
  curl -s "$BASE/$data.json" | jq -e 'length > 0' > /dev/null || fail "readable data (/$data.json)"
done
# An address the pages load from that the content policy doesn't name works
# locally and is blocked on the real site
policy="$(curl -s -o /dev/null -D - "$BASE/" | grep -i '^content-security-policy:')"
for host in $(grep -oE '(fetch\(.|src=")https?://[a-z0-9.-]+' "$all" | grep -oE 'https?://.*' | sort -u); do
  [[ "$policy" == *" $host"* ]] || fail "the content policy in nginx.conf doesn't allow $host"
done
# So does a script written in a page if its hash isn't in docker/walls.conf, and any onclick=""
for hash in $inline; do
  [[ "$policy" == *"'sha256-$hash'"* ]] || fail "a script in a page has no hash in docker/walls.conf: run tools/site/build.mjs ($hash)"
done
handler="$(grep -oE '<[a-z][^<>]* on(click|load|error|input|change|submit|toggle|focus|blur|key[a-z]+|mouse[a-z]+|pointer[a-z]+)="' "$all" | head -1)"
[ -z "$handler" ] || fail "the content policy blocks this, use addEventListener: $handler"
rm -f "$all"

echo
if [ "$fails" -gt 0 ]; then echo "$fails check(s) failed, $warns warning(s)"; exit 1; fi
echo "all checks passed, $warns warning(s)"
