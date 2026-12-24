// Encoding templates shared by the assembler and the debugger. The CPU decodes independently.
(function (root) {
  const ops = Array(512).fill(null)
  const r = ['B','C','D','E','H','L','[HL]','A']
  const rr = ['BC','DE','HL','SP'], cond = ['NZ','Z','NC','C']
  const alu = ['ADD A,','ADC A,','SUB ','SBC A,','AND ','XOR ','OR ','CP ']
  const rot = ['RLC','RRC','RL','RR','SLA','SRA','SWAP','SRL']
  const put = (i,t) => ops[i] = t
  for (let i=0;i<4;i++) {
    const k=i*16, p=['[BC]','[DE]','[HL+]','[HL-]'][i], s=i===3?'AF':rr[i]
    put(k+1,'LD '+rr[i]+',w')
    put(k+2,'LD '+p+',A')
    put(k+3,'INC '+rr[i])
    put(k+9,'ADD HL,'+rr[i])
    put(k+10,'LD A,'+p)
    put(k+11,'DEC '+rr[i])
    put(32+i*8,'JR '+cond[i]+',j')
    put(192+i*8,'RET '+cond[i])
    put(194+i*8,'JP '+cond[i]+',w')
    put(196+i*8,'CALL '+cond[i]+',w')
    put(193+k,'POP '+s)
    put(197+k,'PUSH '+s)
  }
  for (let i=0;i<8;i++) {
    put(4+i*8,'INC '+r[i])
    put(5+i*8,'DEC '+r[i])
    put(6+i*8,'LD '+r[i]+',b')
    put(7+i*8,['RLCA','RRCA','RLA','RRA','DAA','CPL','SCF','CCF'][i])
    put(198+i*8,alu[i]+'b')
    put(199+i*8,'RST $'+(i*8).toString(16).padStart(2,'0').toUpperCase())
    for (let z=0;z<8;z++) {
      put(64+i*8+z,'LD '+r[i]+','+r[z])
      put(128+i*8+z,alu[i]+r[z])
      put(256+i*8+z,rot[i]+' '+r[z])
      for (let g=0;g<3;g++) put(320+64*g+i*8+z,['BIT','RES','SET'][g]+' '+i+','+r[z])
    }
  }
  Object.assign(ops,{0:'NOP',8:'LD [w],SP',16:'STOP',24:'JR j',118:'HALT',
    195:'JP w',201:'RET',205:'CALL w',217:'RETI',
    224:'LDH [h],A',226:'LD [C],A',232:'ADD SP,s',233:'JP HL',234:'LD [w],A',
    240:'LDH A,[h]',242:'LD A,[C]',243:'DI',248:'LD HL,SP+s',249:'LD SP,HL',
    250:'LD A,[w]',251:'EI'})
  const hex = (n,w=2) => n.toString(16).toUpperCase().padStart(w,'0')
  function decode(read,pc) {
    let k=read(pc), n=1
    if (k===203) { k=256+read((pc+1)&65535); n++ }
    let t=ops[k] || ('LOCK $'+hex(k))
    if(k===16)n++
    t=t.replace(/[bwhjs]/,type=>{
      let d=read((pc+n++)&65535)
      if(type==='s') return String(d<<24>>24)
      if(type==='j') d=(pc+n+(d<<24>>24))&65535
      if(type==='w') d|=read((pc+n++)&65535)<<8
      if(type==='h') d+=0xff00
      return '$'+hex(d,'wjh'.includes(type)?4:2)
    }).replace('+-','-').replace(',',', ')
    return {text:t,size:n}
  }
  root.ISA = {ops,hex,decode}
})(typeof module==='object'?module.exports:globalThis)
