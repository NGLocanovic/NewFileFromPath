# New File from Path

Rechtsklick auf einen Ordner im Explorer → **„Neue Datei aus Pfad…“**. Die Extension schlägt einen Dateinamen vor, der aus dem Ordnerpfad, dem Datum, einem Zähler und weiteren Platzhaltern zusammengesetzt wird. Welche Vorlage verwendet wird, legst du in den Einstellungen fest, auch abhängig vom Ordner.

```
Projekte/Alpha/Daten   ──Rechtsklick──▶   2026-12-07_Alpha-Daten_01.csv
```

## Ablauf

1. Rechtsklick auf einen Ordner im Explorer → **Neue Datei aus Pfad…** (geht auch über die Befehlspalette; dann wird der Ordner der aktiven Datei verwendet).
2. Die erste passende **Regel** aus `newFileFromPath.rules` bestimmt die Vorlage. Passt keine, gilt `newFileFromPath.defaultTemplate`.
3. Hat die Regel mehrere Vorlagen, erscheint eine Auswahlliste mit Vorschau.
4. Der Name erscheint in einem Eingabefeld und kann noch angepasst werden. Der Name ohne Endung ist markiert, oder der mit `{select:…}` markierte Teil.
5. Die Datei wird angelegt (fehlende Unterordner gleich mit) und geöffnet.

## Platzhalter

Allgemeine Form: `{name[offset][:argument][|umwandlung[:arg]]...}`

### Ordner und Pfad

Die Ordner werden vom angeklickten Ordner aus **nach oben** durchnummeriert. Beispiel: Workspace `ws`, angeklickt `ws/Projekte/Alpha/Daten`:

| Index | 0 | 1 | 2 | 3 |
|---|---|---|---|---|
| Ordner | `Daten` | `Alpha` | `Projekte` | `ws` |
| negativ | -4 | -3 | -2 | -1 |

Negative Indizes zählen von oben (Workspace-Ordner = `-1`). Außerhalb eines Workspaces endet die Liste beim obersten Ordner unterhalb des Laufwerks.

| Platzhalter | Ergebnis | Bedeutung |
|---|---|---|
| `{folder}` | `Daten` | angeklickter Ordner (= `{folder:0}`) |
| `{folder:1}` / `{parent}` | `Alpha` | übergeordneter Ordner |
| `{folder:2}` / `{grandparent}` | `Projekte` | Ordner darüber |
| `{folder:N}` | … | beliebig viele Ebenen nach oben, leer wenn es die Ebene nicht gibt |
| `{folder:-1}` / `{root}` | `ws` | oberster Ordner (Workspace) |
| `{root:1}` | `Projekte` | erste Ebene unterhalb des Workspace, `{root:2}` die zweite usw. |
| `{path}` | `ws_Projekte_Alpha_Daten` | ganzer Pfad bis zur Wurzel |
| `{path:2..0}` | `Projekte_Alpha_Daten` | Bereich von Ebene 2 bis 0 |
| `{path:1..0:-}` | `Alpha-Daten` | Bereich mit eigenem Trennzeichen |
| `{path:0..2: }` | `Daten Alpha Projekte` | umgekehrte Reihenfolge (von unten nach oben) |
| `{path:..1}` | `ws_Projekte_Alpha` | offener Anfang = ab Wurzel |
| `{path:2..}` | `Projekte_Alpha_Daten` | offenes Ende = bis zum angeklickten Ordner |
| `{path:-2..0}` | `Projekte_Alpha_Daten` | ab erster Ebene unter dem Workspace |
| `{path:1..0:/}` | `Alpha/Daten` | mit `/` entstehen Unterordner |
| `{relpath}` | `Projekte_Alpha_Daten` | Pfad relativ zum Workspace (ohne Workspace-Namen), `{relpath:-}` mit eigenem Trenner |
| `{workspace}` | `ws` | Name des Workspace-Ordners |
| `{depth}` | `3` | Tiefe unterhalb des Workspace |

Bereiche `A..B` laufen immer **von A nach B**. Ist A größer, ergibt das die natürliche Reihenfolge von oben nach unten. Indizes außerhalb des Pfads werden abgeschnitten. Das Standard-Trennzeichen stellst du mit `newFileFromPath.pathSeparator` ein (Standard `_`).

### Datum und Uhrzeit

| Platzhalter | Beispiel | |
|---|---|---|
| `{date}` | `2026-12-07` | Format aus `newFileFromPath.dateFormat` |
| `{date:YYYYMMDD_HHmmss}` | `20261207_221005` | beliebiges Format |
| `{time}` | `22-10` | Format aus `newFileFromPath.timeFormat` |
| `{date+1d}` / `{date-2w:DD.MM.YYYY}` | `2026-12-08` | Offset: `y` Jahr, `M` Monat, `w` Woche, `d` Tag, `h` Stunde, `m` Minute, `s` Sekunde, verkettbar: `{date+1M-1d}` |
| `{timestamp}` | `1796681405` | Unix-Zeit in Sekunden |

Formatkürzel (wie bei Moment.js / Day.js):

| Kürzel | Bedeutung | Beispiel |
|---|---|---|
| `YYYY` / `YY` | Jahr | `2026` / `26` |
| `Q` | Quartal | `4` |
| `MM` / `M` | Monat | `03` / `3` |
| `MMMM` / `MMM` | Monatsname | `Dezember` / `Dez` |
| `DD` / `D` | Tag | `07` / `7` |
| `DDDD` / `DDD` | Tag im Jahr | `341` |
| `dddd` / `ddd` / `dd` | Wochentag | `Montag` / `Mo` / `Mo` |
| `d` / `E` | Wochentag als Zahl (So=0 / Mo=1…So=7) | `1` |
| `WW` / `W` | ISO-Kalenderwoche | `50` |
| `GGGG` | Jahr der ISO-Woche | `2026` |
| `HH` / `H` | Stunde 0–23 | `09` / `9` |
| `hh` / `h` | Stunde 1–12 | `09` |
| `A` / `a` | AM/PM | `PM` / `pm` |
| `mm` / `m` | Minute | `05` |
| `ss` / `s` | Sekunde | `07` |
| `SSS` | Millisekunden | `042` |
| `X` / `x` | Unix-Zeit (s / ms) | |
| `[Text]` | wörtlicher Text | `{date:[KW]WW}` → `KW50` |

Die Sprache für Monats- und Tagesnamen kommt aus `newFileFromPath.locale` (leer = Sprache von VS Code).

> Hinweis: `:` ist in Windows-Dateinamen nicht erlaubt, also besser `HH-mm` oder `HHmm` statt `HH:mm`.

### Zähler und eindeutige Werte

| Platzhalter | Beispiel | Bedeutung |
|---|---|---|
| `{counter}` | `1` | **nächste freie Nummer**: zählt ab 1 hoch, bis es den Dateinamen im Ordner noch nicht gibt |
| `{counter:3}` | `001` | mit führenden Nullen auf 3 Stellen |
| `{counter:2:0}` | `00` | Breite 2, Start bei 0 |
| `{index}`, `{n}` | | andere Namen für `{counter}` |
| `{hash}` / `{hash:4}` | `3fa9c01e` / `b71d` | zufälliger Hex-Wert (Standard 8 Zeichen) |
| `{id}` / `{id:10}` | `k3x9qa` | zufällige Kleinbuchstaben und Ziffern (Standard 6 Zeichen) |
| `{uuid}` | `0f8e…-4…` | UUID v4 |

Der Zähler bezieht sich auf den kompletten Namen. `Daten_{date}_{counter:2}.csv` fängt also jeden Tag wieder bei `01` an.

### Weitere Platzhalter

| Platzhalter | Bedeutung |
|---|---|
| `{select:Titel}` | fügt `Titel` ein und **markiert** es im Eingabefeld, sodass du direkt lostippen kannst (`{cursor:…}` geht auch) |
| `{match}`, `{match:1}`, `{match:name}` | Treffer bzw. Gruppen aus dem `regex` der Regel |
| `{env:NAME}` | Umgebungsvariable |
| `{user}` | Benutzername am Rechner |
| `{{` / `}}` | wörtliche geschweifte Klammern |

### Umwandlungen

Mit `|` hinter jedem Platzhalter, beliebig verkettbar: `{folder:1|slug|upper}`

| Umwandlung | `Meine Kunden` → |
|---|---|
| `upper` / `lower` | `MEINE KUNDEN` / `meine kunden` |
| `capitalize` | erster Buchstabe groß |
| `title` | `Meine Kunden` (jedes Wort groß) |
| `slug` | `meine-kunden` (Umlaute → ae/oe/ue/ss) |
| `snake` / `kebab` | `meine_kunden` / `meine-kunden` |
| `camel` / `pascal` | `meineKunden` / `MeineKunden` |
| `nospace` / `nospace:_` | `MeineKunden` / `Meine_Kunden` |
| `first:N` / `last:N` | erste / letzte N Zeichen |
| `replace:alt:neu` | Text ersetzen |
| `pad:N` / `pad:N:x` | links auffüllen (Standard mit `0`) |
| `default:Text` | Ersatztext, wenn der Wert leer ist |
| `trim` | Leerzeichen am Rand entfernen |

## Einstellungen

| Einstellung | Standard | |
|---|---|---|
| `newFileFromPath.defaultTemplate` | `{folder}_{date:YYYY-MM-DD}.md` | Vorlage, wenn keine Regel passt |
| `newFileFromPath.defaultTemplateChoices` | `[]` | weitere Vorlagen zur Auswahl, wenn keine Regel passt |
| `newFileFromPath.rules` | `[]` | Regeln, siehe unten |
| `newFileFromPath.defaultContent` | `""` | Anfangsinhalt neuer Dateien |
| `newFileFromPath.askForName` | `true` | Namen vor dem Anlegen bearbeiten |
| `newFileFromPath.openAfterCreate` | `true` | Datei danach öffnen |
| `newFileFromPath.dateFormat` | `YYYY-MM-DD` | Format für `{date}` |
| `newFileFromPath.timeFormat` | `HH-mm` | Format für `{time}` |
| `newFileFromPath.pathSeparator` | `_` | Trennzeichen für `{path}` / `{relpath}` |
| `newFileFromPath.locale` | `""` | Sprache für Monats-/Tagesnamen |

Jede Einstellung zeigt in der Einstellungsoberfläche viele Beispiele. In der `settings.json` schlägt IntelliSense (Strg+Leertaste) Beispielwerte vor, und in `newFileFromPath.rules` gibt es fertige Regel-Vorlagen (Ordnername, Glob, Regex, mehrere Vorlagen, Anfangsinhalt, Datumsordner, Fallback …).

### Regeln

Jede Regel hat eine oder mehrere Bedingungen und eine Vorlage. Die **erste passende Regel gewinnt**. Alle angegebenen Bedingungen müssen zutreffen, eine Regel ohne Bedingung passt immer und eignet sich daher als letzter Eintrag. Groß-/Kleinschreibung wird ignoriert, außer du setzt `"caseSensitive": true`.

| Feld | Bedeutung |
|---|---|
| `folder` | Glob auf den Ordnernamen: `Daten`, `Daten*`, `{Daten,Data}` |
| `path` | Glob auf den Pfad relativ zum Workspace: `Projekte/*/Daten`, `**/Protokolle/**` |
| `regex` | regulärer Ausdruck auf den relativen Pfad, Gruppen als `{match:…}` |
| `workspace` | Glob auf den Workspace-Namen (Multi-Root) |
| `template` | Vorlage oder Liste von Vorlagen |
| `content` | Anfangsinhalt der Datei (gleiche Platzhalter) |
| `name` | Anzeigename in der Auswahlliste |

Beispiel für die `settings.json`:

```jsonc
"newFileFromPath.defaultTemplate": "{folder}_{date:YYYY-MM-DD}.md",
"newFileFromPath.rules": [
  {
    // Ordner "Daten" → 2026-12-07_Alpha-Daten_01.csv
    "folder": "Daten",
    "template": "{date:YYYY-MM-DD}_{path:1..0:-}_{counter:2}.csv"
  },
  {
    // Besprechungsprotokolle mit Auswahl und Kopfzeile
    "name": "Protokolle",
    "path": "**/Protokolle",
    "template": [
      "{date:YYYY-MM-DD}_Protokoll_{select:Thema}.md",
      "{date:YYYY-[KW]WW}_Wochenrunde.md"
    ],
    "content": "# Protokoll {date:DD.MM.YYYY} – {parent}\n\n"
  },
  {
    // Kundenordner: Kunde aus dem Pfad über eine Regex-Gruppe
    "regex": "^Kunden/(?<kunde>[^/]+)",
    "template": "{match:kunde|slug}_{date:YYYYMMDD}_{hash:4}.txt"
  },
  {
    // Bilder: Zeitstempel mit Millisekunden
    "folder": "{Bilder,Images}",
    "template": "IMG_{date:YYYYMMDD_HHmmss_SSS}.png"
  }
]
```

## Entwicklung

```bash
npm install
npm test                 # Unit-Tests (node:test)
npm run test:integration # startet ein VS Code und testet das Anlegen von Dateien
npm run package          # erzeugt new-file-from-path-<version>.vsix
```

Installieren: in VS Code **Erweiterungen → … → Aus VSIX installieren…** oder `code --install-extension new-file-from-path-0.2.0.vsix`.
