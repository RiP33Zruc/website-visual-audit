---
name: website-visual-audit
description: Perform read-only responsive, cross-browser and multimodal visual website audits, design-consistency reviews and evidence-based regression checks. Use for auditing an existing website or verifying scoped user interactions in Safari/iPadOS; does not itself authorize website fixes or publication of client data.
---

# Website visual audit

Use the existing infrastructure at https://github.com/RiP33Zruc/website-visual-audit. This skill requires no knowledge of any previous client or conversation and no additional paid image-analysis API.

## Locate tools and resume

Read `installation.json` beside this file when present for the independent tool checkout. Otherwise use the user's tool path or `WEBSITE_AUDIT_HOME`; if absent, arrange a checkout of the upstream repository outside the client project. Do not look for a particular old client directory. Use the checked-in package lock and record the tool version/commit. Read the Czech guide at `<tool>/docs/uzivatelsky-navod.cs.md` for exact commands. Scripts accept absolute `--config` and `--run` paths and resolve project context files relative to the config.

Find the project's `.website-audit/project.json`, then an existing run manifest, coverage, review/checklist journals and findings. Those files, not conversation memory, determine completed work. If the run's method/config/browser version changed, use a new run; preserve original evidence. Never infer that the user approved fixes from an audit request.

## Decide the scope

Read [methodology.md](references/methodology.md) when planning or resuming an audit. Inventory templates and unique components; propose representative pages and explain unique additions rather than testing an entire sitemap in every profile by default. Ask for missing design requirements, intended effects, support limits and exclusions when they materially change evaluation. A client's reference is not automatically an approved design baseline. Editorial exclusions are project-specific, not a universal rule.

Use the project's approved matrix. Separate viewport, DPR/touch emulation, browser engine builds, actual Safari and physical hardware. WordPress/Bricks is optional: read [bricks.md](references/bricks.md) only for that specialization. No CMS is needed for normal DOM collection.

## Scoped interactions

For a dialog, menu or other specific interaction, keep only the requested pages and states; use this focused path instead of the full audit collection/checklist below. Read [interactions.md](references/interactions.md) before iPadOS Simulator/Appium testing; it supports reusable declarative, vetted non-mutating scenarios. Use the template and validator rather than project-specific scripts. Record actual system/version, native input proof, technical checks and direct screenshot review separately.

## Collect, inspect and record

1. Run preflight/install checks as needed, then `capture.cjs`. Discovery, collection and technical candidates are not visual review or passes.
2. Generate `visual-regions.cjs` and `render-review-boards.cjs`. Follow [visual-review.md](references/visual-review.md) for qualification, direct multimodal viewing, deduplication and journals. Open actual images through the host's supported image tools. Inspect suspicious details at native resolution and use a NEW focused run to qualify loading/animation artifacts.
3. Systematically assess contacts, headings/wrapping, clipping/overflow, proportions, typography/spacing/container roles, overlaps, available space/composition, repeated design patterns and relevant animation/interaction states. Record each page's actually checked criteria with evidence, not a copied generic all-clear.
4. Group findings by evidenced cause; separate technical defects, subjective recommendations and intentional effects. Preserve out-of-scope/closed findings. Store evidence, affected profiles, confidence of observation separately from cause, proposed direction and possible shared impact. `docs/data-formats.md` documents the plain JSON/JSONL records and HTML renderer.
5. Generate `report.cjs` and `verify-final-report.cjs`; disclose pending reviews, technical-only boundaries, failed/incomplete captures and hardware/browser limitations. A report without findings is not a successful audit. Do not call an audit complete while required, available visual work remains.

Read [safari.md](references/safari.md) before native Safari/CI. Public CI requires project-specific approval of public manifests, URLs/logs and screenshots/metrics. Default is local-only. Do not dispatch a private-repository workflow or enable paid/larger runners. Never publish credentials, sessions, private source/design/MCP exports or authenticated pages.

## Regression and boundaries

After separately authorized implementation, use `regression.cjs --mode targeted` for all affected shared uses and control cases, or `--mode full` for the whole approved scope. Explain selection and baseline compatibility. Changed pixels need interpretation; an old baseline may contain known defects. Do not submit forms/upload files or perform destructive interactions. Local request guards can break CAPTCHA/API behavior; native Safari has no equivalent network-wide guard, so use only vetted non-mutating actions and disclose this difference.

Read [lessons-learned.md](references/lessons-learned.md) before diagnosing questionable screenshots or retrying failed infrastructure. Keep audit, proposed solutions, approvals, implementation and regression separate. Persist progress after each batch so another session can continue.
