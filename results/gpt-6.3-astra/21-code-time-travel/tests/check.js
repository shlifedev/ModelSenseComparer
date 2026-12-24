// Run in Node without a browser or third-party dependencies.
require('../src/parser.js')
require('../src/engine.js')
require('./cases.js')
for(const trace of [true,false]){
  let passed=0
  for(const {name,code,expected} of TEST_CASES){
    const result=PyTrace.run(code,trace)
    if(result.error||result.output!==expected){
      console.log(name,code,result.error||JSON.stringify(result.output),JSON.stringify(expected))
      process.exitCode=1
    }else passed++
  }
  console.log({trace,passed,total:TEST_CASES.length})
}

require('../src/examples.js')
function check(ok, message){
  if(!ok)throw new Error(message)
}
for (const lesson of LESSONS) {
  const fixture=TEST_CASES.find(c=>c.name==='교실 예제 · '+lesson.title)
  const trace=PyTrace.run(lesson.code)
  const q=trace.steps.findIndex(s=>s.line===lesson.quiz&&s.kind==='print')
  check(q>0,lesson.title+' 퀴즈 중단점')
  const answer=fixture.expected.slice(trace.steps[q-1].end,trace.steps[q].end).trimEnd()
  check(answer===lesson.options[lesson.answer],lesson.title+' 퀴즈 정답')
}
console.log('12 quiz answers checked against Python output')

const copyTrace=PyTrace.run(LESSONS[1].code)
const [original,copied]=copyTrace.steps.at(-1).frames[0].vars
const originalRow=PyTrace.stateAt(original.value,2).items[0][1]
check(original.value!==copied.value,'outer lists must be distinct')
check(PyTrace.stateAt(copied.value,2).items[0][1]===originalRow,'first row must be shared')
check(PyTrace.stateAt(originalRow,2).items[0][1]===1n,'history before nested mutation')
check(PyTrace.stateAt(originalRow,3).items[0][1]===9n,'history after nested mutation')
check(PyTrace.lastChange(original,6)===3,'nested last change')
check(PyTrace.lastChange(copied,6)===4,'outer last change')
check(PyTrace.run('for i in range(2):\nprint(i)').error?.kind==='IndentationError','indentation')
check(PyTrace.run('x = 1\nprint(1 / 0)').error?.line===2,'error location')
console.log('aliasing, snapshots, last change and diagnostics passed')

const start=performance.now()
const long=PyTrace.run('total=0\nfor i in range(50000):\n    total+=i\nprint(total)')
const duration=performance.now()-start
check(!long.error&&long.steps.length===100004,'long trace length')
for(let i=0;i<50000;i+=73){
  const step=long.steps[3+2*i]
  const binding=step.frames[0].vars.find(b=>b.name==='total')
  check(binding.value===BigInt(i*(i+1)/2),'random access at '+i)
}
console.log({steps:long.steps.length-1,recordMs:duration.toFixed(2)})
