FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY lib/multiplayer ./lib/multiplayer
COPY public/multiplayer ./public/multiplayer
COPY public/mini-games ./public/mini-games
COPY public/review-lab ./public/review-lab
COPY public/teacher/set-contract.js ./public/teacher/set-contract.js
ENV NODE_ENV=production
# Railway mounts its volume after the build; grant the runtime user access at boot.
ENTRYPOINT ["sh","-ec","if [ -d /data ]; then chown node:node /data; fi; exec setpriv --reuid=node --regid=node --init-groups \"$@\"","--"]
CMD ["node", "lib/multiplayer/serve.js"]
