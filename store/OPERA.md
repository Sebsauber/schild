# Shield für Opera und Opera GX einreichen

Opera und Opera GX holen Erweiterungen aus demselben Katalog, addons.opera.com. Ein Eintrag dort reicht für beide.
Automatische Updates bekommt in Opera nur, wer Shield aus diesem Katalog installiert hat: Opera sucht Updates in seinem
eigenen Katalog unter der ID der Erweiterung. So beschreiben es Opera-Mitarbeiter im Opera-Forum, selbst gemessen habe
ich es nicht. Wer Shield in Opera aus dem Chrome Web Store holt, bleibt womöglich auf seiner Version stehen.

Dauer: etwa 15 Minuten. Danach prüft Opera jede Version von Hand. Laut Berichten im Opera-Entwicklerforum dauert das
manchmal Wochen, auch bei Updates.

## Was im Opera-Paket anders ist

`npm run zip` baut neben den Chrome-Zips auch `shield-opera-<Version>.zip`. Der Code ist derselbe, Shield erkennt Opera
beim Start selbst. Im Paket fehlen nur Teile, die in Opera nichts tun. Operas Prüfer lehnen ungenutzte Dateien und
Berechtigungen ab.

- `nativeMessaging` und `app/dns.ps1`: Der DNS-Helfer schreibt Chromes Richtlinie, die Opera nicht liest. In Opera wählst
  du den DNS-Dienst im Shield-Menü, Shield kopiert die Adresse und öffnet die passende Seite in Operas Einstellungen.
- `privacy`: Operas Schalter „Schütze mich vor bösartigen Websites“ hängt nicht an dieser Chrome-Einstellung (in Opera 141
  in beide Richtungen gemessen). Shield öffnet dafür Operas Sicherheitsseite.
- Sprachen: nur die 22, in die Shield selbst übersetzt ist, dazu britisches Englisch. Opera verlangt für jede mitgelieferte
  Sprache einen übersetzten Namen und eine übersetzte Beschreibung; uBlock Origin lässt seine unübersetzten Sprachen im
  Opera-Paket aus demselben Grund weg. Wer Opera etwa auf Dänisch oder Thai nutzt, sieht Shield auf Englisch. Im Eintrag
  bekommt jede dieser 23 Sprachen eine eigene Übersetzung: Die Kurzbeschreibung (Summary) übernimmt Opera aus dem Paket,
  die lange Beschreibung (Description) nicht. Die Beschreibungen für die 21 Sprachen außer Englisch und Deutsch liegen in
  `store/opera/texte/` (`en-GB.txt` ist der englische Text).
- Dateien: Die zwei CodeMirror-Lizenzdateien enden auf `.LICENSE.txt`, und das Zip ist ein schlichtes Standard-Zip ohne
  Ordnereinträge (`tools/zipdir.py`). Operas Uploader prüft Manifest, Sprachdateien und Dateitypen streng. `.bin` lehnt er
  ab („Invalid type on file: app/data/known.bin“, gemessen am 08.12.2026), deshalb liegt die Liste echter Seiten seit 1.7.4
  in allen Paketen als Base64-Text in `app/data/known.txt`. Im Quellcode und im Branch `data` bleibt sie `known.bin`.

Geprüft mit Opera 141 (Chromium 158) und dem ausgepackten Opera-Paket: alle 22 Zeilen von `npm test` grün, dazu das echte
Popup aus der Symbolleiste ohne einen Eintrag in der Fehlerliste. Opera GX ist noch nicht getestet.

## Einreichen

1. https://addons.opera.com/developer/ öffnen und mit deinem Opera-Konto anmelden. Ohne Konto dort eins anlegen.
2. Erweiterung hochladen: `shield-opera-<Version>.zip` mit der höchsten Nummer aus dem Projektordner. Sie hängt auch am
   GitHub-Release.
3. Die Felder mit den Angaben unten füllen, Bilder hochladen. Eingereicht wird mit **Submit changes** im Reiter General
   der Version.
4. Nach der Freigabe schick mir die Adresse des Eintrags (etwa `https://addons.opera.com/de/extensions/details/…`). Dann
   bekommen Opera-Nutzer auf der Webseite einen eigenen Knopf zu diesem Eintrag.

Drei Fallen, zwei davon auch aus dem Opera-Forum bekannt:

- „Upload Error (500)“ kommt von Operas Server, schon beim Hochladen der Teilstücke: Der Uploader schickt das Zip in
  1-MB-Stücken, drei gleichzeitig. Am 08.12.2026 bekam ein Stück eine leere 500-Antwort, bei einem anderen Versuch hing
  ein Stück 138 Sekunden. Mit einem Stück nach dem anderen lief der Upload in Sekunden durch (in der Konsole der
  Upload-Seite vor dem Klick: `angular.element(document.querySelector('[flow-init]')).scope().$flow.opts.simultaneousUploads = 1`).
  Sonst hilft ein neuer Versuch. Vorher unter https://addons.opera.com/developer/ nachsehen, ob schon ein halber Eintrag
  entstanden ist. Wenn ja, dort weitermachen statt neu hochzuladen.
- Einen Eintrag nie löschen, auch keinen Entwurf. Opera hält den Namen danach fest, ein neuer Upload scheitert dann mit
  „A package with this name already exists“. Neue Versionen kommen immer über **Upgrade**.
- Screenshots: Am 08.12.2026 nahm Opera kein einziges Bild an. Der Datei-Upload selbst klappt (200), danach hängt Operas
  eigene Seite das Bild mit `{"screenshots":{"file_id":…}}` an die Version und bekommt 500, beim ersten Versuch erst nach
  81 Sekunden. Gemessen mit den vier PNGs, einem 612 × 408-JPEG und sogar mit dem 64-Pixel-Symbol, das Opera selbst aus
  dem Paket gezogen hatte (auch als Symbol statt Screenshot). Alle anderen Felder speicherten normal. Der Fehler liegt
  bei Opera. Später neu versuchen; hält er an, über den Reiter Conversation des Eintrags den Prüfern schreiben.

## Felder

Stand 08.12.2026, abgelesen im Formular. Das Formular ist englisch.

Seite des Eintrags (https://addons.opera.com/developer/package/310292/), Reiter **General**:

- **Name:** kommt aus der Erweiterung („Shield: Ad, Pop-up & Tracker Blocker“) und lässt sich nur bis zur ersten
  Veröffentlichung ändern. „Opera“ darf laut Operas Regeln nicht im Namen stehen und steht auch nicht drin.
- **Category:** Privacy & Security
- **I want my extension to be available for auto-publishing:** an. Opera prüft dann zuerst automatisch und gibt frei,
  wenn alles passt.
- **Hide the add-on from search results and give it a hard to guess URL:** aus.
- Reiter **Conversation**: Nachrichten an die Prüfer. Ein eigenes Feld für Prüferhinweise gibt es nicht.

Seite der Version, Reiter **General**:

- **Service website URL:** https://sebsauber.github.io/schild/
- **Extension support page URL:** https://github.com/Sebsauber/schild/issues
- **Extension source code URL (public):** https://github.com/Sebsauber/schild
- **Extension source code URL (required only for Opera moderators):** https://github.com/Sebsauber/schild/tree/v<Version>
  (der Tag muss auf GitHub schon stehen)
- **Build instructions:** der Text unter „Bauanleitung“ unten, mit der aktuellen Version
- **License URL:** https://github.com/Sebsauber/schild/blob/v<Version>/LICENSE
- **Privacy policy URL:** https://sebsauber.github.io/schild/privacy.html (englisch; die deutsche Fassung ist
  `datenschutz.html`)

Reiter **Media**:

- **Screenshots:** `store/opera/en/screenshot-1.png` bis `-4.png` (800 × 500, Operas Obergrenze ist 800 × 600). Die
  Bilder gelten für alle Sprachen. Bild 5 aus dem Chrome-Eintrag fehlt mit Absicht: Es zeigt den Windows-Helfer für
  Chromes DNS, den es in Opera nicht gibt.
- **Icon:** holt Opera selbst aus dem Paket (64 × 64), nichts hochladen.
- **Extension video URL:** leer.

Reiter **Translations**: je Sprache Summary, Description und Changelog. Summary steht schon da (aus dem Paket), die
Description kommt für Englisch und Deutsch von unten, für die übrigen 21 Sprachen aus `store/opera/texte/`.

### Bauanleitung (Build instructions)

```
Tested on Windows 11 with Node.js 24.16.0, npm 11.13.0 and Python 3.11.0. The build reads and writes zip files with Windows' built-in tar.exe; on macOS the system tar works the same way.

1. git clone https://github.com/Sebsauber/schild.git
2. cd schild
3. git checkout v1.7.4
4. npm ci
5. npm run zip

npm run zip downloads uBOLite_2026.1204.2038.chromium.zip from the official uBOL release (https://github.com/uBlockOrigin/uBOL-home/releases/tag/2026.1204.2038), applies the changes documented in tools/build.mjs and writes shield-opera-1.7.4.zip, with the same files as the uploaded package, to the project folder.
```

### Kurzbeschreibung (Summary)

```
All your blockers in one: stops sneaky pop-ups, ads, trackers, dangerous sites and risky downloads. With a guide to filtering DNS.
```

```
Alle Blocker in einem: stoppt heimliche Pop-ups, Werbung, Tracker, gefährliche Seiten und riskante Downloads. Hilft beim DNS-Filter.
```

### Beschreibung (Englisch)

```
Every blocker. One extension.

Shield replaces the pile of ad blockers, pop-up blockers, cookie banner hiders and security add-ons you used to need. It stops ads, trackers, cookie banners, sneaky pop-ups, fake look-alike sites and risky downloads, and it does it with one clean, fast extension. Works in Opera and Opera GX.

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
If an address is on a list for malware, phishing or scams, Shield stops the page before it loads. In its settings, Shield also takes you straight to Opera's own protection against malicious sites.

Filtering DNS, step by step
Pick AdGuard DNS, DNS4EU, Mullvad, Quad9, Cloudflare or your own server right in the Shield menu. Shield copies the address, opens the right page in Opera's settings and tells you where to paste it. Ad domains then fail before a connection is even made. Opera does not let extensions change the DNS themselves, so you paste the address once yourself.

Block notification prompts
On request, websites can no longer ask to send you notifications.

YOUR PRIVACY

Shield collects no data and sends nothing to us on its own. Only if you send a report yourself with "Report a problem" does it reach us, with exactly the details you tick. Counters and settings stay in your browser. There is no account and no tracking. Once a day Shield fetches a small file of security alerts from its website, so it can warn you with a red dot if your version has a known flaw. You can turn this off in the settings. Every 15 minutes it also loads newly reported scam and malware addresses (as checksums only) and checks pages and downloads against them on your computer; the pages you visit are never sent anywhere. The source code is public on GitHub.

Developed in Germany. Available in more than 20 languages, and it follows the language of your browser.

Pause any time: click the Shield icon in the toolbar or in Opera's extensions menu, then the big round button at the top left. Protection is then off for that site.

Shield is free. If it saves you from pop-up hell, a small tip on the website keeps it going.

Shield builds on uBlock Origin Lite by Raymond Hill (GPL-3.0). Shield is not a virus scanner.
```

### Beschreibung (Deutsch)

```
Alle Blocker. Eine Erweiterung.

Shield ersetzt den Stapel aus Werbeblockern, Pop-up-Blockern, Cookie-Banner-Ausblendern und Sicherheits-Erweiterungen, den du bisher gebraucht hast. Es stoppt Werbung, Tracker, Cookie-Banner, heimliche Pop-ups, nachgemachte Seiten und riskante Downloads, mit einer einzigen schlanken Erweiterung. Läuft in Opera und Opera GX.

WAS SHIELD MACHT

Pop-up-Sperre, die Klicks versteht
Viele Streaming- und Downloadseiten legen eine unsichtbare Fläche über den Player. Dein Klick auf „Play“ öffnet dann Werbung in einem neuen Tab. Shield fängt ihn ab und meldet sich kurz. Wolltest du das Fenster doch, reicht ein Klick auf „Öffnen“.

Werbung und Tracker
Shield nutzt die bewährten Filterlisten von uBlock Origin Lite. Werbung und bekannte Tracker lädt dein Browser gar nicht erst, Seiten werden leichter und schneller.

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
Steht eine Adresse auf einer Liste für Schadsoftware, Phishing oder Betrug, stoppt Shield die Seite, bevor sie lädt. In den Einstellungen bringt Shield dich außerdem direkt zu Operas eigenem Schutz vor bösartigen Websites.

DNS mit Filter, Schritt für Schritt
Wähl im Shield-Menü AdGuard DNS, DNS4EU, Mullvad, Quad9, Cloudflare oder einen eigenen Server. Shield kopiert die Adresse, öffnet die richtige Seite in Operas Einstellungen und sagt dir, wo sie hingehört. Werbeadressen fallen dann schon vor dem Verbindungsaufbau weg. Opera lässt Erweiterungen das DNS nicht selbst ändern, deshalb fügst du die Adresse einmal selbst ein.

Benachrichtigungen sperren
Auf Wunsch dürfen Webseiten nicht mehr fragen, ob sie dir Mitteilungen schicken.

DEINE PRIVATSPHÄRE

Shield sammelt keine Daten und schickt von sich aus nichts an uns. Nur wenn du selbst über „Problem melden“ eine Meldung abschickst, kommt sie bei uns an, mit genau den Angaben, die du ankreuzt. Zähler und Einstellungen bleiben in deinem Browser. Es gibt kein Konto und kein Tracking. Einmal am Tag holt Shield von seiner Webseite eine kleine Datei mit Sicherheitswarnungen, damit es dich mit einem roten Punkt warnen kann, falls deine Version eine bekannte Lücke hat. Das lässt sich in den Einstellungen abschalten. Alle 15 Minuten lädt es außerdem neu gemeldete Betrugs- und Schadsoftware-Adressen (nur als Prüfsummen) und prüft Seiten und Downloads damit auf deinem Rechner; welche Seiten du besuchst, geht nirgendwohin. Der Quellcode ist öffentlich auf GitHub.

Entwickelt in Deutschland. In über 20 Sprachen verfügbar, Shield richtet sich nach der Sprache deines Browsers.

Jederzeit pausieren: Shield-Symbol in der Leiste oder in Operas Erweiterungsmenü anklicken, dann auf den großen runden Knopf links oben. Damit ist der Schutz für diese Seite aus.

Shield ist kostenlos. Wenn es dir Ärger mit Pop-ups erspart, hält ein kleines Trinkgeld auf der Webseite es am Laufen.

Shield baut auf uBlock Origin Lite von Raymond Hill auf (GPL-3.0). Shield ist kein Virenscanner.
```

### Hinweise an die Prüfer

Ein eigenes Feld dafür hat das Formular nicht. Der Text geht als Nachricht über den Reiter Conversation des Eintrags:

```
Shield is a content blocker built on uBlock Origin Lite 2026.1204.2038 (GPL-3.0), taken from the official GitHub release. Shield's build turns on three more of uBOL's packaged lists by default, leaves out the scriptlets of the cookie list, adds one small ruleset of its own (rulesets/main/schild-links.json), changes one function in js/scripting-manager.js, all documented in tools/build.mjs, and adds Shield's own code in /app, which is not minified. Source and build script: https://github.com/Sebsauber/schild (npm run zip builds this package as shield-opera-<version>.zip).

Single purpose: Shield protects the user while browsing. It blocks ads, trackers, cookie banners, deceptive pop-ups, known malicious sites and look-alike phishing addresses, and pauses risky downloads until the user confirms them.

Network: Shield downloads data, never code. Once a day https://sebsauber.github.io/schild/update.json (a version alert, can be turned off in the settings); every 15 minutes checksum lists of reported phishing and malware addresses from raw.githubusercontent.com/Sebsauber/schild. Visited addresses are only compared on the device and never sent. The only user data that leaves the browser is "Report a problem": it is sent only when the user presses Send, contains the user's own text, the UI language and exactly the details the user ticks, and the popup shows the exact request before sending. An AI-assisted review sees a report only if the user ticks a separate consent box.

DNS: Opera ignores DNS policies, so Shield does not touch the DNS. On the user's click it copies the chosen DNS-over-HTTPS address to the clipboard and opens chrome://settings/system, where the user pastes it. The Safe Browsing row likewise only opens chrome://settings/security.

Permissions:
- activeTab: shows the blocked items of the current tab and pauses protection on the current site.
- alarms: uBOL's periodic maintenance; the daily version alert and the 15-minute address lists.
- declarativeNetRequest: core function, blocks ads, trackers and malicious sites with the packaged lists.
- declarativeNetRequestFeedback: counts blocked requests per tab for the popup; nothing leaves the browser.
- offscreen: used by uBOL to process filter data outside the service worker.
- scripting: injects cosmetic filters and the pop-up guard into pages.
- storage, unlimitedStorage: settings, allow lists and local counters; the packaged filter data exceeds the default quota.
- userScripts: used by uBOL to apply scriptlet filters in the page context against ad and pop-up scripts.
- webNavigation: detects tabs a page opens on a click, so deceptive pop-up tabs close at once.
- downloads: pauses program files and disguised files (e.g. invoice.pdf.exe) until the user keeps or deletes them.
- contentSettings: optional setting, stops websites from asking for notification permission.
- favicon: site icons next to the sites in the allow lists.
- management (optional): requested only when the user clicks "Turn off other blockers", to list and turn off other ad blockers the user picks.
- Host permissions (<all_urls>): blocking has to work on every site the user visits.

About the uploader's warnings: favicon, offscreen and userScripts are Chromium permissions that Opera 141 grants to this package (checked with chrome.permissions.getAll()); the uploader's list does not know them yet. The calls to chrome.runtime.sendNativeMessage (app/lib.js) and chrome.privacy (app/options.js) sit in Chrome-only branches: Shield detects Opera at start and never reaches them there, which is why this package leaves out both permissions. "permissions" is the chrome.permissions API, used for the optional management permission. declarativeNetRequest, declarativeNetRequestFeedback, scripting, offscreen and userScripts are used by uBOL's engine in /js, favicon by app/options.js; "commands" is uBOL's keyboard shortcut section of the manifest.
```

## Später: Updates veröffentlichen

1. Wie für Chrome: Version in `src/manifest.json` und `package.json` erhöhen, `npm run zip`.
2. In https://addons.opera.com/developer/ beim Eintrag auf **Upgrade** und die neue `shield-opera-<Version>.zip` hochladen.
   In der neuen Version die Felder von oben prüfen (ob Opera sie aus der alten Version übernimmt, ist noch nicht gemessen)
   und die Versionsnummer in den beiden GitHub-Links und in der Bauanleitung ändern. Dann **Submit changes**.
   Opera prüft jede Version von Hand. Nach der Freigabe holt Opera das Update bei allen Nutzern aus dem Katalog von selbst.
3. Die Warnung für kritische Lücken (`docs/update.json`, siehe `LISTING.md`) gilt für Chrome und Opera gemeinsam. Solange
   Opera die reparierte Version noch prüft, zeigt Shield dort den roten Punkt und erklärt beim Klick, dass die Korrektur
   noch nicht im Store ist. Sobald Opera sie freigibt, installiert Shield sie von selbst. Das ist dasselbe Verhalten wie in
   Chrome, wenn Googles Prüfung dauert.
