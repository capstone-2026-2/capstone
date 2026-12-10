import { readFile,writeFile } from 'node:fs/promises';
export function score(answers){if(answers.length!==10||answers.some(n=>!Number.isInteger(n)||n<1||n>5))throw new Error('SUS requires 10 integer answers from 1 to 5');return answers.reduce((sum,n,i)=>sum+(i%2===0?n-1:5-n),0)*2.5;}
const path=process.argv[2];
if(!path){console.error('Usage: node scripts/sus.mjs responses.csv');process.exitCode=1;}else{
  const lines=(await readFile(path,'utf8')).trim().split(/\r?\n/);
  const expected='participant,q1,q2,q3,q4,q5,q6,q7,q8,q9,q10';
  if(lines.shift()?.replace(/^\uFEFF/,'')!==expected)throw new Error('Unexpected header');
  const seen=new Set(); const participants=lines.filter(Boolean).map(line=>{const [id,...answers]=line.split(',');if(!id||seen.has(id))throw new Error('Missing or duplicate participant ID');seen.add(id);return {participant:id,score:score(answers.map(Number))};});
  const report={n:participants.length,mean:participants.length?participants.reduce((sum,p)=>sum+p.score,0)/participants.length:null,participants};
  await writeFile('sus-results.json',JSON.stringify(report,null,2));console.log(report);
}
