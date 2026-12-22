/* 로마자 -> 히라가나 변환 (일본어 타자연습용). 브라우저와 node 양쪽에서 쓴다. */
(function (root) {
  'use strict';
  var T = {};
  var V = 'aiueo';
  function add(k, v) { T[k] = v; }

  // 기본 행
  var rows = {
    k: 'かきくけこ', s: 'さしすせそ', t: 'たちつてと', n: 'なにぬねの', h: 'はひふへほ',
    m: 'まみむめも', r: 'らりるれろ', g: 'がぎぐげご', z: 'ざじずぜぞ', d: 'だぢづでど',
    b: 'ばびぶべぼ', p: 'ぱぴぷぺぽ'
  };
  var i, j, c;
  for (c in rows) for (j = 0; j < 5; j++) add(c + V[j], rows[c][j]);
  'あいうえお'.split('').forEach(function (k, n) { add(V[n], k); });
  add('ya', 'や'); add('yu', 'ゆ'); add('yo', 'よ');
  add('wa', 'わ'); add('wo', 'を'); add('wi', 'うぃ'); add('we', 'うぇ');
  // 별칭
  add('shi', 'し'); add('chi', 'ち'); add('tsu', 'つ'); add('fu', 'ふ'); add('ji', 'じ');
  add('si', 'し'); add('ti', 'ち'); add('tu', 'つ'); add('hu', 'ふ'); add('zi', 'じ');
  add('fa', 'ふぁ'); add('fi', 'ふぃ'); add('fe', 'ふぇ'); add('fo', 'ふぉ');
  add('thi', 'てぃ'); add('dhi', 'でぃ'); add('twu', 'とぅ'); add('dwu', 'どぅ');
  // 요음
  var yoon = {
    ky: 'き', gy: 'ぎ', sh: 'し', sy: 'し', j: 'じ', jy: 'じ', zy: 'じ', ch: 'ち', cy: 'ち',
    ty: 'ち', dy: 'ぢ', ny: 'に', hy: 'ひ', by: 'び', py: 'ぴ', my: 'み', ry: 'り'
  };
  var small = { a: 'ゃ', u: 'ゅ', o: 'ょ' };
  for (c in yoon) for (var v in small) add(c + v, yoon[c] + small[v]);
  add('she', 'しぇ'); add('je', 'じぇ'); add('che', 'ちぇ');
  // 작은 글자
  var sm = { a: 'ぁ', i: 'ぃ', u: 'ぅ', e: 'ぇ', o: 'ぉ' };
  ['x', 'l'].forEach(function (p) {
    for (var k in sm) add(p + k, sm[k]);
    add(p + 'ya', 'ゃ'); add(p + 'yu', 'ゅ'); add(p + 'yo', 'ょ'); add(p + 'wa', 'ゎ');
    add(p + 'tsu', 'っ'); add(p + 'tu', 'っ');
  });

  var KEYS = Object.keys(T);
  var NO_DOUBLE = 'aiueon';

  function isPrefix(s) {
    for (var q = 0; q < KEYS.length; q++) if (KEYS[q].length > s.length && KEYS[q].indexOf(s) === 0) return true;
    return false;
  }

  // -> { kana: 확정된 가나, pending: 아직 확정되지 않은 로마자 }
  // 문장부호: 반각·전각을 일본어 IME가 내는 글자로 맞춘다. 원문과 입력 모두 이 글자로 비교한다.
  var PUNCT = { ',': '、', '，': '、', '.': '。', '．': '。', '｡': '。', '､': '、', '[': '「', ']': '」', '［': '「', '］': '」', '｢': '「', '｣': '」',
    '!': '！', '?': '？', '(': '（', ')': '）', '~': '〜', '～': '〜', '/': '・', '･': '・', ':': '：', ';': '；' };
  function punct(ch) { return PUNCT[ch] || ch; }
  function convert(raw) {
    var s = String(raw).toLowerCase(), out = '', p = 0, ch, len, key, matched, rest, nxt;
    while (p < s.length) {
      ch = s[p];
      if (ch === ' ') { p++; continue; }
      if (!/[a-z\-']/.test(ch)) { out += punct(ch); p++; continue; } // 가나를 직접 친 경우 등은 그대로, 문장부호는 、。「」 등으로
      if (ch === '-') { out += 'ー'; p++; continue; }
      if (ch === "'") { p++; continue; }
      if (ch === 'n') {
        nxt = s[p + 1];
        if (nxt === undefined) return { kana: out, pending: 'n' };
        if (nxt === "'") { out += 'ん'; p += 2; continue; }
        if (nxt === 'n') {
          var after = s[p + 2];
          if (after !== undefined && (V.indexOf(after) >= 0 || after === 'y')) { out += 'ん'; p += 1; continue; } // nna -> んな
          out += 'ん'; p += 2; continue;                                                                      // nn -> ん
        }
        if (V.indexOf(nxt) < 0 && nxt !== 'y') { out += 'ん'; p += 1; continue; }                             // nk.. -> んk..
      }
      if (ch === s[p + 1] && NO_DOUBLE.indexOf(ch) < 0) { out += 'っ'; p++; continue; }
      matched = false;
      for (len = 4; len >= 1; len--) {
        key = s.substr(p, len);
        if (key.length === len && T[key]) { out += T[key]; p += len; matched = true; break; }
      }
      if (matched) continue;
      rest = s.slice(p);
      if (isPrefix(rest)) return { kana: out, pending: rest };
      out += ch; p++;
    }
    return { kana: out, pending: '' };
  }

  function kataToHira(str) {
    return String(str).replace(/[ァ-ヶ]/g, function (m) { return String.fromCharCode(m.charCodeAt(0) - 0x60); });
  }

  // 입력 대상 글자: 공백만 뺀다. 문장부호(、。「」 등)도 쳐야 한다.
  // 자판으로 바로 칠 수 없는 말줄임표·둥근 따옴표만 뺀다.
  function targetChars(reading) {
    return Array.from(String(reading).replace(/[\s…‥"'“”‘’]/g, '')).map(punct);
  }

  var api = { punct: punct, convert: convert, kataToHira: kataToHira, targetChars: targetChars };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Kana = api;
})(typeof window !== 'undefined' ? window : this);
