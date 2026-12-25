// 시드 하나로 같은 수열이 나오는 sfc32.
export function makeRng(seed) {
  let a = 0x9e3779b9, b = 0x243f6a88, c = seed | 0, d = 0xb7e15162;
  const next = () => {
    a |= 0; b |= 0; c |= 0; d |= 0;
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  for (let i = 0; i < 16; i++) next();
  return next;
}

export function randomSeed() {
  try {
    const u = new Uint32Array(1);
    crypto.getRandomValues(u);
    return u[0];
  } catch {
    return (Math.random() * 4294967296) >>> 0;
  }
}

// 그림용 해시. 같은 입력이면 같은 값이라 어느 시점에서 그려도 결과가 같다.
export function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
