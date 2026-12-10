# Data běhu

`manifest.json`: schemaVersion, projekt, toolVersion, methodHash, configHash, skutečné browserVersions, testKind, physicalDevice=false, publication, plán page×profile, konfigurace, omezení. Nové hash/verze/rozsah → nový run. Manifest je lokální; veřejný CI manifest nesmí obsahovat privátní data.

`coverage.jsonl`: append-only události page/url/profile/state, captured nebo failed, odkaz metric/screenshot, readiness, timestamp. `scope-coverage.json` počítá pouze plán běhu; starší scope se nepřičítá. Stavy a scrollové viewporty se evidují zvlášť. Technické hranice nemají povinný screenshot.

`captures/<page>/<profile>/*.json` a obrázky: DOM data, geometry/range rects, média, ancestor kvalifikace, profil, skutečný viewport, readiness, zdrojový hash; `styles/` má deduplikované veřejné CSS metriky. CSS pravidla z cizího originu nemusí být čitelná.

`visual/regions.json`, `groups.json`, `boards.json`: scoped obrázky, explicitní reference kandidátů, hash skutečného regionu a tabule. Exclusions jsou maskované offline, nikoli změnou webu. `visual/reviews.jsonl` je žurnál skutečného posouzení agentem; `visual/coverage.json` odvozený stav. Kandidát se nepovažuje za pokrytý bez přímo posouzené ready reference s odpovídajícím hashem.

Stavy: pending-direct, comparison-candidate, directly-reviewed, covered-by-comparison, needs-readiness-recheck. Captured je technický sběr, nikoli visual pass. Failed/pending/technical-only/excluded se uvádějí samostatně dle manifestu a scope.

## Checklist

`checklist.jsonl`: page, criterion, status, reviewer, note, evidence (cesty uvnitř runu), at. Záznam musí odpovídat skutečné kontrole konkrétní stránky, ne kopii obecného seznamu. Chybějící záznam v HTML = nedoloženo.

Klíče: contacts, headings-and-wrapping, clipping-and-overflow, media-proportions, typography-spacing-containers, overlaps, space-and-composition, design-consistency, animations-and-interactions.

## Nálezy

`findings.json` je pole. Příklad (nový projekt si zvolí vlastní ID):

```json
[{
  "id": "WEB-001",
  "group": "Text wider than its clipping container",
  "title": "Dlouhý nadpis je na mobilu oříznutý",
  "type": "technical-defect",
  "status": "confirmed",
  "severity": "medium",
  "description": "Konkrétní pozorovaný projev.",
  "pages": ["https://example.com/"],
  "viewports": ["Chromium, 320×700, DPR 1"],
  "cause": "Pravděpodobný mechanismus, přesný vlastník stylu dosud neověřen.",
  "solution": "Rámcový směr až po schválení nálezu.",
  "impact": "Možné další výskyty sdíleného vzoru.",
  "confidence": {"observation":"high","cause":"medium"},
  "scopeRelation": "current",
  "evidence": [{"file":"captures/home/chromium-320x700-d1/default.jpg","caption":"Ořez"}],
  "metrics": ["captures/home/chromium-320x700-d1/default.json"]
}]
```

Další typy: visual-recommendation, intentional-effect. Uzavřené/mimo-rozsahové nálezy nemažte; použijte status/scopeRelation/resolution. Skupina společné příčiny není důkaz jedné sdílené CSS třídy. Report automaticky nevytváří závěry ani schválení oprav.

`regression.json`: explicitní výběr, baseline, kompatibilita prostředí/metodiky a regiony pixel-identical / changed-needs-review / new-region / environment-or-method-changed. Nenahrazuje nové posouzení změn ani schválený bezchybný baseline.


Offline omezení: `visual-regions.cjs --run <copy> --pages home --profiles chromium-320x700-d1 --states default` vybírá již uložené snímky bez HTTP požadavků. `visual/scope.json` zveřejňuje skutečný výběr; ostatní technické sloty se tím nestávají vizuálně pokryté. Neměňte scope již posouzeného vizuálního žurnálu; použijte izolovanou kopii nebo nový běh. Checklist vyžaduje explicitní profily a eviduje stavy i hashe důkazů.
