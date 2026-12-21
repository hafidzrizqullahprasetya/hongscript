FROM node:24-alpine AS deps
WORKDIR /app/server
RUN npm install --global pnpm@12.21.0 --no-audit --no-fund
COPY server/package.json server/pnpm-lock.yaml ./
RUN pnpm install --prod --frozen-lockfile --ignore-scripts

FROM node:24-alpine
WORKDIR /app
COPY --from=deps /app/server/node_modules server/node_modules
COPY server/package.json server/
COPY server/qwenChat.mjs server/hongAI.mjs server/workspace.mjs server/app.mjs server/rag.mjs server/team.mjs server/qwen.mjs server/
COPY desktop/production/*.ts desktop/production/zona.json desktop/production/questions.json desktop/production/
USER node
ENV HONG_RUNTIME=/run/hongscript
CMD ["node","server/app.mjs"]
