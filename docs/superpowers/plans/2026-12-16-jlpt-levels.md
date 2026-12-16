# JLPT 급수별 기본 내용 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 낱말·짧은 글·긴 글·놀이에서 JLPT N3·N2·N1 기본 내용(급마다 낱말 500·문장 50·긴 글 5편)을 고를 수 있게 한다.

**Architecture:** 급수 데이터는 새 파일 `app/levels.js`(`window.JP_LEVELS`)에 모은다. `app.js`는 이 데이터를 읽기만 한다. 기본 문장은 `S.sentences`에 복사하지 않고 `allSentences()`로 합쳐 본다. 데이터 검사는 node 스크립트 `app/test/levels.test.js`가 맡는다.

**Tech Stack:** 바닐라 JS(ES5 스타일, 빌드 도구 없음), node(테스트), python(`build.py` 묶음, 낱말 후보 추출)

## Global Constraints
- 설계 문서: `docs/superpowers/specs/2026-12-16-jlpt-levels-design.md`
- 급마다 낱말 500 · 문장 50 · 긴 글 5편. 급 순서 `['N3','N2','N1']`
- `levels.js` 첫머리 출처 문구(그대로): `Contains data from OpenJLPT (https://github.com/evanclan/OpenJLPT) (CC BY-SA 4.0), which uses JMdict and KANJIDIC2 (EDRDG), Jonathan Waller's JLPT lists, and Tatoeba.`
- 실제 JLPT 시험 지문은 넣지 않는다
- localStorage 키 `jp-typing-v1`과 기존 데이터 모양은 바꾸지 않는다. 새 설정은 `S.settings.level`, `S.longTexts[].level`
- 기본 문장 id 형식 `b:N3-01`, 긴 글 id `N3-L1`
- 코드 스타일: 기존 `app.js`처럼 ES5 함수, 2칸 들여쓰기, 한국어 주석
- `</script>` 문자열이 `levels.js`에 들어가면 안 된다(`build.py`가 검사)

---

### Task 1: `levels.js` 뼈대, 검사 스크립트, 묶음에 포함

**Files:**
- Create: `app/levels.js`
- Create: `app/test/levels.test.js`
- Modify: `app/index.html` (`<script src="data.js">` 다음 줄)
- Modify: `app/build.py` (스크립트 목록 2곳)

**Interfaces:**
- Produces: `window.JP_LEVELS = { order: ['N3','N2','N1'], N3: {done:false, words:[], sentences:[], longs:[]}, ... }`
  - word `{w, r, m}` (m은 `|`로 뜻 여러 개)
  - sentence `{id:'N3-01', t, r, m:[..], words:'表記/よみ/뜻;…'}`
  - long `{id:'N3-L1', title, kind, paras:[..], ruby:[..]}`
  - `done:true`인 급만 개수 검사를 한다

- [ ] **Step 1: 검사 스크립트 작성** — `app/test/levels.test.js`

```js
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
    else t.paras.forEach(function (p, j) { if (plain(t.ruby[j]) !== p) err(t.id + ' 문단 ' + j + ' ruby가 원문과 다름'); });
    var n = t.paras.join('').length, want = LEN[lv][i];
    if (n < want * 0.7 || n > want * 1.3) err(t.id + ' 길이 ' + n + ' (기준 ' + want + ')');
  });
});
if (errs.length) { console.error(errs.join('\n')); process.exit(1); }
console.log('levels ok: ' + L.order.map(function (lv) { var d = L[lv]; return lv + (d.done ? '' : '(작성 중)') + ' 낱말 ' + d.words.length + ' 문장 ' + d.sentences.length + ' 긴 글 ' + d.longs.length; }).join(', '));
```

- [ ] **Step 2: 실행해서 실패 확인**

Run: `node app/test/levels.test.js`
Expected: FAIL. `levels.js` 파일이 없어서 ENOENT 오류가 나요.

- [ ] **Step 3: `app/levels.js` 뼈대 작성**

```js
/* JLPT 급수별 기본 내용 (N3 · N2 · N1)
 * 낱말: Contains data from OpenJLPT (https://github.com/evanclan/OpenJLPT) (CC BY-SA 4.0), which uses JMdict and KANJIDIC2 (EDRDG), Jonathan Waller's JLPT lists, and Tatoeba.
 *       표기·읽기·급수는 위 자료에서 가져왔고, 한국어 뜻은 이 프로젝트에서 새로 붙였어요.
 * 문장·긴 글: 이 프로젝트에서 새로 쓴 글이에요. 실제 JLPT 시험 지문이 아니에요.
 * 이 파일은 CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/) 으로 배포해요.
 */
window.JP_LEVELS = {
  order: ['N3', 'N2', 'N1'],
  N3: { done: false, words: [], sentences: [], longs: [] },
  N2: { done: false, words: [], sentences: [], longs: [] },
  N1: { done: false, words: [], sentences: [], longs: [] }
};
```

- [ ] **Step 4: 묶음에 포함**
  - `app/index.html`: `<script src="data.js"></script>` 바로 다음에 `<script src="levels.js"></script>`를 넣는다.
  - `app/build.py`: 두 튜플을 모두 `('kana.js', 'data.js', 'levels.js', 'app.js')`로 바꾼다. 검사 튜플은 `('app.js', 'data.js', 'kana.js', 'levels.js')`.

- [ ] **Step 5: 통과 확인**

Run: `node app/test/levels.test.js && node app/test/kana.test.js && python app/build.py`
Expected: `levels ok: N3(작성 중) 낱말 0 …`, `27 cases ok`, `dist/typing.html … bytes`

- [ ] **Step 6: Commit** — `git add app/levels.js app/test/levels.test.js app/index.html app/build.py app/dist/typing.html && git commit -m "급수 데이터 파일과 검사 스크립트"`

---

### Task 2: 짧은 글 — 기본 문장 합치기와 급수 선택

**Files:** Modify `app/app.js`. 바꿀 곳: `byId`(58줄), `dueSentences`(121줄), `weakQueue`의 `S.sentences`(531줄), `buildQueue`(543줄), 연습 화면 `tagSel`(584·640줄), 약한 한자 개수(1227줄)

**Interfaces:**
- Consumes: `JP_LEVELS` (Task 1)
- Produces:
  - `levelSentences(lv)` → 문장 객체 배열 `{id:'b:N3-01', text, reading, meanings, tags:['N3'], words, builtin:true}`
  - `allSentences()` → `S.sentences.concat(모든 급 기본 문장)`
  - `P.tag` 값 `'@N3'`이면 그 급 기본 문장만

- [ ] **Step 1: 헬퍼 추가** — `function byId` 줄을 아래로 바꾼다.

```js
  var LV = window.JP_LEVELS || { order: [] };
  var LV_CACHE = {};
  // 급수 기본 문장을 연습용 문장 객체로 바꾼다. 내 문장 목록(S.sentences)에는 넣지 않는다
  function levelSentences(lv) {
    if (!LV_CACHE[lv]) LV_CACHE[lv] = ((LV[lv] && LV[lv].sentences) || []).map(function (x) {
      return { id: 'b:' + x.id, text: x.t, reading: x.r, meanings: x.m.slice(), tags: [lv], words: parseWords(x.words), builtin: true };
    });
    return LV_CACHE[lv];
  }
  function allSentences() { return LV.order.reduce(function (a, lv) { return a.concat(levelSentences(lv)); }, S.sentences); }
  function byId(id) { return allSentences().filter(function (s) { return s.id === id; })[0]; }
```

- [ ] **Step 2: 복습·약한 한자·오답이 기본 문장도 보게** — 아래 네 곳의 `S.sentences`를 `allSentences()`로 바꾼다.
  - `dueSentences` (121줄)
  - `weakQueue`의 `var list = S.sentences.map(` (531줄)
  - 약한 한자 표의 개수 `cnt = S.sentences.filter(` (1227줄)
  - `buildQueue`의 review 분기

  `buildQueue`는 아래처럼 바꾼다.

```js
  function buildQueue() {
    if (P.weak) { P.queue = weakQueue(); P.i = 0; return; }
    if (P.due) { P.queue = shuffle(dueSentences()); P.i = 0; return; }
    var list = S.sentences;
    if (P.mode === 'review') list = allSentences().filter(function (s) { return S.wrong[s.id]; });
    else if (P.tag && P.tag.charAt(0) === '@') list = levelSentences(P.tag.slice(1));
    else if (P.tag) list = list.filter(function (s) { return s.tags.indexOf(P.tag) >= 0; });
    P.queue = shuffle(list); P.i = 0;
  }
```

- [ ] **Step 3: 연습 화면 선택 칸** — `tagSel`을 만드는 줄을 아래로 바꾼다. 데이터가 없는 급은 `disabled`.

```js
      : '<select id="tagSel" aria-label="문장 묶음"><option value="">내 문장 전체</option>' +
        Object.keys(tags).map(function (t) { return '<option' + (t === P.tag ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') +
        LV.order.map(function (lv) { var n = levelSentences(lv).length; return '<option value="@' + lv + '"' + ('@' + lv === P.tag ? ' selected' : '') + (n ? '' : ' disabled') + '>JLPT ' + lv + ' 기본 문장 (' + n + ')</option>'; }).join('') + '</select>';
```

  `tagSel` onchange에 `S.settings.level = P.tag; save();`를 더한다. 짧은 글 연습을 시작할 때 `P.tag`가 비어 있으면 `S.settings.level`로 채운다(연습 시작 함수에서 `P.tag = P.tag || S.settings.level || ''`).

- [ ] **Step 4: 문장 편집 화면 보호** — `renderSentences`와 CSV 내보내기는 `S.sentences`만 쓰므로 그대로 둔다. 기본 문장은 편집이나 삭제 대상이 아니다.

- [ ] **Step 5: 브라우저 확인** (테스트용 데이터로)
  1. 서버를 켠다: `(cd app && python -m http.server 8765 --bind 127.0.0.1 &)` → `http://127.0.0.1:8765/index.html`
  2. 콘솔에서 `JP_LEVELS.N3.sentences=[{id:'N3-01',t:'雨が降りそうです。',r:'あめがふりそうです。',m:['비가 올 것 같아요'],words:'雨/あめ/비'}]` 를 넣고 `__app.go('practice')`
  3. 확인할 것:
     - 선택 칸에 "JLPT N3 기본 문장 (1)"이 보이는지
     - 그걸 고르면 그 문장이 나오는지
     - 뜻을 틀리면 `S.wrong['b:N3-01']`이 생기는지
     - 오답 복습에 그 문장이 나오는지
     - 콘솔 오류 0

- [ ] **Step 6: Commit** — `git commit -am "짧은 글: 급수 기본 문장 선택, 복습·오답에 기본 문장 포함"`

---

### Task 3: 낱말 연습·놀이 — 급수 낱말과 50개 묶음

**Files:** Modify `app/app.js`. 바꿀 곳: `wordQueue`(480줄), `wgSel`(581줄), `gamePool`(1843줄), 놀이 설정 `gSrc`(1863줄)

**Interfaces:**
- Consumes: `LV` (Task 2)
- Produces:
  - `P.wgroup` 값 `'@N3:0'` = N3의 1~50번째, `'@N3:1'` = 51~100번째 …, `'@N3'` = N3 전체
  - `S.settings.gSrc` 값 `'N3'|'N2'|'N1'`

- [ ] **Step 1: `wordQueue`**

```js
  function wordQueue() {
    var g = P.wgroup || '', list, m;
    if (g === '@vocab') list = S.vocab.map(function (v) { return wordItem(v.w, v.r, v.m, v); });
    else if ((m = /^@(N\d)(?::(\d+))?$/.exec(g))) {
      var ws = (LV[m[1]] && LV[m[1]].words) || [];
      if (m[2] !== undefined) ws = ws.slice(+m[2] * 50, +m[2] * 50 + 50);
      list = ws.map(function (x) { return wordItem(x.w, x.r, x.m, findVocab(x.w, x.r) || null); });
    }
    else list = JP_DATA.BASIC_WORDS.filter(function (x) { return !g || x.g === g; }).map(function (x) { return wordItem(x.w, x.r, x.m, null); });
    return shuffle(list).slice(0, S.settings.wordN || 20);
  }
```

- [ ] **Step 2: `wgSel` 선택 칸** — `'<option value="@vocab"'` 앞에 급수 묶음을 넣는다.

```js
        LV.order.map(function (lv) {
          var n = ((LV[lv] && LV[lv].words) || []).length; if (!n) return '';
          var o = '<optgroup label="JLPT ' + lv + ' (' + n + ')"><option value="@' + lv + '"' + (P.wgroup === '@' + lv ? ' selected' : '') + '>' + lv + ' 전체</option>';
          for (var k = 0; k * 50 < n; k++) o += '<option value="@' + lv + ':' + k + '"' + (P.wgroup === '@' + lv + ':' + k ? ' selected' : '') + '>' + lv + ' ' + (k * 50 + 1) + '~' + Math.min(n, k * 50 + 50) + '</option>';
          return o + '</optgroup>';
        }).join('') +
```

  `wgSel` onchange에서 `S.settings.wgroup = this.value; save();`를 더한다. 낱말 연습 진입 시 `P.wgroup = P.wgroup || S.settings.wgroup || ''`.

- [ ] **Step 3: 놀이**
  - `gamePool` 첫 줄 `if (o.src !== 'vocab') JP_DATA.BASIC_WORDS…`를 아래로 바꾼다.

```js
    if (LV[o.src]) LV[o.src].words.forEach(function (x) { list.push({ w: x.w, r: x.r, m: String(x.m).split('|')[0] }); });
    else if (o.src !== 'vocab') JP_DATA.BASIC_WORDS.forEach(function (x) { list.push({ w: x.w, r: x.r, m: x.m.split('|')[0] }); });
    if (o.src === 'vocab' || o.src === 'both') S.vocab.forEach(function (v) { list.push({ w: v.w, r: v.r || '', m: String(v.m).split(/[,，|]/)[0].trim() }); });
```

  - `gSrc` 선택에 `LV.order.filter(function (lv) { return LV[lv].words.length; }).map(function (lv) { return '<option value="' + lv + '">JLPT ' + lv + '</option>'; }).join('')`를 더한다. 저장된 값이 선택되게 `select.value = gameOpt().src`.

- [ ] **Step 4: 브라우저 확인**
  1. 콘솔에서 `JP_LEVELS.N3.words` 에 테스트 낱말 60개를 넣는다: `Array.from({length:60},(_, i)=>({w:'語'+i,r:'ご'+'あいうえお'[i%5].repeat(i%7+1),m:'말'+i}))`
  2. 확인할 것:
     - 낱말 연습에서 "N3 1~50", "N3 51~60"이 보이는지
     - 고르면 그 범위만 나오는지
     - 놀이에서 "JLPT N3"을 고르면 단어 소나기에 그 낱말이 떨어지는지
     - 콘솔 오류 0

- [ ] **Step 5: Commit** — `git commit -am "낱말 연습·놀이: 급수 낱말과 50개 묶음"`

---

### Task 4: 긴 글 — 급수 묶음, 붙여넣기 급수 선택, 출처 표시

**Files:** Modify `app/app.js`. 바꿀 곳: `allLong`(1502줄), `renderLongSelect`(1618줄), 붙여넣기 창(1644줄), `renderHelp`(1020줄). Modify `README.md`.

**Interfaces:**
- Consumes: `LV`
- Produces:
  - 긴 글 객체에 `grp` 필드: `'명작'|'N3'|'N2'|'N1'|'내 글'`
  - 사용자 글 `level`: `''|'N3'|'N2'|'N1'`

- [ ] **Step 1: `allLong`과 묶음**

```js
  function allLong() {
    var out = JP_DATA.LONG_TEXTS.map(function (t) { t.grp = '명작'; return t; });
    LV.order.forEach(function (lv) { ((LV[lv] && LV[lv].longs) || []).forEach(function (t) { t.grp = lv; t.by = t.by || ('JLPT ' + lv + ' · ' + t.kind); out.push(t); }); });
    return out.concat(S.longTexts.map(function (t) { t.mine = true; t.grp = t.level || '내 글'; return t; }));
  }
  var LONG_GRPS = ['명작', 'N3', 'N2', 'N1', '내 글'];
```

- [ ] **Step 2: 목록을 묶음별로** — `renderLongSelect`의 `list.map(...)`을 아래로 바꾼다(내 글 중 급수를 고른 것은 그 급 묶음에 "내 글" 표시와 함께 나온다).

```js
      LONG_GRPS.map(function (g) {
        var xs = list.filter(function (x) { return x.grp === g; }); if (!xs.length) return '';
        return '<li class="lt-grp" role="presentation">' + esc(g === '명작' || g === '내 글' ? g : 'JLPT ' + g) + '</li>' +
          xs.map(function (x) { return '<li><button role="option" data-lt="' + esc(x.id) + '"' + (x.id === LSEL ? ' class="on" aria-selected="true"' : '') + '>' + esc(x.title) + '<span class="by">' + esc(x.mine ? '내 글' : x.by || '') + '</span></button></li>'; }).join('');
      }).join('') +
```

  `hancom.css` 끝에 `.lt-list .lt-grp{font-size:12px;color:#cfe8b0;padding:6px 4px 2px;list-style:none}`를 넣는다.

- [ ] **Step 3: 붙여넣기 창 급수 선택** — 제목 label 다음에 아래를 넣는다. 저장 시 `level: $('#ltLv').value`를 객체에 넣는다.

```js
'<label style="display:block;margin-top:6px">급수 <select id="ltLv"><option value="">없음</option><option>N3</option><option>N2</option><option>N1</option></select></label>' +
```

  제목 변경 창에도 같은 선택을 넣는다(`id="ltLv2"`, 현재 값 선택). 확인 시 `t.level = $('#ltLv2').value`.

- [ ] **Step 4: 출처 표시**
  - `renderHelp` 맨 아래 카드에 `<h2>자료 출처</h2>`와 Global Constraints의 출처 문구를 넣는다. "문장·긴 글은 이 앱에서 새로 쓴 글이며 실제 시험 지문이 아니에요. 실제 시험 지문은 긴 글 불러오기로 직접 넣으세요(이 브라우저에만 저장)."도 함께 넣는다.
  - `README.md` 메뉴 표 아래에도 같은 내용을 넣는다.

- [ ] **Step 5: 브라우저 확인**
  - 긴 글 목록이 "명작" 머리글 아래 4편으로 보이는지
  - 붙여넣기에서 N2를 고르면 "JLPT N2" 묶음에 내 글로 나오는지
  - 제목 변경에서 급수를 바꾸면 묶음이 옮겨 가는지
  - 도움말에 출처가 보이는지
  - 콘솔 오류 0

- [ ] **Step 6: 빌드·배포·Commit**
  - `python app/build.py && node app/test/levels.test.js`
  - `git commit -am "긴 글: 급수 묶음, 붙여넣기 급수 선택, 자료 출처"`
  - `git push`, 아티팩트 `publish_files`

---

### Task 5: N3 데이터

**Files:**
- Create: `app/tools/pick_words.py`
- Modify: `app/levels.js` (N3 블록)

**Interfaces:**
- Consumes: OpenJLPT `data/json/vocab/n3.json` (scratchpad에 내려받음)
- Produces: `JP_LEVELS.N3` 완성, `done:true`

- [ ] **Step 1: 후보 추출 스크립트** — `app/tools/pick_words.py`

```python
"""OpenJLPT 급수 낱말에서 후보를 뽑아 TSV로 낸다. 사용: python -I pick_words.py <n3.json> <out.tsv>
기준: 기초 낱말 제외, 표기가 같은 것 하나만, 한자 낱말 우선, 가나/가타카나만인 낱말은 뒤로."""
import json, re, sys
src, out = sys.argv[1], sys.argv[2]
d = json.load(open(src, encoding='utf-8'))
kanji = re.compile(r'[一-鿿々]')
seen, rows = set(), []
for e in d:
    w, r = e['word'], e['reading']
    if (w, r) in seen or not re.fullmatch(r'[぀-ヿー]+', r):
        continue
    seen.add((w, r))
    rows.append((0 if kanji.search(w) else 1, -len(e.get('examples') or []), w, r, '; '.join(e['meanings'][:3]), ','.join(e.get('pos') or [])))
rows.sort()
with open(out, 'w', encoding='utf-8') as f:
    for k, ex, w, r, m, pos in rows:
        f.write('\t'.join([w, r, m, pos, 'kanji' if k == 0 else 'kana', str(-ex)]) + '\n')
print(len(rows), 'candidates')
```

- [ ] **Step 2: 낱말 500개와 한국어 뜻**
  1. 후보 TSV에서 설계의 기준(한자 우선, 가나어 50개 이하, 품사 비율, 기초와 중복 제외)으로 500개를 고른다.
  2. `m`에 한국어 뜻 1~3개를 `|`로 붙인다. 예: `{ w: '愛情', r: 'あいじょう', m: '애정' }`
  3. 100개씩 나눠 쓰고, 쓸 때마다 `node app/test/levels.test.js`를 돌린다.

- [ ] **Step 3: 문장 50개**
  - N3 문법(〜ようにする, 〜ことにする, 〜ばかり, 〜はずだ, 〜わけではない, 〜によって, 〜ながら, 〜うちに, 〜たびに, 受身·使役 등)을 고루 쓴다.
  - 문장마다 이 급 낱말을 하나 이상 넣는다.
  - 형식: `{ id: 'N3-01', t: '…', r: '…', m: ['…'], words: '表記/よみ/뜻;…' }`

- [ ] **Step 4: 긴 글 5편** — 안내문(약 200자) · 편지/메일(약 350자) · 설명문(약 350자) · 수필(약 550자) · 정보 찾기(약 600자)
  - `paras`(문단 배열)와 같은 길이의 `ruby`(`{漢字|よみ}`)를 쓴다.
  - 제목은 일본어로 짓는다.

- [ ] **Step 5: `done: true`로 바꾸고 검사**
  - Run: `node app/test/levels.test.js`
  - Expected: `levels ok: N3 낱말 500 문장 50 긴 글 5, N2(작성 중) …`

- [ ] **Step 6: 브라우저 확인과 배포**
  - 확인할 것:
    - N3 문장 한 판(뜻 입력까지)
    - N3 낱말 1~50 한 판
    - N3 긴 글 한 편을 열어 후리가나 표시
    - 놀이 N3
    - 콘솔 오류 0
  - 그다음: build → commit(`N3 기본 내용`) → push → 아티팩트 배포

### Task 6: N2 데이터
Task 5와 같은 순서로 한다. 입력: `n2.json`.
- 문법 예: 〜にかかわらず, 〜に沿って, 〜をめぐって, 〜わけにはいかない, 〜ものの, 〜に限って, 〜かねない, 〜次第
- 긴 글: 설명문(500) · 수필(500) · 두 글 비교(600, A/B 두 문단 묶음) · 논설(500) · 정보 찾기(700)
- 검사 기대값: `N2 낱말 500 문장 50 긴 글 5`
- Commit: `N2 기본 내용`

### Task 7: N1 데이터
Task 5와 같은 순서로 한다. 입력: `n1.json`.
- 문법 예: 〜をもって, 〜ならでは, 〜に即して, 〜といえども, 〜を禁じ得ない, 〜んがため, 〜ずにはおかない, 〜たるもの
- 긴 글: 논설(500) · 평론(500) · 수필(500) · 두 글 비교(600) · 장문(1000)
- 검사 기대값: `N1 낱말 500 문장 50 긴 글 5`
- Commit: `N1 기본 내용`
