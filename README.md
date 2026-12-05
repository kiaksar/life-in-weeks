# زندگی در هفته‌ها (Life in Weeks)

A local-first life calendar and agenda. Data is stored in this browser on this device.

## Run locally

Use Node.js 22, then install the locked dependencies and start the development server:

```sh
npm ci
npm run dev
```

`npm run build` creates the production build; `npm run preview` serves it locally. Run `npm run typecheck`, `npm run lint`, and `npm test` for checks. Browser tests use `npm run test:e2e`; install Chromium first with `npx playwright install chromium`. If using a shared browser cache, set `PLAYWRIGHT_BROWSERS_PATH` to the same directory for both installation and test runs.

## Data, printing, and reminders

Settings can export a JSON backup of all profiles and restore a validated backup after confirmation. Keep backups somewhere safe: browser storage can be cleared or lost. The life grid and month views offer print actions with A4 portrait and landscape layouts respectively. Use the browser print dialog to print or save a PDF.

Reminders are available while the application is open in a browser. Sound and browser notifications require separate user-initiated activation and depend on browser support and permissions.
