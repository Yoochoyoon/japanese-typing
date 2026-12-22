/* 구글 로그인 + 기기 간 데이터 동기화 + 서버 중계 AI.
   CFG와 AI_URL은 Firebase 콘솔에서 받은 값을 넣는다(키가 아니라 공개돼도 되는 설정 값).
   값이 아직 YOUR_ 로 남아 있으면 이 기능은 꺼진 상태로 두고, 앱의 다른 기능은 그대로 동작한다. */
(function (root) {
  var CFG = {
    apiKey: 'YOUR_API_KEY',
    authDomain: 'YOUR_PROJECT_ID.firebaseapp.com',
    projectId: 'YOUR_PROJECT_ID',
    appId: 'YOUR_APP_ID'
  };
  var AI_URL = 'https://YOUR_AI_FUNCTION_URL';
  var DATA_KEY = 'jp-typing-v1';
  var SDK = [
    'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js',
    'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js',
    'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js'
  ];
  var ready = null, auth = null, db = null, me = null, timer = null, listeners = [];

  function configured() { return CFG.apiKey.indexOf('YOUR_') !== 0 && AI_URL.indexOf('YOUR_') < 0; }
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
    if (!configured()) return (ready = Promise.resolve(false));
    ready = SDK.reduce(function (p, s) { return p.then(function () { return loadScript(s); }); }, Promise.resolve()).then(function () {
      firebase.initializeApp(CFG);
      auth = firebase.auth(); db = firebase.firestore();
      auth.onAuthStateChanged(function (u) {
        me = u; notify();
        if (u) pull();   // 로그인돼 있으면 최신 데이터를 맞춘다
      });
      return true;
    }).catch(function () { return false; });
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
      if (rt > lt) { localStorage.setItem(DATA_KEY, snap.data().json); location.reload(); }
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
    saved: saved,
    ai: ai
  };
})(typeof window !== 'undefined' ? window : this);
