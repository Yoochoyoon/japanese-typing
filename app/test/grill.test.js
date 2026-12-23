// 추궁 버티기 규칙 시험: node app/test/grill.test.js  (--sim 을 붙이면 가상 플레이어 결과도 보여 준다)
const assert = require('node:assert/strict'), path = require('path');
const Yua = require(path.join(__dirname, '..', 'chatyua.js')), R = require(path.join(__dirname, '..', 'chatgrill.js'));
let n = 0; const ok = (name, f) => { try { f(); n++; } catch (e) { console.error('FAIL ' + name); throw e; } };
const line = (l) => { assert.equal(l.length, 2); assert.ok(l[0] && l[1]); assert.ok(!/[\u3400-\u9fff]/.test(R.reading(l[0])), '읽기에 한자: ' + l[0]); assert.ok(!/[{}|]/.test(R.plain(l[0])), l[0]); assert.ok(!/[ぁ-ん]/.test(l[1]), l[1]); };
const all = (f) => Yua.stages.forEach((s) => s.nodes.forEach((d, i) => f(d, s, i)));

ok('상황마다 추궁 7개, 답장 3개, 빠진 항목이 없다', () => {
  all((d, s) => { assert.equal(s.nodes.length, 7); assert.equal(d.opts.length, 3); d.her.forEach(line); d.opts.forEach((x) => { line([x.t, x.ko]); line(x.re); assert.ok(x.why); }); });
  Yua.stages.forEach((s) => { assert.ok(s.when && s.group && s.name); s.endGood.concat(s.endOk).forEach(line); }); Yua.nag.concat([Yua.lie]).forEach(line);
  assert.equal(new Set(Yua.stages.map((s) => s.id)).size, Yua.stages.length);
});
ok('어떤 추궁에도 살아남는 답이 있고, 상황마다 즉사가 있다', () => {
  Yua.stages.forEach((s) => assert.ok(s.nodes.some((d) => d.opts.some((x) => x.g === 3)), s.name));
  all((d) => assert.ok(d.opts.some((x) => x.g === 0)));
});
ok('한자·가나 어느 쪽으로 쳐도 그 답장 하나만 맞는다', () => all((d) => d.opts.forEach((x, i) => {
  [R.plain(x.t), R.reading(x.t), R.plain(x.t) + '。', R.reading(x.t).replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))].forEach((v) => {
    assert.equal(R.find(d, v), i, v); d.opts.forEach((y, j) => { if (j !== i) assert.notEqual(R.match(y.t, v), 2, v); });
  });
  for (let k = 1; k < R.reading(x.t).length; k++) assert.ok(R.match(x.t, R.reading(x.t).slice(0, k)) >= 1, x.t + k);
})));
ok('한 답장이 다른 답장의 앞부분이 되지 않는다', () => all((d) => d.opts.forEach((x) => d.opts.forEach((y) => { if (x !== y) assert.ok(!R.clean(R.reading(y.t)).startsWith(R.clean(R.reading(x.t)))); }))));
ok('섞어 쓰기, 로마자, 전각 숫자', () => {
  const t = '{一人|ひとり|1人}だけいるよ';
  ['一人だけいるよ', 'ひとりだけいるよ', '1人だけ いるよ', '１人だけいるよ！', 'hitoridakeiruyo'].forEach((v) => assert.equal(R.match(t, v), 2, v));
  ['hit', 'ひと', '一', '', 'hitoridakeiruy'].forEach((v) => assert.equal(R.match(t, v), 1, v)); ['二人', 'いるよ', '一人だけいるよね'].forEach((v) => assert.equal(R.match(t, v), 0, v));
  assert.equal(R.match('{眠|ねむ}れなくて{見|み}てた', 'ねむれなくて見てた'), 2); assert.equal(R.match('ごめん', 'gomen'), 2);
});
ok('앞에서 한 말과 다르면 말 바꾸기, 같으면 무사', () => {
  const s = Yua.stages[0], work = s.nodes[1].opts[1], [f, w] = s.nodes[4].opts;
  let g = R.fresh(); R.apply(g, work); assert.deepEqual([R.apply(g, f).lie, g.mem.who], [true, 'work']);
  g = R.fresh(); R.apply(g, work); assert.equal(R.apply(g, w).grade, 0);
  g = R.fresh(); assert.equal(R.apply(g, f).lie, false); assert.equal(g.mem.who, 'friend');
});
ok('기억이 어떻게 되어도 다시 묻는 말에 즉사 아닌 답이 있고, same의 값은 앞에서 정한 값이다', () => Yua.stages.forEach((s) => {
  const seen = {}; s.nodes.forEach((d) => { d.opts.forEach((x) => { if (x.same) assert.ok((seen[x.same[0]] || []).includes(x.same[1]), s.id + x.t); }); d.opts.forEach((x) => { if (x.set) (seen[x.set[0]] = seen[x.set[0]] || []).push(x.set[1]); }); });
}));
ok('즉사는 멘탈 0, 회복은 100을 넘지 않는다', () => { const g = R.fresh(); assert.equal(R.apply(g, { g: 0 }).delta, 0); assert.equal(R.apply(g, { g: 3 }).delta, -100); assert.equal(g.mental, 0); });
ok('답장 시간: 느긋 > 보통 > 빡셈, 폰이 더 길고, 의심이 높으면 짧다', () => all((d) => {
  const [a, b, c] = ['slow', 'normal', 'hard'].map((p) => R.limit(d, p, false, 40)); assert.ok(a > b && b > c && c >= 8); assert.ok(R.limit(d, 'normal', true, 40) > b); assert.ok(R.limit(d, 'normal', false, 100) < b);
}));
ok('상황 10개, 유형끼리 모여 있다', () => { const g = Yua.stages.map((s) => s.group); assert.equal(g.length, 10); assert.equal(new Set(g).size, 4); assert.equal(g.filter((x, i) => x !== g[i - 1]).length, 4); });
ok('유아 자유 대화: 규칙이 프롬프트에 들어가고, 시오리에게는 들어가지 않는다', () => {
  const C = require(path.join(__dirname, '..', 'chatrules.js')), S = require(path.join(__dirname, '..', 'chatstory.js')).who[0], p = C.freePrompt(Yua.chat, [], 'はい'), q = C.freePrompt(S, [], 'はい');
  assert.ok(!(p + q).includes('undefined')); Yua.chat.free.rules.forEach((r) => { assert.ok(p.includes('- ' + r)); assert.ok(!q.includes(r)); }); S.free.rules.forEach((r) => { assert.ok(q.includes('- ' + r)); assert.ok(!p.includes(r)); }); assert.ok(p.includes('상담 전화') && q.includes('상담 전화'));
  Yua.chat.free.hello.forEach(line); assert.deepEqual(C.readFree('{"text":"x","boundary":true}', Yua.chat), Yua.chat.refuseCasual);
});
console.log('grill.test.js: ' + n + ' cases ok');

if (process.argv.includes('--sim')) {
  // [무사 답을 고를 확률, 나머지에서 즉사도 고르는지], 분당 가나 수, 읽고 고르는 시간(초)
  const P = { 초보: [.55, 45, 9], 중급: [.75, 90, 6], 상급: [.92, 160, 4], 찍기: [.33, 90, 3] };
  for (const pace of ['slow', 'normal', 'hard']) Yua.stages.forEach((s) => console.log(pace.padEnd(7) + s.id.padEnd(6), Object.keys(P).map((k) => {
    let win = 0, good = 0, m = 0; const N = 3000, [p, cpm, think] = P[k];
    for (let t = 0; t < N; t++) {
      const g = R.fresh();
      for (const d of s.nodes) {
        const gr = (x) => R.apply({ mental: 100, doubt: 40, mem: Object.assign({}, g.mem) }, x).grade, best = d.opts.filter((x) => gr(x) === Math.min(...d.opts.map(gr))), rest = d.opts.filter((x) => !best.includes(x)), from = Math.random() < p || !rest.length ? best : rest, x = from[Math.random() * from.length | 0];
        const L = R.limit(d, pace, false, g.doubt), sec = (think + R.clean(R.reading(x.t)).length / cpm * 60) * (.7 + Math.random() * .8);
        for (let due = L, q = 0; sec >= due; q++, due += Math.max(3, L * .25)) { g.mental = Math.max(0, g.mental - R.nagHit(q)); g.doubt = Math.min(100, g.doubt + 3); }
        if (g.mental > 0) R.apply(g, x); if (g.mental <= 0) break;
      }
      if (g.mental > 0) { win++; m += g.mental; if (g.doubt <= R.GOOD) good++; }
    }
    return k + ' 버팀 ' + Math.round(win / N * 100) + '% (무사 귀환 ' + Math.round(good / N * 100) + '%)';
  }).join('  ')));
}
