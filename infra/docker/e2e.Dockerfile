FROM mcr.microsoft.com/playwright:v1.65.1-noble

WORKDIR /workspace
COPY package.json package-lock.json tsconfig.base.json ./
COPY apps/server/package.json apps/server/package.json
COPY apps/web/package.json apps/web/package.json
RUN npm ci
COPY apps/server apps/server
COPY apps/web apps/web

CMD ["npm", "run", "e2e", "--workspace", "@tcc/web"]
