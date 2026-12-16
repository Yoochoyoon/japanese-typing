"""고른 낱말 TSV와 한국어 뜻 파일을 합쳐 levels.js의 해당 급 words 배열을 바꾼다.
사용: python -I put_words.py <levels.js> <급> <sel.tsv> <뜻 파일...>
뜻 파일: '번호<TAB>뜻1,뜻2' (번호는 sel.tsv의 줄 번호, 0부터). 뜻이 '-'면 뺀다.
sel.tsv 뒤쪽에 덧붙인 줄(500 이후)은 '표기<TAB>읽기<TAB>…' 이고 뜻 파일에 번호로 이어서 적는다."""
import json, re, sys
path, lv, sel = sys.argv[1:4]
rows = [l.rstrip('\n').split('\t') for l in open(sel, encoding='utf-8') if l.strip()]
ko = {}
for f in sys.argv[4:]:
    for l in open(f, encoding='utf-8'):
        if l.strip():
            i, m = l.rstrip('\n').split('\t'); ko[int(i)] = m
words = []
for i, r in enumerate(rows):
    m = ko.get(i)
    if m is None: sys.exit('뜻 없음: %d %s' % (i, r[0]))
    if m == '-': continue
    words.append({'w': r[0], 'r': r[1], 'm': '|'.join(x.strip() for x in m.split(','))})
s = open(path, encoding='utf-8').read()
body = ',\n'.join('    ' + json.dumps(w, ensure_ascii=False) for w in words)
pat = re.compile(r'(  %s: \{ done: \w+, words: )\[.*?\](, sentences:)' % lv, re.S)
assert pat.search(s), lv + ' 블록을 못 찾음'
s = pat.sub(lambda m: m.group(1) + '[\n' + body + '\n  ]' + m.group(2), s, count=1)
open(path, 'w', encoding='utf-8', newline='\n').write(s)
print(lv, len(words), 'words')
