# Standard build: npm ci + next build inside the container. The host-prebuilt
# node_modules/.next workaround (host-node-modules context) was for a poisoned
# local Windows network; CI/VPS builds use this path directly.
# shortcut: build arg NEXT_PUBLIC_API_URL must be passed (Next inlines it at build time)
FROM node:20-alpine AS runner

WORKDIR /app

# Compose passes NEXT_PUBLIC_API_URL (see docker-compose.yml build.args);
# without this ARG declaration the value never reaches the build.
ARG NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

# devDependencies (tailwind, typescript, ...) are needed for the build —
# npm ci must run before NODE_ENV=production, or with --include=dev
COPY package.json package-lock.json next.config.mjs ./
RUN npm ci --include=dev

ENV NODE_ENV=production

COPY . .
RUN npm run build

EXPOSE 3000

CMD ["npm", "run", "start"]
