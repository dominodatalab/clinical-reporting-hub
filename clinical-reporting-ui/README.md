# clinical-reporting-ui

Frontend for the Clinical Reporting Hub: a Vite + React 18 + TypeScript single-page app styled with Ant Design 5, with Zustand for state, TanStack Query for server state, and Highcharts for charts. Its production build is served as static assets by `clinical-reporting-service`.

See [../ARCHITECTURE.md](../ARCHITECTURE.md) for the app structure, data flow, and type layering.

## Develop / build

```bash
cd clinical-reporting-ui
npm install
npm run dev        # Vite dev server (HMR)
npm run build      # type-checks (tsc) then emits dist/ (served by the backend)
npm run typecheck  # tsc --noEmit
npm run lint       # eslint over src
```

## Tests

```bash
npm run test:unit        # Vitest (utils + store logic, jsdom)
npm run test:unit:watch  # watch mode

npx playwright install --with-deps chromium   # first time only
npm run test:e2e         # Playwright e2e (every /api/v1 call mocked)
npm run test:e2e:ui      # interactive
```
