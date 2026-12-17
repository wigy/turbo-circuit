# Serves the game as static files. Branches without index.html show a file
# listing, so their modules can still be opened in the browser.
# The unprivileged image runs nginx as an ordinary user from the start:
# QA Runner drops every capability, so stock nginx can't switch users.
FROM nginxinc/nginx-unprivileged:1.27-alpine
USER root
RUN rm -rf /usr/share/nginx/html/* && printf '%s\n' \
    'server {' \
    '  listen 8080;' \
    '  root /usr/share/nginx/html;' \
    '  location / {' \
    '    autoindex on;' \
    '    try_files $uri $uri/ =404;' \
    '  }' \
    '}' > /etc/nginx/conf.d/default.conf
COPY . /usr/share/nginx/html
USER 101
EXPOSE 8080
