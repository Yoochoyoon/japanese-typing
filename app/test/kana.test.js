const assert = require('assert');
const K = require('../kana.js');

function k(raw) { const r = K.convert(raw); return r.kana + (r.pending ? '|' + r.pending : ''); }

const cases = [
  ['watashiha', 'わたしは'],
  ['konnichiha', 'こんにちは'],
  ['kitte', 'きって'],
  ['gakkou', 'がっこう'],
  ['nihongo', 'にほんご'],
  ['shinbunn', 'しんぶん'],
  ['shinbun', 'しんぶ|n'],
  ['shinbashi', 'しんばし'],
  ['onna', 'おんな'],
  ['kinen', 'きね|n'],
  ["kin'enn", 'きんえん'],
  ['kann', 'かん'],
  ['ryokou', 'りょこう'],
  ['benkyou', 'べんきょう'],
  ['kyou', 'きょう'],
  ['jibunn', 'じぶん'],
  ['tsukue', 'つくえ'],
  ['chotto', 'ちょっと'],
  ['ko-hi-', 'こーひー'],
  ['ko', 'こ'],
  ['ky', '|ky'],
  ['kan', 'か|n'],
  ['wo', 'を'],
  ['xtsu', 'っ'],
  ['fuji', 'ふじ'],
  ['ka na', 'かな'],
  ['かなka', 'かなか'],
  ['tadashi,', 'ただし、'],
  ['desu.', 'です。'],
  ['kann,', 'かん、'],
  ['[hai]', '「はい」'],
  ['nani?', 'なに？'],
  ['ただし、', 'ただし、'],
];
for (const [raw, want] of cases) assert.strictEqual(k(raw), want, `${raw}: got ${k(raw)} want ${want}`);

assert.strictEqual(K.kataToHira('コーヒー'), 'こーひー');
assert.deepStrictEqual(K.targetChars('わたしは、がくせいです。'), Array.from('わたしは、がくせいです。'));
assert.deepStrictEqual(K.targetChars('「はい」 そう…'), Array.from('「はい」そう'));
assert.deepStrictEqual(K.targetChars('え?,'), Array.from('え？、'));
console.log('kana.test.js: ' + cases.length + ' cases ok');
