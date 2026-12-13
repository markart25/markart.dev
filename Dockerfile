FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY . /usr/share/nginx/html
# Remove repo-only files from the html root so they're not publicly served
RUN rm -f /usr/share/nginx/html/nginx.conf \
          /usr/share/nginx/html/project-template.html \
          /usr/share/nginx/html/.gitignore
