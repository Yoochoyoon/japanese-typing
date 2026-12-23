/* 두 기기의 학습 기록 합치기.
   base = 이 기기가 마지막으로 계정과 맞춘 사본. 있으면 한쪽만 바꾼 것(지운 것 포함)을 그대로 따르고,
   없으면(첫 로그인 등) 아무것도 지우지 않고 양쪽을 더한다. 결과의 순서는 원격을 따른다. */
(function (root) {
  // 키 순서와 상관없는 비교용 문자열
  function canon(v) {
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).filter(function (k) { return v[k] !== undefined; }).sort().map(function (k) { return JSON.stringify(k) + ':' + canon(v[k]); }).join(',') + '}';
    return v === undefined ? '' : JSON.stringify(v);
  }
  function eq(a, b) { return canon(a) === canon(b); }
  function clone(v) { return v === undefined ? v : JSON.parse(JSON.stringify(v)); }
  function own(o, k) { return o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined; }

  /* 오래된 연습 기록은 하루 한 줄({day, sum: 문장 수, keys, ms, ok, total})로 묶는다.
     계정 문서는 1MB까지라서 한 문장씩 계속 쌓으면 몇 달 뒤 동기화가 멈춘다. */
  var KEEP_DAYS = 14;
  function sumDay(day, rows) {
    var raw = { day: day, sum: 0, keys: 0, ms: 0, ok: 0, total: 0 }, best = null;
    rows.forEach(function (h) {
      if (h.sum) { if (!best || h.sum > best.sum) best = h; return; }
      raw.sum++; raw.ok += h.ok || 0; raw.total += h.total || 0;
      if (h.ms > 0 && h.keys / (h.ms / 60000) <= 1500) { raw.keys += h.keys; raw.ms += h.ms; }   // 통계 화면과 같은 기준
    });
    return best && best.sum >= raw.sum ? best : raw;   // 같은 날의 합계와 낱개는 같은 기록이므로 더하지 않고 많은 쪽을 쓴다
  }
  function foldDays(list, want) {
    var days = {}, out = [];
    (list || []).forEach(function (h) { if (want(h.day)) (days[h.day] = days[h.day] || []).push(h); else out.push(h); });
    var sums = Object.keys(days).sort().map(function (d) { return sumDay(d, days[d]); });
    return sums.length ? sums.concat(out) : list || [];
  }
  function compact(list, now) {
    var d = new Date(now || Date.now()); d.setDate(d.getDate() - KEEP_DAYS);
    var cut = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    return foldDays(list, function (day) { return day < cut; });
  }

  function merge(local, remote, base) {
    if (!remote) return clone(local);
    if (!local || (!local.updatedAt && !(local.history || []).length)) return clone(remote);   // 아직 쓰지 않은 기기
    local = clone(local); remote = clone(remote);
    var has = !!base; base = base || {};
    var newer = (local.updatedAt || 0) >= (remote.updatedAt || 0) ? function (l) { return l; } : function (l, r) { return r; };

    function three(l, r, b, both) {
      if (eq(l, r)) return r;
      if (has) { if (eq(l, b)) return r; if (eq(r, b)) return l; }
      if (l === undefined) return r;
      if (r === undefined) return l;
      return both(l, r, b);
    }
    function map(l, r, b, both) {
      l = l || {}; r = r || {}; var out = {};
      Object.keys(r).concat(Object.keys(l)).forEach(function (k) {
        if (Object.prototype.hasOwnProperty.call(out, k)) return;
        var v = three(own(l, k), own(r, k), own(b, k), both); if (v !== undefined) out[k] = v;
      });
      return out;
    }
    function byId(list) { var m = {}; (list || []).forEach(function (x) { m[x.id] = x; }); return m; }
    function list(l, r, b, both) {
      var L = byId(l), R = byId(r), B = byId(b), out = [];
      (r || []).forEach(function (x) { var v = three(own(L, x.id), x, own(B, x.id), both); if (v) out.push(v); });
      (l || []).forEach(function (x) { if (own(R, x.id)) return; var v = three(x, undefined, own(B, x.id), both); if (v) out.push(v); });
      return out;
    }
    // 기본 문장은 기기마다 id가 다르다. 내용이 같은 항목은 원격의 id로 맞춰 두 번 생기지 않게 한다.
    function align(l, r, b, key) {
      var L = byId(l), R = byId(r), B = byId(b), found = {}, ids = {};
      (r || []).forEach(function (x) { if (!own(L, x.id)) found[key(x)] = x.id; });
      (l || []).forEach(function (x) {
        var to = own(found, key(x)); if (!to || own(R, x.id) || own(B, x.id)) return;
        delete found[key(x)]; ids[x.id] = to; x.id = to;
      });
      return ids;
    }
    var ids = align(local.sentences, remote.sentences, base.sentences, function (s) { return s.text + '\n' + s.reading; });
    align(local.vocab, remote.vocab, base.vocab, function (v) { return v.w + '\n' + (v.r || ''); });
    function re(id) { return own(ids, id) || id; }
    (local.history || []).forEach(function (h) { if (h.id) h.id = re(h.id); });
    (local.vocab || []).forEach(function (v) { if (v.sid) v.sid = re(v.sid); });
    ['wrong', 'srs'].forEach(function (k) { var o = {}; Object.keys(local[k] || {}).forEach(function (id) { o[re(id)] = local[k][id]; }); local[k] = o; });

    var out = {};
    // 앞으로 새로 생기는 항목도 잃지 않도록, 따로 정한 규칙이 없는 것은 바꾼 쪽을 따른다
    Object.keys(remote).concat(Object.keys(local)).forEach(function (k) {
      if (!(k in out)) { var v = three(own(local, k), own(remote, k), own(base, k), newer); if (v !== undefined) out[k] = v; }
    });
    out.sentences = list(local.sentences, remote.sentences, base.sentences, function (l, r) {
      var v = newer(l, r), o = v === l ? r : l;
      v.meanings = (v.meanings || []).concat((o.meanings || []).filter(function (m) { return (v.meanings || []).indexOf(m) < 0; }));
      return v;
    });
    var laterDue = function (l, r) { return (l.due || '') > (r.due || '') ? l : r; };
    out.vocab = list(local.vocab, remote.vocab, base.vocab, laterDue);
    out.longTexts = list(local.longTexts, remote.longTexts, base.longTexts, newer);
    // 연습 기록은 쌓이기만 하므로 양쪽을 더한다
    var summed = {}, left = {};
    [local, remote].forEach(function (s) { (s.history || []).forEach(function (h) { if (h.sum) summed[h.day] = 1; }); });
    function isSum(day) { return own(summed, day) === 1; }
    if (Object.keys(summed).length) {   // 한쪽이라도 묶은 날은 양쪽 다 묶어서 많은 쪽 하나만 남긴다
      var L = foldDays(local.history, isSum), R = foldDays(remote.history, isSum);
      remote.history = foldDays(R.concat(L.filter(function (h) { return h.sum; })), isSum);
      local.history = L.filter(function (h) { return !h.sum; });
    }
    (remote.history || []).forEach(function (h) { var k = canon(h); left[k] = (left[k] || 0) + 1; });
    out.history = (remote.history || []).concat((local.history || []).filter(function (h) { var k = canon(h); if (left[k]) { left[k]--; return false; } return true; }))
      .map(function (h, i) { return [h, i]; }).sort(function (a, b) { return a[0].day < b[0].day ? -1 : a[0].day > b[0].day ? 1 : a[1] - b[1]; }).map(function (x) { return x[0]; });
    out.wrong = map(local.wrong, remote.wrong, base.wrong, function (l, r) { return (l.last || '') > (r.last || '') || (l.last === r.last && l.count > r.count) ? l : r; });
    out.srs = map(local.srs, remote.srs, base.srs, laterDue);
    out.chars = map(local.chars, remote.chars, base.chars, function (l, r, b) {
      var v = clone((l.last || '') > (r.last || '') || (l.last === r.last && l.seen > r.seen) ? l : r);
      ['seen', 'miss'].forEach(function (k) { v[k] = b ? Math.max(l[k], r[k], l[k] + r[k] - b[k]) : Math.max(l[k], r[k]); });   // 두 기기에서 늘어난 만큼 더한다
      return v;
    });
    var bestCpm = function (l, r) { return l && r ? ((l.cpm || 0) > (r.cpm || 0) ? l : r) : l || r; };
    out.longStats = map(local.longStats, remote.longStats, base.longStats, function (l, r, b) {
      var v = map(l, r, b, newer), best = bestCpm(l.best, r.best); if (best) v.best = best; return v;
    });
    if (local.kana || remote.kana) {
      var lk = local.kana || {}, rk = remote.kana || {}, bk = base.kana || {};
      out.kana = map(lk, rk, bk, newer);
      out.kana.open = Math.max(lk.open || 0, rk.open || 0);
      out.kana.best = map(lk.best, rk.best, {}, bestCpm);
    }
    if (local.games || remote.games) out.games = map(local.games, remote.games, base.games, function (l, r, b) {
      var v = map(l, r, b, newer); v.best = Math.max(l.best || 0, r.best || 0); return v;
    });
    // 채팅 게임: 어느 기기에서든 넘은 단계와 가장 좋은 기록을 남긴다
    if (local.chat || remote.chat) {
      var lc = local.chat || {}, rc = remote.chat || {}, bc = base.chat || {};
      var more = function (k) { return function (l, r) { return !!l.good !== !!r.good ? (l.good ? l : r) : (l[k] || 0) >= (r[k] || 0) ? l : r; }; };
      out.chat = map(lc, rc, bc, newer);
      out.chat.done = map(lc.done, rc.done, {}, more('best'));
      out.chat.grill = map(lc.grill, rc.grill, bc.grill, function (l, r, b) { var v = map(l, r, b, newer); v.best = map(l.best, r.best, {}, more('mental')); return v; });
      // 하루 횟수(자유 대화, 판정): 늦은 날짜, 같은 날이면 많이 쓴 쪽
      ['free', 'judge'].forEach(function (k) {
        var a = lc[k], b = rc[k]; if (!a || !b) { if (a || b) out.chat[k] = a || b; return; }
        out.chat[k] = (a.day || '') === (b.day || '') ? ((a.n || 0) >= (b.n || 0) ? a : b) : (a.day || '') > (b.day || '') ? a : b;
      });
    }
    // 첫 로그인에서는 계정의 설정을 따른다
    out.settings = map(local.settings, remote.settings, base.settings, has ? newer : function (l, r) { return r; });
    out.updatedAt = Math.max(local.updatedAt || 0, remote.updatedAt || 0);
    return out;
  }
  // 저장 시각을 빼고 내용이 같은가
  function same(a, b) { a = clone(a) || {}; b = clone(b) || {}; delete a.updatedAt; delete b.updatedAt; return eq(a, b); }
  root.Merge = { merge: merge, same: same, compact: compact };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Merge;
})(typeof window !== 'undefined' ? window : this);
