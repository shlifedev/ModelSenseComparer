#!/bin/sh
# 글꼴 줄이기(결과물 *.woff2는 이미 들어 있어요. 문구를 많이 바꿨을 때만 다시 돌려요)
# 필요: fonttools+brotli(pyftsubset), npm의 @fontsource/hahmlet, @fontsource/ibm-plex-sans-kr
# 사용: FS=node_modules/@fontsource PYFT=pyftsubset sh src/fonts/make.sh
set -e
D=$(cd "$(dirname "$0")" && pwd); T=$(mktemp -d)
cat "$D"/../js/*.js "$D"/../template.html "$D"/../css/style.css > "$T/used.txt"
python3 - "$T" <<'PY'
import sys
t=sys.argv[1]; used=set(open(t+'/used.txt',encoding='utf8').read())
ks=set()
for a in range(0xB0,0xC9):
    for b in range(0xA1,0xFF):
        try: ks.add(bytes([a,b]).decode('euc-kr'))
        except Exception: pass
jamo={chr(c) for c in range(0x3131,0x3164)}
open(t+'/full.txt','w',encoding='utf8').write(''.join(sorted(used|ks|jamo)))
open(t+'/used.txt','w',encoding='utf8').write(''.join(sorted(c for c in used if c>' ')))
PY
sub(){ "$PYFT" "$FS/$1" --text-file="$T/$2" --flavor=woff2 --layout-features='*' --name-IDs='0,13,14' --output-file="$D/$3"; }
sub ibm-plex-sans-kr/files/ibm-plex-sans-kr-korean-400-normal.woff2 full.txt sans-400-ko.woff2
sub ibm-plex-sans-kr/files/ibm-plex-sans-kr-latin-400-normal.woff2 used.txt sans-400-la.woff2
sub ibm-plex-sans-kr/files/ibm-plex-sans-kr-korean-600-normal.woff2 used.txt sans-600-ko.woff2
sub ibm-plex-sans-kr/files/ibm-plex-sans-kr-latin-600-normal.woff2 used.txt sans-600-la.woff2
sub hahmlet/files/hahmlet-korean-700-normal.woff2 used.txt head-700-ko.woff2
sub hahmlet/files/hahmlet-latin-700-normal.woff2 used.txt head-700-la.woff2
rm -rf "$T"
