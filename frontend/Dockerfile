FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

# Poisoned/flaky-network workaround: npm ci inside the build keeps dying on large
# tarballs (ECONNRESET at 40-110s) and next/font tries to download from fonts.googleapis.com
# during build. The host builds the static pages (npm run build on host) and supplies
# node_modules and .next directly into the image.
# shortcut: requires `npm ci --prefix frontend && npm run build --prefix frontend` on the host before `docker compose build`
COPY package.json package-lock.json next.config.mjs ./
COPY --from=host-node-modules / ./node_modules
COPY fix-bins.cjs ./
RUN node /app/fix-bins.cjs
COPY .next ./.next
COPY public ./public

EXPOSE 3000

CMD ["npm", "run", "start"]
