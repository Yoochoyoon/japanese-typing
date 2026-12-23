/* 구글 로그인 + 기기 간 데이터 동기화 + 서버 중계 AI.
   CFG는 Firebase 웹 앱 설정 값(공개돼도 되는 식별자)이다. AI_URL은 함수 배포 후 채운다.
   AI_URL이 아직 YOUR_ 이면 로그인만 되고 AI 중계는 '서버 주소 미설정' 안내를 띄운다. */
(function (root) {
  var CFG = {
    apiKey: "AIzaSyBrPv_9bgyZwAiIPdffV0irdU_oQvp8qeM",
    authDomain: "japanese-typing-practice.firebaseapp.com",
    projectId: "japanese-typing-practice",
    storageBucket: "japanese-typing-practice.firebasestorage.app",
    messagingSenderId: "960140242400",
    appId: "1:960140242400:web:b189ec3affb43e77670f85"
  };
  var AI_URL = 'https://ai-6eiknndfla-du.a.run.app';
  var DATA_KEY = 'jp-typing-v1';
  var SDK = [
    'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js',
    'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js',
    'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js'
  ];
  var BASE_KEY = 'jp-typing-base';     // {uid, json}: 이 기기가 마지막으로 계정과 맞춘 사본
  var HOLD_KEY = 'jp-typing-hold-';    // 다른 계정이 로그인했을 때 앞 계정의 기록을 치워 두는 곳(+uid)
  var FORMAT = 2;                      // 합치기를 하는 버전이 올린 문서 표시. 없으면 예전 버전이 통째로 덮어쓴 것이다
  var ready = null, auth = null, db = null, me = null, timer = null, listeners = [], failed = false;
  var hooks = { apply: function () { }, signedIn: function () { }, signedOut: function () { } };
  var running = null, again = false, stuck = false;   // stuck: 마지막으로 맞추기에 실패했다
  var readyP, readyResolve;
  readyP = new Promise(function (r) { readyResolve = r; });
  function markReady() { if (readyResolve) { readyResolve(!!me); readyResolve = null; } }

  function configured() { return CFG.apiKey.indexOf('YOUR_') !== 0; }
  function loadScript(src) {
    return new Promise(function (ok, bad) {
      var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { bad(new Error(src)); };
      document.head.appendChild(s);
    });
  }
  function notify() { listeners.forEach(function (f) { try { f(me); } catch (e) { } }); }
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function del(k) { try { localStorage.removeItem(k); } catch (e) { } }
  function parse(raw) { try { return JSON.parse(raw || 'null'); } catch (e) { return null; } }
  function baseInfo() { var b = parse(get(BASE_KEY)); return b && b.uid ? b : null; }
  function setBase(uid, json) { try { localStorage.setItem(BASE_KEY, JSON.stringify({ uid: uid, json: json })); } catch (e) { del(BASE_KEY); } }   // 못 쓰면 지운다: 다음엔 지우는 것 없이 더하기만 한다

  function init() {
    if (ready) return ready;
    if (!configured()) { markReady(); return (ready = Promise.resolve(false)); }
    failed = false;
    ready = SDK.reduce(function (p, s) { return p.then(function () { return loadScript(s); }); }, Promise.resolve()).then(function () {
      if (!firebase.apps.length) firebase.initializeApp(CFG);
      if (hooks.status) hooks.status();
      auth = firebase.auth(); db = firebase.firestore();
      auth.onAuthStateChanged(function (u) {
        var was = me; me = u;
        if (u && (!was || was.uid !== u.uid)) { enter(u.uid); sync(); }
        if (!u && was) hooks.signedOut();
        markReady(); notify();
      });
      return true;
    }).catch(function () { failed = true; ready = null; markReady(); if (hooks.status) hooks.status(); return false; });   // 인터넷이 돌아오면 다시 시도한다
    return ready;
  }
  function docRef() { return db.collection('users').doc(me.uid).collection('state').doc('main'); }

  // 로그인 직후: 이 기기에 다른 계정의 사본이 있으면 섞이지 않게 치워 두고, 치워 둔 내 기록이 있으면 되돌린다
  function enter(uid) {
    var b = baseInfo(), raw = get(DATA_KEY), changed = false;
    if (b && b.uid !== uid) {
      if (raw) try { localStorage.setItem(HOLD_KEY + b.uid, raw); } catch (e) { }
      del(DATA_KEY); del(BASE_KEY); changed = true;
    }
    var held = parse(get(HOLD_KEY + uid));
    if (held) {
      try { localStorage.setItem(DATA_KEY, JSON.stringify(Merge.merge(held, parse(get(DATA_KEY)), null))); del(HOLD_KEY + uid); changed = true; } catch (e) { }
    }
    if (changed) hooks.apply(parse(get(DATA_KEY)));
    hooks.signedIn();   // 게스트로 연습한 기록이 있으면 이때 이 기기의 기록에 더해진다
  }

  // 원격과 이 기기의 기록을 합쳐 양쪽에 둔다. 성공하면 true, 실패(오프라인 등)하면 false.
  function sync() {
    if (!me) return Promise.resolve(false);
    if (running) { again = true; return running; }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return Promise.resolve(false);   // 연결되면 online에서 맞춘다
    clearTimeout(timer);
    var uid = me.uid, ref = docRef(), startRaw = get(DATA_KEY), local = parse(startRaw), b = baseInfo();
    var base = b && b.uid === uid ? parse(b.json) : null;
    running = db.runTransaction(function (tx) {
      return tx.get(ref).then(function (snap) {
        var d = snap.exists ? snap.data() : null, remote = null;
        if (d && d.json) { remote = JSON.parse(d.json); }   // 읽을 수 없으면 오류로 끝내고 덮어쓰지 않는다
        var out = Merge.merge(local, remote, d && d.v === FORMAT ? base : null);
        if (!out || (remote && d.v === FORMAT && Merge.same(out, remote))) return out && remote;
        if (remote) out.updatedAt = Date.now();
        tx.set(ref, { json: JSON.stringify(out), updatedAt: out.updatedAt || Date.now(), v: FORMAT });
        return out;
      });
    }).then(function (out) {
      if (!out) return true;                       // 양쪽 다 비어 있다
      if (!me || me.uid !== uid) return false;
      var nowRaw = get(DATA_KEY), fin = out;
      if (nowRaw !== startRaw) fin = Merge.merge(parse(nowRaw), out, local);   // 맞추는 동안 새로 친 기록
      var finRaw = JSON.stringify(fin);
      localStorage.setItem(DATA_KEY, finRaw); setBase(uid, JSON.stringify(out));
      if (!Merge.same(fin, parse(nowRaw))) hooks.apply(fin);
      if (fin !== out && !Merge.same(fin, out)) again = true;
      return true;
    }).catch(function () { return false; }).then(function (ok) {
      running = null;
      if (stuck === ok) { stuck = !ok; if (hooks.status) hooks.status(); }
      if (again) { again = false; saved(); }
      else if (!ok && me) { clearTimeout(timer); timer = setTimeout(sync, 30000); }   // 잠시 뒤 스스로 다시 해 본다
      return ok;
    });
    return running;
  }
  // 저장할 때마다 호출. 잦은 저장은 3초 모아서 한 번만 맞춘다.
  function saved() {
    if (!me) return;
    clearTimeout(timer); timer = setTimeout(sync, 3000);
  }
  // 화면으로 돌아올 때(다른 기기에서 연습했을 수 있다)와 떠날 때 맞춘다
  document.addEventListener('visibilitychange', function () { sync(); });
  root.addEventListener('online', function () { if (failed) init(); else sync(); });

  function signIn() {
    return init().then(function (ok) {
      if (!ok) throw { message: configured() ? '연결하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.' : '구글 로그인 설정이 아직 없어요.' };
      return auth.signInWithPopup(new firebase.auth.GoogleAuthProvider());
    });
  }
  // 로그아웃: 계정에 올라간 것을 확인한 뒤에만 기기 사본을 지운다. 못 올렸으면 로그아웃하지 않는다.
  function signOut() {
    if (!me) return Promise.resolve();
    var late = new Promise(function (r) { setTimeout(function () { r(false); }, 15000); });
    var flush = function () { return Promise.race([sync(), late]); };
    return (running ? flush().then(flush) : flush()).then(function (ok) {
      var b = baseInfo(), raw = get(DATA_KEY);
      if (!ok || (raw && !(b && me && b.uid === me.uid && Merge.same(parse(raw), parse(b.json))))) throw { message: '기록을 계정에 올리지 못해서 로그아웃하지 않았어요. 인터넷을 확인하고 다시 눌러 주세요.' };
      return auth.signOut().then(function () { clearTimeout(timer); del(DATA_KEY); del(BASE_KEY); });
    });
  }

  // 서버 중계 AI. 학교 API → Gemini 순서는 서버가 정한다.
  function ai(prompt, json) {
    if (!me) return Promise.reject({ message: '구글 로그인이 필요해요.' });
    if (AI_URL.indexOf('YOUR_') === 0) return Promise.reject({ message: 'AI 서버 주소가 아직 설정되지 않았어요.' });
    return me.getIdToken().then(function (t) {
      return fetch(AI_URL, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + t },
        body: JSON.stringify({ prompt: prompt, json: !!json }) });
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) throw { message: d.error || 'AI 호출에 실패했어요.' };   // 하루 한도 같은 안내는 서버가 보낸 문구를 그대로 보여 준다
        return d.text;
      });
    }, function () { throw { message: '인터넷 연결을 확인해 주세요.' }; });
  }

  root.Cloud = {
    configured: configured,
    init: init,
    signIn: signIn,
    signOut: signOut,
    signedIn: function () { return !!me; },
    email: function () { return me ? (me.email || me.displayName || '') : ''; },
    bind: function (h) { hooks = h; },
    linked: function () { return !!baseInfo(); },   // 이 기기에 계정 기록의 사본이 있는가
    failed: function () { return failed; },
    sync: sync,
    stuck: function () { return me ? stuck : failed && !!baseInfo(); },   // 계정에 못 올린 기록이 있을 수 있다
    retry: function () { return failed ? init() : sync(); },
    onChange: function (f) { listeners.push(f); },
    // 첫 로그인 상태 확인이 끝나면 풀린다. 설정이 없으면 바로 풀린다(값은 로그인 여부).
    whenReady: function () { init(); return readyP; },
    saved: saved,
    ai: ai
  };
})(typeof window !== 'undefined' ? window : this);
