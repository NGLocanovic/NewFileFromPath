import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { globMatch } from '../src/core/glob';
import { buildPathInfo } from '../src/core/pathInfo';
import { findRule, Rule, RuleError, templatesOf } from '../src/core/rules';

describe('glob', () => {
  it('basic wildcards', () => {
    assert.ok(globMatch('Data', 'data'));
    assert.ok(!globMatch('Data', 'data', true));
    assert.ok(globMatch('Dat*', 'Database'));
    assert.ok(globMatch('Dat?', 'Data'));
    assert.ok(globMatch('{Data,Files}', 'Files'));
    assert.ok(globMatch('[DE]ata', 'Eata'));
    assert.ok(!globMatch('*', 'a/b'));
  });
  it('globstar', () => {
    assert.ok(globMatch('**/Data', 'Data'));
    assert.ok(globMatch('**/Data', 'a/b/Data'));
    assert.ok(globMatch('Projects/*/Data', 'Projects/Alpha/Data'));
    assert.ok(!globMatch('Projects/*/Data', 'Projects/A/B/Data'));
    assert.ok(globMatch('Projects/**', 'Projects/A/B'));
    assert.ok(globMatch('a.b', 'a.b'));
    assert.ok(!globMatch('a.b', 'aXb'));
  });
});

describe('pathInfo', () => {
  it('inside workspace', () => {
    const p = buildPathInfo('/ws/a/b', '/ws');
    assert.deepEqual(p.segments, ['b', 'a', 'ws']);
    assert.equal(p.relativePath, 'a/b');
    assert.equal(p.workspaceName, 'ws');
  });
  it('workspace root itself', () => {
    const p = buildPathInfo('/x/ws', '/x/ws');
    assert.deepEqual(p.segments, ['ws']);
    assert.equal(p.relativePath, '');
  });
  it('windows style paths, case-insensitive', () => {
    const p = buildPathInfo('/c:/Users/Nico/Proj/Data', '/C:/Users/Nico/Proj');
    assert.deepEqual(p.segments, ['Data', 'Proj']);
    const q = buildPathInfo('C:\\Users\\Nico\\Data');
    assert.deepEqual(q.segments, ['Data', 'Nico', 'Users']);
    assert.equal(q.workspaceName, '');
  });
  it('outside workspace', () => {
    const p = buildPathInfo('/other/Data', '/ws');
    assert.deepEqual(p.segments, ['Data', 'other']);
  });
});

describe('rules', () => {
  const info = buildPathInfo('/ws/Projects/Alpha/Data', '/ws');
  it('first matching rule wins', () => {
    const rules: Rule[] = [
      { folder: 'Images', template: 'img' },
      { folder: 'data', template: 'first' },
      { folder: 'Data', template: 'second' },
    ];
    assert.equal(findRule(rules, info)?.rule.template, 'first');
    assert.equal(findRule(rules, info)?.index, 1);
  });
  it('all conditions must match', () => {
    assert.equal(findRule([{ folder: 'Data', path: 'Other/**', template: 'x' }], info), undefined);
    assert.equal(findRule([{ folder: 'Data', path: 'Projects/*/Data', template: 'x' }], info)?.rule.template, 'x');
    assert.equal(findRule([{ workspace: 'ws', template: 'w' }], info)?.rule.template, 'w');
  });
  it('case sensitivity', () => {
    assert.equal(findRule([{ folder: 'data', caseSensitive: true, template: 'x' }], info), undefined);
  });
  it('regex captures', () => {
    const m = findRule([{ regex: '^Projects/(?<p>[^/]+)', template: 'x' }], info);
    assert.equal(m?.match?.groups?.p, 'Alpha');
    assert.throws(() => findRule([{ regex: '(', template: 'x' }], info), RuleError);
  });
  it('rule without condition is a catch-all; invalid entries are skipped', () => {
    const rules = [null, { folder: 'Data' }, { template: 'all' }] as unknown as Rule[];
    assert.equal(findRule(rules, info)?.rule.template, 'all');
    assert.equal(findRule(undefined, info), undefined);
  });
  it('templatesOf', () => {
    assert.deepEqual(templatesOf({ template: 'a' }), ['a']);
    assert.deepEqual(templatesOf({ template: ['a', '', 'b'] }), ['a', 'b']);
  });
});
