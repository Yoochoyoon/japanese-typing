"""OpenJLPT 급수 낱말에서 후보를 뽑아 TSV로 낸다. 사용: python -I pick_words.py <n3.json> <out.tsv>
기준: 기초 낱말 제외, 표기가 같은 것 하나만, 한자 낱말 우선, 가나/가타카나만인 낱말은 뒤로."""
import json, re, sys
src, out = sys.argv[1], sys.argv[2]
d = json.load(open(src, encoding='utf-8'))
kanji = re.compile(r'[一-鿿々]')
seen, rows = set(), []
for e in d:
    w, r = e['word'], e['reading']
    if (w, r) in seen or not re.fullmatch(r'[぀-ヿー]+', r):
        continue
    seen.add((w, r))
    rows.append((0 if kanji.search(w) else 1, -len(e.get('examples') or []), w, r, '; '.join(e['meanings'][:3]), ','.join(e.get('pos') or [])))
rows.sort()
with open(out, 'w', encoding='utf-8') as f:
    for k, ex, w, r, m, pos in rows:
        f.write('\t'.join([w, r, m, pos, 'kanji' if k == 0 else 'kana', str(-ex)]) + '\n')
print(len(rows), 'candidates')
