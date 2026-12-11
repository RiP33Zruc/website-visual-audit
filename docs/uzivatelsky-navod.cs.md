# Audit webu v Codexu

## Instalace jednou pro uživatele

Repozitář `https://github.com/RiP33Zruc/website-visual-audit` naklonujte mimo klientský projekt, například do `C:/Users/polak/Tools/website-visual-audit`. V checkoutu:

```powershell
npm ci
npx playwright install chromium firefox webkit
powershell -NoProfile -File scripts/install-skill.ps1
```

Skill se instaluje do `~/.agents/skills/website-visual-audit`. Nevytvářejte druhou kopii v `.codex/skills`. Instalační metadata ukazují na nezávislý checkout. Codex obvykle skill objeví automaticky; pokud ne, otevřete novou relaci/restartujte aplikaci. Jde o běžný Agent Skill, ne vlastní plugin ani další placené API. Pro jiný OS zkopírujte pouze složku skills/website-visual-audit do ~/.agents/skills a předejte cestu checkoutu nebo WEBSITE_AUDIT_HOME.

Ověřte Node 22+, závislosti a prohlížeče. Pokud již máte browsery nainstalované jinde, nastavte PLAYWRIGHT_BROWSERS_PATH; nestahujte automaticky další kopii. Příklady níže používají `$tool` jako cestu checkoutu a `$project` jako cestu projektu.

## Nový projekt

1. Zkopírujte templates/project.example.json do `<projekt>/.website-audit/project.json`. Nastavte baseUrl, stránky s neutrálními key, šablony/komponenty, matice a selektory. Kontext a výsledky ponechte lokální; přidejte `.website-audit/` do ignore pravidel klientského projektu podle jeho způsobu verzování.
2. Zapište závazné brandové požadavky, zamýšlené efekty, výjimky a případné exclusions. Konfigurace nepředpokládá WordPress/Bricks. Relativní designové soubory se posuzují vůči projektové konfiguraci; neposílají se do veřejného CI.
3. V nové konverzaci napište:

```text
$website-visual-audit Připrav a proveď audit podle .website-audit/project.json. Web neměň. Nejdříve ověř rozsah a potřebné podklady.
```

Discovery není úplný audit. Volitelně `node "$tool/scripts/inventory.cjs" --config <config> --sitemap <url> --out <discovery.json>`; `--wordpress <local-export.json>` je pouze volitelný vstup. Reprezentanty vyberte podle šablon/komponent a skutečných obsahových variant. Ne všechny sitemap URL musí do plné matice.

## Lokální sběr a report

Dostupnost browserů bez navigace ověří `node "$tool/scripts/preflight.cjs" --config <config>`.

Ze kteréhokoli adresáře, s absolutními cestami:

```powershell
node "$tool/scripts/capture.cjs" --config "$project/.website-audit/project.json" --run "$project/.website-audit/runs/initial"
node "$tool/scripts/analyze.cjs" --run "$project/.website-audit/runs/initial"
node "$tool/scripts/visual-regions.cjs" --run "$project/.website-audit/runs/initial"
node "$tool/scripts/render-review-boards.cjs" --run "$project/.website-audit/runs/initial"
```

Matice: smoke (6), responsive-standard (27), responsive-extended (47), responsive-with-boundaries (95 profilů na stránku). Jsou to presety, ne povinné rozsahy. `matrix.profiles` dovoluje vlastní kombinace; `engines` filtruje. Touch běží jen Chromium/WebKit. Boundary profily jsou technické. `--pages home,contact`, `--profiles <id>,<id>` a `--engine webkit` umožňují menší výběr; výběr je součástí identity běhu.

Codex musí skutečně prohlédnout tabule/detaily a zaznamenat poznámky přes review.cjs. Skript samotný obrázky neposuzuje. Instrukce jsou ve skillu references/visual-review.md. Nálezy se ukládají do findings.json podle docs/data-formats.md.

```powershell
node "$tool/scripts/report.cjs" --run <run>
node "$tool/scripts/verify-final-report.cjs" --run <run>
```

Výsledky: `<run>/report.html`, manifest.json, coverage.jsonl, scope-coverage.json, captures/, visual/, findings.json a checklist.jsonl. Průběh zůstává na disku. Opakování stejného sběru se stejnou metodikou přeskočí hotové případy; změna configu/metodiky/browseru vyžaduje nový run.

Čerstvé cílené ověření: `node "$tool/scripts/probe.cjs" --config <config> --run <novy-run> --pages home --profiles <id> --focus "#hero"`. Původní důkazy zachovejte. Stejný účel má visual-supplement.cjs.

## Skutečné Safari

Pouze veřejný repozitář a standardní runner; nikdy soukromý caller workflow, paid/larger runner nebo automatické retry. Před dalším použitím ověřte aktuální bezplatné podmínky/labely GitHubu. Bez Actions cache a upload-artifact; výsledky jsou veřejný git.

Pro nového klienta je nutný souhlas se zveřejněním sanitizovaného manifestu, cílových URL/logů a screenshotů/metrik. Výchozí publish=never a remoteSafari.enabled=false. Nepublikujte klientský config nebo designové podklady automaticky. Pokud souhlas není, veřejné CI nespouštějte; lokální Playwright dál funguje, případně lze použít vlastní Mac.

Schválený veřejný JSON vložte samostatně do public-projects/<key>.json. Nastavte output.publish=approved-public, remoteSafari.enabled=true a publicationConsent=true; bez přihlašovacích údajů/soukromých souborů. Pak přímo v RiP33Zruc/website-visual-audit: Actions → Safari audit → Run workflow → manifest, batch/focused, standardní runner, publish_consent=true. Pro neutrální infrastrukturu existuje templates/public-smoke.json. Focused používá scope.targeted selektory. Pro ověřené interakce v iPadOS použijte režim ipados-appium podle samostatného návodu; historické experimenty nejsou důkazem pokrytí.

Výsledky po skončení najdete v results/run-<id>. Při čistém checkoutu je stáhněte git pull --ff-only. Potom nad tímto runem spusťte stejné lokální visual-regions, render-review-boards a report příkazy. Není potřeba znovu pořizovat snímky. Neuploadujte nový lokální report/review žurnál bez souhlasu s publikací.

Na vlastním Macu: povolit Safari Remote Automation a `node scripts/safari-batch.cjs --config <config> --run <run>`. Nativní runner nemá síťový request guard Playwrightu; neprovádí formulářové scénáře a nenahrazuje bezpečnostní audit aplikace.

## Regrese po schválených opravách

```powershell
node "$tool/scripts/regression.cjs" --config <config> --run <novy-run> --baseline <predchozi-run> --mode targeted --components header,contact-form --reason "Sdílená komponenta po opravě"
node "$tool/scripts/regression.cjs" --config <config> --run <jiny-novy-run> --baseline <predchozi-run> --mode full
```

Cíleně vyberte všechna sdílená použití, kontrolní vzory a profily/breakpoint hrany; ne jen původní screenshot. Full znamená celý schválený scope. Nativní Safari regresi opakujte samostatně stejným veřejným workflow s novým runem a cíleným sanitizovaným manifestem nebo úplným scopem; regresní CLI výše používá Playwright. Pixelový rozdíl není automaticky chyba; report uvádí kompatibilitu prostředí/metodiky a neposuzuje estetiku místo Codexu. Neschválený baseline může obsahovat známé vady.

## Aktualizace a vývoj metodiky

Aktualizujte jeden checkout na zvolený commit/release, npm ci a případně browsery. Změny skillu dělejte ve skills/website-visual-audit v repo, ne nezávisle ve všech projektech. Potom znovu spusťte install-skill.ps1 a quick_validate ze skill-creatoru; spusťte npm test a smoke nové relace. Instalátor před přepsáním existující kopie vyžaduje -Update. Nevytváří zálohy mezi discoverable skills; vlastní úpravy nejprve uchovejte mimo tento adresář.

npm test spouští syntetickou fixture z dočasného adresáře mimo repo, ověřuje všechny tři enginy, cesty, resume/hash, guard, report, neautomatické review a cílenou/plnou regresi. Nevytváří tím skutečný multimodální úsudek ani Apple hardware pokrytí.

Každý run má vlastní verzi/hash. Staré důkazy nepřepisujte novými nástroji. Neúspěšné postupy a podmínky jejich platnosti jsou ve skillu references/lessons-learned.md. Projektové designové volby neproměňujte v univerzální pravidla.

Offline analýzu již hotového sběru lze omezit přes visual-regions.cjs --pages/--profiles/--states; uloží se přesný visual/scope.json. Při záznamu checklistu uveďte --profiles a případně --states. Jde o výběr pro posouzení, nikoli zpětné schválení ostatních profilů.

## Dlouhé dokumenty a hranice snímání

Full-page overview se pořizuje jen do výšky 30 000 CSS px. Delší dokument má v základním běhu pouze viewportový snímek; nelze z něj tvrdit úplné vizuální pokrytí všech sekcí. Codex musí podle uložených units/geometrie pořídit cílené nové probe/visual-supplement běhy pro zbývající sekce a jejich důkazy připojit k reportu. Výchozí progresivní lazy-load scroll má rovněž rozpočtový limit; readiness.maxScrollHeight lze po vyhodnocení rozsahu zvýšit. Tato verze není neomezený crawler ani automatická certifikace všech částí dlouhého dokumentu.

## Interakce v iPadOS Safari

Režim `ipados-appium` ověřuje deklarativní interakce nativními tapy v iPadOS simulátoru. [Konfigurace, příklady, limity a CI postup](ipados-interactions.cs.md). Globální skill obsahuje odpovídající reference; produkční web se nemění.
