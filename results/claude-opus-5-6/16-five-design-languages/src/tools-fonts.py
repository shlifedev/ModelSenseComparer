"""폰트 준비 도구. 원본 TTF/OTF가 있는 폴더를 인자로 받는다.
   1) 표지 제목에 쓰는 글자를 외곽선(SVG path)으로 뽑아 letters.js로 저장
   2) 화면 글자용 폰트를 필요한 글자만 남겨 fonts/*.woff2로 저장
   실행: python tools-fonts.py <원본 폰트 폴더>  (fonttools, brotli 필요)"""
import sys, json, subprocess, os, re
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools import subset

SRC = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__))
F = lambda n: os.path.join(SRC, n)
nsk = os.path.join(SRC, 'NotoSerifKR-Black.ttf')
if not os.path.exists(nsk):
    v = instantiateVariableFont(TTFont(F('NotoSerifKR%5Bwght%5D.ttf')), {'wght': 900}); v.save(nsk)
LET = dict(bhs='BlackHanSans-Regular.ttf', dh='DoHyeon-Regular.ttf', jua='Jua-Regular.ttf', gugi='Gugi-Regular.ttf', sm='SongMyung-Regular.ttf',
  esd='EastSeaDokdo-Regular.ttf', bag='BagelFatOne-Regular.ttf', ys='YeonSung-Regular.ttf', orb='Orbit-Regular.ttf', kh='KirangHaerang-Regular.ttf',
  dok='Dokdo-Regular.ttf', cute='CuteFont-Regular.ttf', nsk='NotoSerifKR-Black.ttf', nm='NanumMyeongjo-ExtraBold.ttf', pen='NanumPenScript-Regular.ttf',
  ndg='neodgm.ttf', cod='NanumGothicCoding-Bold.ttf', pre='Pretendard-Black.otf', gd='GowunDodum-Regular.ttf')
need = json.loads(subprocess.check_output(['node', '-e', "const fs=require('fs');eval(fs.readFileSync('covers.js','utf8')+';Cover.ids.forEach(Cover.svg);globalThis.N=Cover.need');console.log(JSON.stringify(Object.fromEntries(Object.entries(N).map(([k,v])=>[k,[...v].join('')]))))"], cwd=HERE))
out = {}
for k, chars in need.items():
    f = TTFont(F(LET[k])); gs = f.getGlyphSet(); cm = f.getBestCmap(); s = 1000 / f['head'].unitsPerEm; out[k] = {}
    for ch in sorted(chars):
        g = gs[cm[ord(ch)]]; p = SVGPathPen(gs, ntos=lambda v: str(round(v))); g.draw(TransformPen(p, (s, 0, 0, -s, 0, 0)))
        out[k][ch] = [round(g.width * s), p.getCommands()]
open(os.path.join(HERE, 'letters.js'), 'w').write('/* tools-fonts.py가 만든 파일 */\nconst LETTERS = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')

used = set()
for root, _, fs in os.walk(HERE):
    for n in fs:
        if re.search(r'\.(js|html|css|mjs)$', n) and n != 'letters.js': used |= set(open(os.path.join(root, n), encoding='utf8').read())
used = {c for c in used if ord(c) >= 32}
ascii_ = {chr(c) for c in range(32, 127)} | set('·…“”‘’′″×→←↑↓▲▼▶◀■□●○◆◇★☆─│┌┐└┘├┤┬┴┼░▒▓℃%‰№')
ks = set()
for a in range(0xB0, 0xC9):
    for b in range(0xA1, 0xFF): ks.add(bytes([a, b]).decode('euc-kr'))
jamo = {chr(c) for c in range(0x3131, 0x3164)}
UI = [('plex-500', 'IBMPlexSansKR-Medium.ttf', 1), ('plex-700', 'IBMPlexSansKR-Bold.ttf', 0), ('neodgm', 'neodgm.ttf', 1), ('dseg7', 'DSEG7Classic-Bold.ttf', 0),
  ('myeongjo-400', 'NanumMyeongjo-Regular.ttf', 1), ('myeongjo-800', 'NanumMyeongjo-ExtraBold.ttf', 0), ('notoserif-900', 'NotoSerifKR-Black.ttf', 0),
  ('dohyeon', 'DoHyeon-Regular.ttf', 0), ('pen', 'NanumPenScript-Regular.ttf', 0), ('gowun', 'GowunDodum-Regular.ttf', 1),
  ('blackhan', 'BlackHanSans-Regular.ttf', 0), ('coding-400', 'NanumGothicCoding-Regular.ttf', 1), ('coding-700', 'NanumGothicCoding-Bold.ttf', 0),
  ('pretendard-500', 'Pretendard-Medium.otf', 1), ('pretendard-800', 'Pretendard-ExtraBold.otf', 0)]
os.makedirs(os.path.join(HERE, 'fonts'), exist_ok=True)
for name, file, full in UI:
    o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['kern', 'tnum', 'palt', 'ccmp', 'mark']; o.hinting = False; o.notdef_outline = True; o.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    f = subset.load_font(F(file), o); s = subset.Subsetter(o); s.populate(text=''.join(used | ascii_ | (ks | jamo if full else set()))); s.subset(f)
    # OFL: 고친 폰트에는 예약된 원래 이름을 쓸 수 없다. 저작권(0)과 라이선스(13, 14)만 남기고 이름을 바꾼다.
    nt = f['name']; nt.names = [r for r in nt.names if r.nameID in (0, 13, 14)]; my = 'Moru ' + name
    for i, v in ((1, my), (2, 'Regular'), (3, my + ' subset'), (4, my), (6, my.replace(' ', ''))): nt.setName(v, i, 3, 1, 0x409)
    if 'CFF ' in f: c = f['CFF '].cff; c.fontNames = [my.replace(' ', '')]; [setattr(c.topDictIndex[0], k, my) for k in ('FullName', 'FamilyName')]
    p = os.path.join(HERE, 'fonts', name + '.woff2'); subset.save_font(f, p, o); print(name, os.path.getsize(p) // 1024, 'KB')
