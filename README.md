# Website Visual Audit

Small versioned scripts for read-only responsive/cross-browser technical collection and Codex multimodal visual review. No database, service, custom UI or paid AI API.

- Local Playwright: Chromium, Firefox, WebKit; configurable matrices and scoped regions.
- Real desktop Safari: manual GitHub Actions on standard public macOS runners, explicit public-data consent.
- Qualified image comparison, actual review/checklist journals, grouped findings, HTML reports and targeted/full regression.
- Global Codex skill source: `skills/website-visual-audit`.

Start with the [Czech user guide](docs/uzivatelsky-navod.cs.md). [Data formats](docs/data-formats.md). [Reusable methodology](skills/website-visual-audit/references/methodology.md).

`npm ci`, `npx playwright install chromium firefox webkit`, then run scripts with explicit `--config` and `--run` paths. See `templates/project.example.json`. Local output is never automatically committed or published.

## Cost and privacy

Only the manually dispatched workflow in this PUBLIC repository uses standard macOS hosted runners. No private caller, paid/larger runner, schedule, automatic retries, Actions cache or uploaded artifact storage. Current GitHub terms govern free public runner usage. The public workflow must be approved per project: manifest, target/logs, screenshots and measurements may be public. Never commit authenticated sessions, credentials, private project files or CMS/MCP exports.

CI results are ordinary files under explicitly named `results/run-<id>` with a size/count limit. Native Safari does not provide the same network-wide non-read-request guard as local Playwright; no form/upload/mutating scenarios are supported there.

## Honest coverage

Capturing is not reviewing, and reviewing is not passing. Codex must actually open images and record judgments before qualified comparisons count as covered. Browser emulation is not actual Safari/hardware. The pinned iPadOS interaction workflow is supported; historical failed experiments remain preserved as diagnostics.

Earlier already-public client evidence remains in `results/`; historical manifests are in `legacy/viva/`. They are not defaults or generic design rules. No client source/design/export files are needed to run a new project.

## Interakce v iPadOS Safari

Režim `ipados-appium` ověřuje deklarativní interakce nativními tapy v iPadOS simulátoru. [Konfigurace, příklady, limity a CI postup](docs/ipados-interactions.cs.md). Globální skill obsahuje odpovídající reference; produkční web se nemění.
