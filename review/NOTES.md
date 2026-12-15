# 시안 검토 기록

- Artifact URL: https://claude.ai/artifact/QN8ce28rRVvnw9dyEnwZ6G (다음 라운드도 이 주소로 재발행)
- 데이터: review/data.json → `python ~/.claude/skills/mockup-review/scripts/build_page.py review/data.json --out review/dist`
- 저장 내용 사본: review/feedback/round_NN.json (덮어쓰지 않기)

## 라운드 1 (2026-12-01)
- 항목 10개, 시안 50개 게시. 아직 저장 없음.

## 라운드 1 저장 (feedback/round_01.json)
- 고른 것: layout 2, flow 1, typo-feedback 1, meaning-grading 4, wrong-loop 4, wrongdb 1, review-mode 1, stats 1(+코멘트: 일별 그래프·연속학습일 추가), sentence-input 2(+코멘트: 화면 직접입력 추가). target-lang 미선택.
- 라운드 2 변경: stats·sentence-input에 합친 안 6번 추가(rev 1), target-lang에 ask 추가.

## 라운드 2 저장 (feedback/round_02.json)
- 언어: 일본어. stats·sentence-input은 채팅에서 6번(합친 안) 확정 (페이지에는 다시 체크되지 않음).
- 일본어 세부(채팅 답): 로마자→가나 입력, 후리가나 기본 표시+끄기.
- 최종 점검 결과: review/final-choices.md
