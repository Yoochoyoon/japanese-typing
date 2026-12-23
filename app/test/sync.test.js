// 기록 합치기(merge.js)와 계정 동기화(cloud.js)를 가짜 Firebase와 기기 여러 대로 확인한다
var fs = require('fs'), path = require('path'), assert = require('assert');
var Merge = require('../merge.js');
var SRC = fs.readFileSync(path.join(__dirname, '../cloud.js'), 'utf8');
var n = 0, clock = 1000;
function st(o) { return Object.assign({ sentences: [], vocab: [], history: [], wrong: {}, srs: {}, chars: {}, longTexts: [], longStats: {}, settings: { goal: 10 }, updatedAt: ++clock }, o); }
function h(id, day, k) { return { id: id, day: day || '2026-12-01', keys: k || 5, ms: 1000, ok: 1, total: 1 }; }
function sen(id, t, m) { return { id: id, text: t, reading: t, meanings: m || ['뜻'], tags: [] }; }
function voc(id, w, due) { return { id: id, w: w, r: w, m: '뜻', due: due }; }
function ids(l) { return l.map(function (x) { return x.id; }).join(); }
function ok(name, f) { f(); n++; }

ok('첫 로그인: 양쪽을 더하고 계정 설정을 따른다', function () {
  var m = Merge.merge(st({ vocab: [voc('a', '猫')], history: [h('x')], settings: { goal: 3 } }), st({ vocab: [voc('b', '犬')], history: [h('y')], settings: { goal: 20 } }), null);
  assert.equal(ids(m.vocab), 'b,a'); assert.equal(m.history.length, 2); assert.equal(m.settings.goal, 20);
});
ok('기본 문장은 두 번 생기지 않고 기록의 id도 따라간다', function () {
  var m = Merge.merge(st({ sentences: [sen('s1', '水', ['물'])], history: [h('s1')], srs: { s1: { box: 1, due: '2026-12-05' } }, wrong: { s1: { count: 1 } } }), st({ sentences: [sen('t1', '水', ['물 주세요'])] }), null);
  assert.equal(ids(m.sentences), 't1'); assert.equal(m.history[0].id, 't1'); assert.ok(m.srs.t1 && m.wrong.t1 && !m.srs.s1); assert.equal(m.sentences[0].meanings.length, 2);
});
ok('한쪽에서 지운 것은 지워진 채로, 다른 쪽이 고친 것은 남긴다', function () {
  var b = st({ vocab: [voc('a', '猫'), voc('b', '犬')], wrong: { q: { count: 1 } } });
  var l = st({ vocab: [voc('b', '犬')], wrong: {} }), r = st({ vocab: [voc('a', '猫'), voc('b', '犬', '2026-12-09')], wrong: { q: { count: 1 } } });
  var m = Merge.merge(l, r, b); assert.equal(ids(m.vocab), 'b'); assert.equal(m.vocab[0].due, '2026-12-09'); assert.ok(!m.wrong.q);
  r.vocab[0].due = '2026-12-30'; assert.equal(Merge.merge(l, r, b).vocab.length, 2);
});
ok('채팅 게임: 두 기기에서 넘은 단계가 모두 남고, 기록은 더 좋은 쪽', function () {
  var l = st({ updatedAt: 5, chat: { done: { a: { best: 60 }, b: { best: 90 } }, noTimer: true, free: { day: '2026-12-23', n: 4 }, judge: { day: '2026-12-22', n: 50 }, grill: { yua: { pace: 'hard', best: { x: { mental: 40, good: true }, y: { mental: 90, good: false } } } } } });
  var r = st({ updatedAt: 3, chat: { done: { a: { best: 80 }, c: { best: 55 } }, free: { day: '2026-12-23', n: 9 }, judge: { day: '2026-12-23', n: 6 }, grill: { yua: { pace: 'slow', best: { x: { mental: 70, good: false }, y: { mental: 20, good: true }, z: { mental: 5 } } } } } });
  var m = Merge.merge(l, r, null), m2 = Merge.merge(r, l, null);
  assert.equal(m.chat.done.a.best, 80); assert.equal(Object.keys(m.chat.done).length, 3); assert.equal(m.chat.free.n, 9); assert.equal(m.chat.judge.n, 6);
  assert.equal(m.chat.grill.yua.best.x.good, true); assert.equal(m.chat.grill.yua.best.y.mental, 20); assert.ok(m.chat.grill.yua.best.z);
  assert.ok(Merge.same(m.chat.done, m2.chat.done)); assert.ok(Merge.same(m.chat.grill.yua.best, m2.chat.grill.yua.best));
  m = Merge.merge(l, st({}), null); assert.ok(Merge.same(m.chat, l.chat), 'one side only'); assert.equal(Merge.merge(st({}), st({}), null).chat, undefined);
});
ok('한자 횟수·최고 기록·단계', function () {
  var c = function (s, m) { return { '水': { seen: s, miss: m, ok: 0, last: '2026-12-01' } }; };
  var l = st({ chars: c(7, 2), kana: { stage: 1, open: 3, best: { 0: { cpm: 90 } } }, games: { rain: { best: 50 } } }), r = st({ chars: c(6, 1), kana: { stage: 0, open: 1, best: { 0: { cpm: 120 } } }, games: { rain: { best: 80 } } });
  var m = Merge.merge(l, r, st({ chars: c(5, 1) }));
  assert.equal(m.chars['水'].seen, 8); assert.equal(m.chars['水'].miss, 2); assert.equal(m.kana.open, 3); assert.equal(m.kana.best[0].cpm, 120); assert.equal(m.games.rain.best, 80);
  assert.equal(Merge.merge(l, r, null).chars['水'].seen, 7);
});
ok('같은 기록을 다시 합쳐도 늘지 않는다', function () {
  var a = st({ history: [h('x'), h('x'), h('z', '2026-11-01')], vocab: [voc('a', '猫')] }), r = st({ history: [h('y')] });
  var m = Merge.merge(a, r, null); assert.equal(m.history.length, 4); assert.ok(Merge.same(Merge.merge(a, m, null), m)); assert.ok(Merge.same(Merge.merge(m, m, a), m));
});
ok('오래된 기록 묶기: 합계는 같고, 묶은 기기와 안 묶은 기기를 합쳐도 두 번 세지 않는다', function () {
  var now = new Date(2026, 11, 23).getTime(), old = [h('a', '2026-10-01'), h('b', '2026-10-01', 7), h('c', '2026-10-02')], rec = [h('d', '2026-12-20')];
  var raw = st({ history: old.concat(rec) }), tot = function (l) { return l.reduce(function (n, x) { return n + (x.sum || 1); }, 0); };
  var c = Merge.compact(raw.history, now); assert.equal(c.length, 3); assert.equal(tot(c), 4); assert.equal(c[0].keys, 12); assert.equal(c[0].ms, 2000);
  assert.deepEqual(Merge.compact(c, now), c);
  assert.equal(Merge.compact([h('e', '2026-12-09')], now)[0].id, 'e'); assert.ok(Merge.compact([h('e', '2026-12-08')], now)[0].sum);
  var folded = st({ history: c }), extra = st({ history: raw.history.concat([h('f', '2026-12-21')]) });
  [null, raw].forEach(function (b) {
    [[folded, extra], [extra, folded]].forEach(function (p) {
      var m = Merge.merge(p[0], p[1], b); assert.equal(tot(m.history), 5); assert.equal(m.history.length, 4); assert.ok(Merge.same(Merge.merge(m, m, m), m)); assert.ok(Merge.same(Merge.merge(raw, m, b), m));
    });
  });
  var mixed = st({ history: c.concat(old) }); assert.equal(tot(Merge.merge(mixed, folded, null).history), 4);   // 예전 버전이 낱개를 되살린 경우
});
ok('캐릭터 사진: 한쪽에서 넣은 것은 옮겨 가고, 지운 것은 되살아나지 않는다', function () {
  var b = st({ settings: { goal: 10, face_sad: 'A' } }), l = st({ settings: { goal: 10, face_happy: 'B' } }), r = st({ settings: { goal: 20, face_sad: 'A' } });
  assert.deepEqual(Merge.merge(l, r, b).settings, { goal: 20, face_happy: 'B' });
});
ok('쓰지 않은 기기는 원격을 그대로', function () { var r = st({ sentences: [] }), l = st({ sentences: [sen('s', '水')] }); delete l.updatedAt; assert.ok(Merge.same(Merge.merge(l, r, null), r)); });

/* ----- 기기 흉내 ----- */
var server = {}, online = true;
function device(store) {
  store = store || {}; var D = { store: store, cb: null, applied: 0, outs: 0 };
  var ls = { getItem: function (k) { return k in store ? store[k] : null; }, setItem: function (k, v) { store[k] = String(v); }, removeItem: function (k) { delete store[k]; } };
  var fb = { apps: [], initializeApp: function () { fb.apps.push(1); } };
  var fire = function (u) { return Promise.resolve().then(function () { D.cb(u); }); };
  var authObj = { onAuthStateChanged: function (f) { D.cb = f; f(null); }, signInWithPopup: function () { return fire({ uid: D.uid }); }, signOut: function () { return fire(null); } };
  fb.auth = function () { return authObj; }; fb.auth.GoogleAuthProvider = function () { };
  fb.firestore = function () {
    return { collection: function () { return { doc: function (u) { return { collection: function () { return { doc: function () { return u; } }; } }; } }; },
      runTransaction: function (f) {
        if (!online) return Promise.reject(new Error('offline'));
        var w = null;
        return Promise.resolve(f({ get: function (u) { return Promise.resolve({ exists: !!server[u], data: function () { return server[u]; } }); }, set: function (u, d) { w = [u, d]; } }))
          .then(function (r) { if (D.mid) { D.mid(); D.mid = null; } if (w) server[w[0]] = w[1]; return r; });
      } };
  };
  var win = { addEventListener: function () { } }, doc = { addEventListener: function () { }, createElement: function () { return {}; }, head: { appendChild: function (s) { Promise.resolve().then(function () { s.onload(); }); } } };
  new Function('window', 'document', 'localStorage', 'firebase', 'Merge', 'setTimeout', 'clearTimeout', SRC)(win, doc, ls, fb, Merge, function () { return 0; }, function () { });
  D.C = win.Cloud;
  D.C.bind({ apply: function () { D.applied++; }, signedIn: function () { if (D.guest) { store['jp-typing-v1'] = JSON.stringify(Merge.merge(D.guest, D.get(), null)); D.guest = null; } }, signedOut: function () { D.outs++; } });
  D.get = function () { return JSON.parse(store['jp-typing-v1'] || 'null'); };
  D.edit = function (f) { var s = D.get() || st({}); f(s); s.updatedAt = ++clock; store['jp-typing-v1'] = JSON.stringify(s); };
  D.login = function (u) { D.uid = u; return D.C.signIn().then(function () { return D.C.sync(); }); };
  return D;
}
function cloud(u) { return JSON.parse(server[u].json); }
(async function () {
  // 예전 버전이 올린 문서 + 새 폰에서 조금 연습하고 로그인
  server.A = { json: JSON.stringify(st({ history: [h('p1'), h('p2')], vocab: [voc('v1', '猫')] })), updatedAt: 1 };
  var phone = device(); phone.edit(function (s) { s.history.push(h('m1')); }); await phone.login('A');
  assert.equal(cloud('A').history.length, 3); assert.equal(phone.get().vocab.length, 1); assert.ok(phone.applied); n++;
  // PC와 번갈아 쓰기 + 폰에서 지운 단어가 되살아나지 않음
  var pc = device(); await pc.login('A'); assert.equal(pc.get().history.length, 3);
  pc.edit(function (s) { s.history.push(h('p3')); s.vocab.push(voc('v2', '犬')); });
  phone.edit(function (s) { s.vocab = []; s.history.push(h('m2')); });
  await phone.C.sync(); await pc.C.sync(); await phone.C.sync();
  assert.equal(ids(pc.get().vocab), 'v2'); assert.equal(pc.get().history.length, 5); assert.ok(Merge.same(pc.get(), phone.get())); n++;
  // 예전 버전 화면이 통째로 덮어써도 아무것도 지우지 않음
  server.A = { json: JSON.stringify(st({ history: [h('old')] })), updatedAt: 2 }; await pc.C.sync();
  assert.equal(cloud('A').vocab.length, 1); assert.equal(cloud('A').history.length, 6); n++;
  // 맞추는 동안 새로 친 기록
  pc.edit(function (s) { s.history.push(h('a1')); }); pc.mid = function () { pc.edit(function (s) { s.history.push(h('a2')); }); };
  await pc.C.sync(); assert.ok(/a2/.test(pc.store['jp-typing-v1'])); await pc.C.sync(); assert.equal(cloud('A').history.length, 8); n++;
  // 오프라인 로그아웃은 막고, 온라인이면 올린 뒤 지움
  pc.edit(function (s) { s.history.push(h('last')); }); online = false;
  await assert.rejects(pc.C.signOut()); assert.equal(pc.get().history.length, 9); assert.ok(pc.C.signedIn());
  online = true; await pc.C.signOut(); assert.deepEqual(Object.keys(pc.store), []); assert.equal(cloud('A').history.length, 9); assert.equal(pc.outs, 1); n++;
  // 게스트 → 로그인
  var g = device(); g.guest = st({ history: [h('g1')] }); await g.login('A'); assert.equal(cloud('A').history.length, 10); n++;
  // 다른 계정이 로그인하면 섞이지 않고, 돌아오면 되찾음
  online = true; g.edit(function (s) { s.history.push(h('unsent')); }); g.cb(null); await g.login('B');
  assert.ok(!server.B && !g.get()); g.edit(function (s) { s.history.push(h('b1')); }); await g.C.sync(); assert.equal(cloud('B').history.length, 1);
  g.cb(null); await g.login('A'); assert.equal(cloud('A').history.length, 11); assert.equal(cloud('B').history.length, 1); n++;
  // 읽을 수 없는 원격은 덮어쓰지 않음
  server.C = { json: '{깨짐', updatedAt: 1 }; var c = device(); c.edit(function (s) { s.history.push(h('c')); }); await c.login('C'); assert.equal(server.C.json, '{깨짐'); assert.equal(c.get().history.length, 1); n++;
  console.log('sync.test.js: ' + n + ' cases ok');
})().catch(function (e) { console.error(e); process.exit(1); });
