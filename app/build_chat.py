"""채팅 놀이 테스트판을 한 파일(dist/chat-test.html)로 묶는다. 비공개 아티팩트에서만 쓴다.

사용: python app/build_chat.py
"""
import os

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPTS = ('kana.js', 'chatstory.js', 'chatrules.js', 'chattest.js', 'chatyua.js', 'chatgrill.js', 'chatgame.js')

# 아티팩트의 AI(보는 사람의 Claude)를 게임의 ask 함수로 이어 준다
BOOT = """{
  const KEY = 'jp-chat-test';
  let sample = null;
  const getSample = () => sample || (sample = window.claude ? window.claude.use('sample') : Promise.resolve(null));
  if (window.claude) getSample();
  ChatGame.mount(document.getElementById('app'), {
    test: true,
    async ask(prompt, signal) {
      const s = await getSample();
      if (!s) throw { code: 'no_ai' };
      const r = await s(prompt, { model: 'claude-haiku-5-5', modelTier: 'quick', effort: 'low', cache: false, signal });
      document.getElementById('ai').textContent = '판정 AI: ' + (r.modelApplied || r.modelTierApplied + ' 등급(하이쿠 지정 안 됨)');
      return r.text;
    },
    load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } },
    save(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }
  });
}"""


def read(name):
    with open(os.path.join(HERE, name), encoding='utf-8') as f:
        return f.read()


def main():
    js = ''
    for n in SCRIPTS:
        assert '</script>' not in read(n), n
        js += '<script>\n%s</script>\n' % read(n)
    doc = ('<!DOCTYPE html>\n<html lang="ko">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n'
           '<title>채팅 게임</title>\n'
           '<meta name="claude:search" content="일본어로 직접 답장을 치는 채팅 게임. 시오리와는 답장을 지어 쓰며 가까워지고, 유아의 추궁은 답장을 골라 빨리 쳐서 버틴다. '
           '시오리 쪽은 AI가 분위기, 말투, 오타를 판정한다. 원고지 느낌의 화면.">\n<style>\nhtml, body { margin: 0; }\n#ai { position: fixed; right: 8px; top: 8px; z-index: 3; font: 13px/1.4 system-ui, sans-serif; color: #fff; background: rgba(20, 40, 35, .8); padding: 2px 8px; }\n#ai:empty, .cg.kbd ~ #ai, .cg[data-who=grill] ~ #ai, .cg[data-view=cast] ~ #ai { display: none; }\n@media (min-width: 720px) { #ai { right: auto; left: 100px; top: 24px; } }\n'
           + read('chat.css') + '</style>\n</head>\n<body>\n<main id="app"></main>\n<div id="ai"></div>\n' + js + '<script>\n' + BOOT + '\n</script>\n</body>\n</html>\n')
    os.makedirs(os.path.join(HERE, 'dist'), exist_ok=True)
    with open(os.path.join(HERE, 'dist', 'chat-test.html'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(doc)
    print('dist/chat-test.html', len(doc), 'chars')


if __name__ == '__main__':
    main()
