FROM node:24-alpine
WORKDIR /app
COPY server/package*.json server/
RUN cd server && npm ci --omit=dev --ignore-scripts --no-fund --no-audit
COPY server/hongAI.mjs server/workspace.mjs server/app.mjs server/rag.mjs server/team.mjs server/qwen.mjs server/
COPY desktop/production/*.ts desktop/production/zona.json desktop/production/questions.json desktop/production/
USER node
ENV HONG_RUNTIME=/run/hongscript
CMD ["node","server/app.mjs"]
