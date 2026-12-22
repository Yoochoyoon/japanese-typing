// AI 중계 함수. 사용자는 구글 로그인 ID 토큰을 보내고, 서버가 학교 API → Gemini 순서로 요청한다.
// 키는 Firebase 시크릿(SCHOOL_KEY, GEMINI_KEY)에만 있고 코드·저장소·사용자 화면에는 없다.
const { onRequest } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const admin = require('firebase-admin');

admin.initializeApp();
const db = admin.firestore();
const SCHOOL_KEY = defineSecret('SCHOOL_KEY');
const GEMINI_KEY = defineSecret('GEMINI_KEY');

const ALLOWED_ORIGINS = [
  'https://yoochoyoon.github.io',
  'http://127.0.0.1:8765',
  'http://localhost:8765',
];
const USER_DAILY = 300;      // 사용자 한 명의 하루 최대 호출 수
const GLOBAL_DAILY = 2000;   // 전체 하루 최대 호출 수 (비용 상한 안전장치)
const SCHOOL_URL = 'https://factchat-cloud.mindlogic.ai/v1/gateway/claude/v1/messages/';
const SCHOOL_MODEL = 'claude-haiku-5-5';
const GEMINI_MODEL = 'gemini-flash-lite-latest';
const MAX_PROMPT = 20000;

function dayKey() {
  // 한국 시간 기준 날짜
  return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

// 사용량을 원자적으로 올리고, 한도를 넘으면 false
async function takeQuota(uid) {
  const day = dayKey();
  const userRef = db.collection('usage').doc(uid + '_' + day);
  const globalRef = db.collection('usage').doc('_global_' + day);
  return db.runTransaction(async (t) => {
    const u = await t.get(userRef), g = await t.get(globalRef);
    const un = (u.exists ? u.data().n : 0), gn = (g.exists ? g.data().n : 0);
    if (un >= USER_DAILY) return { ok: false, reason: 'user' };
    if (gn >= GLOBAL_DAILY) return { ok: false, reason: 'global' };
    t.set(userRef, { n: un + 1, uid, day }, { merge: true });
    t.set(globalRef, { n: gn + 1, day }, { merge: true });
    return { ok: true };
  });
}

async function askSchool(prompt, json) {
  const r = await fetch(SCHOOL_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': SCHOOL_KEY.value(), 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: SCHOOL_MODEL, max_tokens: 16000, output_config: { effort: 'low' },
      messages: [{ role: 'user', content: json ? prompt + '\n\n답은 JSON 하나만 출력하라. 코드 블록(```)이나 설명 문장을 붙이지 마라.' : prompt }],
    }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw { status: r.status, message: (d.detail && d.detail.message) || (d.error && d.error.message) || String(r.status) };
  if (d.stop_reason === 'refusal') throw { status: 422, message: 'refusal' };
  return (d.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
}

async function askGemini(prompt, json) {
  const cfg = { maxOutputTokens: 8192 };
  if (json) cfg.responseMimeType = 'application/json';
  const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + GEMINI_MODEL + ':generateContent', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': GEMINI_KEY.value() },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: cfg }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw { status: r.status, message: (d.error && d.error.message) || String(r.status) };
  const c = (d.candidates || [])[0];
  if (!c || !c.content) throw { status: 422, message: 'empty' };
  return (c.content.parts || []).map((x) => x.text || '').join('');
}

// 학교 API가 크레딧 부족·한도 초과·오류면 다음으로 넘어간다
function shouldFallback(e) {
  const m = String((e && e.message) || '');
  return !e || e.status === 402 || e.status === 429 || e.status >= 500 || /credit|크레딧|quota|insufficient|exhaust/i.test(m);
}

exports.ai = onRequest(
  { secrets: [SCHOOL_KEY, GEMINI_KEY], region: 'asia-northeast3', cors: false, maxInstances: 3, timeoutSeconds: 120 },
  async (req, res) => {
    const origin = req.get('origin') || '';
    if (ALLOWED_ORIGINS.includes(origin)) {
      res.set('Access-Control-Allow-Origin', origin);
      res.set('Access-Control-Allow-Headers', 'content-type, authorization');
      res.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
      res.set('Vary', 'Origin');
    }
    if (req.method === 'OPTIONS') return res.status(204).send('');
    if (req.method !== 'POST') return res.status(405).json({ error: '허용되지 않은 요청이에요.' });
    if (!ALLOWED_ORIGINS.includes(origin)) return res.status(403).json({ error: '이 사이트에서만 쓸 수 있어요.' });

    const m = /^Bearer (.+)$/.exec(req.get('authorization') || '');
    if (!m) return res.status(401).json({ error: '로그인이 필요해요.' });
    let uid;
    try { uid = (await admin.auth().verifyIdToken(m[1])).uid; } catch (e) { return res.status(401).json({ error: '로그인이 만료됐어요. 다시 로그인해 주세요.' }); }

    const prompt = String((req.body && req.body.prompt) || '');
    const json = !!(req.body && req.body.json);
    if (!prompt || prompt.length > MAX_PROMPT) return res.status(400).json({ error: '요청이 올바르지 않아요.' });

    const q = await takeQuota(uid);
    if (!q.ok) {
      const msg = q.reason === 'user' ? '오늘 AI 사용량(' + USER_DAILY + '번)을 다 썼어요. 내일 다시 쓸 수 있어요.'
        : '오늘 전체 AI 사용량이 찼어요. 내일 다시 시도해 주세요.';
      return res.status(429).json({ error: msg, code: 'rate_limited' });
    }

    try {
      const text = await askSchool(prompt, json);
      return res.json({ text, via: 'school' });
    } catch (e) {
      if (!shouldFallback(e)) {
        console.error('school error', e && e.status, e && e.message);
        return res.status(502).json({ error: 'AI 호출에 실패했어요. 잠시 뒤에 다시 시도해 주세요.' });
      }
      try {
        const text = await askGemini(prompt, json);
        return res.json({ text, via: 'gemini' });
      } catch (e2) {
        console.error('gemini error', e2 && e2.status, e2 && e2.message);
        return res.status(503).json({ error: '오늘은 연결된 AI의 크레딧·한도를 모두 썼어요. 내일 다시 쓸 수 있어요.' });
      }
    }
  }
);
