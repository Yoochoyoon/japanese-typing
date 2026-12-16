"""문장·긴 글 내용 파일(JSON)을 levels.js의 해당 급 sentences·longs 배열에 넣는다.
사용: python -I put_content.py <levels.js> <급> <content.json> [done]
content.json: {"sentences": [[표기, 읽기, "뜻1|뜻2", "表記/よみ/뜻;…"], …],
               "longs": [{"title":…, "kind":…, "ruby": ["{漢字|よみ}…", …]}, …]}
긴 글의 paras는 ruby에서 읽기를 걷어 내서 만든다."""
import json, re, sys
path, lv, src = sys.argv[1:4]
done = len(sys.argv) > 4 and sys.argv[4] == 'done'
c = json.load(open(src, encoding='utf-8'))
plain = lambda x: re.sub(r'\{([^|}]+)\|[^}]+\}', r'\1', x)
sents = [{'id': '%s-%02d' % (lv, i + 1), 't': t, 'r': r, 'm': m.split('|'), 'words': w}
         for i, (t, r, m, w) in enumerate(c.get('sentences', []))]
longs = [{'id': '%s-L%d' % (lv, i + 1), 'title': x['title'], 'kind': x['kind'],
          'paras': [plain(p) for p in x['ruby']], 'ruby': x['ruby']} for i, x in enumerate(c.get('longs', []))]
s = open(path, encoding='utf-8').read()
def arr(xs):
    return '[\n' + ',\n'.join('    ' + json.dumps(x, ensure_ascii=False) for x in xs) + '\n  ]' if xs else '[]'
pat = re.compile(r'(  %s: \{ done: )(\w+)(, words: \[.*?\n?  ?\], sentences: )\[.*?\](, longs: )\[.*?\]( \})' % lv, re.S)
m = pat.search(s); assert m, lv + ' 블록을 못 찾음'
s = s[:m.start()] + m.group(1) + ('true' if done else 'false') + m.group(3) + arr(sents) + m.group(4) + arr(longs) + m.group(5) + s[m.end():]
open(path, 'w', encoding='utf-8', newline='\n').write(s)
print(lv, len(sents), 'sentences', len(longs), 'longs', 'done' if done else '')
