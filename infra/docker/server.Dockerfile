FROM node:20-alpine AS base
WORKDIR /app

COPY package.json ./
COPY apps/server/package.json ./apps/server/package.json
COPY packages/shared/package.json ./packages/shared/package.json

RUN npm install

COPY . .

WORKDIR /app/apps/server
RUN npm run build

EXPOSE 3001
CMD ["node", "dist/main.js"]
