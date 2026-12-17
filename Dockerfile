# Serves the game as static files. Branches without index.html show a file
# listing, so their modules can still be opened in the browser.
FROM nginx:1.27-alpine
RUN rm -rf /usr/share/nginx/html/*
RUN printf '%s\n' \
    'server {' \
    '  listen 8080;' \
    '  root /usr/share/nginx/html;' \
    '  location / {' \
    '    autoindex on;' \
    '    try_files $uri $uri/ =404;' \
    '  }' \
    '}' > /etc/nginx/conf.d/default.conf
COPY . /usr/share/nginx/html
EXPOSE 8080
