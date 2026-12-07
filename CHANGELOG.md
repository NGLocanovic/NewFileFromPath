# Changelog

## 0.4.0

- `{select:…}` resolves placeholders inside it, e.g. `{select:{folder}}` selects the real folder name. Plain text stays literal, so no words are reserved.
- New `|select` transform to pre-select the output of any placeholder, e.g. `{folder:1|select}`.

## 0.3.2

- Marketplace publisher set to `gass`.

## 0.3.1

- Settings descriptions: every example and condition is now its own bullet point.

## 0.3.0

- Everything (UI, settings, messages, documentation) is now in English.

## 0.2.0

- All settings come with many examples, IntelliSense suggestions and rule snippets.
- New setting `newFileFromPath.defaultTemplateChoices` for several default templates.

## 0.1.0

- First version: context menu "New File from Path…", rules, templates, placeholders for folder/path/date/counter/hash/ID/UUID, transforms, initial content.
