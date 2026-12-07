import * as os from 'os';
import * as vscode from 'vscode';
import { buildPathInfo, PathInfo } from './core/pathInfo';
import { findRule, Rule, templatesOf } from './core/rules';
import {
  defaultSelection,
  render,
  RenderResult,
  TemplateContext,
  TemplateError,
  validateFileName,
} from './core/template';

const SECTION = 'newFileFromPath';
const MAX_COUNTER_ATTEMPTS = 10000;

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.commands.registerCommand('newFileFromPath.create', (uri?: vscode.Uri, uris?: vscode.Uri[]) =>
      createFile(uri ?? uris?.[0]).catch(showError),
    ),
  );
}

export function deactivate(): void {
  // nothing to clean up
}

function showError(e: unknown): void {
  const msg = e instanceof Error ? e.message : String(e);
  void vscode.window.showErrorMessage(`New File from Path: ${msg}`);
}

async function exists(uri: vscode.Uri): Promise<boolean> {
  try {
    await vscode.workspace.fs.stat(uri);
    return true;
  } catch {
    return false;
  }
}

/** Determines the target folder from the explorer selection, the active editor or the workspace. */
async function resolveFolder(uri: vscode.Uri | undefined): Promise<vscode.Uri | undefined> {
  let target = uri;
  if (!target) {
    const active = vscode.window.activeTextEditor?.document.uri;
    if (active && active.scheme !== 'untitled') {
      target = active;
    }
  }
  if (!target) {
    const folders = vscode.workspace.workspaceFolders;
    if (folders && folders.length === 1) {
      return folders[0].uri;
    }
    const picked = await vscode.window.showOpenDialog({
      canSelectFiles: false,
      canSelectFolders: true,
      canSelectMany: false,
      openLabel: 'Ordner wählen',
    });
    return picked?.[0];
  }
  try {
    const stat = await vscode.workspace.fs.stat(target);
    if (stat.type & vscode.FileType.Directory) {
      return target;
    }
  } catch {
    // fall through: treat as file
  }
  return vscode.Uri.joinPath(target, '..');
}

function fileUri(folder: vscode.Uri, relativeName: string): vscode.Uri {
  return vscode.Uri.joinPath(folder, ...relativeName.split(/[\\/]+/).filter(Boolean));
}

async function createFile(uri: vscode.Uri | undefined): Promise<void> {
  const folder = await resolveFolder(uri);
  if (!folder) {
    return;
  }
  const cfg = vscode.workspace.getConfiguration(SECTION, folder);
  const workspaceFolder = vscode.workspace.getWorkspaceFolder(folder);
  const info: PathInfo = buildPathInfo(folder.path, workspaceFolder?.uri.path);

  const found = findRule(cfg.get<Rule[]>('rules', []), info);
  const rule: Rule | undefined = found?.rule;
  const match: RegExpMatchArray | null = found?.match ?? null;

  const defaultTemplate = cfg.get<string | string[]>('defaultTemplate', '{folder}_{date:YYYY-MM-DD}.md');
  const templates = rule
    ? templatesOf(rule)
    : [
        ...(Array.isArray(defaultTemplate) ? defaultTemplate : [defaultTemplate]),
        ...cfg.get<string[]>('defaultTemplateChoices', []),
      ].filter((t) => typeof t === 'string' && t.length > 0);
  if (templates.length === 0) {
    throw new Error('Keine Vorlage konfiguriert (newFileFromPath.defaultTemplate).');
  }

  const ctx: TemplateContext = {
    path: info,
    now: new Date(),
    match,
    env: process.env,
    username: safeUsername(),
    dateFormat: cfg.get<string>('dateFormat', 'YYYY-MM-DD'),
    timeFormat: cfg.get<string>('timeFormat', 'HH-mm'),
    pathSeparator: cfg.get<string>('pathSeparator', '_'),
    locale: cfg.get<string>('locale', '') || vscode.env.language || 'de',
  };

  // Pick a template if there are several
  let template = templates[0];
  if (templates.length > 1) {
    const items = await Promise.all(
      templates.map(async (t) => {
        let preview: string;
        try {
          preview = (await renderFreeName(t, ctx, folder)).text;
        } catch (e) {
          preview = `⚠ ${(e as Error).message}`;
        }
        return { label: preview, description: t, template: t };
      }),
    );
    const picked = await vscode.window.showQuickPick(items, {
      placeHolder: rule?.name ? `Vorlage wählen (${rule.name})` : 'Vorlage wählen',
      matchOnDescription: true,
    });
    if (!picked) {
      return;
    }
    template = picked.template;
  }

  const rendered = await renderFreeName(template, ctx, folder);

  let name = rendered.text;
  if (cfg.get<boolean>('askForName', true)) {
    const selection = rendered.selection ?? defaultSelection(name);
    const input = await vscode.window.showInputBox({
      title: 'Neue Datei aus Pfad',
      prompt: `In ${vscode.workspace.asRelativePath(folder, true)} · Vorlage: ${template}`,
      value: name,
      valueSelection: selection,
      validateInput: async (value) => {
        const err = validateFileName(value);
        if (err) {
          return err;
        }
        if (await exists(fileUri(folder, value))) {
          return { message: `"${value}" existiert bereits.`, severity: vscode.InputBoxValidationSeverity.Error };
        }
        return undefined;
      },
    });
    if (input === undefined) {
      return;
    }
    name = input.trim();
  } else {
    const err = validateFileName(name);
    if (err) {
      throw new Error(err);
    }
  }

  const target = fileUri(folder, name);
  if (await exists(target)) {
    throw new Error(`"${name}" existiert bereits.`);
  }

  const contentTemplate = rule?.content ?? cfg.get<string>('defaultContent', '');
  const content = contentTemplate ? render(contentTemplate, ctx).text : '';

  await vscode.workspace.fs.createDirectory(vscode.Uri.joinPath(target, '..'));
  await vscode.workspace.fs.writeFile(target, Buffer.from(content, 'utf8'));

  if (cfg.get<boolean>('openAfterCreate', true)) {
    const doc = await vscode.workspace.openTextDocument(target);
    const editor = await vscode.window.showTextDocument(doc, { preview: false });
    const end = doc.lineAt(doc.lineCount - 1).range.end;
    editor.selection = new vscode.Selection(end, end);
  }
}

/** Renders the template; if it contains {counter}, counts up until the file name is free. */
async function renderFreeName(template: string, ctx: TemplateContext, folder: vscode.Uri): Promise<RenderResult> {
  let result: RenderResult;
  try {
    result = render(template, ctx);
  } catch (e) {
    if (e instanceof TemplateError) {
      throw new Error(`Fehler in Vorlage "${template}": ${e.message}`);
    }
    throw e;
  }
  if (!result.usesCounter) {
    return result;
  }
  for (let attempt = 0; attempt < MAX_COUNTER_ATTEMPTS; attempt++) {
    const candidate = attempt === 0 ? result : render(template, ctx, { counterAttempt: attempt });
    if (validateFileName(candidate.text) !== undefined || !(await exists(fileUri(folder, candidate.text)))) {
      return candidate;
    }
  }
  return result;
}

function safeUsername(): string {
  try {
    return os.userInfo().username;
  } catch {
    return process.env.USERNAME ?? process.env.USER ?? '';
  }
}
