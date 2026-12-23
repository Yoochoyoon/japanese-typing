/* 채팅 놀이: 추궁 버티기. 규칙(화면 없음)과 화면.
   ChatGrill.open(el, who, { load, save, home, phone, freeLeft, freeTalk, off, offHtml, offBind, sfx }) — 이야기는 chatyua.js 같은 데이터 파일에서 받는다.
   추궁에는 AI를 쓰지 않는다. 자유 대화는 chatgame.js의 화면을 빌린다(freeTalk). */
(function (root) {
  'use strict';
  var Kana = root.Kana || (typeof require !== 'undefined' ? require('./kana.js') : null);

  /* ---------- 규칙 ---------- */
  var MENTAL = 100, DOUBT = 40, GOOD = 20;           // 의심이 GOOD 이하로 끝나면 좋은 결말
  var HIT = [-3, 12, 26, 100], SUS = [-8, 6, 16, 30]; // 등급별 멘탈 피해(음수는 회복), 의심 변화
  var TYPO = 3, HINT = 5, PACE = { slow: 1.7, normal: 1, hard: .6 };
  function clamp(n) { return Math.max(0, Math.min(100, n)); }
  function nagHit(n) { return Math.min(10, 4 + n); }  // n번째(0부터) 재촉의 피해

  // '{漢字|かな}' 를 [글자 후보들] 로 나눈다
  function parse(t) {
    var out = [];
    String(t).replace(/\{([^}]+)\}|([^{])/g, function (_, a, c) { out.push(a ? a.split('|') : [c]); return ''; });
    return out;
  }
  function plain(t) { return parse(t).map(function (a) { return a[0]; }).join(''); }
  function reading(t) { return parse(t).map(function (a) { return a[1] || a[0]; }).join(''); }
  function clean(s) { return Kana.kataToHira(s).replace(/[\s、。！？!?…・.,「」『』〜ー-]/g, ''); }
  // 로마자·가나·한자 어느 쪽으로 쳐도 같은 글자로 맞춘다. tail: 아직 끝나지 않은 로마자
  function norm(raw) {
    var r = Kana.convert(String(raw).normalize('NFKC'));
    return { s: clean(r.kana), tail: r.pending };
  }
  // 친 글자가 답장과 같으면 2, 치는 중이면 1, 아니면 0
  function match(t, raw) {
    var n = norm(raw), s = n.s, toks = parse(t).map(function (a) { return a.map(clean).filter(Boolean); }).filter(function (a) { return a.length; });
    function run(str) {
      var at = [0], way = !str;
      toks.forEach(function (alts) {
        var next = [];
        at.forEach(function (p) {
          alts.forEach(function (x) {
            if (str.slice(p, p + x.length) === x) { if (next.indexOf(p + x.length) < 0) next.push(p + x.length); }
            else if (x.indexOf(str.slice(p)) === 0) way = true;
          });
        });
        if (at.indexOf(str.length) >= 0) way = true;
        at = next;
      });
      return at.indexOf(str.length) >= 0 && str ? 2 : way ? 1 : 0;
    }
    if (n.tail === 'n' && run(s + 'ん') === 2) return 2;
    var r = run(s); return n.tail && r === 2 ? 0 : r;
  }
  function find(node, raw) { for (var i = 0; i < node.opts.length; i++) if (match(node.opts[i].t, raw) === 2) return i; return -1; }

  function fresh() { return { mental: MENTAL, doubt: DOUBT, mem: {} }; }
  // 답장 하나를 적용한다. 앞에서 한 말과 다르면 말 바꾸기(등급 2)가 된다
  function apply(g, x) {
    var lie = !!(x.same && g.mem[x.same[0]] !== undefined && g.mem[x.same[0]] !== x.same[1]), grade = lie ? 2 : x.g, was = g.mental;
    var kv = x.set || (!lie && x.same); if (kv) g.mem[kv[0]] = kv[1];
    g.mental = clamp(g.mental - HIT[grade]); g.doubt = clamp(g.doubt + SUS[grade]);
    return { grade: grade, lie: lie, delta: g.mental - was };
  }
  // 답장 시간(초): 읽는 시간 + 치는 시간. 의심이 높으면 짧아진다
  function limit(node, pace, phone, doubt) {
    var her = node.her.reduce(function (a, l) { return a + plain(l[0]).length; }, 0), long = Math.max.apply(null, node.opts.map(function (x) { return clean(reading(x.t)).length; }));
    return Math.round((8 + her * .15 + long * 1.1) * PACE[pace] * (phone ? 1.3 : 1) * (1 - Math.max(0, doubt - 50) / 200));
  }

  /* ---------- 그림 ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ruby(t) { return parse(t).map(function (a) { return a[1] && a[1] !== a[0] ? '<ruby>' + esc(a[0]) + '<rt>' + esc(a[1]) + '</rt></ruby>' : esc(a[0]); }).join(''); }
  // 표정: sweet 방긋 / stare 빤히(눈에 빛이 없다) / pout 뾰로통 / love 행복
  function bust(m) {
    var ink = '#2b2028', hair = '#4b3038', L = function (w) { return 'stroke="' + ink + '" stroke-width="' + w + '" stroke-linecap="round" fill="none"'; };
    var eye = function (x) {
      if (m === 'love') return '<path d="M' + (x - 8) + ' 95 q8 -9 16 0" ' + L(2.8) + '/>';
      var h = m === 'stare' ? 7.4 : 6.6;
      return '<ellipse cx="' + x + '" cy="93" rx="5.6" ry="' + h + '" fill="' + (m === 'stare' ? '#3a2a33' : '#7a3148') + '"/>' + (m === 'stare' ? '' : '<circle cx="' + (x + 2) + '" cy="90" r="2" fill="#fff"/>') +
        '<path d="M' + (x - 8) + ' ' + (m === 'pout' ? 87 : 89) + ' q8 ' + (m === 'pout' ? -1 : -6) + ' 16 ' + (m === 'pout' ? 1 : 0) + '" ' + L(2.8) + '/>';
    };
    var brow = m === 'pout' ? '<path d="M76 77 l14 4 M124 77 l-14 4" ' + L(2.2) + '/>' : m === 'stare' ? '<path d="M76 79 h13 M111 79 h13" ' + L(2) + '/>' : '<path d="M76 78 q7 -4 13 -1 M111 77 q6 -3 13 1" ' + L(2) + '/>';
    var mouth = m === 'love' ? '<path d="M92 110 q8 10 16 0z" fill="#c4475a"/>' : m === 'sweet' ? '<path d="M93 110 q7 6 14 0" ' + L(2.2) + '/>' : m === 'pout' ? '<path d="M94 114 q6 -6 12 0" ' + L(2.2) + '/>' : '<path d="M95 112 h10" ' + L(2.2) + '/>';
    var bow = function (x) { return '<path d="M' + x + ' 62 l-13 -9 v18z M' + x + ' 62 l13 -9 v18z" fill="#d9566f"/><circle cx="' + x + '" cy="62" r="4" fill="#a93a52"/>'; };
    var label = { sweet: '방긋 웃는 표정', stare: '말없이 빤히 보는 표정', pout: '뾰로통한 표정', love: '행복한 표정' }[m];
    return '<svg viewBox="30 24 140 176" role="img" aria-label="유아, ' + label + '">' +
      '<path d="M58 66 Q34 84 38 130 Q40 158 50 172 Q62 150 60 120 Q60 90 66 74z M142 66 Q166 84 162 130 Q160 158 150 172 Q138 150 140 120 Q140 90 134 74z" fill="' + hair + '"/>' +
      '<path d="M60 96 Q56 40 100 38 Q144 40 140 96 Q138 116 130 122 H70 Q62 116 60 96z" fill="' + hair + '"/>' +
      '<path d="M38 200 Q42 162 80 152 H120 Q158 162 162 200z" fill="#33293a"/><path d="M80 152 Q100 172 120 152 L116 146 H84z" fill="#f6e3e6"/><path d="M100 164 l-14 -7 v14z M100 164 l14 -7 v14z" fill="#d9566f"/>' +
      '<path d="M89 120 h22 v28 q-11 11 -22 0z" fill="#f3cdb9"/><path d="M66 82 Q64 128 100 131 Q136 128 134 82 Q132 52 100 52 Q68 52 66 82z" fill="#fde4d6"/>' +
      '<ellipse cx="77" cy="106" rx="8" ry="4" fill="#ef8793" opacity="' + (m === 'stare' ? .15 : .6) + '"/><ellipse cx="123" cy="106" rx="8" ry="4" fill="#ef8793" opacity="' + (m === 'stare' ? .15 : .6) + '"/>' +
      (m === 'stare' ? '<path d="M68 62 h64 v18 h-64z" fill="#3a2433" opacity=".18"/>' : '') + eye(84) + eye(116) + brow + mouth +
      '<path d="M63 96 Q56 46 100 42 Q144 46 137 96 Q135 80 130 74 Q114 78 100 74 Q86 78 70 74 Q65 80 63 96z" fill="' + hair + '"/><path d="M76 54 Q98 44 122 53" stroke="#7d5560" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>' + bow(60) + bow(140) + '</svg>';
  }
  function room() {
    return '<svg class="cg-room" viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="260" fill="#5a3f52"/>' +
      '<rect x="22" y="24" width="118" height="136" fill="#1e2342"/><circle cx="54" cy="58" r="14" fill="#f3e3b2"/><path d="M22 24 h118 v136 h-118z M81 24 v136" fill="none" stroke="#e6cfd6" stroke-width="6"/><path d="M12 16 h44 q-2 80 -34 150 h-10z M150 16 h-44 q2 80 34 150 h10z" fill="#b8697f"/>' +
      '<path d="M210 46 q50 22 100 0 t90 0" fill="none" stroke="#e6cfd6" stroke-width="2"/>' + [222, 258, 294, 330, 366].map(function (x, i) { return '<rect x="' + x + '" y="' + (58 + (i % 2) * 8) + '" width="24" height="30" fill="#f4ead9"/><rect x="' + (x + 3) + '" y="' + (61 + (i % 2) * 8) + '" width="18" height="18" fill="' + ['#d98a98', '#8aa7c4', '#d9b25f', '#8fb39a', '#b48ac0'][i] + '"/>'; }).join('') +
      '<rect y="206" width="400" height="54" fill="#432d3d"/><rect x="250" y="160" width="130" height="8" fill="#8a5a4a"/><circle cx="286" cy="142" r="18" fill="#c99a7a"/><circle cx="273" cy="127" r="7" fill="#c99a7a"/><circle cx="299" cy="127" r="7" fill="#c99a7a"/><circle cx="280" cy="140" r="2" fill="#2b2028"/><circle cx="292" cy="140" r="2" fill="#2b2028"/></svg>';
  }

  /* ---------- 화면 ---------- */
  function open(el, who, api) {
    var S = null, G = null, clock = 0, phone = api.phone;
    function read() { S = api.load() || {}; S.best = S.best || {}; S.pace = PACE[S.pace] ? S.pace : 'normal'; }
    function top() { el.scrollTop = 0; window.scrollTo(0, 0); }
    function sfx(n) { if (api.sfx) api.sfx(n); }
    var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    function $(s) { return el.querySelector(s); }
    function stop() { clearInterval(clock); if (G) G.dead = true; G = null; }
    function leave() { stop(); api.home(); }

    function list() {
      stop(); read(); el.dataset.view = 'home'; el.dataset.who = 'grill';
      el.innerHTML = '<div class="cg-home"><div class="cg-hero">' + room() + '<div class="cg-bust">' + bust('sweet') + '</div></div><div class="cg-side">' +
        '<button type="button" class="cg-back" id="cgBack">← 상대 고르기</button><h1>유아의 추궁 버티기</h1><p class="cg-lead"><b lang="ja">' + ruby(who.name) + '</b> ' + esc(who.ko) + '<br>' + esc(who.intro) + '</p>' +
        '<p>답장 셋 중 하나를 골라 일본어로 빨리 치세요. 늦거나 지뢰를 밟으면 멘탈이 깎이고, 0이 되면 끝나요. 앞에서 한 말을 다시 물어보니 말이 바뀌지 않게 기억해 두세요.</p>' +
        '<ol class="cg-stages">' + who.stages.map(function (s, n) {
          var b = S.best[s.id];
          return '<li><button type="button" data-stage="' + n + '"><span class="cg-t"><small>' + esc(s.group) + '</small><b>' + esc(s.name) + '</b></span><span>' + (b ? (b.good ? '무사 귀환' : '겨우 버팀') + ' · 멘탈 ' + b.mental : '시작하기') + '</span></button></li>';
        }).join('') + (function () {
          var open = who.stages.some(function (s) { return S.best[s.id]; });   // 하나라도 버티면 열린다
          return '<li><button type="button" id="cgFree"' + (open && !api.off() ? '' : ' disabled') + '><span class="cg-t"><small>AI 대화</small><b>자유 대화</b></span><span>' + (open ? api.off() ? '🔒 로그인하면 열려요' : '오늘 ' + api.freeLeft() + '번 남음' : '🔒 상황 하나를 버티면 열려요') + '</span></button></li>';
        })() + '</ol>' +
        '<fieldset class="cg-pace"><legend>속도</legend>' + [['slow', '느긋하게'], ['normal', '보통'], ['hard', '빡세게']].map(function (p) { return '<label><input type="radio" name="cgPace" value="' + p[0] + '"' + (S.pace === p[0] ? ' checked' : '') + '><span>' + p[1] + '</span></label>'; }).join('') + '</fieldset>' +
        '<p class="cg-small">과장된 개그예요. 추궁에는 AI를 쓰지 않아요. 자유 대화는 답장을 AI에게 보내니 진짜 이름, 연락처, 주소는 쓰지 마세요.</p></div></div>';
      top();
      $('#cgBack').onclick = leave; $('#cgFree').onclick = function () { stop(); api.freeTalk(list); };
      el.querySelectorAll('[name=cgPace]').forEach(function (r) { r.onchange = function () { S.pace = r.value; api.save(S); }; });
      el.querySelectorAll('[data-stage]').forEach(function (b) { b.onclick = function () { play(+b.dataset.stage); }; });
    }

    function play(n) {
      stop(); el.dataset.view = 'play'; el.dataset.who = 'grill'; delete el.dataset.free;
      var st = who.stages[n], g = G = fresh();
      g.n = n; g.st = st; g.i = 0; g.log = []; g.run = false; g.sec = 0; g.limit = 0; g.nag = 0; g.worst = null; g.last = performance.now();
      el.innerHTML = '<div class="cg-play"><section class="cg-top">' + room() + '<button type="button" class="cg-exit" id="cgExit">나가기</button><div class="cg-bust" id="cgBust"></div>' +
        '<div class="cg-info"><div class="cg-name"><b lang="ja">' + esc(plain(who.name)) + '</b><span>' + esc(st.name) + '</span></div><div class="cg-two">' +
        '<div class="cg-meter"><span>내 멘탈</span><div class="cg-bar"><i id="cgMen"></i></div><b id="cgMenN"></b></div><div class="cg-meter"><span>의심</span><div class="cg-bar"><i id="cgSus" class="sus"></i></div><b id="cgSusN"></b></div></div>' +
        '<div class="cg-meta"><span id="cgStep"></span><span id="cgTime"></span></div></div></section>' +
        '<section class="cg-chat"><div class="cg-log" id="cgLog" role="log" aria-live="polite" tabindex="0"></div>' +
        '<div class="cg-foot"><div class="cg-clock" aria-hidden="true"><i id="cgClock"></i></div><p class="cg-msg" id="cgMsg" role="status" hidden></p><ul class="cg-opts" id="cgOpts" aria-label="보낼 수 있는 답장"></ul>' +
        '<form class="cg-form" id="cgForm"><button type="button" id="cgHint" disabled>뜻 −' + HINT + '</button><input type="text" id="cgText" lang="ja" enterkeyhint="send" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="고른 답장 치기" placeholder="' + (phone ? '하나를 골라 치기' : '하나를 골라 그대로 치기 (로마자·가나·한자)') + '"><input type="text" class="cg-hop" tabindex="-1" autocomplete="off" aria-hidden="true"><button type="submit" id="cgSend">보내기</button></form></div></section></div>';
      var inp = $('#cgText'), hop = $('.cg-hop');
      // 숨은 칸에 잠깐 들렀다 와서 자판의 조합을 끝낸다. 폰 자판은 내려가지 않는다
      g.clear = function () {
        g.hop = true; try { if (document.activeElement === inp) { hop.focus({ preventScroll: true }); inp.value = ''; inp.focus({ preventScroll: true }); } } finally { g.hop = false; }
        inp.value = ''; hop.value = '';
      };
      // 하던 중이면 시계를 멈추고 한 번 물어본다
      $('#cgExit').onclick = function () {
        if (!g.log.length || g.over) { list(); return; }
        g.pause = true; var m = $('#cgMsg'); m.hidden = false;
        m.innerHTML = '나가면 이 상황은 처음부터 다시 해요. <button type="button" id="cgOut">나가기</button> <button type="button" id="cgStay">계속하기</button>';
        $('#cgOut').onclick = list; $('#cgStay').onclick = function () { stay(g); inp.focus(); };
      };
      $('#cgForm').onsubmit = function (e) { e.preventDefault(); send(g); };
      $('#cgSend').onmousedown = function (e) { e.preventDefault(); };   // 자판이 내려가지 않게
      $('#cgHint').onmousedown = function (e) { e.preventDefault(); };
      $('#cgHint').onclick = function () { hint(g); };
      $('#cgOpts').onclick = function () { inp.focus(); };
      inp.oninput = function () { if (!g.hop) mark(g); };
      inp.onkeydown = function (e) { if (e.key === 'Enter' && (e.isComposing || e.keyCode === 229)) return; if (e.key === 'Enter') { e.preventDefault(); send(g); } };
      face('sweet'); meters(); add('cg-note', '유아의 말풍선을 누르면 뜻이 나와요. 시계는 멈추지 않아요.'); add('cg-note cg-when', esc(st.when)); inp.focus({ preventScroll: true });
      clock = setInterval(tick, 200);
      ask(g);
    }
    function add(cls, html) { var d = document.createElement('div'); d.className = cls; d.innerHTML = html; $('#cgLog').appendChild(d); down(); return d; }
    function down() { var l = $('#cgLog'); if (l) l.scrollTop = l.scrollHeight; }
    function face(m) { var b = $('#cgBust'); if (b.dataset.m !== m) { b.dataset.m = m; b.innerHTML = bust(m); } }
    function mood() { face(G.doubt >= 65 ? 'stare' : G.doubt >= 45 ? 'pout' : 'sweet'); }
    function msg(t) { var m = $('#cgMsg'); m.textContent = t; m.hidden = !t; }
    function meters() {
      $('#cgMen').style.width = G.mental + '%'; $('#cgMen').className = G.mental <= 30 ? 'lo' : ''; $('#cgMenN').textContent = G.mental;
      $('#cgSus').style.width = G.doubt + '%'; $('#cgSusN').textContent = G.doubt;
      $('#cgStep').textContent = '추궁 ' + Math.min(G.i + 1, G.st.nodes.length) + ' / ' + G.st.nodes.length;
    }
    function jolt() { if (calm) return; var c = $('.cg-play'); c.classList.remove('jolt'); void c.offsetWidth; c.classList.add('jolt'); }

    function bubble(l) {
      var w = add('cg-row her', '<button type="button" class="cg-b" aria-expanded="false" title="누르면 뜻이 나와요"><span lang="ja">' + ruby(l[0]) + '</span><span class="cg-tr" hidden>' + esc(l[1]) + '</span></button>'), b = w.firstChild;
      b.onmousedown = function (e) { e.preventDefault(); };
      b.onclick = function () { var t = b.querySelector('.cg-tr'); t.hidden = !t.hidden; b.setAttribute('aria-expanded', !t.hidden); };
      return w;
    }
    function lines(g, ls, then) {
      var k = 0;
      (function next() {
        if (g.dead) return; if (k >= ls.length) { then(); return; }
        var l = ls[k++], d = add('cg-row her', '<div class="cg-dots" aria-label="입력 중"><i></i><i></i><i></i></div>');
        setTimeout(function () { if (g.dead) return; d.remove(); bubble(l); setTimeout(next, 200); }, calm ? 200 : 350 + plain(l[0]).length * 12);
      })();
    }
    function ask(g) {
      var node = g.st.nodes[g.i]; meters();
      lines(g, node.her, function () {
        g.order = node.opts.map(function (_, i) { return i; });
        for (var a = g.order.length - 1; a > 0; a--) { var b = Math.random() * (a + 1) | 0, c = g.order[a]; g.order[a] = g.order[b]; g.order[b] = c; }
        $('#cgOpts').innerHTML = g.order.map(function (i) { return '<li data-i="' + i + '"><span lang="ja">' + ruby(node.opts[i].t) + '</span><small hidden>' + esc(node.opts[i].ko) + '</small></li>'; }).join('');
        g.limit = limit(node, S.pace, phone, g.doubt); g.sec = 0; g.nag = 0; g.due = g.limit; g.hint = false; g.run = true; g.last = performance.now();
        $('#cgHint').disabled = false; mark(g); down();
      });
    }
    function stay(g) { g.pause = false; msg(''); }
    function mark(g) {
      if (!g.run || g.pause) return; var v = $('#cgText').value, node = g.st.nodes[g.i];
      msg(''); el.querySelectorAll('#cgOpts li').forEach(function (li) { li.className = v.trim() && match(node.opts[li.dataset.i].t, v) ? 'on' : ''; });
    }
    function hint(g) {
      if (!g.run || g.hint) return; g.hint = true; $('#cgHint').disabled = true;
      el.querySelectorAll('#cgOpts small').forEach(function (s) { s.hidden = false; }); down(); hurt(g, HINT, null);
    }
    // 답장 말고 다른 까닭으로 멘탈이 깎일 때
    function hurt(g, n, line) {
      g.mental = clamp(g.mental - n); meters();
      if (g.mental <= 0) { g.run = false; if (line) g.worst = { n: 101, l: line }; over(g); }
    }
    function tick() {
      var g = G, now = performance.now(); if (!g) return; var dt = Math.min(1, (now - g.last) / 1000); g.last = now;
      var t = $('#cgTime'), c = $('#cgClock'); if (!g.run) { t.textContent = ''; c.style.width = '0'; return; }
      if (!document.hidden && !g.pause) g.sec += dt;
      var left = g.limit - g.sec; c.style.width = Math.max(0, left / g.limit * 100) + '%'; c.className = left < g.limit * .3 ? 'soon' : '';
      t.className = left <= 0 ? 'late' : left < g.limit * .3 ? 'soon' : ''; t.textContent = left > 0 ? Math.ceil(left) + '초' : '읽고 답이 없음';
      if (g.sec >= g.due) {
        var l = who.nag[g.nag % who.nag.length], hit = nagHit(g.nag); bubble(l); g.nag++; g.late = (g.late || 0) + 1;
        g.doubt = clamp(g.doubt + 3); g.due += Math.max(3, g.limit * .25); face('stare'); jolt(); sfx('typo'); hurt(g, hit, l);
      }
    }
    function send(g) {
      if (!g.run) return; var inp = $('#cgText'), v = inp.value; if (!v.trim()) return;
      if (g.pause) stay(g);
      var node = g.st.nodes[g.i], i = find(node, v);
      if (i < 0) {
        if (node.opts.some(function (x) { return match(x.t, v) === 1; })) { msg('아직 끝까지 치지 않았어요.'); return; }
        g.typo = (g.typo || 0) + 1; msg('답장 셋 중에 없는 말이에요. 틀린 글자를 고쳐서 보내세요. 멘탈 −' + TYPO); hurt(g, TYPO, null); return;
      }
      g.run = false; msg(''); g.clear(); $('#cgHint').disabled = true; $('#cgOpts').innerHTML = '';
      var x = node.opts[i], r = apply(g, x), why = r.lie ? '앞에서 한 말과 달라요.' : x.why, re = r.lie ? who.lie : x.re;
      var row = add('cg-row me', '<div class="cg-b" lang="ja">' + ruby(x.t) + '</div>');
      g.log.push({ her: node.her[node.her.length - 1], x: x, r: r, why: why, best: node.opts.filter(function (y) { return y.g === 0 && (!y.same || g.mem[y.same[0]] === y.same[1]); })[0] });
      if (r.grade && (!g.worst || HIT[r.grade] > g.worst.n)) g.worst = { n: HIT[r.grade], l: re };
      setTimeout(function () {
        if (g.dead) return;
        var tag = document.createElement('p'); tag.className = 'cg-hit g' + r.grade;
        tag.innerHTML = '<b>' + ['무사', '찜찜', r.lie ? '말 바꾸기!' : '지뢰!', '즉사!'][r.grade] + (r.delta ? ' 멘탈 ' + (r.delta > 0 ? '+' : '−') + Math.abs(r.delta) : '') + '</b> ' + esc(why); row.appendChild(tag); down();
        meters(); if (r.grade > 1) { face('stare'); jolt(); sfx('typo'); } else if (r.grade) face('pout'); else mood();
        lines(g, [re], function () {
          if (g.mental <= 0) { over(g); return; }
          g.i++; if (g.i < g.st.nodes.length) { ask(g); return; }
          var good = g.doubt <= GOOD; face(good ? 'love' : 'pout');
          lines(g, good ? g.st.endGood : g.st.endOk, function () { button('결과 보기', function () { result(g, true); }); });
        });
      }, 350);
    }
    function over(g) { g.over = true; $('#cgOpts').innerHTML = ''; $('#cgHint').disabled = true; g.clear(); face('stare'); add('cg-note', '멘탈이 탈탈 털렸어요.'); button('결과 보기', function () { result(g, false); }); }
    function button(t, f) { var b = add('cg-next', '<button type="button" class="main">' + t + '</button>').firstChild; b.onclick = f; if (!phone) b.focus(); }

    function result(g, ok) {
      var st = g.st, n = g.n, good = ok && g.doubt <= GOOD, b = S.best[st.id], miss = g.log.filter(function (e) { return e.r.grade; });
      if (ok && (!b || good && !b.good || good === b.good && g.mental > b.mental)) { S.best[st.id] = { mental: g.mental, good: good }; api.save(S); }
      stop(); el.dataset.view = 'result';
      el.innerHTML = '<div class="cg-result"><div class="cg-hero">' + room() + '<div class="cg-bust">' + bust(!ok ? 'stare' : good ? 'love' : 'pout') + '</div></div><div class="cg-side">' +
        '<h1>' + (!ok ? '멘탈 탈탈' : good ? '무사 귀환' : '겨우 버팀') + '</h1><p class="cg-lead">' + (!ok ? '추궁 ' + g.i + '번을 버티고 쓰러졌어요.' : good ? '의심을 거의 다 풀었어요. 내일도 물어보겠지만요.' : '끝까지 버텼지만 의심이 남았어요. 의심을 ' + GOOD + ' 이하로 낮추면 무사 귀환이에요.') + '</p>' +
        '<p class="cg-final">남은 멘탈 <b>' + g.mental + '</b></p>' +
        '<p class="cg-small">남은 의심 ' + g.doubt + ' · 재촉 ' + (g.late || 0) + '번 · 잘못 친 답장 ' + (g.typo || 0) + '번</p>' +
        (g.worst ? '<h2>가장 크게 털린 한마디</h2><blockquote class="cg-worst"><b lang="ja">' + ruby(g.worst.l[0]) + '</b><br>' + esc(g.worst.l[1]) + '</blockquote>' : '') +
        (miss.length ? '<h2>다시 볼 답장</h2><ul class="cg-review">' + miss.map(function (e) {
          return '<li><p class="q" lang="ja">' + ruby(e.her[0]) + '</p><p><span lang="ja">나: ' + ruby(e.x.t) + '</span><br>' + esc(e.x.ko) + '</p><p>' + esc(e.why) + '</p>' + (e.best && e.best !== e.x ? '<p class="fix">덜 털리는 답<br><b lang="ja">' + ruby(e.best.t) + '</b><br>' + esc(e.best.ko) + '</p>' : '') + '</li>';
        }).join('') + '</ul>' : '') +
        '<div class="cg-acts"><button type="button" id="cgAgain"' + (ok ? '' : ' class="main"') + '>다시 하기</button>' + (ok && who.stages[n + 1] ? '<button type="button" class="main" id="cgGo">다음 상황: ' + esc(who.stages[n + 1].name) + '</button>' : '') + '<button type="button" id="cgList">상황 고르기</button></div></div></div>';
      top(); sfx(good ? 'win' : 'end');
      $('#cgAgain').onclick = function () { play(n); }; $('#cgList').onclick = list; if ($('#cgGo')) $('#cgGo').onclick = function () { play(n + 1); };
    }
    list();
    return { list: list, stop: stop };
  }

  root.ChatGrill = { open: open, bust: bust, room: room, parse: parse, plain: plain, reading: reading, clean: clean, match: match, find: find, fresh: fresh, apply: apply, limit: limit, nagHit: nagHit, HIT: HIT, GOOD: GOOD };
  if (typeof module !== 'undefined') module.exports = root.ChatGrill;
})(typeof window !== 'undefined' ? window : globalThis);
