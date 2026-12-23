"""홈 화면 아이콘(app/icons/*.png)을 만든다. 사용: python tools/make_icon.py  (app 폴더에서, Windows의 유민초 글꼴 사용)"""
import os
from PIL import Image, ImageDraw, ImageFont

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'icons')
S = 1024


def draw(cell):
    """원고지 칸 위에 빨간 테두리 칸 하나와 あ. cell = 가운데 칸의 크기"""
    im = Image.new('RGB', (S, S), '#fffdf6')
    d = ImageDraw.Draw(im)
    a, b = (S - cell) // 2, (S + cell) // 2
    for i in range(-3, 5):
        p = a + i * cell
        d.line([(p, 0), (p, S)], fill='#8cbf96', width=10)
        d.line([(0, p), (S, p)], fill='#8cbf96', width=10)
    d.rectangle([a, a, b, b], fill='#fffef9', outline='#c0392b', width=26)
    f = ImageFont.truetype('C:/Windows/Fonts/yumindb.ttf', int(cell * .8))
    d.text((S // 2, S // 2), 'あ', font=f, fill='#1f2d4a', anchor='mm', stroke_width=6, stroke_fill='#1f2d4a')
    return im


def main():
    os.makedirs(OUT, exist_ok=True)
    big, safe = draw(720), draw(560)     # safe: 안드로이드가 둥글게 잘라도 글자가 남는 크기
    for im, size, name in ((big, 180, 'icon-180.png'), (big, 192, 'icon-192.png'), (big, 512, 'icon-512.png'), (safe, 512, 'icon-mask-512.png'), (big, 32, 'icon-32.png')):
        im.resize((size, size), Image.LANCZOS).save(os.path.join(OUT, name), optimize=True)


if __name__ == '__main__':
    main()
