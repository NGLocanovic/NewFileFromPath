import { applyDateOffset, formatDate } from './dateFormat';
import { PathInfo } from './pathInfo';

export class TemplateError extends Error {}

export interface TemplateContext {
  path: PathInfo;
  /** Reference time for all date placeholders. */
  now: Date;
  /** Captures of a regex rule (index 0 = whole match). */
  match?: RegExpMatchArray | null;
  env?: Record<string, string | undefined>;
  username?: string;
  /** Defaults, usually taken from the settings. */
  dateFormat?: string;
  timeFormat?: string;
  pathSeparator?: string;
  locale?: string;
  /** Random source, replaceable in tests. Must return a float in [0, 1). */
  random?: () => number;
}

export interface RenderOptions {
  /** 0 based attempt for `{counter}`; the extension increments it until the name is free. */
  counterAttempt?: number;
}

export interface RenderResult {
  text: string;
  /** Range to pre-select in the input box (from `{select:...}`). */
  selection?: [number, number];
  /** True if the template contains `{counter}`. */
  usesCounter: boolean;
}

const INVALID_FILENAME_CHARS = /[<>:"/\\|?*\u0000-\u001f]/g;

export function sanitize(value: string): string {
  return value.replace(INVALID_FILENAME_CHARS, '_');
}

// ---------------------------------------------------------------- transforms

function words(value: string): string[] {
  return value
    .replace(/(\p{Ll}|\p{N})(\p{Lu}\p{Ll})/gu, '$1 $2')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 0);
}

const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();

function slugify(value: string): string {
  return words(
    value
      .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')
      .replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue')
      .replace(/ß/g, 'ss')
      .normalize('NFD').replace(/[̀-ͯ]/g, ''),
  )
    .join('-')
    .toLowerCase();
}

function applyTransform(value: string, spec: string): string {
  const [name, ...args] = spec.split(':');
  switch (name.trim().toLowerCase()) {
    case 'upper': return value.toUpperCase();
    case 'lower': return value.toLowerCase();
    case 'capitalize': return value.charAt(0).toUpperCase() + value.slice(1);
    case 'title': return value.replace(/[\p{L}\p{N}]+/gu, cap);
    case 'slug': return slugify(value);
    case 'snake': return words(value).join('_').toLowerCase();
    case 'kebab': return words(value).join('-').toLowerCase();
    case 'camel': return words(value).map((w, i) => (i === 0 ? w.toLowerCase() : cap(w))).join('');
    case 'pascal': return words(value).map(cap).join('');
    case 'nospace': return value.replace(/\s+/g, args[0] ?? '');
    case 'trim': return value.trim();
    case 'first': return value.slice(0, toInt(args[0], 'first'));
    case 'last': {
      const n = toInt(args[0], 'last');
      return n === 0 ? '' : value.slice(-n);
    }
    case 'pad': {
      const n = toInt(args[0], 'pad');
      return value.padStart(n, args[1] ?? '0');
    }
    case 'replace': return value.split(args[0] ?? '').join(args[1] ?? '');
    case 'default': return value === '' ? args.join(':') : value;
    default:
      throw new TemplateError(`Unknown transform "|${name}"`);
  }
}

function toInt(raw: string | undefined, what: string): number {
  const n = Number(raw);
  if (raw === undefined || raw.trim() === '' || !Number.isInteger(n)) {
    throw new TemplateError(`"${what}" expects an integer, got: "${raw ?? ''}"`);
  }
  return n;
}

// ---------------------------------------------------------------- path helpers

/** Resolves a (possibly negative) segment index. Returns undefined if out of range. */
function resolveIndex(segments: string[], index: number): number | undefined {
  const i = index < 0 ? segments.length + index : index;
  return i >= 0 && i < segments.length ? i : undefined;
}

function parseIndex(raw: string, fallback: number, what: string): number {
  if (raw.trim() === '') {
    return fallback;
  }
  return toInt(raw, what);
}

/**
 * `A..B` range over the segments (0 = clicked folder, 1 = parent, -1 = top folder).
 * Output order follows the direction from A to B, so `2..0` gives
 * "grandparent, parent, folder" and `0..2` gives "folder, parent, grandparent".
 */
function pathRange(segments: string[], range: string): string[] {
  if (segments.length === 0) {
    return [];
  }
  let fromRaw: string;
  let toRaw: string;
  if (range.includes('..')) {
    [fromRaw, toRaw] = range.split('..', 2);
  } else {
    fromRaw = toRaw = range;
  }
  const clamp = (i: number) => Math.min(Math.max(i, 0), segments.length - 1);
  const norm = (i: number) => (i < 0 ? segments.length + i : i);
  const fromN = norm(parseIndex(fromRaw, -1, 'path'));
  const toN = norm(parseIndex(toRaw, 0, 'path'));
  // completely outside of the available segments
  if ((fromN < 0 && toN < 0) || (fromN >= segments.length && toN >= segments.length)) {
    return [];
  }
  const from = clamp(fromN);
  const to = clamp(toN);
  const result: string[] = [];
  if (from >= to) {
    for (let i = from; i >= to; i--) result.push(segments[i]);
  } else {
    for (let i = from; i <= to; i++) result.push(segments[i]);
  }
  return result;
}

// ---------------------------------------------------------------- random ids

function randomString(len: number, alphabet: string, random: () => number): string {
  let out = '';
  for (let i = 0; i < len; i++) {
    out += alphabet[Math.floor(random() * alphabet.length)];
  }
  return out;
}

function uuidV4(random: () => number): string {
  const hex = randomString(32, '0123456789abcdef', random).split('');
  hex[12] = '4';
  hex[16] = '89ab'[Math.floor(random() * 4)];
  const h = hex.join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

// ---------------------------------------------------------------- placeholders

interface Evaluated {
  value: string;
  select?: boolean;
}

function evaluate(
  name: string,
  modifier: string,
  arg: string | undefined,
  ctx: TemplateContext,
  options: RenderOptions,
  state: { usesCounter: boolean },
): Evaluated {
  const segments = ctx.path.segments;
  const random = ctx.random ?? Math.random;
  const lname = name.toLowerCase();

  if (modifier && lname !== 'date' && lname !== 'time') {
    throw new TemplateError(`Offset "${modifier}" is only allowed for {date} and {time}`);
  }

  switch (lname) {
    case 'folder': {
      const i = resolveIndex(segments, parseIndex(arg ?? '', 0, 'folder'));
      return { value: i === undefined ? '' : segments[i] };
    }
    case 'parent':
      return { value: segments[1] ?? '' };
    case 'grandparent':
      return { value: segments[2] ?? '' };
    case 'root': {
      // {root} = top folder (workspace), {root:1} = first folder below it, ...
      const n = parseIndex(arg ?? '', 0, 'root');
      const i = resolveIndex(segments, -1 - n);
      return { value: i === undefined ? '' : segments[i] };
    }
    case 'path': {
      const [range, ...sepParts] = (arg ?? '').split(':');
      const sep = sepParts.length > 0 ? sepParts.join(':') : ctx.pathSeparator ?? '_';
      return { value: pathRange(segments, range ?? '').join(sep) };
    }
    case 'relpath': {
      const sep = arg ?? ctx.pathSeparator ?? '_';
      return { value: ctx.path.relativePath.split('/').filter(Boolean).join(sep) };
    }
    case 'workspace':
      return { value: ctx.path.workspaceName };
    case 'depth':
      return { value: String(Math.max(segments.length - 1, 0)) };
    case 'date':
    case 'time': {
      const fallback = lname === 'date' ? ctx.dateFormat ?? 'YYYY-MM-DD' : ctx.timeFormat ?? 'HH-mm';
      const date = modifier ? applyDateOffset(ctx.now, modifier) : ctx.now;
      return { value: formatDate(date, arg && arg.length > 0 ? arg : fallback, ctx.locale ?? 'de') };
    }
    case 'timestamp':
      return { value: String(Math.floor(ctx.now.getTime() / 1000)) };
    case 'counter':
    case 'index':
    case 'n': {
      state.usesCounter = true;
      const [widthRaw, startRaw] = (arg ?? '').split(':');
      const width = parseIndex(widthRaw ?? '', 1, 'counter');
      const start = parseIndex(startRaw ?? '', 1, 'counter');
      return { value: String(start + (options.counterAttempt ?? 0)).padStart(width, '0') };
    }
    case 'hash':
    case 'hex':
      return { value: randomString(parseIndex(arg ?? '', 8, 'hash'), '0123456789abcdef', random) };
    case 'id':
    case 'random':
      return {
        value: randomString(parseIndex(arg ?? '', 6, 'id'), '0123456789abcdefghijklmnopqrstuvwxyz', random),
      };
    case 'uuid':
      return { value: uuidV4(random) };
    case 'match': {
      const m = ctx.match;
      if (!m) {
        return { value: '' };
      }
      const key = arg ?? '0';
      const v = /^\d+$/.test(key) ? m[Number(key)] : m.groups?.[key];
      return { value: sanitize(v ?? '') };
    }
    case 'env':
      if (!arg) {
        throw new TemplateError('{env:NAME} requires the name of an environment variable');
      }
      return { value: sanitize(ctx.env?.[arg] ?? '') };
    case 'user':
      return { value: sanitize(ctx.username ?? '') };
    default:
      throw new TemplateError(`Unknown placeholder "{${name}}"`);
  }
}

/** Index of the "}" closing the placeholder that starts at `start`, honouring nested braces; -1 if none. */
function findClosingBrace(template: string, start: number): number {
  let depth = 0;
  for (let j = start; j < template.length; j++) {
    if (template[j] === '{') {
      depth++;
    } else if (template[j] === '}') {
      depth--;
      if (depth === 0) {
        return j;
      }
    }
  }
  return -1;
}

/** Splits at `sep`, ignoring separators inside nested braces. */
function splitTopLevel(text: string, sep: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const ch of text) {
    if (ch === '{') depth++;
    if (ch === '}') depth--;
    if (ch === sep && depth === 0) {
      parts.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  parts.push(current);
  return parts;
}

const NAME_RE = /^([a-zA-Z]+)((?:[+-]\d+[yMwdhms])*)$/;

/**
 * Renders a file name template.
 *
 * Syntax: `{name[offset][:argument][|transform[:arg]]...}`, `{{` and `}}` for literal braces.
 */
export function render(template: string, ctx: TemplateContext, options: RenderOptions = {}): RenderResult {
  let text = '';
  let selection: [number, number] | undefined;
  const state = { usesCounter: false };

  for (let i = 0; i < template.length; i++) {
    const c = template[i];
    if (c === '{' && template[i + 1] === '{') {
      text += '{';
      i++;
      continue;
    }
    if (c === '}' && template[i + 1] === '}') {
      text += '}';
      i++;
      continue;
    }
    if (c === '}') {
      throw new TemplateError(`Unmatched "}" at position ${i + 1} (write "}}" for a literal "}")`);
    }
    if (c !== '{') {
      text += c;
      continue;
    }
    const end = findClosingBrace(template, i);
    if (end === -1) {
      throw new TemplateError(`Unclosed placeholder starting at position ${i + 1}`);
    }
    const body = template.slice(i + 1, end);
    i = end;

    const [head, ...rawTransforms] = splitTopLevel(body, '|');
    const colon = head.indexOf(':');
    const nameWithMod = (colon === -1 ? head : head.slice(0, colon)).trim();
    const arg = colon === -1 ? undefined : head.slice(colon + 1);
    const nm = NAME_RE.exec(nameWithMod);
    if (!nm) {
      throw new TemplateError(`Invalid placeholder "{${body}}"`);
    }
    // "|select" marks the output of any placeholder as the input box selection
    const transforms = rawTransforms.filter((t) => t.trim().toLowerCase() !== 'select');
    const selectTransform = transforms.length !== rawTransforms.length;

    let result: Evaluated;
    const lname = nm[1].toLowerCase();
    if ((lname === 'select' || lname === 'cursor') && !nm[2]) {
      // The argument of {select:…} is itself a template: literal text stays literal,
      // placeholders inside it are resolved, e.g. {select:{folder}} or {select:Note_{counter}}.
      const inner = render(arg ?? '', ctx, options);
      if (inner.usesCounter) {
        state.usesCounter = true;
      }
      result = { value: inner.text, select: true };
    } else {
      if (arg !== undefined && /[{}]/.test(arg)) {
        throw new TemplateError(`Nested placeholders are only allowed inside {select:…}: "{${body}}"`);
      }
      result = evaluate(nm[1], nm[2], arg, ctx, options, state);
    }
    let value = result.value;
    for (const t of transforms) {
      value = applyTransform(value, t);
    }
    if ((result.select || selectTransform) && !selection) {
      selection = [text.length, text.length + value.length];
    }
    text += value;
  }

  return { text, selection, usesCounter: state.usesCounter };
}

/** Default selection for the input box: the file name without its extension. */
export function defaultSelection(fileName: string): [number, number] {
  const slash = Math.max(fileName.lastIndexOf('/'), fileName.lastIndexOf('\\'));
  const base = fileName.slice(slash + 1);
  const dot = base.lastIndexOf('.');
  const end = dot > 0 ? slash + 1 + dot : fileName.length;
  return [slash + 1, end];
}

/** Returns an error message if the name cannot be used as a (relative) file path, else undefined. */
export function validateFileName(name: string): string | undefined {
  if (name.trim() === '') {
    return 'The file name must not be empty.';
  }
  const parts = name.split(/[\\/]/);
  for (const part of parts) {
    if (part === '' || part === '.' || part === '..') {
      return 'Invalid path segment: empty names, "." and ".." are not allowed.';
    }
    if (/[<>:"|?*\u0000-\u001f]/.test(part)) {
      return `Invalid character in "${part}" (not allowed: < > : " | ? *).`;
    }
    if (/[ .]$/.test(part)) {
      return `"${part}" must not end with a space or a dot.`;
    }
    if (/^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(part)) {
      return `"${part}" is a reserved name on Windows.`;
    }
  }
  return undefined;
}
