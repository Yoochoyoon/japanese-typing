/* 인터넷이 없어도 앱이 열리게 마지막으로 받은 화면을 기기에 둔다.
   인터넷이 있으면 늘 새 index.html을 먼저 받으므로 업데이트가 늦어지지 않는다. 4초 안에 못 받으면 저장본을 연다.
   구글 로그인·기록·AI 요청(다른 주소)은 건드리지 않는다. */
var NAME = 'jp-typing-app-', WAIT = 4000;
var INDEX = new URL('index.html', self.registration.scope).href;

function assetsOf(html) {
  var out = [], re = /<(?:script|link)[^>]*?(?:src|href)="([^"]+)"/g, m;
  while ((m = re.exec(html))) { var u = new URL(m[1], INDEX); if (u.origin === self.location.origin) out.push(u.href); }
  return out;
}
// 버전마다 저장 칸을 따로 둔다. 덮어쓰기가 안 되는 브라우저가 있어 한 번 넣은 것은 바꾸지 않는다.
// index.html은 맨 나중에 넣는다. 그래서 index.html이 있는 칸은 파일이 모두 있는 칸이다(받다가 끊기면 앞 버전이 열린다).
var busy = {};
function keep(res) {
  return res.text().then(function (html) {
    var m = /app\.js\?v=(\d+)/.exec(html);
    if (!m) return;      // 와이파이 로그인 화면 같은 엉뚱한 페이지
    return busy[m[1]] || (busy[m[1]] = store(html, m[1]).then(function () { delete busy[m[1]]; }, function (x) { delete busy[m[1]]; throw x; }));
  });
}
function store(html, v) {
  return caches.open(NAME + v).then(function (c) {
    return c.match(INDEX).then(function (done) {
      if (done) return;
      return Promise.all(assetsOf(html).map(function (u) {
        return c.match(u).then(function (has) {
          return has || fetch(u, { cache: 'no-cache' }).then(function (a) { if (!a.ok) throw new Error(u); return c.put(u, a); });
        });
      })).then(function () { return c.put(INDEX, new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } })); })
        .then(versions).then(function (l) { return Promise.all(l.slice(2).map(function (n) { return caches.delete(n); })); });   // 바로 앞 버전은 열려 있는 화면이 쓸 수 있어 남긴다
    });
  });
}
// 저장 칸 이름, 새 버전부터
function versions() {
  return caches.keys().then(function (l) {
    return l.filter(function (n) { return n.indexOf(NAME) === 0; }).sort(function (a, b) { return b.slice(NAME.length) - a.slice(NAME.length); });
  });
}
function saved(url) {
  return versions().then(function (l) {
    return l.reduce(function (p, n) { return p.then(function (hit) { return hit || caches.open(n).then(function (c) { return c.match(url); }); }); }, Promise.resolve());
  });
}

self.addEventListener('install', function (e) {
  e.waitUntil(fetch(INDEX, { cache: 'no-cache' }).then(keep).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  if (e.request.mode === 'navigate') {
    if (u.origin + u.pathname !== INDEX && u.href.split(/[?#]/)[0] !== self.registration.scope) return;
    var stop = new AbortController(), net = fetch(INDEX, { cache: 'no-cache', signal: stop.signal });
    var dead = setTimeout(function () { stop.abort(); }, 15000);   // 멈춘 요청이 다음에 열 때까지 막지 않게
    net.then(function () { clearTimeout(dead); }, function () { clearTimeout(dead); });
    e.waitUntil(net.then(function (r) { if (r.ok) return keep(r.clone()); }).catch(function () { }));
    e.respondWith(new Promise(function (ok, bad) {
      var fall = function (last) { saved(INDEX).then(function (c) { if (c) ok(c); else if (last) last(); }, bad); };
      var t = setTimeout(fall, WAIT);
      net.then(function (r) { clearTimeout(t); if (r.ok) ok(r); else fall(function () { ok(r); }); },
        function (x) { clearTimeout(t); fall(function () { bad(x); }); });
    }));
    return;
  }
  // 버전이 붙은 파일은 내용이 바뀌지 않으므로 저장본을 먼저, 나머지는 인터넷을 먼저 쓴다
  if (/[?&]v=\d+/.test(u.search)) e.respondWith(saved(u.href).then(function (c) { return c || fetch(e.request); }));
  else e.respondWith(fetch(e.request).catch(function (x) { return saved(u.href).then(function (c) { if (c) return c; throw x; }); }));
});
