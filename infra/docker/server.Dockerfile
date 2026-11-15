FROM node:24.11.1-alpine3.22

WORKDIR /workspace
COPY package.json package-lock.json tsconfig.base.json ./
COPY apps/server/package.json apps/server/package.json
COPY apps/web/package.json apps/web/package.json
RUN npm ci
COPY apps/server apps/server
COPY apps/web apps/web

EXPOSE 3000
CMD ["npm", "run", "dev", "--workspace", "@tcc/server"]
