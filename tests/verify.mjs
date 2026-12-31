// Run directly from a fresh checkout. The model and feed generators are separate.
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../',import.meta.url))
const checks=[
 ['tests/routing.test.mjs','dist','dist/vendor'],
 ...['search','journey.test','position.test','fusion','discovery','guides','desk','ride-lab',
     'nearby','v8','connections','regional','west','ride16','cache'].map(n=>['tests/'+n+'.mjs']),
 ...['test','visibility','clearance-test'].map(n=>['tools/shibuya/'+n+'.mjs'])
]
const failed=[]
for(const args of checks){
 console.log('\nRunning '+args.join(' '))
 const run=spawnSync(process.execPath,args,{cwd:root,stdio:'inherit'})
 if(run.status!==0)failed.push(args[0])
}
console.log('\n'+(checks.length-failed.length)+' of '+checks.length+' checks passed')
if(failed.length){console.error('Failed checks',failed);process.exitCode=1}
