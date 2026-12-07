import { strict as assert } from 'node:assert';
import { describe, it } from 'node:test';
import { globMatch } from '../src/core/glob';
import { buildPathInfo } from '../src/core/pathInfo';
import { findRule, Rule, RuleError, templatesOf } from '../src/core/rules';

describe('glob', () => {
  it('basic wildcards', () => {
    assert.ok(globMatch('Daten', 'daten'));
    assert.ok(!globMatch('Daten', 'daten', true));
    assert.ok(globMatch('Dat*', 'Datenbank'));
    assert.ok(globMatch('Dat?n', 'Daten'));
    assert.ok(globMatch('{Daten,Data}', 'Data'));
    assert.ok(globMatch('[DE]aten', 'Eaten'));
    assert.ok(!globMatch('*', 'a/b'));
  });
  it('globstar', () => {
    assert.ok(globMatch('**/Daten', 'Daten'));
    assert.ok(globMatch('**/Daten', 'a/b/Daten'));
    assert.ok(globMatch('Projekte/*/Daten', 'Projekte/Alpha/Daten'));
    assert.ok(!globMatch('Projekte/*/Daten', 'Projekte/A/B/Daten'));
    assert.ok(globMatch('Projekte/**', 'Projekte/A/B'));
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
    const p = buildPathInfo('/c:/Users/Nico/Proj/Daten', '/C:/Users/Nico/Proj');
    assert.deepEqual(p.segments, ['Daten', 'Proj']);
    const q = buildPathInfo('C:\\Users\\Nico\\Daten');
    assert.deepEqual(q.segments, ['Daten', 'Nico', 'Users']);
    assert.equal(q.workspaceName, '');
  });
  it('outside workspace', () => {
    const p = buildPathInfo('/other/Daten', '/ws');
    assert.deepEqual(p.segments, ['Daten', 'other']);
  });
});

describe('rules', () => {
  const info = buildPathInfo('/ws/Projekte/Alpha/Daten', '/ws');
  it('first matching rule wins', () => {
    const rules: Rule[] = [
      { folder: 'Bilder', template: 'img' },
      { folder: 'daten', template: 'first' },
      { folder: 'Daten', template: 'second' },
    ];
    assert.equal(findRule(rules, info)?.rule.template, 'first');
    assert.equal(findRule(rules, info)?.index, 1);
  });
  it('all conditions must match', () => {
    assert.equal(findRule([{ folder: 'Daten', path: 'Andere/**', template: 'x' }], info), undefined);
    assert.equal(findRule([{ folder: 'Daten', path: 'Projekte/*/Daten', template: 'x' }], info)?.rule.template, 'x');
    assert.equal(findRule([{ workspace: 'ws', template: 'w' }], info)?.rule.template, 'w');
  });
  it('case sensitivity', () => {
    assert.equal(findRule([{ folder: 'daten', caseSensitive: true, template: 'x' }], info), undefined);
  });
  it('regex captures', () => {
    const m = findRule([{ regex: '^Projekte/(?<p>[^/]+)', template: 'x' }], info);
    assert.equal(m?.match?.groups?.p, 'Alpha');
    assert.throws(() => findRule([{ regex: '(', template: 'x' }], info), RuleError);
  });
  it('rule without condition is a catch-all; invalid entries are skipped', () => {
    const rules = [null, { folder: 'Daten' }, { template: 'all' }] as unknown as Rule[];
    assert.equal(findRule(rules, info)?.rule.template, 'all');
    assert.equal(findRule(undefined, info), undefined);
  });
  it('templatesOf', () => {
    assert.deepEqual(templatesOf({ template: 'a' }), ['a']);
    assert.deepEqual(templatesOf({ template: ['a', '', 'b'] }), ['a', 'b']);
  });
});
