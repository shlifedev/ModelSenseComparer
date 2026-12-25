// 역어셈블러. 출력은 이 저장소의 어셈블러가 그대로 다시 읽을 수 있는 문법이다.
(function (root) {
  'use strict';
  const GB = (root.GB = root.GB || {});
  const R = ['b', 'c', 'd', 'e', 'h', 'l', '[hl]', 'a'];
  const RR = ['bc', 'de', 'hl', 'sp'], RP = ['bc', 'de', 'hl', 'af'];
  const CC = ['nz', 'z', 'nc', 'c'];
  const ALU = ['add a, ', 'adc a, ', 'sub a, ', 'sbc a, ', 'and a, ', 'xor a, ', 'or a, ', 'cp a, '];
  const SH = ['rlc', 'rrc', 'rl', 'rr', 'sla', 'sra', 'swap', 'srl'];
  const ROT = ['rlca', 'rrca', 'rla', 'rra', 'daa', 'cpl', 'scf', 'ccf'];
  const h2 = (v) => '$' + v.toString(16).padStart(2, '0');
  const h4 = (v) => '$' + v.toString(16).padStart(4, '0');

  // read(addr) → 바이트, name(addr) → 심볼 이름 또는 undefined
  function disasm(read, pc, name = () => undefined) {
    const op = read(pc), b1 = () => read((pc + 1) & 0xffff), w = () => b1() | (read((pc + 2) & 0xffff) << 8);
    const addr = (a) => name(a) || h4(a);
    const y = (op >> 3) & 7, z = op & 7, p = y >> 1, q = y & 1;
    const out = (text, len = 1, target) => ({ text, len, target });
    if (op === 0x76) return out('halt');
    if (op >= 0x40 && op < 0x80) return out(`ld ${R[y]}, ${R[z]}`);
    if (op >= 0x80 && op < 0xc0) return out(ALU[y] + R[z]);
    const rel = () => (pc + 2 + ((b1() << 24) >> 24)) & 0xffff;
    if (op < 0x40) {
      switch (z) {
        case 0:
          if (y === 0) return out('nop');
          if (y === 1) return out(`ld [${addr(w())}], sp`, 3);
          if (y === 2) return out('stop', 2);
          return out(`jr ${y > 3 ? CC[y - 4] + ', ' : ''}${addr(rel())}`, 2, rel());
        case 1: return q ? out(`add hl, ${RR[p]}`) : out(`ld ${RR[p]}, ${addr(w())}`, 3);
        case 2: { const m = ['[bc]', '[de]', '[hl+]', '[hl-]'][p]; return out(q ? `ld a, ${m}` : `ld ${m}, a`); }
        case 3: return out(`${q ? 'dec' : 'inc'} ${RR[p]}`);
        case 4: return out(`inc ${R[y]}`);
        case 5: return out(`dec ${R[y]}`);
        case 6: return out(`ld ${R[y]}, ${h2(b1())}`, 2);
        default: return out(ROT[y]);
      }
    }
    switch (z) {
      case 0:
        if (y < 4) return out(`ret ${CC[y]}`);
        if (y === 4) return out(`ldh [${addr(0xff00 | b1())}], a`, 2);
        if (y === 6) return out(`ldh a, [${addr(0xff00 | b1())}]`, 2);
        { const e = (b1() << 24) >> 24; return out(y === 5 ? `add sp, ${e}` : `ld hl, sp${e < 0 ? '-' : '+'}${Math.abs(e)}`, 2); }
      case 1: return q ? out(['ret', 'reti', 'jp hl', 'ld sp, hl'][p]) : out(`pop ${RP[p]}`);
      case 2:
        if (y < 4) return out(`jp ${CC[y]}, ${addr(w())}`, 3, w());
        if (y === 4) return out('ldh [c], a');
        if (y === 6) return out('ldh a, [c]');
        return y === 5 ? out(`ld [${addr(w())}], a`, 3) : out(`ld a, [${addr(w())}]`, 3);
      case 3:
        if (y === 0) return out(`jp ${addr(w())}`, 3, w());
        if (y === 1) {
          const c = b1(), cy = (c >> 3) & 7, r = R[c & 7];
          return out(c < 0x40 ? `${SH[cy]} ${r}` : `${['', 'bit', 'res', 'set'][c >> 6]} ${cy}, ${r}`, 2);
        }
        if (y === 6) return out('di');
        if (y === 7) return out('ei');
        break;
      case 4: if (y < 4) return out(`call ${CC[y]}, ${addr(w())}`, 3, w()); break;
      case 5:
        if (!q) return out(`push ${RP[p]}`);
        if (p === 0) return out(`call ${addr(w())}`, 3, w());
        break;
      case 6: return out(ALU[y] + h2(b1()), 2);
      case 7: return out(`rst ${h2(y * 8)}`, 1, y * 8);
    }
    return out(`db ${h2(op)}`);
  }
  GB.disasm = disasm;
})(globalThis);
