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
    var left = {};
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
    // 첫 로그인에서는 계정의 설정을 따른다
    out.settings = map(local.settings, remote.settings, base.settings, has ? newer : function (l, r) { return r; });
    out.updatedAt = Math.max(local.updatedAt || 0, remote.updatedAt || 0);
    return out;
  }
  // 저장 시각을 빼고 내용이 같은가
  function same(a, b) { a = clone(a) || {}; b = clone(b) || {}; delete a.updatedAt; delete b.updatedAt; return eq(a, b); }
  root.Merge = { merge: merge, same: same };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Merge;
})(typeof window !== 'undefined' ? window : this);
