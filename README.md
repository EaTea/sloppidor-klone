# sloppidor-klone: Ossuary Run

A small corridor shooter for the browser, played on desktop or phone. See
[PLAN.md](PLAN.md) for what is being built. So far this is only the skeleton: a
title over an empty corridor, with no gameplay yet.

## Prerequisites

- [Node.js](https://nodejs.org/) 22.12 or newer (22.x, 24.x, or 26 and later),
  which includes npm.

## Install

```sh
npm ci
```

## Run

```sh
npm run dev
```

Then open the address it prints.

## Build

```sh
npm run build
```

Type-checks the code and writes the static site to `dist/`. To try the built
site:

```sh
npm run preview
```

To only type-check:

```sh
npm run typecheck
```

## Unit tests

```sh
npm test
```

## End-to-end tests

These use Playwright with Chromium. If you do not have that browser yet, install
it once:

```sh
npx playwright install chromium
```

Then:

```sh
npm run test:e2e
```

This builds the site, serves it on port 4173 and runs the tests as a desktop and
as a phone. The port must be free: stop any `npm run preview` first.

## Publishing

Merging to `main` publishes the game to
<https://eatea.github.io/sloppidor-klone/>, once the unit and end-to-end tests
pass. Pull requests run the same tests but publish nothing. The workflow is
[`.github/workflows/ci-and-publish.yml`](.github/workflows/ci-and-publish.yml).

The repository owner must do this once: set **Settings > Pages > Source** to
**GitHub Actions**. Until then the publishing step fails.

## Layout

```
index.html       the page
src/main.ts      entry point
src/rules/       game rules: no DOM access, so they run in unit tests
src/drawing/     canvas drawing
tests/unit/      Vitest
tests/e2e/       Playwright, against the built site
```
