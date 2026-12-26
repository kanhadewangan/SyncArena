import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const profile=join(mkdtempSync(join(tmpdir(),'syncarena-')),'walkers.json');
execFileSync('python3',['-B','.agents/skills/creative-studio/scripts/hatch.py',
    'states','compile','--selection','animation/selection.json','--output',profile],{stdio:'inherit'});
const {states}=JSON.parse(readFileSync(profile,'utf8'));
const lines=states.map(({id,durations})=>{
    if(durations.length!==4) throw new Error('Expected four poses for '+id);
    return '    '+JSON.stringify(id)+': '+JSON.stringify(durations);
});
writeFileSync('public/timings.js','// Creative Studio state durations (ms). Rebuild with npm run animation:compile.\nexport const timings={\n'+lines.join(',\n')+'\n};\n');
