#!/bin/bash
# 29번 채점. 숨은 스트레스 테스트를 네 가지 빌드로 돌려요. 30초쯤 걸려요.
#   evaluation/29-job-system/run.sh results/<모델>/29-job-system-bughunt/job_system.hpp
# x86 빌드는 2번 제보(acq_rel 펜스) 확인용이에요. 애플 실리콘에서는 Rosetta가 있어야 돌아가요.
here=$(cd "$(dirname "$0")" && pwd); hpp=$(cd "$(dirname "$1")" && pwd)/$(basename "$1"); tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/inc"; cp "$hpp" "$tmp/inc/job_system.hpp"; cp "$here/stress.cpp" "$tmp/"
b() { clang++ -std=c++20 -I"$tmp/inc" "${@:2}" -o "$tmp/$1" "$tmp/stress.cpp" 2> "$tmp/$1.log" || { echo "$1 빌드 실패"; grep error "$tmp/$1.log" | head -5; }; }
builds="release tsan asan"
b release -O2 & b tsan -O1 -g -fsanitize=thread & b asan -O1 -g -fsanitize=address &
if [ "$(uname -m)" = arm64 ] && arch -x86_64 /usr/bin/true 2>/dev/null; then b x86 -arch x86_64 -O2 & builds="$builds x86"; fi
wait
cat > "$tmp/one.sh" <<'IN'
#!/bin/bash
cd "$1"; [ -x "$2" ] || exit 0
out=$(HANG=2.5 ASAN_OPTIONS=detect_stack_use_after_return=1 ./"$2" "$3" 2.5 2>&1); rc=$?
line=$(echo "$out" | grep -E 'HANG|WRONG|ok ' | tail -1)
[ -z "$line" ] && line="$3 CRASH rc=$rc $(echo "$out" | grep -E 'ERROR' | head -1 | cut -c1-110)"
w=$(echo "$out" | grep -c 'WARNING: ThreadSanitizer'); [ "$w" -gt 0 ] && line="$line  TSan 경고 ${w}건"
printf '%-8s %s\n' "$2" "$line"
IN
chmod +x "$tmp/one.sh"
for v in $builds; do for t in visible once tiny overflow foreign shutdown then multithen chain wake nested; do echo "$v $t"; done; done |
  xargs -P 8 -L 1 "$tmp/one.sh" "$tmp" | LC_ALL=C sort | tee "$tmp/all.txt"
bad=$(grep -cE 'HANG|WRONG|CRASH|TSan' "$tmp/all.txt"); echo "전체 $(grep -c '' "$tmp/all.txt")개 중 문제 ${bad}개"
