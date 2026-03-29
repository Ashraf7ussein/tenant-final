# Tenant Chat Monorepo

This workspace runs the full stack with one root command:

```sh
npm run dev
```

The root dev command starts:

- PostgreSQL in Docker on port 5433
- Redis in Docker on port 6379
- NestJS API plus Socket.IO on port 3000
- Next.js frontend on port 3001

## Prerequisites

- Docker Desktop
- Node.js 18+
- npm 11+

You do not need to run a separate local database or Redis instance.

## First Run

From the repository root:

```sh
npm run dev
```

The root dev script will:

- install workspace dependencies if they are missing
- start PostgreSQL and Redis containers
- wait for both services to be reachable
- generate the Prisma client and apply existing migrations
- launch the Nest API and Next frontend

When you stop the command, it also stops the Docker services it started.

## URLs

- Frontend: http://localhost:3001
- API: http://localhost:3000
- Postgres: localhost:5433
- Redis: localhost:6379

## Useful Commands

```sh
npm run dev
npm run dev:down
npm run dev:clean
```

- `npm run dev` starts or rebuilds the full development stack.
- `npm run dev:down` stops the Docker infrastructure services.
- `npm run dev:clean` stops the stack and removes the Postgres volume.

## Notes

- The API process serves both REST and Socket.IO traffic on port 3000.
- Frontend and backend changes reload while the root dev command is running.
- Database data lives in the Docker volume named `postgres_data` until you run `npm run dev:clean`.
