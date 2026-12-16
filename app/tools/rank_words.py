"""OpenJLPT 후보 TSV에 JMdict 빈도 점수를 붙여 고른다.
사용: python -I rank_words.py <JMdict_e.gz> <openjlpt nX.json> <data.js> <out.tsv> [제외할 tsv...]
점수: nf01~nf48(신문 빈도 순위, 작을수록 흔함) → 1~48, news1/ichi1/spec1 → 50, news2/ichi2/spec2 → 60, 없으면 99."""
import gzip, json, re, sys
import xml.etree.ElementTree as ET
jm, src, datajs, out = sys.argv[1:5]
excl = set()
for f in sys.argv[5:]:
    for line in open(f, encoding='utf-8'):
        p = line.rstrip('\n').split('\t'); excl.add((p[0], p[1]))
for m in re.finditer(r"\{ *w: *'([^']+)', *r: *'([^']*)'", open(datajs, encoding='utf-8').read()):
    excl.add((m.group(1), m.group(2)))
def score(pris):
    best = 99
    for p in pris:
        if p.startswith('nf'): best = min(best, int(p[2:]))
        elif p in ('news1', 'ichi1', 'spec1'): best = min(best, 50)
        elif p in ('news2', 'ichi2', 'spec2', 'gai1'): best = min(best, 60)
    return best
rank = {}
for ev, el in ET.iterparse(gzip.open(jm)):
    if el.tag != 'entry': continue
    seq = int(el.findtext('ent_seq'))
    forms = {}
    for k in el.findall('k_ele'):
        forms[k.findtext('keb')] = score([p.text for p in k.findall('ke_pri')])
    for r in el.findall('r_ele'):
        forms.setdefault(r.findtext('reb'), score([p.text for p in r.findall('re_pri')]))
    rank[seq] = forms
    el.clear()
kanji = re.compile(r'[\u4e00-\u9fff々]')
d = json.load(open(src, encoding='utf-8'))
rows, seen = [], set()
for e in d:
    w, r = e['word'], e['reading']
    if (w, r) in seen or (w, r) in excl or not re.fullmatch(r'[\u3040-\u30ffー]+', r): continue
    seen.add((w, r))
    f = rank.get(e.get('jmdict_id'), {})
    sc = f.get(w, min(f.values()) if f else 99)
    rows.append((sc, 0 if kanji.search(w) else 1, w, r, '; '.join(e['meanings'][:3]), ','.join(e.get('pos') or [])))
rows.sort(key=lambda x: (x[0], x[1]))
with open(out, 'w', encoding='utf-8') as fo:
    for sc, k, w, r, m, pos in rows:
        fo.write('\t'.join([w, r, m, pos, 'kanji' if k == 0 else 'kana', str(sc)]) + '\n')
print(len(rows), 'ranked;', sum(1 for x in rows if x[0] <= 50), 'common')
