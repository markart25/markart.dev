FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY docker/walls.conf /etc/nginx/conf.d/walls.conf
COPY . /usr/share/nginx/html
# At start-up, write /server.json (machine facts for /homeserver/); see the script
COPY docker/40-server-json.sh /docker-entrypoint.d/40-server-json.sh
RUN chmod +x /docker-entrypoint.d/40-server-json.sh && date +%s > /etc/site-built
# Remove repo-only files from the html root so they're not publicly served
RUN rm -f /usr/share/nginx/html/nginx.conf \
          /usr/share/nginx/html/project-template.html \
          /usr/share/nginx/html/.gitignore \
    && rm -rf /usr/share/nginx/html/docker
