# Website visual audit

Small, reusable scripts for on-demand, read-only website audits. Initial workflow tests **real desktop Safari** through Apple's SafariDriver on a standard GitHub-hosted macOS runner.

## Cost constraints
- Public repository only; the job refuses to run in a private repository.
- Standard runner choice limited to `macos-15` and `macos-15-intel`. No larger or paid runners.
- Manual `workflow_dispatch` only. No schedule, push trigger, or automatic reruns.
- No Actions cache and no uploaded Actions artifacts.
- Ordinary screenshots, measurements, and environment information are committed under `results/run-<id>/` in this public repository.
- This configuration does not use private-repository runner minutes. GitHub's published terms remain the authority for free standard public runners.

## Run
Open **Actions → Safari read-only pilot → Run workflow**, enter a public HTTPS URL, choose `desktop` or `simulators`, and run it. Results appear in `results/`. Desktop screenshots are viewport screenshots; measured inner dimensions are recorded separately from requested dimensions. Simulator mode selects an available iPhone and iPad. Choose `stable` to prefer the installed iOS 18.6 runtime, or `latest` for the newest available runtime. This is simulation, not physical-device testing.

Desktop Safari was practically verified on 2026-12-09. Simulator automation is experimental: inspect each run's result status and diagnostics. Installed devices, a running WebDriver server, or a requested native navigation do not prove a successful page test. Simulator screenshots are recorded only when the relevant native commands succeed.

Local use on a Mac: `npm ci`, enable Safari remote automation, then `TARGET_URL=https://example.com npm run safari`.

## Coverage limits
This is a pilot, not a complete audit or a claim that the site passed. Desktop Safari in a hosted macOS environment is not a physical Mac display test. iOS/iPadOS Simulator inventory only records available devices; it does not demonstrate a simulator test. No physical iPhone or iPad is tested.

No forms are submitted, no files uploaded, and no site content or settings changed. A supported cookie control may be used in the isolated browser session. Only public frontend data is recorded. Do not commit credentials, private configuration, authenticated sessions, or WordPress/MCP exports.

## Simulator pilot outcome (2026-12-09)
Desktop Safari succeeded in run48343404129. Simulator attempts on both standard ARM and Intel runners did not reach a verified webpage. Final Intel run48361108222 timed out at iPhone bootstatus and iPad boot. Treat simulator support as unavailable in this tested setup, not as a website failure. Results and command diagnostics are preserved under results/. No further retries run automatically.
