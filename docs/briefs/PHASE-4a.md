# Phase 4a — Project setup (builder: Sonnet, medium)

Read first: `/Users/souryagupta/Desktop/Portfolio/PLAN.md` Part 2 rules 0.1–0.12, sections 5, 5.1, 5.2 (skim), 6 and 7. You build only what this brief asks.

## Goal

Create `/Users/souryagupta/Desktop/Portfolio/site/`: an npm-workspaces monorepo with an empty but working React Router 8 framework-mode web app that prerenders `/` to static HTML, plus empty `api`, `shared` and `content` packages, with type check, lint, unit test and build all green.

## Layout

```
site/
  package.json            private, "workspaces": ["apps/*", "packages/*", "content"], engines node >=24.5
  .gitignore              node_modules, build, dist, .react-router, .env, *.log, coverage, test-results, mail-out
  .env.example            VITE_API_URL=http://localhost:5181 (more vars come in phase 7)
  .npmrc                  save-exact=true
  tsconfig.base.json      strict, noUncheckedIndexedAccess, moduleResolution bundler, target ES2023
  eslint.config.js        flat config, typescript-eslint (type-aware where cheap), react-hooks plugin for apps/web
  README.md               short: what it is, scripts, ports (web 5180, api 5181)
  apps/web/               React Router 8 framework mode
    react-router.config.ts   ssr: false, prerender: ["/"]   (work pages are added in phase 5)
    vite.config.ts           dev and preview server port 5180, strictPort
    app/root.tsx             Layout with <html lang="en" data-look="mint">, Meta/Links/Scripts/ScrollRestoration, ErrorBoundary
    app/routes.ts            index route only
    app/routes/home.tsx      placeholder: <main><h1>Sourya</h1></main>
    a unit test (Vitest) that renders the home route component to a string and finds "Sourya"
  apps/api/               "@portfolio/api": TypeScript only for now; src/index.ts exporting nothing important; one trivial Vitest test
  packages/shared/        "@portfolio/shared": src/index.ts placeholder; one trivial test
  content/                "@portfolio/content": src/index.ts exporting `export const site = { name: "Sourya" } as const`; web imports it in home.tsx
```

## Root scripts (must exist and pass)

- `npm run typecheck` — every workspace (`react-router typegen` before `tsc` in web)
- `npm run lint` — ESLint over the repo, zero errors and zero warnings
- `npm run test` — Vitest across workspaces, **single worker** (`--pool=forks --poolOptions.forks.singleFork` or the Vitest 5 equivalent; read the docs)
- `npm run build` — builds web; afterwards `apps/web/build/client/index.html` exists and contains the text `Sourya` (prerendered, not only a JS shell)
- `npm run ci` — typecheck, lint, test, build in order

## Versions (rule 0.6: read current docs; pin exact; never rc/beta/next/dev)

Check `npm view <pkg> version` and peer deps before installing. Expected (5 Dec): react/react-dom 19.3.x (must stay <19.4 for @react-three/fiber 9 later), react-router + @react-router/dev + @react-router/node 8.5.x, vite 8.x, typescript **6.0.x** (not 7; typescript-eslint needs <6.1), typescript-eslint 8.74.x, eslint (the major typescript-eslint supports), vitest 5.x, @types/node 24.x, @types/react 19.x. Do not install three, tailwind, gsap etc. yet (later phases).

Read the React Router 8 docs for framework mode, `ssr: false` + `prerender`, and the Vite plugin before writing config. Do not use `npx create-react-router` (it downloads a template); write the files by hand.

## Rules

- Work only inside `site/`. Do not touch anything else in `Portfolio/` or elsewhere.
- `git init -b main` inside `site/` if not already a repo. **Do not commit**; Fable commits after checking.
- 8 GB Mac: run one heavy command at a time; no dev server left running when you finish.
- No network request at runtime from the app. No secrets in files.
- If a version constraint conflicts, choose the newest stable set that satisfies all peers and say so in your report.

## Report back (short)

Installed versions (exact), any deviation from this brief and why, the output tail of `npm run ci`, and proof that `build/client/index.html` contains "Sourya" (grep line).
