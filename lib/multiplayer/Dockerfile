FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY lib/multiplayer ./lib/multiplayer
COPY public/multiplayer ./public/multiplayer
COPY public/mini-games ./public/mini-games
COPY public/review-lab ./public/review-lab
CMD ["node", "lib/multiplayer/serve.js"]
