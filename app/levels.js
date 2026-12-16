/* JLPT 급수별 기본 내용 (N3 · N2 · N1)
 * 낱말: Contains data from OpenJLPT (https://github.com/evanclan/OpenJLPT) (CC BY-SA 4.0), which uses JMdict and KANJIDIC2 (EDRDG), Jonathan Waller's JLPT lists, and Tatoeba.
 *       표기·읽기·급수는 위 자료에서 가져왔고, 한국어 뜻은 이 프로젝트에서 새로 붙였어요.
 * 문장·긴 글: 이 프로젝트에서 새로 쓴 글이에요. 실제 JLPT 시험 지문이 아니에요.
 * 이 파일은 CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/) 으로 배포해요.
 */
window.JP_LEVELS = {
  order: ['N3', 'N2', 'N1'],
  N3: { done: false, words: [], sentences: [], longs: [] },
  N2: { done: false, words: [], sentences: [], longs: [] },
  N1: { done: false, words: [], sentences: [], longs: [] }
};
