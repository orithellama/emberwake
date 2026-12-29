# Build the release with npm run package:online before deploying.
FROM node:24-bookworm-slim
WORKDIR /app
ADD release/Emberwake-World1.tar.gz ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force
USER node
EXPOSE 4360
CMD ["node", "server.js", "--online", "--dist"]
