# Single image: installs deps (compiling native modules), builds the web bundle,
# and runs the Express server which serves both the API and the static bundle.
#
# node:20-bookworm (the full, non-slim image) already ships python3, make and g++
# (it is buildpack-deps based), so native modules (better-sqlite3, sharp) compile
# during `npm install` with no extra apt packages. Dependencies are baked into the
# image at build time, so the container runs offline.
FROM node:20-bookworm

WORKDIR /app

# Install workspace dependencies first (better layer caching).
COPY package.json ./
COPY server/package.json server/package.json
COPY web/package.json web/package.json
RUN npm install

# Copy sources and build.
COPY . .
RUN npm run build

ENV HOST=0.0.0.0
ENV PORT=5000
EXPOSE 5000

CMD ["npm", "run", "start"]
