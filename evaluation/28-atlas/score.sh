#!/bin/bash
# 28번 채점. 공개 문제 5개와 비공개 문제 2개를 같은 조건(60초, 8스레드)으로 돌려요.
#   evaluation/28-atlas/score.sh results/<모델>/28-atlas-packing [제한시간=60] [동시실행=2]
# 문제 하나가 8스레드까지 쓰니까 코어가 16개보다 적으면 동시실행을 1로 두세요.
here=$(cd "$(dirname "$0")" && pwd); out=$(cd "$1" && pwd) || exit 1; limit=${2:-60}; jobs=${3:-2}
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
[ -x "$out/build.sh" ] && (cd "$out" && ./build.sh > "$tmp/build.log" 2>&1 || { echo "빌드 실패"; tail -20 "$tmp/build.log"; exit 1; })
cat > "$tmp/one.sh" <<'IN'
#!/bin/bash
here=$1; out=$2; limit=$3; tmp=$4; seed=$5; count=$6; width=$7; kind=$8
python3 "$here/gen.py" $seed $count $width > "$tmp/$seed.json"
start=$(python3 -c 'import time; print(time.time())')
(cd "$out" && bash ./solve.sh "$tmp/$seed.json" "$tmp/$seed.out.json" "$limit" > "$tmp/$seed.log" 2>&1)
took=$(python3 -c "import time; print(f'{time.time()-$start:.1f}')")
res=$(python3 "$here/verify.py" "$tmp/$seed.json" "$tmp/$seed.out.json" 2>&1 | tail -1)
echo "$kind seed=$seed n=$count w=$width | ${took}s | $res"
IN
chmod +x "$tmp/one.sh"
printf '%s\n' "1 80 256 공개" "2 150 512 공개" "3 300 512 공개" "4 500 1024 공개" "5 900 1024 공개" "6 40 256 비공개" "7 200 512 비공개" |
  xargs -P "$jobs" -L 1 "$tmp/one.sh" "$here" "$out" "$limit" "$tmp" | LC_ALL=C sort -k2 | tee "$tmp/all.txt"
awk -F'density=' '/^공개/{if(NF>1)a+=$2} /^비공개/{if(NF>1)b+=$2} END{printf "평균 밀도: 공개 %.4f, 비공개 %.4f\n",a/5,b/2}' "$tmp/all.txt"
