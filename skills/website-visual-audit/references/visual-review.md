# Qualified multimodal review

`visual-regions.cjs` derives scoped images from the same capture. Excluded editorial descendants are masked OFFLINE, not hidden on the website. Exact geometry, text/styles, media state and CSS support qualify candidate cohorts. Pixel thresholds are configurable heuristics; no grouping based solely on a shared template or guessed browser behavior. Shared tags must be explicitly configured. The full region width remains in the output: do not infer wide margins from a central crop only.

`render-review-boards.cjs` prepares small readable boards and `visual/boards.json` maps references/members. Open each relevant board through the available multimodal image tool; view questionable text/crops at full resolution. Use fewer images when detail becomes unreadable. No new paid API is needed. Agents may split batches only when authorized; use disjoint assignments and a common evidence ledger. A CI workflow cannot make multimodal judgments merely by generating images.

After viewing, record concrete notes with `review.cjs --run <run> --board visual/boards/review-000.jpg --reviewer <agent> --note <observations>`. Use `--region <id>` for individual details, `--status needs-readiness-recheck` for unusable frames. The command records your claimed action; it does not inspect images itself. A reviewed frame is not necessarily a visual pass. Only a ready, directly reviewed matching reference can cover a qualified candidate. Source hashes invalidate stale review evidence.

Cookie obstruction, lazy placeholders, missing fonts, full-page sticky/fade composites or resize backbuffers require fresh qualification, not automatic defect labels. A focused NEW run uses `probe.cjs --focus <selector>` with page/profile filters. Preserve originals and link the supplement to the finding. Assess images after actual loading, not only complete/naturalWidth. An intentionally hidden responsive image is not a failed download.

Record the actual per-page criteria separately, for example:
`review.cjs --run <run> --page home --profiles chromium-320x700-d1 --states default --criterion contacts --reviewer <agent> --note <observations/limits> --evidence captures/home/<profile>/default.jpg`
Supported criterion keys are listed in `report.cjs` and `docs/data-formats.md`. Do not bulk-populate them without evidence. Findings live in findings.json; reports never manufacture review notes or fixed client conclusions.


Offline omezení: `visual-regions.cjs --run <copy> --pages home --profiles chromium-320x700-d1 --states default` vybírá již uložené snímky bez HTTP požadavků. `visual/scope.json` zveřejňuje skutečný výběr; ostatní technické sloty se tím nestávají vizuálně pokryté. Neměňte scope již posouzeného vizuálního žurnálu; použijte izolovanou kopii nebo nový běh. Checklist vyžaduje explicitní profily a eviduje stavy i hashe důkazů.

Long documents: capture.cjs uses full-page overview only up to 30,000 CSS px. Above that it records a viewport only. Compare capture.fullPage/document height and the measured units: missing sections remain unreviewed until NEW focused probe/visual-supplement runs cover them. Readiness scrolling is bounded by readiness.maxScrollHeight. Raise it when justified, but never infer full-page coverage from one top viewport or from a technical slot count.
