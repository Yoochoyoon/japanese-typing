// node app/test/levels.test.js  — levels.js 데이터 검사
var fs = require('fs'), path = require('path');
global.window = {};
eval(fs.readFileSync(path.join(__dirname, '..', 'data.js'), 'utf8'));
eval(fs.readFileSync(path.join(__dirname, '..', 'levels.js'), 'utf8'));
var L = window.JP_LEVELS, D = window.JP_DATA, errs = [];
function err(m) { errs.push(m); }
var KANA = /^[぀-ゟ゠-ヿー・]+$/;
var LEN = { N3: [200, 350, 350, 550, 600], N2: [500, 500, 600, 500, 700], N1: [500, 500, 500, 600, 1000] };
function plain(src) { return src.replace(/\{([^|}]+)\|[^}]+\}/g, '$1'); }
var seen = {};
D.BASIC_WORDS.forEach(function (x) { seen[x.w + '/' + x.r] = '기초'; });
if (String(L.order) !== 'N3,N2,N1') err('order');
L.order.forEach(function (lv) {
  var d = L[lv]; if (!d) return err(lv + ' 없음');
  if (d.done) {
    if (d.words.length !== 500) err(lv + ' 낱말 ' + d.words.length);
    if (d.sentences.length !== 50) err(lv + ' 문장 ' + d.sentences.length);
    if (d.longs.length !== 5) err(lv + ' 긴 글 ' + d.longs.length);
  }
  d.words.forEach(function (x, i) {
    var k = x.w + '/' + x.r;
    if (!x.w || !x.m || !String(x.m).trim()) err(lv + ' 낱말 ' + i + ' 빈칸');
    if (!KANA.test(x.r)) err(lv + ' 읽기 가나 아님: ' + k);
    if (seen[k]) err(lv + ' 중복: ' + k + ' (' + seen[k] + ')'); seen[k] = lv;
  });
  d.sentences.forEach(function (s, i) {
    if (s.id !== lv + '-' + ('0' + (i + 1)).slice(-2)) err(lv + ' 문장 id ' + s.id);
    if (!s.t || !s.r || !s.m || !s.m.length) err(s.id + ' 빈칸');
    if (!KANA.test(s.r.replace(/[、。？！「」（）　 ]/g, ''))) err(s.id + ' 읽기에 가나 아닌 글자');
    String(s.words || '').split(';').filter(Boolean).forEach(function (p) {
      var w = p.split('/')[0]; if (s.t.indexOf(w) < 0) err(s.id + ' 단어 풀이 표기가 문장에 없음: ' + w);
    });
  });
  d.longs.forEach(function (t, i) {
    if (t.id !== lv + '-L' + (i + 1)) err(lv + ' 긴 글 id ' + t.id);
    if (!t.ruby || t.ruby.length !== t.paras.length) err(t.id + ' ruby 문단 수');
    else t.paras.forEach(function (p, j) {
      if (plain(t.ruby[j]) !== p) err(t.id + ' 문단 ' + j + ' ruby가 원문과 다름');
      var bare = t.ruby[j].replace(/\{[^}]*\}/g, '').match(/[\u4e00-\u9fff々]/g);
      if (bare) err(t.id + ' 문단 ' + j + ' 읽기 없는 한자: ' + bare.join(''));
    });
    var n = t.paras.join('').length, want = LEN[lv][i];
    if (n < want * 0.7 || n > want * 1.3) err(t.id + ' 길이 ' + n + ' (기준 ' + want + ')');
  });
});
if (errs.length) { console.error(errs.join('\n')); process.exit(1); }
console.log('levels ok: ' + L.order.map(function (lv) { var d = L[lv]; return lv + (d.done ? '' : '(작성 중)') + ' 낱말 ' + d.words.length + ' 문장 ' + d.sentences.length + ' 긴 글 ' + d.longs.length; }).join(', '));
