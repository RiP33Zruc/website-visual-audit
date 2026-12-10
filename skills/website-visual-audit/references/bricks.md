# Optional WordPress / Bricks specialization

This is not required for normal audits. Use available read-only CMS/MCP tools only when they help identify templates, breakpoints, shared classes/components and style ownership. Existing client AGENTS instructions and explicit scope take precedence. Audit does not authorize Builder/theme writes, CSS regeneration, cache purges or settings changes.

`inventory.cjs --wordpress <local-public-export.json>` can add URLs from an existing pages/posts export; sitemap/HTML discovery works without it. Keep CMS/MCP exports local and outside the public infrastructure. Map IDs to neutral page keys in project config; no global hardcoded IDs or Bricks selectors.

Before a separately approved repair, inspect the current page/templates and shared style owner. Preserve native Builder settings where available and assess all shared uses. Responsive audit findings should name frontend evidence and suspected owner separately. Do not prescribe a custom CSS workaround merely because a past client used one.
