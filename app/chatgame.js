/* 채팅 놀이 화면. ChatGame.mount(el, { ask, load, save }) → { back, reload, destroy }
   더 줄 수 있는 것: exit() 놀이 화면으로 나가기 / aiOff() AI를 못 쓰는 까닭(쓸 수 있으면 '') / signIn() / sfx(이름) / test: true 시험용 버튼
   첫 화면에서 상대를 고른다. 상대를 더하려면 mount 안의 CAST에 한 줄을 더한다.
   ask(prompt, signal) → Promise<글자>. 어떤 AI를 쓰는지는 여기서 모른다. */
(function (root) {
  'use strict';
  var R = root.ChatRules, Story = root.ChatStory;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sign(n) { return n > 0 ? '+' + n : n < 0 ? '−' + -n : '±0'; }

  // 시오리 그림. 표정: calm 차분 / happy 기쁨 / shy 부끄러움 / worry 걱정
  function bust(m) {
    var ink = '#2a2430', hair = '#33293a', line = 'stroke="' + ink + '" stroke-width="2.6" stroke-linecap="round" fill="none"';
    var open = '<ellipse cx="84" cy="92" rx="4.6" ry="6.4" fill="' + ink + '"/><ellipse cx="116" cy="92" rx="4.6" ry="6.4" fill="' + ink + '"/><circle cx="85.8" cy="89.6" r="1.7" fill="#fff"/><circle cx="117.8" cy="89.6" r="1.7" fill="#fff"/>' +
      '<path d="M77 89 q4 -6 14 -4 M109 85 q10 -2 14 4" ' + line + '/>';
    var eyes = m === 'happy' ? '<path d="M77 94 q7 -8 14 0 M109 94 q7 -8 14 0" ' + line + '/>'
      : m === 'shy' ? '<path d="M77 91 q7 5 14 1 M109 92 q7 4 14 -1" ' + line + '/>' : open;
    var brow = m === 'worry' ? '<path d="M77 80 l12 -4 M123 80 l-12 -4" ' + line.replace('2.6', '2') + '/>' : '<path d="M78 77 q6 -3 12 -1 M110 76 q6 -2 12 1" ' + line.replace('2.6', '1.8') + '/>';
    var mouth = m === 'happy' ? '<path d="M93 110 q7 8 14 0 z" fill="#c4574f"/>' : m === 'worry' ? '<path d="M95 113 q5 -4 10 0" ' + line.replace('2.6', '2') + '/>' : '<path d="M95 111 q5 3 10 0" ' + line.replace('2.6', '2') + '/>';
    var blush = m === 'shy' || m === 'happy' ? .75 : .32;
    var label = { calm: '차분한 표정', happy: '기뻐하는 표정', shy: '부끄러워하는 표정', worry: '걱정하는 표정' }[m];
    return '<svg viewBox="30 24 140 176" role="img" aria-label="시오리, ' + label + '">' +
      '<path d="M54 92 Q50 34 100 34 Q150 34 146 92 Q148 140 158 178 Q130 192 100 190 Q70 192 42 178 Q52 140 54 92z" fill="' + hair + '"/>' +
      '<path d="M36 200 Q40 160 78 151 L122 151 Q160 160 164 200z" fill="#7d9b86"/><path d="M78 151 L100 182 L122 151 L112 145 L88 145z" fill="#f7f3ea"/><path d="M78 151 L100 184 L122 151" stroke="#5f7d69" stroke-width="3" fill="none"/>' +
      '<path d="M89 120 h22 v26 q-11 12 -22 0z" fill="#f3cdb4"/>' +
      '<path d="M66 82 Q64 128 100 130 Q136 128 134 82 Q132 52 100 52 Q68 52 66 82z" fill="#fbe0cd"/>' +
      '<ellipse cx="77" cy="104" rx="7" ry="4" fill="#f0988c" opacity="' + blush + '"/><ellipse cx="123" cy="104" rx="7" ry="4" fill="#f0988c" opacity="' + blush + '"/>' +
      eyes + brow + mouth +
      '<path d="M62 100 Q56 46 100 42 Q144 46 138 100 Q136 82 130 72 Q122 74 116 62 Q108 74 92 74 Q82 74 80 66 Q74 74 70 76 Q64 86 62 100z" fill="' + hair + '"/>' +
      '<path d="M60 88 Q56 128 62 158 Q70 150 69 124 Q64 106 66 84z M140 88 Q144 128 138 158 Q130 150 131 124 Q136 106 134 84z" fill="#3e3247"/>' +
      '<path d="M74 52 Q98 40 124 50" stroke="#5a4a66" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>' +
      '<rect x="122" y="66" width="16" height="5" rx="2.5" fill="#e0b04a" transform="rotate(24 130 68)"/></svg>';
  }
  // 밤의 방: 창문, 책장, 전등
  function room() {
    var b = '', cols = ['#a5523f', '#d9b25f', '#5c8a72', '#e6dcc4', '#43688c', '#8c5a7a'], x, i;
    [58, 118, 178].forEach(function (y, r) { for (x = 232, i = r * 2; x < 392; i++) { var w = 9 + (i * 7) % 8, h = 36 + (i * 11) % 14; b += '<rect x="' + x + '" y="' + (y - h) + '" width="' + w + '" height="' + h + '" fill="' + cols[i % 6] + '"/>'; x += w + 2; } b += '<rect x="224" y="' + y + '" width="176" height="6" fill="#6d4b35"/>'; });
    return '<svg class="cg-room" viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="260" fill="#2f4a45"/>' +
      '<rect x="24" y="22" width="132" height="140" fill="#1c2b4a"/><circle cx="118" cy="56" r="15" fill="#f6e7ae"/><circle cx="52" cy="50" r="1.6" fill="#fff"/><circle cx="76" cy="88" r="1.6" fill="#fff"/><circle cx="60" cy="118" r="1.6" fill="#fff"/><circle cx="134" cy="104" r="1.6" fill="#fff"/>' +
      '<path d="M24 22 h132 v140 h-132z M90 22 v140 M24 92 h132" fill="none" stroke="#e9dfc6" stroke-width="6"/>' + b +
      '<rect y="206" width="400" height="54" fill="#263b37"/></svg>';
  }

  function mount(el, api) {
    var who = Story.who[0], S = null, G = null, raf = 0, sub = null;
    function read() { S = api.load() || {}; S.done = S.done || {}; S.free = S.free || { day: '', n: 0 }; S.judge = S.judge || { day: '', n: 0 }; S.grill = S.grill || {}; }
    read();
    var phone = window.matchMedia && matchMedia('(pointer: coarse)').matches;
    el.classList.add('cg');
    function $(s) { return el.querySelector(s); }
    function top() { window.scrollTo(0, 0); el.scrollTop = 0; }
    // 로그인하지 않아 AI를 못 쓸 때 보여 줄 안내
    function off() { return api.aiOff ? api.aiOff() : ''; }
    function offHtml() { var t = off(); return t ? '<div class="cg-off"><p>' + esc(t) + '</p>' + (api.signIn ? '<button type="button" class="main" id="cgLogin">구글로 로그인</button>' : '') + '</div>' : ''; }
    function offBind() { var b = $('#cgLogin'); if (b) b.onclick = function () { b.disabled = true; api.signIn().then(null, function (e) { b.disabled = false; el.querySelector('.cg-off p').textContent = (e && e.message) || '로그인하지 못했어요.'; }); }; }
    function keep() { api.save({ done: S.done, noTimer: !!S.noTimer, free: S.free, judge: S.judge, all: !!S.all, grill: S.grill }); }

    /* ---------- 상대 고르기 ---------- */
    // 대화 화면에 나오는 상대: 인물 데이터와 그림
    var Grill = root.ChatGrill, Yua = root.ChatYua, SHIORI = { who: who, bust: bust, room: room, joy: 'happy' }, CAST;
    var YUA = { who: Object.assign({}, Yua.chat, { free: Object.assign({}, Yua.chat.free, { hello: Yua.chat.free.hello.map(function (l) { return [Grill.plain(l[0]), Grill.reading(l[0]), l[1]]; }) }) }), bust: Grill.bust, room: Grill.room, joy: 'sweet' };
    CAST = [
      { title: '시오리와 채팅', sub: '천천히 친해지기', text: '일본어 답장을 직접 지어서 써요. 첫 만남부터 연인까지, 호감도를 지키며 가까워져요.', tag: 'AI가 답장을 판정해요', art: function () { return room() + '<div class="cg-bust">' + bust('calm') + '</div>'; },
        state: function () { return '단계 ' + who.stages.filter(function (s) { return S.done[s.id]; }).length + ' / ' + who.stages.length; }, go: home },
      { title: '유아의 추궁 버티기', sub: '빨리 받아치기', text: '집착 여친의 끝없는 질문에 답장을 골라 빨리 쳐요. 지뢰를 피하고, 했던 말을 기억하세요.', tag: '추궁은 AI 없이, 자유 대화는 AI와', art: function () { return Grill.room() + '<div class="cg-bust">' + Grill.bust('stare') + '</div>'; },
        state: function () { var b = (S.grill.yua || {}).best || {}; return '상황 ' + Yua.stages.filter(function (s) { return b[s.id]; }).length + ' / ' + Yua.stages.length; },
        go: function () { stop(); sub = Grill.open(el, Yua, { phone: phone, home: cast, sfx: api.sfx, off: off, offHtml: offHtml, offBind: offBind, freeLeft: freeLeft, freeTalk: function (back) { freeTalk(YUA, back); }, load: function () { return S.grill.yua; }, save: function (v) { S.grill.yua = v; keep(); } }); } }
    ];
    function cast() {
      stop(); el.dataset.view = 'cast'; delete el.dataset.who;
      el.innerHTML = '<div class="cg-cast">' + (api.exit ? '<button type="button" class="cg-back" id="cgOutside">← 놀이로</button>' : '') + '<h1>채팅 게임</h1><p class="cg-lead">누구와 이야기할까요?</p><ul>' + CAST.map(function (c, i) {
        return '<li><button type="button" data-cast="' + i + '"><span class="cg-hero">' + c.art() + '</span><span class="cg-ct"><small>' + esc(c.sub) + '</small><b>' + esc(c.title) + '</b><span>' + esc(c.text) + '</span><em><span>' + esc(c.tag) + '</span><span>' + esc(c.state()) + '</span></em></span></button></li>';
      }).join('') + '</ul></div>';
      top();
      if (api.exit) $('#cgOutside').onclick = api.exit;
      el.querySelectorAll('[data-cast]').forEach(function (b) { b.onclick = function () { CAST[+b.dataset.cast].go(); }; });
    }

    /* ---------- 시오리: 단계 고르기 ---------- */
    function home() {
      stop(); el.dataset.view = 'home'; delete el.dataset.who;
      el.innerHTML = '<div class="cg-home"><div class="cg-hero">' + room() + '<div class="cg-bust">' + bust('calm') + '</div></div><div class="cg-side">' +
        '<button type="button" class="cg-back" id="cgBack">← 상대 고르기</button><h1>시오리와 채팅</h1><p class="cg-lead"><b lang="ja">' + esc(who.name) + '</b> ' + esc(who.ko) + '<br>' + esc(who.intro) + '</p>' +
        '<p>메시지에 일본어로 직접 답장하세요. 분위기, 말투, 오타, 답장 시간에 따라 호감도가 오르내려요. 0이 되면 그 단계를 처음부터 다시 해요. 한 단계를 통과하면 다음 단계가 열려요.</p>' +
        offHtml() + '<ol class="cg-stages">' + who.stages.map(function (s, n) {
          var d = S.done[s.id], open = !n || S.all || !!S.done[who.stages[n - 1].id], ready = open && s.scenes.length, spent = ready && !judgeLeft();   // 앞 단계를 통과해야 열린다
          return '<li><button type="button" data-stage="' + n + '"' + (ready && !spent && !off() ? '' : ' disabled') + '><b>' + esc(s.name) + '</b><span>' + (!open ? '🔒 아직 열리지 않았어요' : !ready ? '다음 이야기를 쓰는 중이에요' : d ? '최고 호감도 ' + d.best : '시작하기') + '</span></button></li>';
        }).join('') + (function () {
          var last = who.stages[who.stages.length - 1], open = S.all || S.done[last.id];
          return '<li><button type="button" id="cgFree"' + (open && !off() ? '' : ' disabled') + '><b>자유 대화</b><span>' + (open ? '오늘 ' + freeLeft() + '번 남음' : '🔒 결말을 보면 열려요') + '</span></button></li>';
        })() + '</ol>' +
        (api.test ? '<label class="cg-check"><input type="checkbox" id="cgAll"' + (S.all ? ' checked' : '') + '> 테스트: 모든 단계 열기</label><p><button type="button" id="cgJudge">판정 시험</button></p>' : '') +
        '<label class="cg-check"><input type="checkbox" id="cgTimer"' + (S.noTimer ? '' : ' checked') + '> 답장 시간 재기 <span>(늦으면 호감도가 조금 내려가요)</span></label>' +
        '<p class="cg-small">' + (off() ? '' : judgeLeft() ? '오늘 남은 답장 판정 ' + judgeLeft() + '번. 예문을 그대로 치면 줄지 않아요.<br>' : '오늘 답장 판정 ' + R.JUDGE_DAY + '번을 다 썼어요. 내일 다시 할 수 있어요.<br>') + '답장은 AI에게 보내서 판정해요. 진짜 이름, 연락처, 주소는 쓰지 마세요. 대화 내용은 저장하지 않아요.</p></div></div>';
      $('#cgBack').onclick = cast; top(); offBind();
      $('#cgTimer').onchange = function () { S.noTimer = !this.checked; keep(); };
      if (api.test) {
        $('#cgAll').onchange = function () { S.all = this.checked; keep(); home(); };
        $('#cgJudge').onclick = function () { stop(); root.ChatTest.open(el, who, api, home); window.scrollTo(0, 0); };
      }
      $('#cgFree').onclick = function () { freeTalk(SHIORI, home); };
      el.querySelectorAll('[data-stage]').forEach(function (b) { b.onclick = function () { play(+b.dataset.stage); }; });
    }

    /* ---------- 자유 대화 ---------- */
    function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }   // 기기끼리 날짜를 견주므로 두 자리로 맞춘다
    function left(c, max) { return c.day === today() ? Math.max(0, max - c.n) : max; }
    function freeLeft() { return left(S.free, R.FREE_DAY); }
    function judgeLeft() { return left(S.judge, R.JUDGE_DAY); }
    function judged() { S.judge = { day: today(), n: (S.judge.day === today() ? S.judge.n : 0) + 1 }; keep(); }
    function freeTalk(p, back) {
      delete el.dataset.who;
      var g = screen({ name: '자유 대화', scenes: [], seconds: 0 }, -1, p, back);
      g.free = true; g.limit = 0; el.dataset.free = '1'; face(p.joy); top();
      add('cg-note', '여기부터는 AI가 지은 말이에요. 벌점은 없고, 틀린 말이 있을 수 있어요.');
      herLines(g, p.who.free.hello, function () { freeTurn(g); });
    }
    function freeTurn(g) {
      var left = freeLeft(); $('#cgStep').textContent = '오늘 남은 대화 ' + left + '번'; g.busy = false; g.run = left > 0;
      $('#cgSend').disabled = !left;
      if (!left) add('cg-note', '오늘은 여기까지예요. 내일 또 이야기해요.'); else if (!phone) $('#cgText').focus();
    }
    function freeSend(g, text, row) {
      wait(g, function (ask) { return R.free(ask, g.p.who, g.hist, text); }).then(function (line) {
        if (g.dead) return;
        S.free = { day: today(), n: R.FREE_DAY - freeLeft() + 1 }; keep(); g.log.push(1);
        g.hist.push({ from: 'me', text: text }); herLines(g, [line], function () { freeTurn(g); });
      }, function (e) { if (!g.dead) giveBack(g, text, row, e); });
    }

    /* ---------- 대화 화면 ---------- */
    function play(n) {
      if (!judgeLeft()) { home(); return; }   // 하던 단계는 60번을 넘어도 끝까지 할 수 있다
      var st = who.stages[n], g = screen(st, n);
      face('calm'); meter(); $('#cgHint').disabled = true;
      raf = setInterval(tick, 250);
      herLines(g, st.scenes[0].her, function () { yourTurn(g); }, st.scenes[0].when);
    }
    function screen(st, n, p, back) {
      p = p || SHIORI; back = back || home;
      stop(); el.dataset.view = 'play'; delete el.dataset.free;
      var g = G = { p: p, n: n, st: st, i: 0, aff: R.START, hist: [], log: [], sec: 0, run: false, busy: false, hint: 0, rejudged: false, ctl: null, limit: S.noTimer ? 0 : Math.round(st.seconds * (phone ? 1.5 : 1)), last: performance.now() };
      el.innerHTML = '<div class="cg-play"><section class="cg-top">' + p.room() + '<button type="button" class="cg-exit" id="cgExit">나가기</button><div class="cg-bust" id="cgBust"></div>' +
        '<div class="cg-info"><div class="cg-name"><b lang="ja">' + esc(p.who.name) + '</b><span>' + esc(st.name) + '</span></div>' +
        '<div class="cg-meter"><span>호감도</span><div class="cg-bar" title="70 이상이면 좋은 결말"><i id="cgBar"></i><em style="left:' + R.HIGH + '%"></em></div><b id="cgAff"></b></div>' +
        '<div class="cg-meta"><span id="cgStep"></span><span id="cgTime"></span></div></div></section>' +
        '<section class="cg-chat"><div class="cg-log" id="cgLog" role="log" aria-live="polite" tabindex="0"></div>' +
        '<div class="cg-foot"><p class="cg-msg" id="cgMsg" role="status" hidden></p><div class="cg-hint" id="cgHintBox" hidden></div>' +
        '<form class="cg-form" id="cgForm"><button type="button" id="cgHint">힌트</button><textarea id="cgText" rows="1" maxlength="' + R.MAX_LEN + '" lang="ja" enterkeyhint="send" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="일본어 답장" placeholder="일본어로 답장 쓰기"></textarea><button type="submit" id="cgSend">보내기</button></form></div></section></div>';
      $('#cgSend').disabled = true;
      var ta = $('#cgText');
      $('#cgExit').onclick = function () {
        if (!g.log.length && !ta.value) { back(); return; }
        msg('' + (g.free ? '나가면 지금 대화는 사라져요.' : '나가면 이 단계는 처음부터 다시 해요.') + ' <button type="button" id="cgOut">나가기</button> <button type="button" id="cgStay">계속하기</button>', true);
        $('#cgOut').onclick = back; $('#cgStay').onclick = function () { msg(''); };
      };
      $('#cgForm').onsubmit = function (e) { e.preventDefault(); send(g); };
      $('#cgHint').onclick = function () { hint(g); };
      ta.oninput = function () { grow(ta); };
      ta.onkeydown = function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); send(g); } };
      return g;
    }
    function stop() { clearInterval(raf); if (G) { G.dead = true; if (G.ctl) G.ctl.abort(); } G = null; }
    function grow(t) { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight + 2, 120) + 'px'; }
    function face(m) { var b = $('#cgBust'); if (b.dataset.m !== m) { b.dataset.m = m; b.innerHTML = G.p.bust(m); } }
    function meter() { $('#cgAff').textContent = G.aff; var b = $('#cgBar'); b.style.width = G.aff + '%'; b.className = G.aff >= R.HIGH ? 'hi' : G.aff < 25 ? 'lo' : ''; $('#cgStep').textContent = '답장 ' + Math.min(G.i + 1, G.st.scenes.length) + ' / ' + G.st.scenes.length; }
    function msg(html, keepOpen) { var m = $('#cgMsg'); if (!m) return; m.innerHTML = html; m.hidden = !html; if (html && !keepOpen) down(); }
    function down() { var l = $('#cgLog'); if (l) l.scrollTop = l.scrollHeight; }
    function add(cls, html) { var d = document.createElement('div'); d.className = cls; d.innerHTML = html; $('#cgLog').appendChild(d); down(); return d; }

    // 시계는 내 차례에만 간다. 화면이 가려졌거나 판정 이유를 펼쳐 읽는 동안에는 멈춘다
    function tick() {
      var g = G, now = performance.now(), dt = Math.min(1, (now - (g ? g.last : now)) / 1000); if (!g) return; g.last = now;
      var t = $('#cgTime'); if (!t) return;
      if (!g.limit) { t.textContent = '시간제한 없음'; return; }
      var reading = !!$('.cg-why[open]'), on = g.run && !document.hidden && !reading;
      if (on) g.sec += dt;
      var left = Math.ceil(g.limit - g.sec), late = R.lateGrade(g.sec, g.limit);
      t.className = late ? 'late' : left <= 20 && g.run ? 'soon' : '';
      t.textContent = !g.run ? '' : reading ? '시계 멈춤' : late ? '답장이 늦었어요' : '남은 시간 ' + Math.floor(left / 60) + ':' + ('0' + left % 60).slice(-2);
    }

    function herLines(g, lines, then, when) {
      if (when) add('cg-note cg-when', esc(when));
      var k = 0, slow = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1;
      (function next() {
        if (g.dead) return;
        if (k >= lines.length) { then(); return; }
        var l = lines[k++], w = add('cg-row her', '<div class="cg-dots" aria-label="입력 중"><i></i><i></i><i></i></div>');
        setTimeout(function () {
          if (g.dead) return;
          w.innerHTML = '<button type="button" class="cg-b" aria-expanded="false" title="누르면 읽기와 뜻이 나와요"><span lang="ja">' + esc(l[0]) + '</span><span class="cg-tr" hidden>' + (l[1] && l[1] !== l[0] ? '<span lang="ja">' + esc(l[1]) + '</span><br>' : '') + esc(l[2]) + '</span></button>';
          w.firstChild.onclick = function () { var t = this.querySelector('.cg-tr'); t.hidden = !t.hidden; this.setAttribute('aria-expanded', !t.hidden); };
          g.hist.push({ from: g.p.who.short, text: l[0] }); down();
          setTimeout(next, 350 * slow);
        }, Math.min(1500, 450 + l[0].length * 25) * slow);
      })();
    }
    function yourTurn(g) {
      g.run = true; g.sec = 0; g.hint = 0; g.busy = false; g.last = performance.now(); meter();
      $('#cgSend').disabled = false; $('#cgHint').disabled = false; $('#cgHint').textContent = '힌트';
      if (!g.tip) { g.tip = 1; add('cg-note', '상대의 말풍선을 누르면 읽기와 뜻이 나와요.'); }
      if (!phone) $('#cgText').focus();
    }
    function hint(g) {
      if (g.busy || !g.run || g.hint > 1) return;
      var s = g.st.scenes[g.i], b = $('#cgHintBox'); g.hint++; b.hidden = false;
      b.innerHTML = '<p>' + esc(s.hint) + '</p>' + (g.hint > 1 ? '<p><b lang="ja">' + esc(s.example[0]) + '</b><br>' + esc(s.example[1]) + '</p>' : '');
      $('#cgHint').textContent = '예문 보기';
      if (g.hint > 1) $('#cgHint').disabled = true; else b.innerHTML += '<p class="cg-small">예문까지 보면 이번 답장으로는 호감도가 오르지 않아요.</p>';
      down();
    }

    function send(g) {
      if (g.busy || !g.run) return;
      var ta = $('#cgText'), text = ta.value.trim(), bad = R.precheck(text);
      if (bad) { msg(esc(bad)); return; }
      g.busy = true; g.run = false; msg(''); $('#cgHintBox').hidden = true; $('#cgSend').disabled = $('#cgHint').disabled = true;
      // 자판이 조합 중이던 글자를 끝낸 다음 비운다. 순서가 바뀌면 지운 글자가 되살아난다
      ta.blur(); ta.value = ''; grow(ta);
      setTimeout(function () { if (g.busy && ta.value.trim() === text) { ta.value = ''; grow(ta); } if (!phone && !g.dead) ta.focus(); }, 60);
      var row = add('cg-row me', '<div class="cg-b" lang="ja">' + esc(text) + '</div><span class="cg-read">읽음</span>');
      if (g.free) { freeSend(g, text, row); return; }
      judge(g, { text: text, row: row, late: R.lateGrade(g.sec, g.limit), over: Math.round(g.sec - g.limit), example: g.hint > 1, before: g.aff, hist: g.hist.slice() }, false);
    }

    // AI를 기다리는 동안 알림을 보여 주고, 오래 걸리면 그만둘 수 있게 한다
    function wait(g, job) {
      var ctl = g.ctl = new AbortController(), w = add('cg-note', '답장을 읽고 있어요…'), slow = setTimeout(function () {
        w.innerHTML = '답장이 오래 걸려요. <button type="button">그만 기다리기</button>'; w.querySelector('button').onclick = function () { ctl.abort(); };
      }, 15000);
      function end() { clearTimeout(slow); w.remove(); }
      var gone = new Promise(function (_, no) { ctl.signal.addEventListener('abort', function () { no({ code: 'cancelled' }); }); });
      return Promise.race([gone, job(function (p) { return api.ask(p, ctl.signal); })]).then(function (v) { end(); return v; }, function (e) { end(); throw e; });
    }
    // 보내지 못한 답장은 되돌려 놓고, 벌점 없이 다시 보내게 한다
    function giveBack(g, text, row, e) {
      row.remove(); g.busy = false; g.run = true; g.last = performance.now();
      $('#cgSend').disabled = false; $('#cgHint').disabled = g.hint > 1;
      var ta = $('#cgText'); if (!ta.value) { ta.value = text; grow(ta); }
      msg(esc(errText(e)));
    }
    function judge(g, t, again) {
      wait(g, function (ask) { return R.judge(function (p) { return ask(p).then(function (t) { judged(); return t; }); }, who, g.st, g.i, t.hist, t.text, again); }).then(function (v) {
        if (g.dead) return;
        t.v = v; t.s = R.score(g.st, v, t.late, t.example); g.aff = R.clamp(t.before + t.s.delta); meter();
        face(t.s.loss >= 8 ? 'worry' : v.warm ? 'happy' : t.s.loss ? 'calm' : 'shy');
        verdict(g, t);
      }, function (e) {
        if (g.dead) return;
        if (again) { g.rejudged = false; verdict(g, t); msg(esc(errText(e))); return; }
        giveBack(g, t.text, t.row, e);
      });
    }
    function errText(e) {
      var c = e && e.code;
      return c === 'cancelled' ? '기다리기를 그만뒀어요. 보내기를 다시 누를 수 있어요.'
        : c === 'rate_limited' ? '지금은 AI를 더 쓸 수 없어요(사용 한도). 조금 뒤에 다시 보내 주세요.'
          : c === 'not_granted' || c === 'sampling_disabled' || c === 'no_ai' ? 'AI를 쓸 수 없어요. claude.ai에 로그인한 상태로 열고, AI 사용을 허용해 주세요.'
            : c === 'session_expired' ? '로그인이 풀렸어요. 다시 로그인한 뒤 열어 주세요.' : !c && e && e.message && !(e instanceof Error) ? e.message : 'AI 답을 받지 못했어요. 보내기를 다시 눌러 주세요.';
    }

    function verdict(g, t) {
      var v = t.v, s = t.s, rows = '', dead = g.aff <= 0, end = g.i + 1 >= g.st.scenes.length;
      R.KINDS.forEach(function (k) {
        var why = k === 'late' ? (t.late ? '답장이 ' + Math.max(1, t.over) + '초 늦었어요.' : '') : v.boundary ? (k === 'mood' ? '상대가 곤란해할 말이에요.' : '') : v.why[k];
        if (why) rows += '<li><b>' + R.LABEL[k] + ' −' + s.parts[k] + '</b> ' + esc(why) + '</li>';
      });
      if (s.gain) rows += '<li class="up"><b>+' + s.gain + '</b> ' + (v.warm ? '상대를 잘 헤아려서 대화가 이어졌어요.' : '무난하게 답했어요.') + '</li>';
      else if (t.example && !v.mood && !v.boundary) rows += '<li>예문을 봐서 호감도가 오르지 않았어요.</li>';
      if (v.failed) rows = '<li>AI가 판정을 제대로 돌려주지 못해서, 벌점 없이 넘어가요.</li>' + rows;
      if (v.fixed && !v.boundary) rows += '<li class="fix">이렇게 쓰면 자연스러워요<br><b lang="ja">' + esc(v.fixed) + '</b><br>' + esc(v.fixedKo) + '</li>';
      var d = document.createElement('details'); d.className = 'cg-why ' + (s.delta < 0 ? 'down' : s.delta > 0 ? 'up' : ''); d.open = s.loss > 0;
      d.innerHTML = '<summary>호감도 ' + sign(s.delta) + '<span>' + (s.loss ? '이유' : v.warm ? '좋은 답장' : '무난한 답장') + '</span></summary><ul>' + rows + '</ul>';
      t.row.appendChild(d);
      var entry = { you: t.text, her: g.st.scenes[g.i].her.map(function (l) { return l[0]; }).join(' '), v: v, s: s, late: t.late, again: !!t.again };
      g.log[g.i] = entry;
      if (!s.loss) { down(); setTimeout(function () { if (!g.dead) go(); }, 500); return; }
      var ai = v.mood || v.tone || v.typo || v.boundary;
      var bar = add('cg-next', '<button type="button" class="main">' + (dead ? '결과 보기' : '대화 계속하기') + '</button>' + (ai && !g.rejudged ? '<button type="button" class="re">다시 판정 (한 번만)</button>' : ''));
      bar.querySelector('.main').onclick = function () { bar.remove(); msg(''); dead ? result(g, false) : go(); };
      var re = bar.querySelector('.re');
      if (re) re.onclick = function () { g.rejudged = true; t.again = true; bar.remove(); d.remove(); g.aff = t.before; meter(); judge(g, t, true); };
      function go() {
        d.open = false; g.hist.push({ from: 'me', text: t.text });
        var line = v.boundary ? (g.n < 2 ? who.refuse : who.refuseCasual) : v.reaction || g.st.scenes[g.i].reply;
        g.i++;
        var next = !end ? g.st.scenes[g.i].her : g.aff >= R.HIGH ? g.st.endHigh : g.st.endLow;
        herLines(g, [line], function () {
          herLines(g, next, function () {
            if (!end) { yourTurn(g); return; }
            var b = add('cg-next', '<button type="button" class="main">결과 보기</button>'); b.firstChild.onclick = function () { result(g, true); };
          }, end ? '' : g.st.scenes[g.i].when);
        });
      }
    }

    /* ---------- 결과 ---------- */
    function result(g, ok) {
      var st = g.st, high = ok && g.aff >= R.HIGH, d = S.done[st.id];
      if (ok) { S.done[st.id] = { best: Math.max(g.aff, d ? d.best : 0) }; keep(); }
      var list = g.log.filter(function (x) { return x.s.loss || x.v.fixed; });
      var n = g.n; stop(); el.dataset.view = 'result';
      el.innerHTML = '<div class="cg-result"><div class="cg-hero">' + room() + '<div class="cg-bust">' + bust(!ok ? 'worry' : high ? 'happy' : 'calm') + '</div></div><div class="cg-side">' +
        '<h1>' + (!ok ? '호감도가 0이 됐어요' : esc((high ? st.titleHigh : st.titleLow) || st.name + (high ? ' 대성공' : ' 통과'))) + '</h1><p class="cg-lead">' + esc(!ok ? st.resultFail : high ? st.resultHigh : st.resultLow) + '</p>' +
        '<p class="cg-final">마지막 호감도 <b>' + g.aff + '</b></p>' +
        (list.length ? '<h2>다시 볼 답장</h2><ul class="cg-review">' + list.map(function (x) {
          var w = R.KINDS.map(function (k) { return k === 'late' ? (x.late ? '답장이 늦었어요.' : '') : x.v.why[k]; }).filter(Boolean).join(' ');
          return '<li><p class="q" lang="ja">' + esc(x.her) + '</p><p lang="ja">나: ' + esc(x.you) + '</p>' + (x.v.fixed && !x.v.boundary ? '<p class="fix"><b lang="ja">' + esc(x.v.fixed) + '</b><br>' + esc(x.v.fixedKo) + '</p>' : '') + (w ? '<p>' + esc(w) + '</p>' : '') + '</li>';
        }).join('') + '</ul>' : '<p>고칠 답장이 하나도 없었어요.</p>') +
        '<div class="cg-acts">' + (ok ? '<button type="button" class="main" id="cgGo">' + (who.stages[n + 1] ? '다음 단계: ' + esc(who.stages[n + 1].name) : '자유 대화 하기') + '</button>' : '') + '<button type="button"' + (ok ? '' : ' class="main"') + ' id="cgAgain">' + (ok ? '다시 하기' : '이 단계 처음부터') + '</button><button type="button" id="cgHome">첫 화면</button>' + (api.test ? '<button type="button" id="cgCopy">판정 기록 복사</button>' : '') + '</div>' +
        (api.test ? '<p class="cg-small" id="cgCopied" role="status">판정이 이상했다면 기록을 복사해서 알려 주세요.</p>' : '') + '</div></div>';
      top();
      if (ok) $('#cgGo').onclick = function () { if (who.stages[n + 1]) play(n + 1); else freeTalk(SHIORI, home); };
      $('#cgAgain').onclick = function () { play(n); }; $('#cgHome').onclick = home;
      if (api.test) $('#cgCopy').onclick = function () {
        var txt = '[' + st.name + '] 호감도 ' + g.aff + '\n' + g.log.map(function (x, i) {
          return (i + 1) + '. 상대: ' + x.her + '\n   나: ' + x.you + '\n   분위기 ' + x.v.mood + ' 말투 ' + x.v.tone + ' 오타 ' + x.v.typo + ' 늦음 ' + x.late + (x.v.warm ? ' 좋음' : '') + (x.v.failed ? ' 판정실패' : '') + (x.again ? ' 다시판정' : '') + ' → ' + sign(x.s.delta) +
            '\n   이유: ' + (['mood', 'tone', 'typo'].map(function (k) { return x.v.why[k]; }).filter(Boolean).join(' / ') || '없음') + (x.v.fixed ? '\n   고침: ' + x.v.fixed : '') + (x.v.reaction ? '\n   반응: ' + x.v.reaction[0] : '');
        }).join('\n');
        var say = function (t) { var c = $('#cgCopied'); if (c) c.textContent = t; };
        try { navigator.clipboard.writeText(txt).then(function () { say('복사했어요. 채팅에 붙여넣어 주세요.'); }, function () { say('복사하지 못했어요. 화면을 찍어서 알려 주세요.'); }); } catch (e) { say('복사하지 못했어요. 화면을 찍어서 알려 주세요.'); }
      };
    }

    // 폰 자판이 올라오면 남은 높이에 맞춘다
    var vv = window.visualViewport, full = 0, wide = 0;
    function fit() {
      if (innerWidth !== wide) { wide = innerWidth; full = 0; }
      full = Math.max(full, vv.height); el.style.setProperty('--vvh', Math.round(vv.height) + 'px');
      var was = el.classList.contains('kbd'), now = phone && vv.height < full * .75; el.classList.toggle('kbd', now);
      if (now && el.dataset.view === 'play') { top(); if (!was) down(); }
    }
    if (vv) { vv.addEventListener('resize', fit); fit(); }
    cast();
    return {
      // 폰의 뒤로 가기: 한 화면씩 돌아간다. 상대 고르기 화면이면 false(밖으로)
      back: function () {
        var v = el.dataset.view, b = v === 'play' ? $('#cgOut') || $('#cgExit') : v === 'result' ? $('#cgHome') || $('#cgList') : v === 'home' ? $('#cgBack') : null;
        if (b) b.click(); return !!b;
      },
      // 다른 기기와 맞춰 기록이 바뀌었거나 로그인 상태가 바뀌었을 때. 대화 중이면 화면은 그대로 둔다
      reload: function () {
        var v = el.dataset.view, y = el.scrollTop, w = window.scrollY; read();
        if (v === 'cast') cast(); else if (v === 'home') { if (el.dataset.who === 'grill') sub.list(); else home(); } else return;
        el.scrollTop = y; window.scrollTo(0, w);
      },
      destroy: function () { if (sub) sub.stop(); stop(); if (vv) vv.removeEventListener('resize', fit); el.innerHTML = ''; }
    };
  }

  root.ChatGame = { mount: mount };
})(window);
