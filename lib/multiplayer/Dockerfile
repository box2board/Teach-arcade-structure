FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY lib/multiplayer ./lib/multiplayer
COPY public/multiplayer ./public/multiplayer
COPY scripts/question-covers.mjs scripts/classroom-covers.sha256 ./scripts/
RUN node scripts/question-covers.mjs
COPY public/mini-games ./public/mini-games
COPY public/review-lab ./public/review-lab
COPY public/teacher/set-contract.js ./public/teacher/set-contract.js
COPY public/dev/snow-day-visuals ./public/dev/snow-day-visuals
COPY public/teach-arcade-visuals ./public/teach-arcade-visuals
COPY public/assets/vendor/three-0.162.0/three.module.js ./public/assets/vendor/three-0.162.0/three.module.js
COPY public/assets/images/homepage/snow-day-defenders-flat-768.webp ./public/assets/images/homepage/snow-day-defenders-flat-768.webp
COPY public/assets/images/teach-arcade-logo.png ./public/assets/images/teach-arcade-logo.png
COPY public/assets/images/review-lab/slime-slinger-pixel-768.webp ./public/assets/images/review-lab/slime-slinger-pixel-768.webp
RUN npm install --no-save --package-lock=false esbuild@0.25.12 && node lib/multiplayer/build-snow-bundle.mjs && npm prune --omit=dev
ENV NODE_ENV=production
# Railway mounts its volume after the build; grant the runtime user access at boot.
ENTRYPOINT ["sh","-ec","if [ -d /data ]; then chown node:node /data; fi; exec setpriv --reuid=node --regid=node --init-groups \"$@\"","--"]
CMD ["node", "lib/multiplayer/serve.js"]

