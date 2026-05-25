# Use lightweight Alpine-based Nginx image
FROM nginx:alpine

# Remove default configuration and static files
RUN rm -rf /usr/share/nginx/html/* && rm /etc/nginx/conf.d/default.conf

# Copy application assets
COPY ./index.html /usr/share/nginx/html/index.html
COPY ./style.css /usr/share/nginx/html/style.css
COPY ./app.js /usr/share/nginx/html/app.js
COPY ./manifest.json /usr/share/nginx/html/manifest.json
COPY ./sw.js /usr/share/nginx/html/sw.js
COPY ./icons /usr/share/nginx/html/icons

# Copy Nginx server configuration
COPY ./nginx.conf /etc/nginx/conf.d/default.conf

# Expose port 80
EXPOSE 80

# Start Nginx
CMD ["nginx", "-g", "daemon off;"]
