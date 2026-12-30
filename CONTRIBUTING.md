# Contributing to TomaNote

First of all, thanks for taking the time to contribute! This is a community-driven, open source project and any help is welcome — bug reports, feature proposals, or code improvements.

Please follow the guidelines below to keep the project organized and running smoothly.

---

## Project overview

- **Language / framework**: Astro (SSG) + Tailwind CSS + SCSS, TypeScript checked, JavaScript runtime modules.
- **Runtime**: Node.js >= 22.12.0.
- **Branches**: `master` is the default branch; `dev` is the integration branch. Never work directly on either of them.
- **i18n**: English (US) and Spanish (CO). All user-facing strings must go through the locale files.

---

## Getting started

1. **Fork** the repository.
2. **Clone** your fork locally:

   ```bash
   git clone https://github.com/Tomanote/TomaNote.git
   cd TomaNote
   ```

3. Add the original repository as an upstream remote (to stay in sync):

   ```bash
   git remote add upstream https://github.com/Tomanote/TomaNote.git
   ```

4. **Create a branch** for your work. Use a descriptive name with the matching prefix:

   ```bash
   git checkout -b feature/your-feature-name
   git checkout -b fix/your-bugfix-name
   git checkout -b hotfix/your-hotfix-name   # urgent production fix
   ```

5. **Install dependencies** with the exact lockfile versions:

   ```bash
   npm ci
   ```

---

## Development scripts

| Command                  | Description                                                          |
| ------------------------ | -------------------------------------------------------------------- |
| `npm run dev`            | Starts the Astro dev server (syncs roadmap first)                    |
| `npm run test`           | Runs unit tests with Vitest in watch mode                            |
| `npm run test:run`       | Runs all unit tests once (run this before pushing)                   |
| `npm run build`          | Production build (syncs roadmap + generates changelog)               |
| `npm run preview`        | Serves the production build locally                                  |
| `npm run test:e2e`       | Runs Playwright E2E tests against the dev server                     |
| `npm run test:e2e:fast`  | Runs Playwright E2E tests with 4 workers and line reporter           |
| `npm run test:smoke`     | Runs the production smoke test (set `E2E_BASE_URL` to the live site) |
| `npm run changelog`      | Regenerates `CHANGELOG.md` from `roadmap-data.json`                  |
| `npm run sync:roadmap`   | Syncs roadmap translations into the locale files                     |
| `npm run security:check` | Audits dependencies for high/critical vulnerabilities                |
| `npx astro check`        | Type-checks the Astro project                                        |

### E2E against the production build

E2E tests must be able to run against the compiled app, not only the dev server:

```bash
npm run build
npm run preview -- --host 127.0.0.1 --port 4322
E2E_BASE_URL=http://127.0.0.1:4322 npx playwright test e2e/editor.spec.js e2e/persistence.spec.js e2e/critical-user-journeys.spec.js
```

When `E2E_BASE_URL` is set, `playwright.config.js` does not start `astro dev`; the suite targets the preview server.

---

## Quality gates (mandatory)

A change is **not validated just because it compiles or passes unit tests**. It must also demonstrate that the critical flows work in a real browser on the production build.

### 1. Required checks for every PR

Every PR to `dev` or `master` must pass:

- `npx astro check` — type check.
- `npm run test:run` — unit tests.
- `npm run build` — production build.
- Playwright E2E — at minimum `e2e/editor.spec.js` and `e2e/persistence.spec.js` against `astro build` + `astro preview`.
- Security audit — dependency audit (`security.yml`; informational today, should become blocking).
- Clean install — CI installs with `npm ci --legacy-peer-deps` from the lockfile.

### 2. Critical User Journeys (CJU)

The **Critical User Journeys** suite (`e2e/critical-user-journeys.spec.js`) runs in CI on the production build and covers real behavior end to end:

- Create, open, edit and delete notes.
- Save and recover content.
- Switch between tabs.
- Pin and unpin notes.
- Reload and verify persistence.
- Verify that Milkdown mounts and accepts typing (and that the bundle throws no page errors).

Import/export is not implemented yet (roadmap: Pending). Add it to the CJU suite when the feature ships.

A green build or unit run never replaces a real-browser check of these flows.

### 3. Dependency updates

- Dependabot **never** auto-merges. Every update needs the full check suite and human approval.
- Treat grouped updates (`npm_and_yarn`) as high risk.
- `.github/dependabot.yml` keeps `@milkdown/*` in its own `milkdown` group and excludes it from the general `npm_and_yarn` group. Coupled editor packages are reviewed together as one risky unit and require the production E2E run.
- TypeScript major updates are ignored for now: `astro check` (Astro 7.5.x, `@astrojs/check` 0.9.12) does not support TypeScript 7 and exits with an error. Re-enable them once Astro supports TypeScript 7.
- Do not merge a dependency PR with pending or failing checks.

### 4. GitHub repository protection

Configure these settings in the repository (not in code):

- Protect `master` (and `dev`): require a PR and manual approval.
- Require all mandatory checks (`build-and-test`, `e2e`) to be green.
- Disallow merging with pending or failing checks.
- Disable auto-merge for Dependabot PRs.

### 5. Post-deploy smoke tests

After each successful deployment, `.github/workflows/smoke.yml` runs `e2e/smoke.spec.js` against `https://tomanote.app` (also available via `workflow_dispatch` and locally with `E2E_BASE_URL=https://tomanote.app npm run test:smoke`). It checks that the page loads, Milkdown mounts, a note can be written, saved to localStorage, and recovered after reload, with no page errors. It retries 3 times with a 30 s pause. Remember that the site is behind Cloudflare caching: purge the cache after a deploy before judging a smoke failure.

---

## Git workflow (strict)

1. **Never push directly to `master`.** All contributions must go through a **Pull Request**.
2. Feature branches are merged into **`dev`** first via PR. The owner reviews and merges `dev` → `master` manually.
3. `master` has branch protection: a PR is required and the required status checks (`build-and-test` and, once enabled in branch protection, `e2e`) must pass before merging.
4. **Keep commits self-contained and independently revertable.** Each commit must be **revertible in isolation** without affecting other features integrated in the same branch/milestone. Each commit is one logical change that leaves the project in a working state. Do not mix changes from different features in a single commit; if a change depends on an earlier one, it must degrade gracefully (fallback) and not break anything when reverted.

### Conventional commits

Use [Conventional Commits](https://www.conventionalcommits.org/) — `type(scope): description` in English:

- `feat(scope): add ...`
- `fix(scope): correct ...`
- `refactor(scope): restructure ...`
- `docs(scope): update ...`
- `test(scope): cover ...`
- `chore(scope): ...`

Examples: `fix(editor): apply saved font-size to new tabs`, `docs(roadmap): add v0.5.1 entries`.

### Code quality (required before opening a PR)

All of the following must pass locally:

- `npm run test:run` — the full test suite.
- `npm run build` — the production build must assemble correctly.
- `npx astro check` — no TypeScript errors.
- E2E against the production preview — `e2e/editor.spec.js`, `e2e/persistence.spec.js` and `e2e/critical-user-journeys.spec.js` with `E2E_BASE_URL` (see above).

If any of these fail, fix them before opening the PR.

---

## CI / CD

GitHub Actions runs several automated checks:

- **`build-and-test`** (`.github/workflows/ci.yml`): runs `astro check`, the unit tests, and the production build on every PR to `master`/`dev` and on pushes to `master`.
- **`e2e`** (`.github/workflows/ci.yml`): installs Chromium, builds the production bundle, serves it with `astro preview` on port 4322, and runs `e2e/editor.spec.js`, `e2e/persistence.spec.js` and `e2e/critical-user-journeys.spec.js` with `E2E_BASE_URL` against that build. Uploads `test-results` when it fails.
- **Security audit** (`.github/workflows/security.yml`): runs `npm audit` and an outdated-dependency report on every PR and push. It is **informational only** today and does not block merges (the current audit reports high advisories in transitive packages; making it blocking needs a separate remediation pass).
- **Deploy** (`.github/workflows/deploy.yml`): builds and publishes to GitHub Pages on every push to `master`.
- **Production smoke** (`.github/workflows/smoke.yml`): runs `e2e/smoke.spec.js` against `https://tomanote.app` after a successful deploy (and on manual dispatch).

**Required checks**: `build-and-test` and `e2e` must be green before any merge. Configure both as required status checks in GitHub branch protection.

**Deploy note**: the site is served from the `gh-pages` branch via GitHub Pages behind Cloudflare. A `.nojekyll` file must always be present in `dist/` — without it, Jekyll ignores the `_astro/` folder and the site renders blank. The deploy script uses `gh-pages -d dist -t` (the `-t` flag publishes dotfiles). After a deploy, purge the Cloudflare cache for `tomanote.app` so users receive the new HTML immediately (the browser cache TTL is 4 hours).

---

## Code conventions

- **Feature-based structure**: components live in `src/features/[name]/` as self-contained modules (Astro component, SCSS styles, JS logic, tests). See the existing features before creating a new one.
- **Class-based JS modules** with an `init()` pattern (`TabManager`, `ContextMenu`, etc.).
- **i18n**: never hardcode user-facing strings. Use the client i18n core in JS modules and the typed server i18n in `.astro` files. Both `en.json` and `es.json` must stay in sync.
- **Roadmap**: `src/features/roadmap/roadmap-data.json` is the single source of truth. `npm run sync:roadmap` and `npm run changelog` only read from it — do not edit the generated locale keys or `CHANGELOG.md` by hand.
- **Logging**: use the `devLogger` utility instead of raw `console.*`. Console output is gated to development builds, keeping the production bundle clean.

---

## Reporting issues / proposing changes

- Found a bug? Open an **Issue** using the `Bug Report` template.
- Want to propose a large change before coding it? Open an **Issue** or start a discussion first.
- When opening a PR, fill out the PR template so reviewers understand your change.

---

Thanks again for helping make TomaNote better! 🚀
