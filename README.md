# Schild

Fünf Blocker, eine Erweiterung: Schild sperrt Werbung, Tracker, heimliche Pop-ups, gefährliche Seiten und riskante Downloads in Chrome. Entwickelt in Deutschland.

<img src="docs/img/popup-light.png" alt="Das Fenster von Schild" width="300">

**Installieren:** [Chrome Web Store](https://chromewebstore.google.com/search/Schild) · **Webseite:** https://sebsauber.github.io/schild/

## Was Schild macht

- **Pop-up-Sperre:** Klicks auf unsichtbare Flächen über Playern öffnen keine neuen Tabs mehr. Eine kurze Meldung zeigt, was gesperrt wurde.
- **Werbung und Tracker:** Filterlisten von uBlock Origin Lite, ausgewertet direkt in Chrome.
- **Downloads mit Rückfrage:** Programme und getarnte Dateien wie `rechnung.pdf.exe` warten, bis du sie freigibst.
- **Gefährliche Seiten:** Adressen auf Listen für Schadsoftware und Betrug werden vor dem Laden gestoppt.
- **DNS mit Filter:** AdGuard DNS, DNS4EU, Mullvad, Quad9, Cloudflare oder ein eigener Server, umgestellt mit einem Klick (Hilfsprogramm für Windows).

- **Updates:** kommen automatisch über den Chrome Web Store. Ein oranger Punkt am Update-Knopf zeigt ein bereites Update, ein roter Punkt eine bekannte Sicherheitslücke in der installierten Version (dazu fragt Schild einmal am Tag `docs/update.json` ab, abschaltbar).

Schild spricht über 20 Sprachen und richtet sich nach der Sprache von Chrome; außerhalb des deutschen Sprachraums heißt es Shield. Es ist kein Virenscanner, sammelt keine Daten und schickt nichts an uns.

## DNS-Schalter

Chrome lässt Erweiterungen das DNS nicht selbst ändern. Dafür `schild-dns.zip` aus den [Releases](https://github.com/Sebsauber/schild/releases/latest) entpacken und `install.cmd` starten. `uninstall.cmd` nimmt die Einstellung wieder heraus.

## Selbst bauen

```
npm install
npm run build
npm test
```

`npm run build` lädt uBlock Origin Lite und legt die fertige Erweiterung in `dist/`. `npm run zip` packt die ZIP-Dateien für ein Release und für den Chrome Web Store. Die Texte aller Sprachen liegen in `i18n/`.

## Lizenz

GPL-3.0. Die Filter und der Kern stammen aus [uBlock Origin Lite](https://github.com/uBlockOrigin/uBOL-home) von Raymond Hill, ebenfalls GPL-3.0. Die Schrift ist Google Sans Flex (SIL Open Font License 1.1), die Symbole kommen aus Material Symbols von Google (Apache-2.0).

Fehler und Wünsche bitte als [Issue](https://github.com/Sebsauber/schild/issues).
