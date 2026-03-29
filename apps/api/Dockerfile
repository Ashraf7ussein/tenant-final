FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json turbo.json ./
COPY apps/api/package.json ./apps/api/package.json
COPY apps/web/package.json ./apps/web/package.json
COPY packages/ui/package.json ./packages/ui/package.json
COPY packages/eslint-config/package.json ./packages/eslint-config/package.json
COPY packages/typescript-config/package.json ./packages/typescript-config/package.json

RUN npm ci

COPY apps/api ./apps/api
COPY packages ./packages

WORKDIR /app/apps/api

RUN npx prisma generate

EXPOSE 3000

CMD ["npm", "run", "dev"]