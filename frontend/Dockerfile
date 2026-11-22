FROM node:20-alpine AS builder

WORKDIR /app

# Poisoned/flaky-network workaround: npm ci inside the build keeps dying on large
# tarballs (ECONNRESET at 40-110s). The host's node_modules is kept lockfile-synced
# (npm ci on the host works) — it is bind-mounted at ./node_modules by compose and
# copied into the image instead of downloading.
# shortcut: requires `npm ci --prefix frontend` on the host before `docker compose build`
COPY package.json package-lock.json next-env.d.ts tsconfig.json tailwind.config.ts postcss.config.js next.config.mjs vitest.config.mts ./
COPY src ./src
COPY public ./public
# Host node_modules was installed on Windows: .bin shims hardcode node.exe, and
# platform-optional deps are win32. Regenerate POSIX shims, drop win32 SWC/sharp
# variants, and unpack the linux-x64-musl SWC (single ~33MB tarball, retried via wget).
COPY fix-bins.cjs fetch-swc.sh ./
COPY --from=host-node-modules / ./node_modules
RUN node /app/fix-bins.cjs && \
    rm -rf node_modules/@next/swc-win32-x64-msvc node_modules/@img/sharp-win32-x64 && \
    sh /app/fetch-swc.sh

# Next inlines NEXT_PUBLIC_* at build time — runtime env cannot change it (see compose build.args)
ARG NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
RUN npm run build

FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

COPY --from=builder /app/package.json /app/package-lock.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public

EXPOSE 3000

CMD ["npm", "run", "start"]
