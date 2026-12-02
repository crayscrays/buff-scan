import {readFile,writeFile} from 'node:fs/promises';
import {trainBaseline} from '../dist/training.mjs';
const [testGroup,output,...inputs]=process.argv.slice(2);
if(!testGroup||!output||!inputs.length){console.error('Usage: node training/train.mjs TEST_PARTICIPANT output.json examples.json [more-examples.json]');process.exit(1);}
const samples=[];
for(const path of inputs){const bundle=JSON.parse(await readFile(path,'utf8'));if(bundle.schema!=='buff-scan-training-bundle-v1'||!Array.isArray(bundle.samples))throw Error('Unsupported training bundle: '+path);samples.push(...bundle.samples);}
const unique=[...new Map(samples.map(s=>[s.id,s])).values()];
const result=trainBaseline(unique,testGroup);
await writeFile(output,JSON.stringify(result,null,2));
console.log(JSON.stringify(result.report,null,2));
console.log('Saved prototype. It is not installed in live Buff Scan detection.');
