import { globMatch } from './glob';
import { PathInfo } from './pathInfo';

export interface Rule {
  /** Optional display name, shown in the template picker. */
  name?: string;
  /** Glob on the name of the clicked folder, e.g. "Daten" or "Daten*" or "{Daten,Data}". */
  folder?: string;
  /** Glob on the path relative to the workspace folder, e.g. "Projekte/*\/Daten" or "**\/Daten". */
  path?: string;
  /** Regular expression on the path relative to the workspace folder. Captures are available as {match:N}. */
  regex?: string;
  /** Only apply in the workspace folder with this name (glob). */
  workspace?: string;
  /** One template, or several (a picker is shown). */
  template: string | string[];
  /** Optional initial file content (same placeholders). */
  content?: string;
  /** Case sensitive matching for folder/path/regex. Default: false. */
  caseSensitive?: boolean;
}

export interface RuleMatch {
  rule: Rule;
  index: number;
  match: RegExpMatchArray | null;
}

export class RuleError extends Error {}

/** Checks a single rule. Every condition that is given must match. A rule without conditions matches everything. */
export function matchRule(rule: Rule, info: PathInfo): RegExpMatchArray | null | false {
  const cs = rule.caseSensitive === true;
  const folderName = info.segments[0] ?? '';
  if (rule.folder !== undefined && !globMatch(rule.folder, folderName, cs)) {
    return false;
  }
  if (rule.path !== undefined && !globMatch(rule.path.replace(/\\/g, '/'), info.relativePath, cs)) {
    return false;
  }
  if (rule.workspace !== undefined && !globMatch(rule.workspace, info.workspaceName, cs)) {
    return false;
  }
  if (rule.regex !== undefined) {
    let re: RegExp;
    try {
      re = new RegExp(rule.regex, cs ? 'u' : 'iu');
    } catch (e) {
      throw new RuleError(`Ungültiger regulärer Ausdruck "${rule.regex}": ${(e as Error).message}`);
    }
    const m = info.relativePath.match(re);
    return m ?? false;
  }
  return null;
}

/** Returns the first matching rule, or undefined. */
export function findRule(rules: readonly Rule[] | undefined, info: PathInfo): RuleMatch | undefined {
  if (!rules) {
    return undefined;
  }
  for (let index = 0; index < rules.length; index++) {
    const rule = rules[index];
    if (!rule || (typeof rule.template !== 'string' && !Array.isArray(rule.template))) {
      continue;
    }
    const m = matchRule(rule, info);
    if (m !== false) {
      return { rule, index, match: m };
    }
  }
  return undefined;
}

export function templatesOf(rule: Rule): string[] {
  return (Array.isArray(rule.template) ? rule.template : [rule.template]).filter(
    (t) => typeof t === 'string' && t.length > 0,
  );
}
