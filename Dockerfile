# syntax=docker/dockerfile:1
# Built on the host's own architecture; the output is plain JavaScript, so only the
# final stage needs to match the server (linux/amd64).
# Empty, unless the build is given a folder of packages already downloaded: --build-context npm=~/.npm
FROM scratch AS npm

FROM --platform=$BUILDPLATFORM node:26-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN --mount=type=bind,from=npm,target=/root/.npm,rw npm ci --prefer-offline --no-audit --no-fund
COPY . .
RUN npm run build
# Native image libraries for the build machine; the app doesn't use next/image.
RUN rm -rf .next/standalone/node_modules/@img .next/standalone/node_modules/sharp

FROM node:26-alpine
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
LABEL org.opencontainers.image.source=https://github.com/testing-archit/personal_portfolio_tracker
ARG BUILD=dev
ENV BUILD_SHA=$BUILD
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/assets ./assets
USER node
EXPOSE 3000
CMD ["node", "server.js"]
