# ---- Build stage ----
FROM node:22-alpine AS build
WORKDIR /app

# Build-time variables for Vite
# ARG VITE_API_URL=http://localhost:5173/api2
ARG VITE_API_URL=https://dev-cms.matter.is/api
ENV VITE_API_URL=${VITE_API_URL}

# Install deps
COPY package*.json ./
RUN npm ci

# Build
COPY . .
RUN npm run build

# ---- Runtime stage (unprivileged NGINX) ----
FROM nginxinc/nginx-unprivileged:1.27-alpine

# Remove default site and add our config
RUN rm -f /etc/nginx/conf.d/default.conf
COPY nginx.conf /etc/nginx/conf.d/app.conf

# Static files
COPY --from=build /app/dist /usr/share/nginx/html

# Cloud Run default
ENV PORT=8080
EXPOSE 8080

# Be explicit: run nginx in foreground
CMD ["nginx", "-g", "daemon off;"]