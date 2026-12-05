# Schild

Alle Blocker, eine Erweiterung: Schild sperrt Werbung, Tracker, Cookie-Banner, heimliche Pop-ups, nachgemachte und gefährliche Seiten und riskante Downloads in Chrome. Entwickelt in Deutschland.

<img src="docs/img/popup-light.png" alt="Das Fenster von Schild" width="300">

**Installieren:** [Chrome Web Store](https://chromewebstore.google.com/search/Schild) · **Webseite:** https://sebsauber.github.io/schild/

## Was Schild macht

- **Pop-up-Sperre:** Klicks auf unsichtbare Flächen über Playern öffnen keine neuen Tabs mehr. Eine kurze Meldung zeigt, was gesperrt wurde.
- **Werbung und Tracker:** Filterlisten von uBlock Origin Lite, ausgewertet direkt in Chrome.
- **Downloads mit Rückfrage:** Programme und getarnte Dateien wie `rechnung.pdf.exe` warten, bis du sie freigibst.
- **Gefährliche Seiten:** Adressen auf Listen für Schadsoftware und Betrug werden vor dem Laden gestoppt.
- **Nachgemachte Seiten:** Adressen, die nur wie eine von rund 60 bekannten Banken, Shops und Diensten aussehen (`paypa1.com`, kyrillische Buchstaben, `sparkasse-login.xyz`), führen auf eine Warnseite. Die Prüfung läuft lokal (`src/app/twin.js`).
- **Cookie-Banner:** werden ausgeblendet, nie beantwortet. Die Klick-Skripte der Cookie-Liste baut Schild bewusst heraus, weil sie auf manchen Seiten zustimmen. Tracking-Parameter wie `utm_source` fallen aus Links.
- **Kurze Meldung:** nach dem Laden einer Seite drei Sekunden oben rechts, was gestoppt wurde (abschaltbar).
- **DNS mit Filter:** AdGuard DNS, DNS4EU, Mullvad, Quad9, Cloudflare oder ein eigener Server, umgestellt im Popup (Windows, einmalig eine kleine Datei starten).

- **Updates:** kommen automatisch über den Chrome Web Store. Ein oranger Punkt am Update-Knopf zeigt ein bereites Update, ein roter Punkt eine bekannte Sicherheitslücke in der installierten Version (dazu fragt Schild einmal am Tag `docs/update.json` ab, abschaltbar).

Schild spricht über 20 Sprachen und richtet sich nach der Sprache von Chrome; außerhalb des deutschen Sprachraums heißt es Shield. Es ist kein Virenscanner, sammelt keine Daten und schickt nichts an uns.

## DNS-Schalter

Chrome lässt Erweiterungen das DNS nicht selbst ändern. Im Popup unter „DNS“ auf „Datei laden“ klicken und die geladene `Schild-DNS.cmd` einmal starten. Sie legt das Hilfsprogramm (`helper/`) in `%LOCALAPPDATA%\Schild` ab, meldet es bei Chrome an und schaltet AdGuard DNS ein. `uninstall.cmd` in diesem Ordner nimmt alles wieder heraus.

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

Fehler und Wünsche bitte als [Issue](https://github.com/Sebsauber/schild/issues).
