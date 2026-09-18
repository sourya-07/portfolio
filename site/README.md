# Portfolio site

npm-workspaces monorepo: `apps/web` (React Router 8, framework mode, prerendered static site), `apps/api` (Express API and email worker; see `apps/api/README.md`), `packages/shared`, `content`.

Scripts (from this folder): `npm run typecheck`, `lint`, `test`, `build`, `ci`.

Ports: web 5180, api 5181. Copy `.env.example` to `.env` for local settings.
