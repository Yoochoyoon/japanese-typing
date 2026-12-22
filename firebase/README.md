# Firebase 설정 (구글 로그인 · 기기 동기화 · AI 중계)

이 폴더는 서버 쪽 코드입니다. 키는 여기에도 저장소에도 넣지 않습니다. 키는 Firebase 시크릿에만 들어갑니다.

## 1. 프로젝트 만들기 (콘솔, 직접)
1. https://console.firebase.google.com 에서 **프로젝트 추가** (이름 예: japanese-typing)
2. **프로젝트 설정 → 일반 → 내 앱 → 웹 앱 추가**(</> 아이콘) → 나온 설정 값 복사
   - `apiKey`, `authDomain`, `projectId`, `appId`
3. `app/cloud.js` 맨 위 `CFG`의 `YOUR_…` 값을 복사한 값으로 바꿉니다. (이 값들은 공개돼도 되는 설정 값입니다.)
4. **Authentication → 시작하기 → Google** 사용 설정, 지원 이메일 선택
5. **Firestore Database → 데이터베이스 만들기** → 위치 `asia-northeast3`(서울), 프로덕션 모드
6. 왼쪽 아래 **요금제 → Blaze(従量제)** 로 업그레이드 (카드 등록). 외부 AI 서버를 호출하려면 필요합니다. 친구 몇 명 사용량은 무료 한도 안이라 청구는 보통 0원입니다.

## 2. Firebase CLI 설치와 로그인 (한 번만)
```
npm install -g firebase-tools
firebase login
```
`firebase/.firebaserc`의 `YOUR_PROJECT_ID`를 실제 프로젝트 ID로 바꿉니다.

## 3. 키를 시크릿으로 넣기 (직접, 채팅에 붙이지 마세요)
```
cd firebase
firebase functions:secrets:set SCHOOL_KEY
firebase functions:secrets:set GEMINI_KEY
```
명령을 치면 입력 칸이 나오면 키를 붙여 넣고 Enter를 누릅니다.

## 4. 배포
```
cd firebase/functions
npm install
cd ..
firebase deploy --only functions,firestore:rules
```
배포가 끝나면 `ai` 함수의 URL이 나옵니다(예: `https://ai-xxxx-du.a.run.app`). 이 주소를 `app/cloud.js`의 `AI_URL`에 넣고 저장소에 푸시합니다.

## 5. 동작 확인
- 사이트 → 환경 설정 → **계정 · 기기 동기화** → 구글로 로그인
- 다른 기기에서도 같은 구글 계정으로 로그인하면 기록이 맞춰집니다.
- AI 버튼은 로그인 상태에서 서버를 거쳐 동작합니다. 학교 API를 먼저 쓰고, 떨어지면 Gemini로 넘어갑니다.

## 구조 요약
- `functions/index.js` — AI 중계. 구글 ID 토큰을 확인하고, 사용자별 하루 300번·전체 하루 2000번 제한, 학교 API → Gemini 순서.
- `firestore.rules` — 본인 데이터만 읽고 쓰기. 사용량 기록은 서버만 씀.
- `app/cloud.js` — 로그인, 저장 시 자동 업로드(3초 모음), 더 최근 기록 쪽으로 맞춤, AI 중계 호출.

## 알아 둘 점
- 기록 한 덩어리의 크기 한도는 Firestore 문서당 1MB입니다. 학습 기록이 아주 많아지면 나눠 저장하도록 바꿔야 합니다.
- 두 기기에서 동시에 바꾸면 더 최근에 저장된 쪽이 남습니다.
- 학교 API 키는 학교 구성원용입니다. 공개 배포 전에는 본인 유료 키로 바꿔야 합니다.
