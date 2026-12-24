#!/usr/bin/env node
'use strict'
const fs=require('node:fs')
const {build}=require('./src/asm')
const {runTests}=require('./src/verify')
const {DMG}=require('./src/dmg')
process.chdir(__dirname)
fs.mkdirSync('roms',{recursive:true})
require('./game/art')
function read(f){return fs.readFileSync(f,'utf8')}
const {rom,symbols}=build('game/luna.asm','roms/luna.gb',{})
const demo=JSON.parse(read('game/demo.json'))
let suites=[]
for(const id of ['cpu','timer','irq','video','pixels','bus','audio']){
  const file='tests/'+id+'.asm'
  const {rom}=build(file,'roms/'+id+'.gb',{title:id.toUpperCase()})
  const tests=read(file).split(/\r?\n/).filter(l=>l.startsWith(';@')).map(line=>{
    const [addr,bytes,name,why]=line.slice(2).split('|').map(s=>s.trim())
    return {addr,expected:bytes.toUpperCase(),name,why}
  })
  suites.push({id,rom:rom.toString('base64'),tests})
}
const bundle={game:rom.toString('base64'),demo,suites}
fs.writeFileSync('cartridges.js','// node build.js\nglobalThis.CARTS='+JSON.stringify(bundle)+';\n')
const checks=runTests(suites,s=>Buffer.from(s,'base64'))
for(const c of checks)if(!c.pass)console.error(c)
console.log('ROM tests:',checks.filter(x=>x.pass).length,'/',checks.length)
if(!checks.every(c=>c.pass))process.exitCode=1
const game=new DMG(rom)
let idx=0,last=-1
for(let f=0;f<1200;f++){
  if(demo[idx]?.[0]===f)game.setKeys(demo[idx++][1])
  game.run((f+1)*70224)
  const state=game.mem[symbols.State]
  if(last!==state)console.log('Frame',f+1,'state',state,'zone',game.mem[symbols.Zone]+1)
  last=state
}
if(last!==5||game.mem[symbols.Hearts]!==3||game.ram[1]!==2)throw Error('Demo failed')
