# GOATCUP – Einrichtung (ca. 15 Minuten, kostenlos)

GitHub Pages kann nur "statische" Seiten ausliefern – Konten und eine gemeinsame Datenbank
gehen dort nicht von allein. Deshalb nutzt die Seite **Firebase** (Google, kostenloser Spark-Tarif)
für Login + Datenbank. Die Seite selbst liegt auf GitHub Pages.

Ohne Firebase läuft die Seite im **Demo-Modus** (Daten nur im eigenen Browser) – gut zum Ausprobieren.

---

## 1. Firebase-Projekt anlegen
1. https://console.firebase.google.com öffnen → **Projekt hinzufügen** → Name `goatcup` → Google Analytics kannst du ausschalten.
2. Links **Build → Authentication → Jetzt starten** → Anbieter **E-Mail/Passwort** aktivieren → Speichern.
3. Links **Build → Firestore Database → Datenbank erstellen** → Standort `europe-west3 (Frankfurt)` → **Produktionsmodus**.
4. In Firestore auf den Tab **Regeln**, den kompletten Inhalt von `firestore.rules` einfügen → **Veröffentlichen**.

## 2. Konfiguration eintragen
1. In Firebase: Zahnrad ⚙️ → **Projekteinstellungen** → unten **Meine Apps** → Web-Symbol `</>` → Name `goatcup` → **App registrieren** (Hosting NICHT anhaken).
2. Es erscheint ein Block `const firebaseConfig = { apiKey: ..., ... }`.
3. Diese Werte in `js/config.js` bei `export const firebaseConfig = { ... };` einfügen (statt `null`).
   (Der apiKey ist nicht geheim – die Sicherheit kommt aus den Firestore-Regeln.)

## 3. Auf GitHub Pages veröffentlichen
1. Neues Repository auf GitHub, z. B. `goatcup` (öffentlich).
2. Alle Dateien aus diesem Ordner hochladen (index.html, css/, js/, img/, .nojekyll …).
3. Repository → **Settings → Pages** → Source: `Deploy from a branch`, Branch `main`, Ordner `/ (root)` → Save.
4. Nach 1–2 Minuten ist die Seite unter `https://<dein-github-name>.github.io/goatcup/` erreichbar.
5. In Firebase: **Authentication → Einstellungen → Autorisierte Domains** → `<dein-github-name>.github.io` hinzufügen.

## 4. Admin-Konto anlegen – SOFORT nach dem Veröffentlichen!
1. Seite öffnen → **Profil** → **Registrieren**
2. Benutzername `Ean` und dein geheimes Passwort → Konto erstellen.
3. Fertig – dieses Konto ist automatisch Administrator (👑 Admin im Profil).

> ⚠️ Wer sich zuerst als "Ean" registriert, ist Admin. Also direkt als Erstes machen.

## 5. Link an die Spieler schicken
Jeder registriert sich selbst unter **Profil**. Tipp für's Handy: Im Browser "Zum Home-Bildschirm hinzufügen" –
dann sieht die Seite aus wie eine App.

---

## Was kann wer?
| | Spieler | Admin (Ean) |
|---|---|---|
| Turnierbaum, Spiele, Statistiken ansehen | ✅ | ✅ |
| Eigenen Namen, Geburtsdatum, Profilbild ändern | ✅ | ✅ |
| Turnier starten, Ergebnisse/Termine/Notizen eintragen | ❌ | ✅ |
| Turniere bearbeiten (Name, Datum, Platzierungen) und löschen, Ergebnisse korrigieren | ❌ | ✅ |
| Spiele löschen, Einzelspiele (Freundschaftsspiele) eintragen | ❌ | ✅ |
| Statistik jedes Spielers bearbeiten (Titel, Siege, Tore …) | ❌ | ✅ |
| Profile anderer Spieler bearbeiten/löschen, Gastspieler anlegen | ❌ | ✅ |
| Vergangene Turniere nachtragen, Admin-Rechte vergeben | ❌ | ✅ |

## Turnierformen (auch für ungerade Spielerzahlen)
Beim Starten wählt der Admin eine von drei Formen (unter **Turniere → Turnier-Rechner** kann man sie vorher für jede Spielerzahl durchspielen):

| Form | Ablauf | Freilos? |
|---|---|---|
| 🏟️ **Gruppen + K.-o.** | Gruppen (oder eine Liga), jeder gegen jeden, Sieg 3 / Remis 1 Punkt. Die Besten jeder Gruppe kommen in den K.-o.-Baum, Gruppensieger spielen gegen Zweite einer anderen Gruppe. | **Nie** |
| 🍀 **Lucky Loser** | Runde 1 spielen alle. Sieger + knappste Verlierer (geringste Tordifferenz) füllen den Baum auf. Nur bei gerader Spielerzahl. | **Nie** |
| 📊 **Liga** | Jeder gegen jeden in einer Tabelle, wahlweise mit Hin- und Rückspiel. Tabellenerster = Champion. | **Nie** |
| 🌳 **Turnierbaum (K.-o.)** | Klassischer Baum. Geht die Zahl nicht auf (2, 4, 8, 16 …), spielen einige zuerst eine Quali-Runde, die anderen sind direkt eine Runde weiter. | ja |

Der K.-o.-Baum füllt sich bei Gruppen/Lucky Loser automatisch, sobald die Vorrunde komplett gespielt ist.

## Admin-Werkzeuge
- **Turniere:** Unter „Turniere“ stehen oben der große Button **＋ Neues Turnier** (dort sind auch Turnierform-Auswahl und Vorschau), darunter laufende und vergangene Turniere mit den Top 3. Im Turnier unten: **✏️ Bearbeiten** (Name, Datum; bei nachgetragenen auch Platzierungen) und **🗑️ Turnier löschen**.
- **Spiele löschen:** Auf ein Spiel tippen → **🗑️ Spiel löschen**. Bei Turnierspielen wird das Ergebnis entfernt (die Paarung bleibt offen), Einzelspiele werden komplett gelöscht.
- **Einzelspiel:** Unter „Spiele“ → **＋ Einzelspiel eintragen** – zählt für Spiele/Siege/Tore und den direkten Vergleich, nicht als Turnier.
- **Statistik bearbeiten:** Spielerprofil → **📊 Statistik bearbeiten**. Du trägst die Gesamtwerte ein; gespeichert wird nur die Korrektur, neue Turniere zählen weiter automatisch dazu. „Auf automatisch zurücksetzen“ entfernt die Korrektur.

## Spielerkarten
Jeder Spieler hat genau eine Karte – die seltenste, die er gerade verdient. Weitere Titel erscheinen als kleine Abzeichen auf der Karte.

| Rang | Karte | Wer | Anzahl |
|---|---|---|---|
| 1 | 👑 GOAT (blau) | amtierender GOAT – Sieger des letzten Goatcups, bis jemand anderes gewinnt | 1 |
| 2 | 🏛️ Icon | hat schon mal einen Goatcup gewonnen (wird bei erneutem Sieg wieder GOAT) | beliebig |
| 3 | ⚔️ Hero | 2. Platz im letzten Goatcup | 1 |
| 4 | ⚡ Inform (schwarz/gold) | 3. Platz im letzten Goatcup | 1–2 |
| 5 | 👟 Goldener Schuh | meiste Tore insgesamt | max. 1 |
| 6 | 🤡 Pechvogel | meiste Niederlagen insgesamt | max. 1 |
| 7 | 🎂 Geburtstag | hat heute Geburtstag | beliebig |
| 8 | 🔥 On Fire | 3+ Siege in Folge | beliebig |
| 9 | 🥇 Gold | alle anderen | – |
| – | 🎖️ Ausgetreten | nur manuell: für Spieler, die nicht mehr mitspielen können | beliebig |

**Karte „Ausgetreten“ vergeben:** Spieler → „+ Spieler“ anlegen → Profil öffnen → „Bearbeiten“ (Foto) → „📊 Statistik & Karte“: Turniersiege usw. eintragen und als Karte „🎖️ Ausgetreten“ wählen. Ausgetretene Spieler tauchen beim Start eines neuen Turniers nicht in der Spielerauswahl auf (beim Nachtragen schon).

## Elo & Ruhmeshalle
Die Zahl oben links auf der Karte ist die **Elo**. Sie sammelt sich dauerhaft an und fällt nie:
Start 60 · Sieg +2 · Unentschieden +0,5 · Turnier gespielt +1 · 3. Platz +3 · 2. Platz +5 · Goatcup-Sieg +10.
Ohne Cup-Sieg ist bei **99** Schluss (🔒). Wer einen Goatcup gewinnt, kann unbegrenzt weiter leveln.
Unter **Spieler** stehen alle Sieger in der **Ruhmeshalle** nach Elo sortiert (#1 = Bester von allen), darunter die **Herausforderer**.
Die Werte (Startwert, Punkte) stehen in `js/app.js` in der Konstante `ELO` und lassen sich dort leicht ändern.

Bekommt man eine neue Spezialkarte, startet beim nächsten Öffnen des eigenen Profils eine kurze Pack-Opening-Animation.

## Wetten & Favoriten (nur während ein Turnier läuft)
Auf der Startseite erscheinen beim laufenden Turnier:
- **🏆 Wer holt den Cup?** unter dem Turnierbaum (unter der Wettbüro-Leiste): alle noch lebenden Spieler im Kartendesign mit ihrer Quote auf den Turniersieg. Antippen öffnet den **Siegertipp** (ein Tipp pro Turnier; fliegt der Spieler raus, ist der Einsatz weg, gewinnt er, wird ausgezahlt). Die Quoten ergeben sich aus den Siegertipps aller Spieler (Start-Pott nach Elo).
- **⭐ Final Four Prediction** über dem Turnierbaum, mit den echten Spielerkarten: Über ⚙️ trägt der Admin bei jedem Spieler die Anzahl seiner Votes ein; die 4 mit den meisten Votes bilden die Final Four (Gleichstand: Elo). Dort lässt sich die Final Four auch ausblenden.
- **🎲 Quoten** stehen klein in den Kacheln bei „Nächste Spiele“ (1 / X / 2, X = Remis in Gruppen-/Ligaspielen). Ein Tipp aufs Spiel öffnet das **Wettbüro**: Spieler wählen dort ihren Tipp und setzen **Goat-Coins** (🪙, Spielgeld ohne echten Wert). Jeder startet pro Turnier mit 100 🪙. Die Quoten ergeben sich aus den Einsätzen aller Spieler: Wo viel Geld drauf liegt, sinkt die Quote (zu Beginn liegt ein kleiner Start-Pott im Topf, verteilt nach Elo und Form im laufenden Turnier: Sieg stärkt, Niederlage schwächt). Man bekommt genau die angezeigte Quote; erst danach bewegt sie sich für die Nächsten, auf eigene Spiele kann man nicht wetten. Sobald das Ergebnis eingetragen ist, wird automatisch ausgezahlt; das Wettbüro unter dem Turnierbaum zeigt Guthaben, letzte Ergebnisse und die besten Tipper.
- Dafür müssen die aktuellen `firestore.rules` (Abschnitt `bets`) in der Firebase-Konsole veröffentlicht sein.

## Final Four ohne Turnier ⭐
Die Final Four Prediction (Top 4 nach Votes) steht jetzt immer auf der Startseite – auch wenn kein Turnier läuft. Votes trägt der Admin über ⚙️ bzw. „Votes eintragen“ ein; sie gelten turnierunabhängig (gespeichert im Sonder-Dokument `_ff`). Läuft ein Turnier, zeigt es dieselben Votes (nur Spieler, die mitspielen) plus Quoten zum Wetten.

## Siegerehrung 🏆
Sobald das letzte Spiel eines Turniers eingetragen ist, startet die Siegerehrung: Die verdeckte Karte des Siegers dreht sich, wird aufgedeckt, dann verwandelt sie sich (antippen) in die blaue GOAT-Karte. War vorher jemand anderes GOAT, folgt „Das Ende einer Ära“: seine GOAT-Karte wird zur weißen Icon-Karte. Hat der GOAT seinen Titel verteidigt, gibt es keine Verwandlung. Ein Cup-Sieg schlägt manuelle Karten: Wer die GOAT-Karte von Hand hatte, wird beim Turnierende auf „Automatisch“ gesetzt (mit Titel → Icon), und eine manuell gesetzte andere Karte des Siegers wird ebenfalls entfernt, damit er GOAT wird. Wiederholen: Turnierseite → Platzierungen → „🏆 Siegerehrung ansehen“ (der Stand davor wird dann aus den früheren Turnieren geschätzt). Platzierungen und der Champion im Turnierbaum werden als Spielerkarten angezeigt.

## Stoppuhr pro Spiel ⏱
In jedem Spiel gibt es eine Stoppuhr – in den Spielkacheln (Gruppen, Runde 1, nächste Spiele) rechts, in den K.-o.-Kästchen (inkl. Platz 3 und letzter Platz) unten – nur für Admins bedienbar. „⏱ Start“ startet sie, ein Tipp auf die laufende Uhr (roter Punkt) stoppt sie und öffnet sofort das Fenster zum Ergebnis-Eintragen. Wird ein Ergebnis gespeichert, während die Uhr noch läuft, stoppt sie automatisch. Die Dauer wird im Spiel gespeichert und für alle in der Kachel und in den Spieldetails angezeigt. Zurücksetzen: Spiel antippen → „Stoppuhr zurücksetzen“.

## Spiel um den letzten Platz 🤡
Beim Anlegen eines Turniers standardmäßig an (Schalter „Spiel um den letzten Platz“). Es spielen die beiden Schwächsten, die sonst gemeinsam Letzter wären: bei Gruppen die zwei schwächsten Gruppenletzten (bei einer Gruppe die letzten beiden der Tabelle), bei Lucky Loser die zwei Ausgeschiedenen mit der höchsten Niederlage, im K.-o.-Baum (ab 5 Spielern) die zwei Erstrunden-Verlierer mit der höchsten Niederlage. Sieger wird Vorletzter, Verlierer Letzter. Das Turnier ist erst fertig, wenn auch dieses Spiel gespielt ist. Laufende ältere Turniere bekommen das Spiel automatisch dazu; Ligen haben keins (die Tabelle entscheidet).

## Sounds der Live-Auslosung
Die Sounds liegen in `sfx/` (Pixabay Content License, Quellen in `sfx/QUELLEN.txt`). Austauschen: einfach eine andere MP3 mit gleichem Namen ablegen (roll, riser, hit, braam, whoosh, fanfare). In der Auslosung schaltet 🔊/🔇 den Ton.

## Le Cup (Interview)
Eigener Tab **„Le Cup“** unten links neben Profil. Alle können das Interview lesen, bearbeiten kann nur ein Admin:
**Le Cup → ✏️ Bearbeiten** → Titel, Einleitung, Fragen anlegen (＋ Frage hinzufügen, ↑ ↓ verschieben, 🗑 löschen) und unter jeder Frage bei „Antworten der Spieler“ die Antwort jedes Spielers eintragen → **💾 Speichern**.

**🐐 GOAT-Block:** Die Antworten des GOAT stehen bei jeder Frage ganz oben in einem eigenen blauen Block (auf der Startseite kommen sie auch zuerst). Welcher Spieler das ist, wird im Interview **fest gespeichert** – wird später jemand anderes GOAT, bleibt der Block trotzdem beim bisherigen. Im Editor unter „🐐 GOAT-Block“ kannst du ihn bei Bedarf selbst umstellen. Ältere Interviews legen ihn beim ersten Öffnen durch einen Admin automatisch fest.
Leere Fragen und leere Antworten werden beim Speichern weggelassen.

**Mehrere Interviews:** Le Cup zeigt oben das neueste Interview, darunter „Frühere Interviews“. Admins/Jean-Remy Cornemuse legen mit **＋ Neues Interview** weitere an (Titel, Datum, Einleitung). Im Interview: **✏️ Bearbeiten**, unten **🗑 Interview löschen**.
**Bezug auf andere Interviews:** Im Editor bei „↩ Bezug auf ein anderes Interview“ ein früheres wählen – es wird oben verlinkt, und das alte Interview zeigt „Spätere Interviews mit Bezug hierauf“. Pro Frage kann man unter „↩ Bezug auf eine frühere Frage“ eine alte Frage wählen: Dann steht die alte Frage über der neuen und bei jedem Spieler seine damalige Antwort („Damals“). **↪ Folge-Interview** legt ein neues Interview mit denselben Fragen an, jede schon mit Bezug auf die alte.
**Instagram-Stil:** Le Cup sieht aus wie ein Instagram-Profil: oben Profilkopf (Beiträge, Kommentare, Reaktionen, „by Jean-Remy Cornemuse 🇫🇷“), darunter umschaltbar Feed (☐) oder Raster (▦). Jeder Beitrag ist eine eigene Karte mit Bildern/Folien zum Wischen, ❤️ (auch Doppeltippen aufs Bild), 💬 Kommentare, ➤ Teilen (Link) und 😊 für andere Emojis. Längerer Text (z. B. Statements) wird automatisch zu Folien weiß auf Schwarz; eine kurze erste Zeile wird zum großen Zitat. **Neuer Beitrag:** ＋ Neuer Beitrag → oben Live-Vorschau, **Titelbild** (erstes Bild und Rasterbild), **Weitere Bilder** (bis 10, sortierbar), Titel, Text/Bildunterschrift, Datum; Bezug, Startseite und GOAT-Block unter „Erweiterte Einstellungen“; darunter optional Fragen & Antworten → **Teilen**. **Kommentare:** angemeldete Spieler kommentieren unter jedem Beitrag (Antworten mit @Name, Herz pro Kommentar); löschen dürfen Verfasser, Admins und Jean-Remy Cornemuse. Gespeichert in der Sammlung `lecupkommentare` – **dafür müssen die aktuellen `firestore.rules` veröffentlicht sein**, vorher bleiben Kommentare ausgeblendet.
**Teilen & Mitteilungen:** ➤ Teilen schickt am Handy das Titelbild (bei Statements die Zitat-Folie als Grafik) mit Titel und Link mit; am PC wird der Link kopiert. Oben neben dem Profil zeigt die 🔔 Glocke neue Storys, neue Beiträge und @-Erwähnungen (roter Zähler = neu). „Gelesen“ merkt sich jedes Gerät selbst.
**Profilbild von Le Cup:** Admins und Jean-Remy Cornemuse halten das Le-Cup-Profilbild lange gedrückt (oder tippen auf das ＋ daran) → **Profilbild ändern**, wählen ein Foto und passen den Ausschnitt an. Es ersetzt das Mikrofon im Profilkopf, an jedem Beitrag, in Storys und Mitteilungen („Entfernen“ bringt das Mikrofon zurück). Gespeichert als Bild `lcpb` in `lecupbilder` – keine neuen Regeln nötig.
**Storys (nur Le Cup):** Admins und Jean-Remy Cornemuse posten über das Le-Cup-Profilbild (lange drücken oder ＋ → **Story posten**) eine Story: Foto mit Text oder nur Text auf Farbe. Solange eine Story aktiv ist, hat das Le-Cup-Profilbild einen grünen Ring (grau = schon gesehen) und der Menüpunkt „Le Cup“ einen Punkt. Antippen des Profilbilds öffnet die Story im Vollbild (tippen rechts/links = weiter/zurück, gedrückt halten = Pause, nach unten wischen = schließen). Nach 24 Stunden verschwindet sie und wird beim nächsten Besuch eines angemeldeten Spielers aus der Datenbank gelöscht; vorher löschen mit 🗑 in der Story. Gespeichert in `stories` und `storybilder` – **dafür müssen die aktuellen `firestore.rules` veröffentlicht sein**. **🔔 Glocke:** zeigt allen Spielern neue Le-Cup-Storys, neue Beiträge (letzte 7 Tage) und @-Erwähnungen.
**Bilder:** Im Editor gibt es an Einleitung, Frage und jeder Antwort den Knopf **🖼 Bild** (mehrere auf einmal möglich, am PC auch Einfügen mit Strg+V). Darunter erscheint eine Vorschau: Bild ziehen = verschieben (an den linken/rechten Rand → Text läuft daneben, in der Mitte → eigene Zeile, auf den Rand eines anderen Bildes → nebeneinander), grüner Punkt = Größe. Darunter Knöpfe für links/Mitte/rechts, „Text daneben“, −/＋ und Entfernen. Im Interview öffnet ein Tipp das Bild groß. Bilder werden beim Einfügen verkleinert (max. ca. 400 KB) und beim Speichern einzeln in der Sammlung `lecupbilder` abgelegt; im Interview steht nur die Anordnung. Entfernte Bilder werden beim Speichern gelöscht. **Dafür müssen die aktuellen `firestore.rules` veröffentlicht sein.** Code: `js/lecup-bilder.js`.
**Emoji-Reaktionen:** Angemeldete Spieler können auf ein ganzes Interview (oben) und auf jede einzelne Antwort reagieren: Smiley antippen oder die Antwort lange drücken, Emoji wählen, „＋“ zeigt alle Emojis nach Kategorien mit Suche auf Deutsch (im Suchfeld geht auch die Emoji-Tastatur des Handys, z. B. für Hauttöne). Gleiche Emojis erscheinen einmal mit Anzahl daneben. Pro Person ein Emoji je Antwort; dasselbe Emoji nochmal wählen entfernt es. Tipp auf die Reaktionen zeigt, wer reagiert hat. In der Übersicht erscheinen die Reaktionen auf das jeweilige Interview klein am unteren Rand (reagieren dort: lange drücken). Gespeichert in der Sammlung `reactions` (ein Dokument pro Spieler). **Dafür müssen die aktuellen `firestore.rules` in der Firebase-Konsole veröffentlicht sein** – vorher bleiben die Reaktionen ausgeblendet. Die Emoji-Auswahl steht in `js/app.js` (`RX_QUICK`, Schnellauswahl) und `js/emojis.js` (alle), die Suchbegriffe in `js/emoji-suche.js`.
Alle Interviews liegen weiter im Dokument `_lecup` (Feld `interviews`) – keine neuen Firestore-Regeln nötig. Das bisherige Interview wird automatisch übernommen.

Mit dem Schalter „Auf der Startseite durchlaufen lassen“ erscheinen die Fragen auf der Startseite zwischen GOAT-Karte und Turnier: Die Frage bleibt stehen, die Antworten wischen einzeln durch, danach kommt die nächste Frage.
**Rolle „Jean-Remy Cornemuse“:** Ein Admin kann auf dem Profil eines Spielers (mit eigenem Konto) unter „Admin“ den Knopf **„🎙️ Zum Jean-Remy Cornemuse machen“** drücken. Dieser Spieler darf dann die Le-Cup-Seite bearbeiten – sonst nichts. Er wird im Interview oben als Redaktion angezeigt. Es kann mehrere geben.
Dafür müssen die aktuellen `firestore.rules` in der Firebase-Konsole veröffentlicht sein (Firestore → Regeln → Inhalt komplett ersetzen → Veröffentlichen).
Technisch liegt das Interview als Dokument `_lecup` in der Sammlung `tournaments` – dafür müssen die Firestore-Regeln nicht geändert werden.

## Vergangene Turniere nachtragen
**Turniere → + Neu → „Vergangenes nachtragen“**: Name, Datum, Teilnehmer und Platzierungen (mindestens den Sieger) eintragen.
Zählt sofort für Titel, Statistiken und das GOAT-Logo am Profilbild. Später über „Bearbeiten“ auf der Turnierseite änderbar.

## Weitere Admins
Auf dem Profil eines Spielers (mit eigenem Konto) gibt es für Admins den Knopf **„Zum Admin machen“** bzw. **„Admin-Rechte entziehen“**.
Ean ist Haupt-Admin und kann weder gelöscht noch herabgestuft werden.

## Testen ohne echte Daten
Hängt man `?demo` an die Adresse (z. B. `https://eanaq-cy.github.io/goatcup/?demo`), läuft die Seite im Demo-Modus nur im eigenen Browser –
dort kann man unter Profil Beispieldaten laden und alles gefahrlos ausprobieren.

## Sonstiges
- **GOAT-Logo**: Der Sieger des zuletzt beendeten Turniers bekommt automatisch das Goatcup-Logo am Profilbild und auf seiner GOAT-Karte (statt einer Krone).
- **Unentschieden** in K.-o.-Spielen: Admin trägt dann zusätzlich das Elfmeterschießen ein.
- **Ergebnis korrigiert**: Folgespiele, deren Paarung sich dadurch ändert, werden automatisch zurückgesetzt.
- **Gastspieler**: Spieler ohne eigenes Konto (legt der Admin unter Spieler → "+ Spieler" an).
- Profilbilder werden auf 320×320 verkleinert und direkt in der Datenbank gespeichert (kein kostenpflichtiger Speicher nötig).
- Passwort vergessen? Gibt es (ohne echte E-Mail) nicht automatisch – in Firebase unter Authentication kann das Konto gelöscht
  und neu registriert werden.

## Lokal testen
```
python -m http.server 8770
```
dann http://localhost:8770 öffnen (direktes Öffnen der index.html per Doppelklick geht wegen der JS-Module nicht).
