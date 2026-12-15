#!/bin/sh
# Runs once each time the site's container starts (nginx's image runs every
# executable *.sh in /docker-entrypoint.d/ first). It writes /server.json:
# a few facts about the machine, read from /proc, which /homeserver/ shows.
# There is no backend: this is one static file, written at start-up.
#
# nginx's entrypoint stops the container if a script here fails, so every
# step is allowed to fail quietly and the script always exits 0.
(
  out="${HTML_ROOT:-/usr/share/nginx/html}/server.json"
  now=$(date +%s)
  up=$(cut -d. -f1 /proc/uptime)
  boot=$((now - up))
  cores=$(grep -c '^processor' /proc/cpuinfo)
  mem=$(awk '/^MemTotal:/ { print $2 }' /proc/meminfo)
  cpu=$(awk -F': ' '/^model name/ { print $2; exit }' /proc/cpuinfo | tr -d '"\\' | tr -s ' ')
  built=$(cat /etc/site-built 2>/dev/null)
  printf '{"started":%s,"boot":%s,"cores":%s,"mem_kb":%s,"built":%s,"cpu":"%s"}\n' \
    "${now:-0}" "${boot:-0}" "${cores:-0}" "${mem:-0}" "${built:-0}" "$cpu" > "$out"
) >/dev/null 2>&1 || true
exit 0
