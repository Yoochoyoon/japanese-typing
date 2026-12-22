"""index.html + style.css + genko.css + kana.js + data.js + levels.js + merge.js + cloud.js + app.js 를 한 파일(dist/typing.html)로 묶는다.

사용: python build.py   (app 폴더에서)
"""
import os
import re
import time

HERE = os.path.dirname(os.path.abspath(__file__))


def read(name):
    with open(os.path.join(HERE, name), encoding='utf-8') as f:
        return f.read()


def bump_versions():
    # GitHub Pages·휴대폰 브라우저가 예전 js를 캐시로 쓰지 않도록, 빌드마다 바뀌는 버전을 파일 주소 뒤에 붙인다.
    v = str(int(time.time()))
    html = read('index.html')
    html = re.sub(r'<script src="([a-z]+\.js)(\?v=\d+)?"></script>', lambda m: '<script src="%s?v=%s"></script>' % (m.group(1), v), html)
    html = re.sub(r'href="([a-z]+\.css)(\?v=\d+)?"', lambda m: 'href="%s?v=%s"' % (m.group(1), v), html)
    with open(os.path.join(HERE, 'index.html'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(html)


def main():
    bump_versions()
    css = read('style.css') + '\n' + read('genko.css')
    body = re.search(r'<body>(.*)</body>', read('index.html'), re.S).group(1)
    body = re.sub(r'<script src="[^"]+"></script>\s*', '', body).strip()
    for name in ('app.js', 'data.js', 'kana.js', 'levels.js', 'merge.js', 'cloud.js'):
        assert '</script>' not in read(name), name + ' 안에 </script> 가 있으면 묶을 수 없어요'
    scripts = ''.join('<script>\n%s\n</script>\n' % read(n) for n in ('kana.js', 'data.js', 'levels.js', 'merge.js', 'cloud.js', 'app.js'))
    meta = ('<meta name="claude:search" content="일본어 타자연습: 한컴타자연습 2007 스타일의 일본어 학습용 타자 연습. '
            '자리·낱말·짧은 글·긴 글 연습, 한자 채점, 뜻 입력, 오답 복습, 간격 반복, 단어장, 놀이.">')
    old = os.path.join(HERE, 'dist', 'typing.html')
    if os.path.exists(old):
        m = re.search(r'<meta name="claude:search"[^>]*>', open(old, encoding='utf-8').read())
        if m:
            meta = m.group(0)
    doc = ('<!DOCTYPE html>\n<html lang="ko">\n<head>\n<meta charset="utf-8">\n'
           '<meta name="viewport" content="width=device-width,initial-scale=1">\n'
           '<title>일본어 타자연습</title>\n' + meta + '\n<style>\n' + css + '\n</style>\n</head>\n<body>\n'
           + body + '\n' + scripts + '</body>\n</html>\n')
    os.makedirs(os.path.join(HERE, 'dist'), exist_ok=True)
    with open(old, 'w', encoding='utf-8', newline='\n') as f:
        f.write(doc)
    print('dist/typing.html', len(doc), 'bytes')


if __name__ == '__main__':
    main()
