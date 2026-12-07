import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { buildPathInfo } from '../src/core/pathInfo';
import {
  defaultSelection,
  render,
  TemplateContext,
  TemplateError,
  validateFileName,
} from '../src/core/template';

// 2026-03-05 (Thursday), 14:07:09.042 local time
const NOW = new Date(2026, 2, 5, 14, 7, 9, 42);

function ctx(
  folder = '/home/user/ws/Projects/Alpha/Data',
  ws = '/home/user/ws',
  extra: Partial<TemplateContext> = {},
): TemplateContext {
  let seed = 0;
  return {
    path: buildPathInfo(folder, ws),
    now: NOW,
    locale: 'en',
    random: () => ((seed++ * 7) % 16) / 16,
    ...extra,
  };
}

const r = (t: string, c = ctx()) => render(t, c).text;

describe('folder placeholders', () => {
  it('{folder} and numeric levels', () => {
    assert.equal(r('{folder}'), 'Data');
    assert.equal(r('{folder:0}'), 'Data');
    assert.equal(r('{folder:1}'), 'Alpha');
    assert.equal(r('{folder:2}'), 'Projects');
    assert.equal(r('{folder:3}'), 'ws');
    assert.equal(r('{folder:4}'), '');
  });
  it('aliases parent / grandparent', () => {
    assert.equal(r('{parent}-{grandparent}'), 'Alpha-Projects');
  });
  it('negative indexes count from the top', () => {
    assert.equal(r('{folder:-1}'), 'ws');
    assert.equal(r('{folder:-2}'), 'Projects');
  });
  it('{root:n} counts down from the workspace folder', () => {
    assert.equal(r('{root}'), 'ws');
    assert.equal(r('{root:1}'), 'Projects');
    assert.equal(r('{root:2}'), 'Alpha');
    assert.equal(r('{root:9}'), '');
  });
  it('{workspace}, {relpath}, {depth}', () => {
    assert.equal(r('{workspace}'), 'ws');
    assert.equal(r('{relpath}'), 'Projects_Alpha_Data');
    assert.equal(r('{relpath:-}'), 'Projects-Alpha-Data');
    assert.equal(r('{depth}'), '3');
  });
});

describe('{path} ranges', () => {
  it('default = whole path from the top with default separator', () => {
    assert.equal(r('{path}'), 'ws_Projects_Alpha_Data');
    assert.equal(r('{path}', ctx(undefined, undefined, { pathSeparator: '.' })), 'ws.Projects.Alpha.Data');
  });
  it('top-down range', () => {
    assert.equal(r('{path:2..0}'), 'Projects_Alpha_Data');
    assert.equal(r('{path:1..0:-}'), 'Alpha-Data');
  });
  it('bottom-up range', () => {
    assert.equal(r('{path:0..2: }'), 'Data Alpha Projects');
  });
  it('open ends and negative indexes', () => {
    assert.equal(r('{path:..1}'), 'ws_Projects_Alpha');
    assert.equal(r('{path:2..}'), 'Projects_Alpha_Data');
    assert.equal(r('{path:-2..0}'), 'Projects_Alpha_Data');
    assert.equal(r('{path:-2..1}'), 'Projects_Alpha');
  });
  it('single index and clamping', () => {
    assert.equal(r('{path:1}'), 'Alpha');
    assert.equal(r('{path:10..0}'), 'ws_Projects_Alpha_Data');
    assert.equal(r('{path:10..8}'), '');
  });
  it('separator may create sub folders', () => {
    assert.equal(r('{path:1..0:/}'), 'Alpha/Data');
  });
});

describe('date placeholders', () => {
  it('common tokens', () => {
    assert.equal(r('{date}'), '2026-03-05');
    assert.equal(r('{date:YYYYMMDD_HHmmss}'), '20260305_140709');
    assert.equal(r('{date:YY-M-D H.m.s.SSS}'), '26-3-5 14.7.9.042');
    assert.equal(r('{date:hh A}'), '02 PM');
    assert.equal(r('{date:Q}'), '1');
  });
  it('literal text in brackets', () => {
    assert.equal(r('{date:[W]WW}'), 'W10');
    assert.equal(r('{date:YYYY-[Q]Q}'), '2026-Q1');
  });
  it('names in the configured locale', () => {
    assert.equal(r('{date:dddd, D MMMM}'), 'Thursday, 5 March');
    assert.equal(r('{date:dddd MMMM}', ctx(undefined, undefined, { locale: 'fr' })), 'jeudi mars');
    assert.equal(r('{date:dd}'), 'Th');
  });
  it('day of year and iso week', () => {
    assert.equal(r('{date:DDDD}'), '064');
    assert.equal(r('{date:GGGG-[W]WW}', ctx(undefined, undefined, { now: new Date(2027, 0, 1) })), '2026-W53');
  });
  it('offsets', () => {
    assert.equal(r('{date+1d}'), '2026-03-06');
    assert.equal(r('{date-1w:YYYY-MM-DD}'), '2026-02-26');
    assert.equal(r('{date+1M-1d}'), '2026-04-04');
    assert.equal(r('{time+2h}'), '16-07');
  });
  it('{time} default and custom format', () => {
    assert.equal(r('{time}'), '14-07');
    assert.equal(r('{time:HHmm}'), '1407');
    assert.equal(r('{time}', ctx(undefined, undefined, { timeFormat: 'HH[h]mm' })), '14h07');
  });
  it('{timestamp}', () => {
    assert.equal(r('{timestamp}'), String(Math.floor(NOW.getTime() / 1000)));
  });
});

describe('counter and unique values', () => {
  it('counter with width and start', () => {
    assert.equal(r('{counter}'), '1');
    assert.equal(r('{counter:3}'), '001');
    assert.equal(r('{n:2:0}'), '00');
    assert.equal(render('{index:3}', ctx(), { counterAttempt: 41 }).text, '042');
    assert.equal(render('a_{counter}', ctx()).usesCounter, true);
    assert.equal(render('a', ctx()).usesCounter, false);
  });
  it('hash, id, uuid have the right shape', () => {
    assert.match(r('{hash}'), /^[0-9a-f]{8}$/);
    assert.match(r('{hash:4}'), /^[0-9a-f]{4}$/);
    assert.match(r('{id}'), /^[0-9a-z]{6}$/);
    assert.match(r('{id:10}'), /^[0-9a-z]{10}$/);
    assert.match(r('{uuid}'), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
  it('real randomness differs', () => {
    const c = ctx(undefined, undefined, { random: Math.random });
    assert.notEqual(r('{hash:16}', c), r('{hash:16}', c));
  });
});

describe('transforms', () => {
  const c = ctx('/x/ws/My Clients/Café Ltd', '/x/ws');
  it('case transforms', () => {
    assert.equal(r('{folder|upper}', c), 'CAFÉ LTD');
    assert.equal(r('{folder|lower}', c), 'café ltd');
    assert.equal(r('{folder:1|snake}', c), 'my_clients');
    assert.equal(r('{folder:1|kebab}', c), 'my-clients');
    assert.equal(r('{folder:1|camel}', c), 'myClients');
    assert.equal(r('{folder:1|pascal}', c), 'MyClients');
    assert.equal(r('{folder|slug}', c), 'cafe-ltd');
    assert.equal(r('{folder|slug}', ctx('/x/ws/Zürich Café', '/x/ws')), 'zuerich-cafe');
    assert.equal(r('{folder|title}', ctx('/x/ws/hello world', '/x/ws')), 'Hello World');
  });
  it('chained transforms with arguments', () => {
    assert.equal(r('{folder|first:3|upper}', c), 'CAF');
    assert.equal(r('{folder|last:3}', c), 'Ltd');
    assert.equal(r('{folder|replace: :-}', c), 'Café-Ltd');
    assert.equal(r('{folder|nospace}', c), 'CaféLtd');
    assert.equal(r('{folder:5|default:none}', c), 'none');
    assert.equal(r('{counter|pad:4}', c), '0001');
  });
});

describe('other placeholders and syntax', () => {
  it('regex match groups', () => {
    const m = 'Projects/Alpha/Data'.match(/^Projects\/(?<proj>[^/]+)/);
    assert.equal(r('{match:proj}-{match:1}-{match}', ctx(undefined, undefined, { match: m })), 'Alpha-Alpha-Projects_Alpha');
    assert.equal(r('{match:1}'), '');
  });
  it('env and user', () => {
    const c = ctx(undefined, undefined, { env: { PROJ: 'X/1' }, username: 'nico' });
    assert.equal(r('{env:PROJ}_{user}', c), 'X_1_nico');
    assert.equal(r('{env:MISSING}', c), '');
  });
  it('{select} sets the input box selection', () => {
    const res = render('{date}_{select:Title}.md', ctx());
    assert.equal(res.text, '2026-03-05_Title.md');
    assert.deepEqual(res.selection, [11, 16]);
  });
  it('escaped braces', () => {
    assert.equal(r('{{folder}} {folder}'), '{folder} Data');
  });
  it('errors', () => {
    assert.throws(() => r('{nope}'), TemplateError);
    assert.throws(() => r('{folder'), TemplateError);
    assert.throws(() => r('a}b'), TemplateError);
    assert.throws(() => r('{folder|bogus}'), TemplateError);
    assert.throws(() => r('{folder:x}'), TemplateError);
    assert.throws(() => r('{folder+1d}'), TemplateError);
    assert.throws(() => r('{date+1x}'), TemplateError);
  });
  it('full example', () => {
    assert.equal(r('{date:YYYY-MM-DD}_{path:1..0:-}_{counter:2}.csv'), '2026-03-05_Alpha-Data_01.csv');
  });
});

describe('helpers', () => {
  it('defaultSelection selects the base name without extension', () => {
    assert.deepEqual(defaultSelection('abc.md'), [0, 3]);
    assert.deepEqual(defaultSelection('sub/abc.tar.gz'), [4, 11]);
    assert.deepEqual(defaultSelection('.gitignore'), [0, 10]);
    assert.deepEqual(defaultSelection('README'), [0, 6]);
  });
  it('validateFileName', () => {
    assert.equal(validateFileName('ok_2026.md'), undefined);
    assert.equal(validateFileName('sub/ok.md'), undefined);
    assert.ok(validateFileName(''));
    assert.ok(validateFileName('a:b'));
    assert.ok(validateFileName('../x'));
    assert.ok(validateFileName('x.'));
    assert.ok(validateFileName('CON.txt'));
  });
});

describe('{select} with placeholders', () => {
  it('literal text is still literal', () => {
    const res = render('{select:folder}.md', ctx());
    assert.equal(res.text, 'folder.md');
    assert.deepEqual(res.selection, [0, 6]);
  });
  it('nested placeholder selects the real folder name', () => {
    const res = render('{date}_{select:{folder}}.md', ctx());
    assert.equal(res.text, '2026-03-05_Data.md');
    assert.deepEqual(res.selection, [11, 15]);
  });
  it('mixed text, several placeholders, transforms inside and outside', () => {
    assert.equal(render('{select:{folder:1|upper}-{folder}}', ctx()).text, 'ALPHA-Data');
    const res = render('x_{select:Note {counter:2}|lower}.md', ctx(), { counterAttempt: 2 });
    assert.equal(res.text, 'x_note 03.md');
    assert.deepEqual(res.selection, [2, 9]);
    assert.equal(res.usesCounter, true);
  });
  it('|select transform on any placeholder', () => {
    const res = render('{date}_{folder:1|select}_{folder}.md', ctx());
    assert.equal(res.text, '2026-03-05_Alpha_Data.md');
    assert.deepEqual(res.selection, [11, 16]);
    assert.deepEqual(render('{path:1..0:-|upper|select}.txt', ctx()).selection, [0, 10]);
  });
  it('only the first selection counts', () => {
    assert.deepEqual(render('{folder|select}_{select:b}', ctx()).selection, [0, 4]);
  });
  it('escaped braces and errors', () => {
    assert.equal(render('{{select:{folder}}}', ctx()).text, '{select:Data}');
    assert.throws(() => render('{select:{folder}', ctx()), TemplateError);
    assert.throws(() => render('{folder:{date}}', ctx()), TemplateError);
  });
});
