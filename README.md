# Shield

Alle Blocker, eine Erweiterung: Shield sperrt Werbung, Tracker, Cookie-Banner, heimliche Pop-ups, nachgemachte und gefährliche Seiten und riskante Downloads in Chrome. Entwickelt in Deutschland.

<img src="docs/img/popup-light.png" alt="Das Fenster von Shield" width="300">

**Installieren:** [Chrome Web Store](https://chromewebstore.google.com/detail/oigohghjldnnlelljdmkbgfomccfclka) · **Webseite:** https://sebsauber.github.io/schild/

## Was Shield macht

- **Pop-up-Sperre:** Klicks auf unsichtbare Flächen über Playern öffnen keine neuen Tabs mehr. Eine kurze Meldung zeigt, was gesperrt wurde.
- **Werbung und Tracker:** Filterlisten von uBlock Origin Lite, ausgewertet direkt in Chrome.
- **Downloads mit Rückfrage:** Programme und getarnte Dateien wie `rechnung.pdf.exe` warten, bis du sie freigibst.
- **Gefährliche Seiten:** Adressen auf Listen für Schadsoftware und Betrug werden vor dem Laden gestoppt.
- **Nachgemachte Seiten:** Shield prüft die Adresse (`paypa1.com`, kyrillische Buchstaben, `sparkasse-login.xyz`) und, auf unbekannten Seiten, die Seite selbst: fragt sie nach Passwort, Karte, Bankdaten oder Wallet-Wörtern und gibt sich dabei als bekannte Marke aus, kommt eine Warnseite mit Begründung. Drei Schichten arbeiten zusammen, alles lokal (`src/app/twin.js`): rund 100 000 lange bekannte Domains, die nie gewarnt werden, eine Liste von Domains, die nur nach Fälschung aussehen, aber per Zertifikat nachweislich der Marke gehören, und die Regeln. Die Marken (über 300) stammen aus aktuellen Phishing-Listen. `npm run brands` baut alle Daten neu, `node tools/brands-check.mjs` misst Erkennung und Fehlalarme; die Action `Fake-site data` macht beides jeden Morgen.
- **Cookie-Banner:** werden ausgeblendet, nie beantwortet. Die Klick-Skripte der Cookie-Liste baut Shield bewusst heraus, weil sie auf manchen Seiten zustimmen.
- **Link-Tracker:** Tracking-Anhänge wie `utm_source`, `fbclid` oder `li_fat_id` fallen aus Links (AdGuard-Liste plus eigene Ergänzungen in `tools/links.txt`). Umleitungen, die jeden Klick mitschreiben (Facebook, Instagram, Google, YouTube, Reddit, Steam, LinkedIn, VK, Slack), führen beim Klick direkt zum Ziel.
- **Kurze Meldung:** nach dem Laden einer Seite drei Sekunden oben rechts, was gestoppt wurde (abschaltbar).
- **DNS mit Filter:** AdGuard DNS, DNS4EU, Mullvad, Quad9, Cloudflare oder ein eigener Server, umgestellt im Popup (Windows, einmalig eine kleine Datei starten).

- **Updates:** kommen automatisch über den Chrome Web Store. Ein oranger Punkt am Update-Knopf zeigt ein bereites Update, ein roter Punkt eine bekannte Sicherheitslücke in der installierten Version (dazu fragt Shield einmal am Tag `docs/update.json` ab, abschaltbar).
- **Gemeldete Betrugs- und Schadsoftware-Adressen:** Die GitHub Action `threats` läuft alle 15 Minuten und baut aus OpenPhish, Phishing.Database, der Warnliste von CERT Polska, phishing-filter und URLhaus Listen aus Prüfsummen (Branch `threats`): zweimal am Tag die große Phishing-Liste `phish.bin` (rund 170 000 Einträge), dazwischen die kleine `fresh.bin` mit allem, was seit den letzten zwei großen Listen dazukam, und alle sechs Stunden `malware.bin`. Shield holt `fresh.bin` alle 15 Minuten und prüft Seitenaufrufe und Downloads damit auf dem eigenen Rechner; es geht keine besuchte Adresse hinaus. Ausnahmen, damit keine echte Seite ganz gesperrt wird: Bei bekannten Seiten, geteilten Hosts (drive.google.com), den eigenen Domains der Marken und allen etablierten Seiten (Tranco-Top-Million) kommt nur die gemeldete Adresse samt Pfad auf die Liste. Die ganze Domain sperrt nur, wer jeden Eintrag von Hand prüft (CERT Polska).
- **Merkmale von Phishing-Baukästen, mit Ausnahmelisten:** `src/app/signals.js` erkennt, was Betrugsseiten verrät, egal welche Marke sie tragen, etwa ein Formular, das Passwörter direkt an einen Telegram- oder Discord-Bot schickt. Jedes Merkmal hat eine eigene Ausnahmeliste echter Seiten: Die GitHub Action `exempt` besucht jede Nacht die nächsten 12 000 Seiten der Tranco-Liste (ab Platz 100 001) samt Anmeldeseite und notiert, welche Merkmale echte Seiten aus harmlosen Gründen zeigen (Branch `exempt`, wächst mit jedem Lauf). Hoster, bei denen jeder eine Unteradresse bekommt, kommen nie auf die Liste.
- **Hinweis bei Shops ohne Impressum (Schalter unter „Zusätzliche Sicherheit“, Standard aus, eingeschaltet mit gelber Warnung vor rund 1,6 % Fehlalarmen):** Auf deutschsprachigen Shopseiten sucht Shield das Impressum: als Link, als Adresse im Seitencode (`/s/impressum` in einem JSON) oder als Pflichtangabe im Text (`§ 5 DDG`, `USt-IdNr`, `Handelsregister`). Fehlt es, wartet Shield, bis du unten auf der Seite warst (viele Shops laden den Footer erst dann) oder im Warenkorb bist, und fragt dann beim Shop selbst nach, unter `/impressum`, den Adressen der Shopsysteme und hinter Kontakt-, AGB- und Über-uns-Links (`imprintProbe` in `src/app/signals.js`, Ergebnis je Sitzung gemerkt). Findet sich nichts, erscheint eine gelbe Karte mit dem Rat, nur mit Käuferschutz zu zahlen. Gesperrt wird nichts. Ausgenommen sind die Top 100 000 und alle etablierten deutschsprachigen Domains der Tranco-Liste (rund 34 000, als `shop:`-Einträge in `exempt.bin`); dazu besucht die Action `exempt` jede Nacht 4000 von ihnen wie ein Besucher und merkt sich echte Shops, die trotzdem kein Impressum zeigen. Gemessen am 08.12.2026, live mit Scrollen und Nachfrage: 122 von 173 erreichbaren Fake-Shops der Liste der Verbraucherzentrale Hamburg (nur als Testsatz, nie ausgeliefert) bekämen den Hinweis, 70,5 %; mit der Tranco-Ausnahme 121. Von 849 zufälligen echten Shops aus Tranco zeigen 14 kein Impressum (1,6 %, meist ausländische Marken mit .de-Domain); die stehen alle auf der Ausnahmeliste. Für kleine Shops außerhalb jeder Liste gilt deshalb rund 1,6 % als Schätzung, gemessen ist das nicht. Darum ist der Schalter aus.
- **Hoster unter etablierten Domains:** Unteradressen wie `x.000webhostapp.com` oder `vmi123.contaboserver.net` gelten nicht als etablierte Website, nur weil die Hauptdomain bekannt ist. Die Liste dieser Hoster zieht `tools/brands.mjs` täglich aus den Phishing-Feeds nach (drei oder mehr gemeldete Unteradressen, Marken-eigene Domains ausgenommen).

Shield spricht über 20 Sprachen und richtet sich nach der Sprache von Chrome. Es ist kein Virenscanner, sammelt keine Daten und schickt von sich aus nichts an uns. Nur wenn du selbst über „Problem melden“ eine Meldung abschickst, kommt sie bei uns an, mit genau den Angaben, die du ankreuzt.

## DNS-Schalter

Chrome lässt Erweiterungen das DNS nicht selbst ändern. Im Popup unter „DNS“ auf „Datei laden“ klicken und die geladene `Shield-DNS.cmd` einmal starten. Sie legt das Hilfsprogramm (`helper/`) in `%LOCALAPPDATA%\Shield` ab, meldet es bei Chrome an und schaltet AdGuard DNS ein. `uninstall.cmd` in diesem Ordner nimmt alles wieder heraus.

## uBlock Origin Lite aktuell halten

Die GitHub Action `uBOL update` (`.github/workflows/ubol.yml`) prüft jeden Morgen, ob es ein neues uBOL gibt. Wenn ja, setzt `tools/ubol.mjs` die Version, baut die Store-Zip, legt einen Branch und einen Release-Entwurf an und öffnet ein Issue. Lokal geht dasselbe mit `node tools/ubol.mjs`.

## Selbst bauen

```
npm install
npm run build
npm test
```

`npm run build` lädt uBlock Origin Lite und legt die fertige Erweiterung in `dist/`. `npm run zip` packt die ZIP-Dateien für ein Release und für den Chrome Web Store. Die Texte aller Sprachen liegen in `i18n/`.

## Lizenz

GPL-3.0. Die Filter und der Kern stammen aus [uBlock Origin Lite](https://github.com/uBlockOrigin/uBOL-home) von Raymond Hill, ebenfalls GPL-3.0. Die Schrift ist Google Sans Flex (SIL Open Font License 1.1), die Symbole kommen aus Material Symbols von Google (Apache-2.0).

Die Adresslisten im Branch `threats` (`phish.bin`, `fresh.bin`) enthalten [phishing-filter](https://gitlab.com/malware-filter/phishing-filter) von malware-filter (CC BY-SA 4.0) und stehen deshalb ebenfalls unter CC BY-SA 4.0. Weitere Quellen: [OpenPhish](https://openphish.com/) (Community-Feed), [Phishing.Database](https://github.com/Phishing-Database/Phishing.Database), die [Warnliste von CERT Polska](https://cert.pl/en/warning-list/) und [URLhaus](https://urlhaus.abuse.ch/) von abuse.ch über malware-filter.

Fehler und Wünsche am einfachsten direkt in Shield: Symbol anklicken, dann „Problem melden“. Alternativ als öffentliches [Issue](https://github.com/Sebsauber/schild/issues).
