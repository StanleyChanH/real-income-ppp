// 文案表完整性测试 / integrity tests for the bilingual string table
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const { STRINGS, I18N } = require(path.join(ROOT, 'src/js/i18n.js'));

const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('每条文案都由中英两条非空字符串组成 / every entry is a pair of non-empty strings', () => {
  for (const [key, pair] of Object.entries(STRINGS)) {
    assert.ok(Array.isArray(pair) && pair.length === 2, `${key}: expected [zh, en]`);
    for (const s of pair) {
      assert.equal(typeof s, 'string', `${key}: not a string`);
      assert.ok(s.trim().length > 0, `${key}: empty string`);
    }
  }
});

test('占位符在两种语言中一一对应 / placeholders match between the two languages', () => {
  const names = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
  for (const [key, [zh, en]] of Object.entries(STRINGS)) {
    assert.equal(names(zh), names(en), `${key}: zh {${names(zh)}} vs en {${names(en)}}`);
  }
});

test('代码里引用的每个文案键都存在 / every key used in the source and template exists', () => {
  const sources = {
    'src/js/converter.js': read('src/js/converter.js'),
    'src/js/map.js': read('src/js/map.js'),
    'src/js/table.js': read('src/js/table.js'),
    'src/js/picker.js': read('src/js/picker.js'),
    'src/js/boot.js': read('src/js/boot.js'),
  };
  const used = new Set();
  for (const text of Object.values(sources)) {
    for (const m of text.matchAll(/\b(?:I18N\.t|I18N\.other|I18N\.both|t)\(\s*'([a-zA-Z0-9_]+)'/g)) used.add(m[1]);
    for (const m of text.matchAll(/'((?:row|excluded|picker|tip|relation|compare|legend|income|basket)[A-Za-z0-9_]*)'/g)) used.add(m[1]);
  }
  for (const m of read('src/template.html').matchAll(/data-i18n="([a-zA-Z0-9_]+)"/g)) used.add(m[1]);
  for (const m of read('src/template.html').matchAll(/data-i18n-attr="([^"]+)"/g)) {
    for (const part of m[1].split(';')) used.add(part.split(':')[1].trim());
  }
  // 动态拼接的键：区域、收入分组、图例分档、行内按钮
  for (const text of Object.values(sources)) {
    for (const m of text.matchAll(/'(rowFrom|rowTo)'/g)) used.add(m[1]);
    // 前缀动态键：legendRange0..4、region_XXX、income_XXX 由数据与分档决定，已在其他测试里检查。
    used.delete('legendRange'); used.delete('income_'); used.delete('income'); used.delete('legend');
  }
  const dynamicPrefix = /^(region_|income_|legendRange|row|excluded|picker|tip|relation|compare|legend|income|basket)/;
  const missing = [...used].filter((k) => !(k in STRINGS) && !(k.endsWith('_') && dynamicPrefix.test(k))).sort();
  assert.deepEqual(missing, [], `missing i18n keys: ${missing.join(', ')}`);
});

test('区域、收入分组的文案键齐全 / region and income labels exist for every code in the data', () => {
  const data = JSON.parse(read('data/economies.json'));
  const codes = new Set();
  for (const e of Object.values(data.economies)) {
    codes.add('region_' + e.region);
    codes.add('income_' + e.income);
  }
  for (const c of codes) assert.ok(c in STRINGS, `missing ${c}`);
  for (let i = 0; i < 5; i += 1) assert.ok(`legendRange${i}` in STRINGS, `missing legendRange${i}`);
});

test('I18N.t 随语言切换并填充变量 / I18N.t switches language and fills variables', () => {
  I18N.lang = 'zh';
  assert.equal(I18N.t('tipRank', { rank: 3, count: 194 }), '价格由低到高排第 3，共 194 个');
  I18N.lang = 'en';
  assert.equal(I18N.t('tipRank', { rank: 3, count: 194 }), '#3 cheapest of 194');
  assert.equal(I18N.other('navMap'), '价格地图');
  assert.equal(I18N.t('amountError'), 'Couldn’t read that number — try 100 or 1.5万');
  assert.throws(() => I18N.t('noSuchKey'), /missing i18n key/);
  I18N.lang = 'zh';
});

test('中文文案不含英文半角双句点等明显录入错误 / basic sanity of the copy', () => {
  for (const [key, [zh]] of Object.entries(STRINGS)) {
    assert.doesNotMatch(zh, /\.\.|，，|。。|  /, `${key}: suspicious punctuation in "${zh}"`);
  }
  for (const [key, [, en]] of Object.entries(STRINGS)) {
    assert.doesNotMatch(en, /  | ,| \.|\.\./, `${key}: suspicious punctuation in "${en}"`);
  }
});
