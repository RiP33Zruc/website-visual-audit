# iPadOS Safari: deklarativní interakce

Použijte pro konkrétní menu, dialog, accordion nebo podobnou schválenou interakci. Tento režim nepouští audit celé stránky. Běží Safari v iPadOS simulátoru přes Appium/XCUITest; není to desktop Safari, Playwright WebKit ani fyzický iPad.

## Konfigurace a spuštění

Zkopírujte `templates/ipados.example.json` do projektového `.website-audit/project.json`. Nastavte `baseUrl`, `scope.pages`, `selectors.regions` a `scenarios`. Klíč stránky vybírá scénáře pomocí `pages`; `orientations` může scénář omezit na jednu orientaci. Každá kombinace stránky a orientace má čerstvou navigaci, stav `default` a poté postupnou sekvenci scénářů ve stejném dokumentu. Otevření/zavření/opětovné otevření proto mohou být tři navazující scénáře. Stav předchozí stránky se nepřenáší.

```powershell
node <tool>/scripts/ipados-appium.cjs --config <project.json> --validate
```

Validace funguje i ve Windows, nespouští Safari ani síťové požadavky. Kontroluje akce, klíče, výběr stránek/orientací a rozpočet. Pro nového klienta před veřejným během schvalte sanitizovaný manifest i zveřejnění URL, logů, snímků a metrik. Pak uložte pouze schválený manifest do `public-projects/<project>.json`, nastavte `remoteSafari.enabled`, `remoteSafari.publicationConsent` a `output.publish: approved-public` a spusťte:

```sh
gh workflow run safari.yml --repo RiP33Zruc/website-visual-audit --ref <reviewed-ref> -f manifest=public-projects/<project>.json -f mode=ipados-appium -f publish_consent=true -f runner=macos-15
```

Repo musí být veřejné. Používá se pouze standardní ARM64 `macos-15`; Intel v tomto režimu není podporován. Bez placených runnerů, Actions cache a artifact storage. Výsledky se commitují pouze do `results/run-<id>` na zvoleném refu, s limitem 800 souborů / 100 MiB. Nepouštějte workflow soukromého projektu jako prostředníka. V současném ověřeném profilu jsou připnuté Node 26, Appium 4.1.0, XCUITest 13.9.3, Xcode 26.3, iPad Pro 11-inch (M4) a runtime 26.2. Jiné zařízení/verze vyžadují výslovné rozšíření a nové ověření; runner je nikdy tiše nenahradí. Před během ověřte dostupnost a podmínky [GitHub runneru](https://github.com/actions/runner-images/blob/main/images/macos/macos-15-arm64-Readme.md).

## Akce a důkazy

| Akce | Pole | Chování |
| --- | --- | --- |
| `click` | `selector`, `intent: non-mutating`, případně `accessibilityLabel` | Přesně jeden viditelný DOM cíl a jeden nativní prvek se stejným přístupným názvem; scroll a nativní XCUITest tap. Při nejednoznačnosti skončí, nepoužije JS click. |
| `scroll` | `selector` | Posune jednoznačný viditelný cíl do středu. |
| `wait` | `ms` 0–10000 | Explicitní časová pauza. |
| `visible` | `selector`, `expected` (výchozí true), `timeoutMs` 0–15000 (výchozí 5000) | Polling viditelnosti včetně skrytých předků; neúspěch uloží důkaz a zastaví sekvenci dané stránky/orientace. |
| `capture` | `key` | Průběžný snímek stavu `<scenario>--<key>`. Na konci každého scénáře se stav ukládá automaticky. |

Nejsou podporovány klávesy, psaní, formuláře, uploady, libovolný JavaScript, libovolné Appium capabilities ani čtení vnitřního DOM cizího iframe. Hodnota `intent` je deklarace posouzeného účelu, nikoli důkaz, že klik nemá serverový účinek. Každý cíl proto posuďte podle projektu; nativní Safari nemá plošný zákaz zápisových HTTP metod. Submit/upload/download/editovatelná pole jsou navíc odmítnuta v DOM i při výběru jejich potomka. Změna URL mimo schválenou cestu zastaví scénář až po navigaci; nejde o síťový firewall. Používejte pouze ověřené neodesílající ovladače.

Scénář má bezpečný unikátní `key`; `default` a `--` jsou rezervované. Nejvýše 10 stránek, 20 scénářů, 100 akcí a 100 plánovaných snímků na běh. Do manifestu nepatří žádná tajná data ani query URL, přihlášení či soukromé designové soubory. `selectors.regions` vybírá geometrii a computed styly (max20 selektorů); snímek je vždy celá obrazovka simulátoru včetně Safari chrome. CSS viewport i DPR jsou měřené, nikoli převzaté z desktopové matice. Interakční stav či geometrie neprokazují viditelnost přehrávače, přehrávání, zvuk ani fullscreen.

`manifest.json` obsahuje plánované stavy, hash konfigurace/metody, verze a samostatné fáze agentBuild/infrastructure/webSmoke/clientInteraction. `coverage.jsonl` uchovává každý stav, checks, metriky a screenshot se SHA256; chybějící stav je pending, ne pass. `interaction-results.json` shrnuje kombinace. Používejte vždy nový prázdný `--run`; původní důkazy se nepřepisují. `scope-coverage.cjs` a `report.cjs` umí tyto stavy zpracovat. Po stažení otevřete skutečné snímky a uložte vizuální posouzení s odkazy/hash do standardního review/checklist journalu. Stav `captured-needs-visual-review` není vizuální pass.

## Zdraví prostředí a opakování

Před klientskou stránkou se samostatně sestaví WebDriverAgent a otevře pevná lokální kontrolní stránka. Jednorázový bootstrap potvrdí adresu přes aktivní nativní editor Safari a připojí odpovídající webový kontext. Pak musí projít nativní klik i DOM kontrola; důkaz tvoří `web-smoke.json` a nativní snímek. Teprve poté běží projektové scénáře běžnou WebDriver navigací. Nepřidávejte bootstrap adresního editoru před každou klientskou stránku ani fallback na DOM click. Podrobnosti konfigurace: [Appium capabilities](https://appium.github.io/appium-xcuitest-driver/latest/reference/capabilities/).

První CoreSimulator inventory má limit 180 s kvůli měřenému studenému startu. Sestavení WDA 300 s, vytvoření relace 720 s, workflow 25 minut; žádné automatické opakování nezměněných selhání. Selhání Xcode, bootu, relace nebo kontrolního kliku vykazujte jako chybu prostředí, nikoli klientského webu. Zkoušejte další běh až po vyhodnocení uložených logů a konkrétní změně postupu/prostředí.

`templates/public-ipados-smoke.json` testuje dva pevné lokální příklady (dialog a accordion), dvě stránky a obě orientace bez návštěvy klientského webu. Je určen pro ověření infrastruktury a nového vydání. Jeho `ipados.fixture: true` je vyhrazeno těmto pevným příkladům; není to server pro libovolný projektový obsah. Lokální `npm run test:ipados` ověřuje kontrakt, plán, zastavení po chybě, stavy pokrytí a skutečné DOM chování pomocí Chromium/WebKit. Teprve veřejný CI smoke ověřuje nativní iPadOS vstup.

Nativní snímky lze předat běžným `visual-regions.cjs` a `render-review-boards.cjs`: používají celé nativní pixely včetně Safari chrome, nikoli CSS souřadnice DOM. Nepřipravené snímky se automaticky nededuplikují ani neoznačí jako posouzené. Pro tento režim je `matrix.profiles` pouze kompatibilní vstup projektového loaderu; plán iPadOS vychází z `ipados.orientations` a rozměry jsou vždy měřené.

## Ověřené vydání 0.3.0

[Nativní CI běh 48780009058](https://github.com/RiP33Zruc/website-visual-audit/actions/runs/48780009058) prošel: 18/18 plánovaných stavů, 0 neúspěšných a 0 nedokončených, 13 nativních tapů včetně kontrolního. Dvě pevné lokální stránky, dialog otevřít/zavřít/znovu otevřít a disclosure rozbalit/sbalit/znovu rozbalit, obě orientace. Přímé posouzení snímků potvrdilo očekávané změny zobrazení; nejde o posouzení klientského webu. Ověřený viewport byl834×1124 a1210×748 CSS px, DPR2. Verzi Safari26.2 dokládá UA po ověřeném nativním vstupu a runtime/capabilities. Appium v tomto běhu browserVersion v capabilities neposlalo, proto surový manifest zachovává unknown; runner nyní používá zdokumentovaný fallback na UA (otestovaný lokálně), surové důkazy se nepřepisují.

Podrobné ověření a meze jsou v `verification/ipados-interactions.json`, přímé poznámky a hashe v `results/run-48780009058/checklist.jsonl`. Akceptační sada stávajících auditů a nové kontraktní/DOM testy prošly. Jiné OS profily a fyzický iPad tím nejsou kvalifikované.
