# Shield im Chrome Web Store einreichen

Dauer: etwa 15 Minuten. Alles, was du brauchst, liegt in diesem Ordner.

Alles für das Formular sammelt `python tools/upload.py` im Ordner `hochladen` (mit ANLEITUNG.txt).

Für Opera und Opera GX gibt es einen eigenen Eintrag: siehe `OPERA.md`, die Dateien dafür liegen in `hochladen/opera`.

1. https://chrome.google.com/webstore/devconsole öffnen, **Neues Element**, `shield-store-<Version>.zip` mit der höchsten Nummer aus dem Projektordner hochladen.
2. Die Adresse im Browser enthält jetzt die ID (32 Buchstaben). Im Projektordner ausführen:
   `npm run store -- <ID>`
   Das trägt den Store-Link auf der Webseite und im README ein, erlaubt der ID das DNS-Hilfsprogramm, baut neu, committet, pusht und ersetzt `shield-dns.zip` im GitHub-Release.
3. Die Felder unten ausfüllen, Bilder hochladen, **Zur Überprüfung einreichen**.

Name und Kurzbeschreibung kommen automatisch aus der Erweiterung, in allen Sprachen der Erweiterung.

## Tab „Store-Eintrag“

- **Kategorie:** Datenschutz und Sicherheit (Privacy & Security)
- **Sprache:** Englisch ist die Standardsprache. Unter „Sprache hinzufügen“ Deutsch anlegen und dort die deutsche Beschreibung und die Bilder aus `store/de` verwenden.
- **Symbol:** `store/icon-128.png` (96 px Bild mit 16 px Rand, wie Google es verlangt)
- **Screenshots (1280 × 800):** `store/en/screenshot-1.png` bis `-5.png`, für Deutsch `store/de/…`
- **Kleine Werbekachel (440 × 280):** `store/en/promo-small.png` bzw. `store/de/promo-small.png`
- **Marquee (1400 × 560, freiwillig):** `store/en/promo-marquee.png` bzw. `store/de/promo-marquee.png`
- **Offizielle URL:** keine
- **Startseite:** https://sebsauber.github.io/schild/
- **Support:** https://github.com/Sebsauber/schild/issues
- **Nicht jugendfrei:** nein

### Beschreibung (Englisch)

```
Every blocker. One extension.

Shield replaces the pile of ad blockers, pop-up blockers, cookie banner hiders and security add-ons you used to need. It stops ads, trackers, cookie banners, sneaky pop-ups, fake look-alike sites and risky downloads, and it does it with one clean, fast extension.

WHAT SHIELD DOES

Pop-up blocker that understands clicks
Many streaming and download sites lay an invisible layer over the video player. Your click on "Play" opens an ad in a new tab. Shield catches it and shows a short notice. If you did want the window, one click on "Open" brings it back.

Ads and trackers
Shield uses the proven filter lists of uBlock Origin Lite. Ads and known trackers are never loaded, which makes pages lighter and faster.

Cookie banners out of the way
Shield hides cookie banners without clicking anything for you: it neither accepts nor rejects, so sites that refuse visitors who decline keep working. Tracking parameters such as utm_source or fbclid are removed from links.

Warning about fake sites
Addresses like paypa1.com, sparkasse-login.xyz or a PayPal address written with Cyrillic letters only look like the real thing. Shield compares the address with more than 300 brands that are being imitated right now and shows a warning page with a link to the real site. An unknown page that asks for a password, card or wallet words while dressing up as a brand gets a warning too, with the reasons. The check runs entirely on your device.

Hints about fake shops
On German-language shops Shield looks for the imprint that says who runs the shop. Fake shops often leave it out, real shops almost never do. If Shield finds none, not even after you scroll down and not on the shop's own imprint and contact pages, a yellow card suggests paying only with buyer protection. Nothing is blocked; one click hides the card or trusts the shop for good. Turn it on in the settings.

See what was stopped
After a page loads, a small note at the top right shows for three seconds what Shield stopped there, only when something was actually blocked. You can turn it off.

Downloads that ask first
Programs (.exe, .msi, .bat and more) and disguised files such as invoice.pdf.exe are paused until you decide. Sites you trust go on an allow list.

Dangerous sites stay shut
If an address is on a list for malware, phishing or scams, Shield stops the page before it loads. Shield also shows whether Chrome's own Safe Browsing protection is turned on.

Filtering DNS in one click
Switch Chrome's secure DNS to AdGuard DNS, DNS4EU, Mullvad, Quad9, Cloudflare or your own server, right in the Shield menu. Ad domains then fail before a connection is even made. Chrome does not let extensions change the DNS themselves, so Shield gives you one small file to run once (Windows only). It stays in your user folder and can be removed again.

Block notification prompts
On request, websites can no longer ask to send you notifications.

YOUR PRIVACY

Shield collects no data and sends nothing to us on its own. Only if you send a report yourself with “Report a problem” does it reach us, with exactly the details you tick. Counters and settings stay in your browser. There is no account and no tracking. Once a day Shield fetches a small file of security alerts from its website, so it can warn you with a red dot if your version has a known flaw. You can turn this off in the settings. Every 15 minutes it also loads newly reported scam and malware addresses (as checksums only) and checks pages and downloads against them on your computer; the pages you visit are never sent anywhere. The source code is public on GitHub.

Developed in Germany. Available in more than 20 languages, and it follows the language of your browser.

Pause any time: click the Shield icon in the toolbar, then the big round button at the top left. Protection is then off for that site.

Shield is free. If it saves you from pop-up hell, a small tip on the website keeps it going.

Shield builds on uBlock Origin Lite by Raymond Hill (GPL-3.0). Shield is not a virus scanner.
```

### Beschreibung (Deutsch)

```
Alle Blocker. Eine Erweiterung.

Shield ersetzt den Stapel aus Werbeblockern, Pop-up-Blockern, Cookie-Banner-Ausblendern und Sicherheits-Erweiterungen, den du bisher gebraucht hast. Es stoppt Werbung, Tracker, Cookie-Banner, heimliche Pop-ups, nachgemachte Seiten und riskante Downloads, mit einer einzigen schlanken Erweiterung.

WAS SHIELD MACHT

Pop-up-Sperre, die Klicks versteht
Viele Streaming- und Downloadseiten legen eine unsichtbare Fläche über den Player. Dein Klick auf „Play“ öffnet dann Werbung in einem neuen Tab. Shield fängt ihn ab und meldet sich kurz. Wolltest du das Fenster doch, reicht ein Klick auf „Öffnen“.

Werbung und Tracker
Shield nutzt die bewährten Filterlisten von uBlock Origin Lite. Werbung und bekannte Tracker lädt Chrome gar nicht erst, Seiten werden leichter und schneller.

Cookie-Banner aus dem Weg
Shield blendet Cookie-Banner aus, ohne für dich zu klicken: Es stimmt weder zu noch lehnt es ab. So bleiben auch Seiten offen, die Besucher nach einem Nein aussperren. Tracking-Anhänge wie utm_source oder fbclid verschwinden aus Links.

Warnung vor nachgemachten Seiten
Adressen wie paypa1.com, sparkasse-login.xyz oder eine PayPal-Adresse mit kyrillischen Buchstaben sehen nur echt aus. Shield vergleicht die Adresse mit über 300 Marken, die gerade nachgemacht werden, und zeigt eine Warnseite mit Link zur echten Seite. Fragt eine unbekannte Seite nach Passwort, Karte oder Wallet-Wörtern und gibt sich als Marke aus, warnt Shield ebenfalls und nennt die Gründe. Geprüft wird nur auf deinem Gerät.

Hinweis bei Fake-Shops
Auf deutschsprachigen Shops sucht Shield das Impressum, also die Angabe, wer hinter dem Shop steht. Bei Fake-Shops fehlt es oft, bei echten Shops fast nie. Findet Shield keins, auch nicht nach dem Herunterscrollen und auf den Impressum- und Kontaktseiten des Shops, rät eine gelbe Karte, nur mit Käuferschutz zu bezahlen. Gesperrt wird nichts. Ein Klick blendet die Karte aus oder merkt sich den Shop als vertrauenswürdig. Einschalten lässt sich der Hinweis in den Einstellungen.

Sehen, was gestoppt wurde
Nach dem Laden einer Seite zeigt eine kleine Meldung oben rechts drei Sekunden lang, was Shield dort gestoppt hat, aber nur, wenn wirklich etwas blockiert wurde. Lässt sich abschalten.

Downloads mit Rückfrage
Programme (.exe, .msi, .bat und mehr) und getarnte Dateien wie rechnung.pdf.exe hält Shield an, bis du entscheidest. Seiten, denen du vertraust, kommen auf eine Liste.

Gefährliche Seiten bleiben zu
Steht eine Adresse auf einer Liste für Schadsoftware, Phishing oder Betrug, stoppt Shield die Seite, bevor sie lädt. Außerdem zeigt Shield, ob Chromes eigener Schutz Safe Browsing eingeschaltet ist.

DNS mit Filter per Klick
Stell das sichere DNS von Chrome direkt im Shield-Menü auf AdGuard DNS, DNS4EU, Mullvad, Quad9, Cloudflare oder einen eigenen Server um. Werbeadressen fallen dann schon vor dem Verbindungsaufbau weg. Chrome lässt Erweiterungen das DNS nicht selbst ändern, deshalb gibt dir Shield eine kleine Datei, die du einmal startest (nur Windows). Sie bleibt in deinem Benutzerordner und lässt sich wieder entfernen.

Benachrichtigungen sperren
Auf Wunsch dürfen Webseiten nicht mehr fragen, ob sie dir Mitteilungen schicken.

DEINE PRIVATSPHÄRE

Shield sammelt keine Daten und schickt von sich aus nichts an uns. Nur wenn du selbst über „Problem melden“ eine Meldung abschickst, kommt sie bei uns an, mit genau den Angaben, die du ankreuzt. Zähler und Einstellungen bleiben in deinem Browser. Es gibt kein Konto und kein Tracking. Einmal am Tag holt Shield von seiner Webseite eine kleine Datei mit Sicherheitswarnungen, damit es dich mit einem roten Punkt warnen kann, falls deine Version eine bekannte Lücke hat. Das lässt sich in den Einstellungen abschalten. Alle 15 Minuten lädt es außerdem neu gemeldete Betrugs- und Schadsoftware-Adressen (nur als Prüfsummen) und prüft Seiten und Downloads damit auf deinem Rechner; welche Seiten du besuchst, geht nirgendwohin. Der Quellcode ist öffentlich auf GitHub.

Entwickelt in Deutschland. In über 20 Sprachen verfügbar, Shield richtet sich nach der Sprache deines Browsers.

Jederzeit pausieren: Shield-Symbol in der Leiste anklicken, dann auf den großen runden Knopf links oben. Damit ist der Schutz für diese Seite aus.

Shield ist kostenlos. Wenn es dir Ärger mit Pop-ups erspart, hält ein kleines Trinkgeld auf der Webseite es am Laufen.

Shield baut auf uBlock Origin Lite von Raymond Hill auf (GPL-3.0). Shield ist kein Virenscanner.
```

## Tab „Datenschutz“

**Einziger Zweck (Single purpose):**

```
Shield protects the user while browsing: it blocks ads, trackers, cookie banners, deceptive pop-ups, known malicious sites and look-alike phishing addresses, and pauses risky downloads until the user confirms them.
```

**Begründungen für die Berechtigungen:**

| Berechtigung | Begründung |
|---|---|
| activeTab | Shows the number of blocked items for the current tab in the popup and lets the user pause protection on the current site. |
| alarms | Used by the uBlock Origin Lite engine to schedule periodic maintenance of its filter state, and once a day to check the extension's own website for security alerts about outdated versions (the user can turn this off). |
| declarativeNetRequest | Core function: blocks ads, trackers and malicious sites using packaged filter lists. |
| declarativeNetRequestFeedback | Counts which requests were blocked in a tab so the popup can show the numbers. Nothing leaves the browser. |
| offscreen | Used by the uBlock Origin Lite engine to process filter data outside the service worker. |
| scripting | Injects cosmetic filters and the pop-up guard into pages so hidden click traps cannot open new tabs. |
| storage | Saves the user's settings, allow lists and local counters. |
| unlimitedStorage | The packaged filter data is larger than the default storage quota. |
| userScripts | Used by the uBlock Origin Lite engine to apply scriptlet filters in the page context, needed to neutralize ad and pop-up scripts. |
| webNavigation | Detects tabs that a page opens on a click, so deceptive pop-up tabs can be closed immediately. |
| downloads | Pauses program files and disguised files (e.g. invoice.pdf.exe) until the user chooses to keep or delete them. |
| contentSettings | Optional setting chosen by the user: blocks websites from asking for notification permission. |
| privacy | Reads whether Chrome Safe Browsing is on and lets the user turn it on with one click in the settings. |
| nativeMessaging | Talks to an optional helper program the user installs separately to switch Chrome's secure DNS to a filtering DNS provider. Without the helper nothing happens. |
| downloads (helper) | The same permission also saves the helper's setup file when the user clicks "Get file" in the popup. |
| favicon | Shows site icons next to the sites in the allow lists. |
| management (optional) | Requested only when the user clicks "Turn off other blockers": lists other active ad blockers and turns off the ones the user selects. |
| Host permissions (<all_urls>) | Blocking ads, trackers, pop-ups and malicious sites has to work on every website the user visits. |

**Remote-Code:** Nein, ich verwende keinen Remote-Code. (Alle Filter und Skripte sind im Paket. Die Adresslisten `phish.bin`, `fresh.bin` (alle 15 Minuten) und `malware.bin` und die tägliche Ausnahmeliste `exempt.bin` sind reine Daten, Prüfsummen von Adressen, kein ausführbarer Code. Seit 1.7.2 kommen ebenso täglich `brands.json` und `known.bin` aus dem Branch `data`: Marken, Wortlisten und Prüfsummen, dieselben Daten wie im Paket, auch kein Code.)

**Datennutzung (seit 1.7.0 neu):** Diese drei ankreuzen, weil „Problem melden“ sie überträgt, wenn der Nutzer selbst sendet und es ankreuzt: **Personenbezogene Daten** (freiwillige E-Mail-Adresse), **Persönliche Kommunikation** (der Text der Meldung), **Webprotokoll** (Name und Pfad der gemeldeten Seite). Alles andere bleibt leer. Die drei Bestätigungen stimmen weiter: kein Verkauf, nur für den einzigen Zweck (Fehler beheben), keine Kreditwürdigkeit. (Die tägliche Abfrage der `update.json` und der Abruf der Adresslisten alle 15 Minuten schicken nichts mit; GitHub sieht dabei nur die IP-Adresse wie bei jedem Seitenaufruf, und du bekommst davon nichts zu sehen. Der Abgleich mit besuchten Seiten passiert nur lokal.) Dann die drei Bestätigungen ankreuzen (das musst du selbst tun, weil du damit für dein Konto zusicherst).

**Datenschutzerklärung:** https://sebsauber.github.io/schild/datenschutz.html

## Tab „Vertrieb“

- Sichtbarkeit: Öffentlich
- Regionen: alle
- Falls der Store nach dem Händlerstatus (Trader/Non-Trader nach dem Digital Services Act) fragt: Das ist deine rechtliche Entscheidung. Eine kostenlose Erweiterung mit freiwilligem Trinkgeld spricht eher für „Kein Händler“. Als Händler würden Anschrift, Telefon und E-Mail öffentlich im Store stehen.

## Später: Updates veröffentlichen

Neue Versionen von uBlock Origin Lite meldet die GitHub Action `uBOL update` von selbst: Sie prüft jeden Morgen, baut bei einer neuen Version die Store-Zip, legt einen Branch `ubol-<Version>` und einen Release-Entwurf mit der Zip an und öffnet ein Issue, das dich benachrichtigt. Dann nur noch lokal testen, Zip hochladen, Branch mergen.

1. Version in `src/manifest.json` und `package.json` erhöhen, `npm run zip`.
2. In der Devconsole unter **Paket** die neue `shield-store-<Version>.zip` hochladen und einreichen. Nach der Prüfung holt Chrome das Update bei allen Nutzern von selbst (meist innerhalb weniger Stunden).
3. **Nur bei einer kritischen Sicherheitslücke:** in `docs/update.json` bei `critical` die erste reparierte Version eintragen, zum Beispiel `{ "critical": "1.0.1" }`, committen und pushen. Alle älteren Versionen zeigen dann innerhalb eines Tages einen roten Punkt und ein „!“ am Symbol und holen sich das Update sofort, sobald es im Store ist. Erst eintragen, wenn die reparierte Version eingereicht ist.
