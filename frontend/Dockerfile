# Standard build: npm ci + next build inside the container. The host-prebuilt
# node_modules/.next workaround (host-node-modules context) was for a poisoned
# local Windows network; CI/VPS builds use this path directly.
# shortcut: build arg NEXT_PUBLIC_API_URL must be passed (Next inlines it at build time)
FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

COPY package.json package-lock.json next.config.mjs fix-bins.cjs ./
RUN npm ci

COPY . .
RUN npm run build

EXPOSE 3000

CMD ["npm", "run", "start"]
