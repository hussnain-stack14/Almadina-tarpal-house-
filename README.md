# Almadina Tarpal House

## Quick local preview

For the local API and demo MongoDB alone, run `npm run dev` inside `backend`. Check http://127.0.0.1:4000/api/v1/public/products. This mode generates its own temporary JWT secret and does not require .env. Use `npm start` for a separately configured database with backend/.env.

After installing dependencies in both application directories, run `npm.cmd run dev` from the project root and open http://localhost:3000. Keep the terminal open. The launcher reuses a running frontend or API on the default ports. With no API running it starts a loopback-only development API and MongoDB replica set, separate from the configured backend environment. The first run needs a MongoDB binary download if backend/mongod7.exe is absent.

The demo database persists in backend/.local-db. It includes three sample products when empty, with illustrative PKR prices, no opening stock and ordering disabled. Sessions expire when the preview restarts. Use the separate setup below for your own database and administrator. See [UI changes](docs/UI_REPORT.md) for workflow changes and verification.

Development work in progress. See [progress](docs/PROGRESS.md) and [requirements](docs/REQUIREMENTS.md).

## Local development

Use Node 24 and a dedicated MongoDB replica set. Run npm ci separately inside backend and frontend. Copy each .env.example to .env in its directory. Set MONGODB_URI, a random JWT_SECRET (at least 32 characters), ADMIN_EMAIL and ADMIN_PASSWORD (12 or more characters, maximum 72 UTF-8 bytes). Generate a secret locally with node -p "crypto.randomBytes(48).toString('hex')". Keep all secrets private.

In backend run npm run seed once against the development database. Clear the bootstrap credentials from .env afterwards. Start with npm start. In frontend run npm run dev and open http://localhost:3000. If port 3000 is busy, run npm run dev -- -p 3391 and set ORIGIN to http://localhost:3391 before starting the backend.

## Validation

Run npm run lint in each directory. Run npm test in backend. Tests use a temporary single-node replica set. To use a local MongoDB executable set MONGOMS_SYSTEM_BINARY to its absolute path and MONGOMS_VERSION to its version. Otherwise the first test run downloads a server archive.

In frontend run npm run build, npm run build:qa then npx playwright test with Chrome installed and port 3391 free.

## Deployment prerequisites

Do not use this development build for live records. Before release, complete the outstanding checklist, provision separate encrypted database storage and backups, verify restore procedures, configure the private Express endpoint via API_ORIGIN before building Next, and set NODE_ENV=production with a matching HTTPS ORIGIN. Expose only Next through the TLS proxy. Run npm start in each service with its own environment. Never run the development seed in production.

## Test setup details

Playwright uses ports 4391 and 3391 and a separate .next-qa build. Its API process uses a temporary replica set and a randomly generated test password. Use npm run build:qa before running Playwright. On this Windows workspace an ignored backend/mongod7.exe was used for tests. In backend PowerShell set $env:MONGOMS_SYSTEM_BINARY=(Resolve-Path ./mongod7.exe).Path and $env:MONGOMS_VERSION="7.0.14" before npm test if the executable exists. Use a maintained MongoDB version for any deployment.

See [implementation report](docs/IMPLEMENTATION_REPORT.md), [API inventory](docs/openapi.json) and [accounting rules](docs/ACCOUNTING_RULES.md).
