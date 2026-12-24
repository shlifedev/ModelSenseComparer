(function(root) {
  const DMG=typeof module==='object'?require('./dmg').DMG:root.DMG
  function runTests(suites,decode) {
    const checks=[]
    for(const suite of suites){
      let g,done=false,error=''
      try{
        g=new DMG(decode(suite.rom))
        while(g.time<2097152&&g.mem[0xcfff]!==66&&!g.locked)g.step()
        done=g.mem[0xcfff]===66
      }catch(e){error=e.message}
      for(const t of suite.tests){
        let measured=error||'TIMEOUT'
        if(done){
          let [x,y]=t.addr.slice(1).split(',').map(Number)
          const values=t.addr.startsWith('p')?[g.ppu.pixels[y*160+x]]:
            g.mem.slice(parseInt(t.addr,16),parseInt(t.addr,16)+t.expected.split(' ').length)
          measured=Array.from(values,d=>d.toString(16).padStart(2,'0')).join(' ').toUpperCase()
        }
        checks.push({name:suite.id.toUpperCase()+' / '+t.name,pass:measured===t.expected,measured,expected:t.expected})
      }
    }
    return checks
  }
  root.runTests=runTests
})(typeof module==='object'?module.exports:globalThis)
