/**
 * Minimal glob -> RegExp conversion.
 * Supports `*` (anything except `/`), `**` (anything, also across `/`),
 * `?` (one char), `[abc]` character classes and `{a,b}` alternatives.
 */
export function globToRegExp(glob: string, caseSensitive = false): RegExp {
  let re = '';
  let inGroup = 0;
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    switch (c) {
      case '*': {
        if (glob[i + 1] === '*') {
          // "**/" matches zero or more directories
          if (glob[i + 2] === '/') {
            re += '(?:.*/)?';
            i += 2;
          } else {
            re += '.*';
            i += 1;
          }
        } else {
          re += '[^/]*';
        }
        break;
      }
      case '?':
        re += '[^/]';
        break;
      case '[': {
        const end = glob.indexOf(']', i + 1);
        if (end === -1) {
          re += '\\[';
        } else {
          let cls = glob.slice(i + 1, end).replace(/\\/g, '\\\\');
          if (cls.startsWith('!')) {
            cls = '^' + cls.slice(1);
          }
          re += '[' + cls + ']';
          i = end;
        }
        break;
      }
      case '{':
        inGroup++;
        re += '(?:';
        break;
      case '}':
        if (inGroup > 0) {
          inGroup--;
          re += ')';
        } else {
          re += '\\}';
        }
        break;
      case ',':
        re += inGroup > 0 ? '|' : ',';
        break;
      default:
        re += c.replace(/[.+^$()|\\]/g, '\\$&');
    }
  }
  return new RegExp('^' + re + '$', caseSensitive ? '' : 'i');
}

export function globMatch(glob: string, text: string, caseSensitive = false): boolean {
  return globToRegExp(glob, caseSensitive).test(text);
}
