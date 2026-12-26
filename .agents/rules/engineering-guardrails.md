# Engineering Guardrails & Rules

Follow these rules on every change in this repository (`Track_View_Plalform`).

## 1. Small Changes, One at a Time
- Work on **one endpoint, component, or feature** per change.
- Keep diffs **small and focused** (touch only the files needed for the current step).
- Follow the cycle: **Check → Review → Commit → Next step**.
- Do not bundle unrelated refactors into a bug fix or feature commit.

## 2. Verification Loop (Loop Until It Passes)
Before finishing any task or committing code, run all configured checks and fix every failure until they pass:
1. **Unit tests:** `npm test`
2. **Build check:** `npm run build`
3. **Linting:** run `npm run lint` when ESLint is configured (do not leave unused code or risky patterns).
4. **Formatting:** keep style consistent and diffs minimal (run `npm run format:check` when Prettier is configured).
5. **End-to-end / live check:** after deploying, verify the live Worker bundle hash and `/api/health` endpoint.

Never claim a change is done or working while a test, build, lint, or verification check fails.

## 3. Stacked Guardrails
- **Types & Null Safety:** Validate inputs, API responses, and nullable fields carefully (never assume external scraper payloads or DOM elements exist). Use strict TypeScript/JSDoc types when adding typed modules.
- **Lint:** Avoid unused imports/variables, shadowed variable names, and unhandled promise rejections.
- **Format:** Match existing indentation, quotes, and Tailwind class conventions to keep diffs clean.
- **Tests:** Add or update tests in `tests/*.test.mjs` whenever changing scraper logic, auth, DB helpers, or API behavior.
- **Git History:** Commit clean, reversible checkpoints with clear messages. Never commit API keys, secrets, or tokens.
