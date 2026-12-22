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
  var ready = null, auth = null, db = null, me = null, timer = null, listeners = [];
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
  function localRaw() { try { return localStorage.getItem(DATA_KEY); } catch (e) { return null; } }
  function localObj() { try { return JSON.parse(localRaw() || 'null'); } catch (e) { return null; } }

  function init() {
    if (ready) return ready;
    if (!configured()) { markReady(); return (ready = Promise.resolve(false)); }
    ready = SDK.reduce(function (p, s) { return p.then(function () { return loadScript(s); }); }, Promise.resolve()).then(function () {
      firebase.initializeApp(CFG);
      auth = firebase.auth(); db = firebase.firestore();
      auth.onAuthStateChanged(function (u) {
        me = u; markReady(); notify();
        if (u) pull();   // 로그인돼 있으면 최신 데이터를 맞춘다
      });
      return true;
    }).catch(function () { markReady(); return false; });
    return ready;
  }
  function docRef() { return db.collection('users').doc(me.uid).collection('state').doc('main'); }

  // 원격과 기기 중 더 최근 쪽을 남긴다. 원격이 더 새것이면 이 기기 데이터를 바꾸고 새로고침한다.
  function pull() {
    if (!me) return Promise.resolve();
    return docRef().get().then(function (snap) {
      var local = localObj(), lt = (local && local.updatedAt) || 0;
      if (!snap.exists) return push();
      var rt = snap.data().updatedAt || 0;
      var remoteRaw = snap.data().json;
      // 내용이 같으면 아무것도 하지 않는다. 같은 원격 기록으로는 한 번만 다시 불러온다(반복 방지).
      if (rt > lt && remoteRaw !== localRaw()) {
        var done = false; try { done = sessionStorage.getItem('jp-pulled') === String(rt); } catch (e) { }
        if (done) return;
        try { sessionStorage.setItem('jp-pulled', String(rt)); } catch (e) { }
        localStorage.setItem(DATA_KEY, remoteRaw); location.reload();
      }
      else if (lt > rt) return push();
    }).catch(function () { /* 오프라인이면 다음 기회에 다시 맞춘다 */ });
  }
  function push() {
    var raw = localRaw(), o = localObj();
    if (!me || !raw || !o) return Promise.resolve();
    return docRef().set({ json: raw, updatedAt: o.updatedAt || Date.now() }).catch(function () { });
  }
  // 저장할 때마다 호출. 잦은 저장은 3초 모아서 한 번만 올린다.
  function saved() {
    if (!me) return;
    clearTimeout(timer); timer = setTimeout(push, 3000);
  }

  function signIn() {
    return init().then(function (ok) {
      if (!ok) throw { message: '구글 로그인 설정이 아직 없어요.' };
      return auth.signInWithPopup(new firebase.auth.GoogleAuthProvider());
    });
  }
  function signOut() { return init().then(function () { return auth && auth.signOut(); }); }

  // 서버 중계 AI. 학교 API → Gemini 순서는 서버가 정한다.
  function ai(prompt, json) {
    if (!me) return Promise.reject({ message: '구글 로그인이 필요해요.' });
    if (AI_URL.indexOf('YOUR_') === 0) return Promise.reject({ message: 'AI 서버 주소가 아직 설정되지 않았어요.' });
    return me.getIdToken().then(function (t) {
      return fetch(AI_URL, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + t },
        body: JSON.stringify({ prompt: prompt, json: !!json }) });
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) throw { message: d.error || 'AI 호출에 실패했어요.', code: r.status === 429 ? 'rate_limited' : undefined };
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
    onChange: function (f) { listeners.push(f); },
    // 첫 로그인 상태 확인이 끝나면 풀린다. 설정이 없으면 바로 풀린다(값은 로그인 여부).
    whenReady: function () { init(); return readyP; },
    saved: saved,
    ai: ai
  };
})(typeof window !== 'undefined' ? window : this);
