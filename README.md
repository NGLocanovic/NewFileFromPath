# New File from Path

Right-click a folder in the Explorer → **New File from Path…**. The extension proposes a file name built from the folder path, the date, a counter and other placeholders. You choose the template in the settings, and you can use a different one for each folder.

```
Projects/Alpha/Data   ──right-click──▶   2026-12-07_Alpha-Data_01.csv
```

## How it works

1. Right-click a folder in the Explorer → **New File from Path…** (also available from the Command Palette, where it uses the folder of the active file).
2. The first matching **rule** in `newFileFromPath.rules` picks the template. If no rule matches, `newFileFromPath.defaultTemplate` is used.
3. If there are several templates, a picker with a preview of each name is shown.
4. The name is shown in an input box so you can still change it. The name without its extension is pre-selected, or the part marked with `{select:…}`.
5. The file is created (missing subfolders included) and opened.

## Placeholders

General form: `{name[offset][:argument][|transform[:arg]]...}`

### Folders and path

Folders are numbered **upwards** from the clicked folder. Example: workspace `ws`, clicked folder `ws/Projects/Alpha/Data`:

| Index | 0 | 1 | 2 | 3 |
|---|---|---|---|---|
| Folder | `Data` | `Alpha` | `Projects` | `ws` |
| negative | -4 | -3 | -2 | -1 |

Negative indexes count from the top (workspace folder = `-1`). Outside a workspace, the list ends at the topmost folder below the drive.

| Placeholder | Result | Meaning |
|---|---|---|
| `{folder}` | `Data` | clicked folder (= `{folder:0}`) |
| `{folder:1}` / `{parent}` | `Alpha` | parent folder |
| `{folder:2}` / `{grandparent}` | `Projects` | the folder above that |
| `{folder:N}` | … | any number of levels up; empty if that level does not exist |
| `{folder:-1}` / `{root}` | `ws` | topmost folder (workspace) |
| `{root:1}` | `Projects` | first level below the workspace, `{root:2}` the second, and so on |
| `{path}` | `ws_Projects_Alpha_Data` | whole path up to the root |
| `{path:2..0}` | `Projects_Alpha_Data` | range from level 2 to 0 |
| `{path:1..0:-}` | `Alpha-Data` | range with a custom separator |
| `{path:0..2: }` | `Data Alpha Projects` | reversed order (bottom to top) |
| `{path:..1}` | `ws_Projects_Alpha` | open start = from the root |
| `{path:2..}` | `Projects_Alpha_Data` | open end = down to the clicked folder |
| `{path:-2..0}` | `Projects_Alpha_Data` | from the first level below the workspace |
| `{path:1..0:/}` | `Alpha/Data` | `/` creates subfolders |
| `{relpath}` | `Projects_Alpha_Data` | path relative to the workspace (without the workspace name); `{relpath:-}` with a custom separator |
| `{workspace}` | `ws` | name of the workspace folder |
| `{depth}` | `3` | depth below the workspace |

Ranges `A..B` always run **from A to B**. If A is larger, you get the natural top-to-bottom order. Indexes outside the path are clipped. Set the default separator with `newFileFromPath.pathSeparator` (default `_`).

### Date and time

| Placeholder | Example | |
|---|---|---|
| `{date}` | `2026-12-07` | format from `newFileFromPath.dateFormat` |
| `{date:YYYYMMDD_HHmmss}` | `20261207_221005` | any format |
| `{time}` | `22-10` | format from `newFileFromPath.timeFormat` |
| `{date+1d}` / `{date-2w:DD.MM.YYYY}` | `2026-12-08` | offset: `y` year, `M` month, `w` week, `d` day, `h` hour, `m` minute, `s` second; can be chained: `{date+1M-1d}` |
| `{timestamp}` | `1796681405` | Unix time in seconds |

Format tokens (as in Moment.js / Day.js):

| Token | Meaning | Example |
|---|---|---|
| `YYYY` / `YY` | year | `2026` / `26` |
| `Q` | quarter | `4` |
| `MM` / `M` | month | `03` / `3` |
| `MMMM` / `MMM` | month name | `December` / `Dec` |
| `DD` / `D` | day | `07` / `7` |
| `DDDD` / `DDD` | day of year | `341` |
| `dddd` / `ddd` / `dd` | weekday | `Monday` / `Mon` / `Mo` |
| `d` / `E` | weekday number (Sun=0 / Mon=1…Sun=7) | `1` |
| `WW` / `W` | ISO week | `50` |
| `GGGG` | ISO week year | `2026` |
| `HH` / `H` | hour 0–23 | `09` / `9` |
| `hh` / `h` | hour 1–12 | `09` |
| `A` / `a` | AM/PM | `PM` / `pm` |
| `mm` / `m` | minute | `05` |
| `ss` / `s` | second | `07` |
| `SSS` | milliseconds | `042` |
| `X` / `x` | Unix time (s / ms) | |
| `[text]` | literal text | `{date:[W]WW}` → `W50` |

The language for month and weekday names comes from `newFileFromPath.locale` (empty = VS Code display language).

> Note: `:` is not allowed in Windows file names, so use `HH-mm` or `HHmm` instead of `HH:mm`.

### Counter and unique values

| Placeholder | Example | Meaning |
|---|---|---|
| `{counter}` | `1` | **next free number**: counts up from 1 until no file with that name exists in the folder |
| `{counter:3}` | `001` | padded with zeros to 3 digits |
| `{counter:2:0}` | `00` | width 2, starting at 0 |
| `{index}`, `{n}` | | aliases for `{counter}` |
| `{hash}` / `{hash:4}` | `3fa9c01e` / `b71d` | random hex value (8 characters by default) |
| `{id}` / `{id:10}` | `k3x9qa` | random lowercase letters and digits (6 characters by default) |
| `{uuid}` | `0f8e…-4…` | UUID v4 |

The counter applies to the complete name, so `Data_{date}_{counter:2}.csv` starts again at `01` every day.

### More placeholders

| Placeholder | Meaning |
|---|---|
| `{select:Title}` | inserts the literal text `Title` and **pre-selects** it in the input box so you can type right away (`{cursor:…}` works too) |
| `{select:{folder}}` | placeholders inside `{select:…}` are resolved: selects the real folder name, e.g. `Data` |
| `{select:Note_{counter:2}}` | literal text and placeholders can be mixed; the whole result is selected |
| `{folder:1\|select}` | the `\|select` transform pre-selects the output of any placeholder |
| `{match}`, `{match:1}`, `{match:name}` | whole match or groups from the rule's `regex` |
| `{env:NAME}` | environment variable |
| `{user}` | user name on this computer |
| `{{` / `}}` | literal curly braces |

Text inside `{select:…}` is literal unless it is wrapped in braces, so there are no reserved words: `{select:folder}` selects the word `folder`, `{select:{folder}}` selects the folder name. Only the first selection in a template is used.

### Transforms

Append with `|` after any placeholder; they can be chained: `{folder:1|slug|upper}`

| Transform | `My Clients` → |
|---|---|
| `upper` / `lower` | `MY CLIENTS` / `my clients` |
| `capitalize` | first letter upper case |
| `title` | `My Clients` (every word capitalized) |
| `slug` | `my-clients` (accents removed, umlauts transliterated) |
| `snake` / `kebab` | `my_clients` / `my-clients` |
| `camel` / `pascal` | `myClients` / `MyClients` |
| `nospace` / `nospace:_` | `MyClients` / `My_Clients` |
| `first:N` / `last:N` | first / last N characters |
| `replace:old:new` | replace text |
| `pad:N` / `pad:N:x` | pad on the left (with `0` by default) |
| `default:text` | fallback text if the value is empty |
| `trim` | remove surrounding whitespace |
| `select` | pre-select this value in the input box (see `{select:…}`) |

## Settings

| Setting | Default | |
|---|---|---|
| `newFileFromPath.defaultTemplate` | `{folder}_{date:YYYY-MM-DD}.md` | template used when no rule matches |
| `newFileFromPath.defaultTemplateChoices` | `[]` | more templates to choose from when no rule matches |
| `newFileFromPath.rules` | `[]` | rules, see below |
| `newFileFromPath.defaultContent` | `""` | initial content of new files |
| `newFileFromPath.askForName` | `true` | edit the name before creating the file |
| `newFileFromPath.openAfterCreate` | `true` | open the file afterwards |
| `newFileFromPath.dateFormat` | `YYYY-MM-DD` | format for `{date}` |
| `newFileFromPath.timeFormat` | `HH-mm` | format for `{time}` |
| `newFileFromPath.pathSeparator` | `_` | separator for `{path}` / `{relpath}` |
| `newFileFromPath.locale` | `""` | language for month and weekday names |

Every setting shows many examples in the Settings UI. In `settings.json`, IntelliSense (Ctrl+Space) suggests example values, and `newFileFromPath.rules` offers ready-made rule snippets (folder name, glob, regex, several templates, initial content, date folders, fallback …).

### Rules

Each rule has one or more conditions and a template. The **first matching rule wins**. All conditions given in a rule must match; a rule without conditions always matches, so it works as the last entry. Matching is case-insensitive unless you set `"caseSensitive": true`.

| Field | Meaning |
|---|---|
| `folder` | glob on the folder name: `Data`, `Data*`, `{Data,Files}` |
| `path` | glob on the path relative to the workspace: `Projects/*/Data`, `**/Minutes/**` |
| `regex` | regular expression on the relative path; groups as `{match:…}` |
| `workspace` | glob on the workspace folder name (multi-root) |
| `template` | template or list of templates |
| `content` | initial file content (same placeholders) |
| `name` | display name in the picker |

Example `settings.json`:

```jsonc
"newFileFromPath.defaultTemplate": "{folder}_{date:YYYY-MM-DD}.md",
"newFileFromPath.rules": [
  {
    // Folder "Data" → 2026-12-07_Alpha-Data_01.csv
    "folder": "Data",
    "template": "{date:YYYY-MM-DD}_{path:1..0:-}_{counter:2}.csv"
  },
  {
    // Meeting minutes with a picker and a heading
    "name": "Minutes",
    "path": "**/Minutes",
    "template": [
      "{date:YYYY-MM-DD}_Minutes_{select:Topic}.md",
      "{date:YYYY-[W]WW}_Weekly.md"
    ],
    "content": "# Minutes {date:YYYY-MM-DD} – {parent}\n\n"
  },
  {
    // Client folders: client name from the path via a regex group
    "regex": "^Clients/(?<client>[^/]+)",
    "template": "{match:client|slug}_{date:YYYYMMDD}_{hash:4}.txt"
  },
  {
    // Images: timestamp with milliseconds
    "folder": "{Images,Photos}",
    "template": "IMG_{date:YYYYMMDD_HHmmss_SSS}.png"
  }
]
```

## Development

```bash
npm install
npm test                 # unit tests (node:test)
npm run test:integration # launches VS Code and tests creating files
npm run package          # builds new-file-from-path-<version>.vsix
```

Install: in VS Code **Extensions → … → Install from VSIX…** or `code --install-extension new-file-from-path-0.4.0.vsix`.
