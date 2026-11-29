// Credential comes from hidden stdin, never command arguments or files.
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
if(process.stdin.isTTY)process.stdin.setRawMode(true);
process.stdout.write('Ready for Preview test configuration on hidden stdin.\n');
const config=await new Promise((resolve,reject)=>{let raw='';process.stdin.on('data',chunk=>{raw+=chunk.toString();if(raw.includes('\n')){try{resolve(JSON.parse(raw.trim()));}catch{reject(new Error('Invalid test configuration'));}process.stdin.pause();}});});
if(process.stdin.isTTY)process.stdin.setRawMode(false);
const target=new URL(config.url);if(target.protocol!=='https:'||!target.hostname.endsWith('.vercel.app')||target.username||target.password||target.search)throw new Error('Expected a Preview origin without credentials in URL');
if(typeof config.bypass!=='string'||!config.bypass)throw new Error('Missing temporary Preview credential');
let output='';let failed=false;
const env={...process.env,CARVIO_BASE_URL:target.origin,CARVIO_PREVIEW_BYPASS:config.bypass,CARVIO_ARTIFACT_DIR:'artifacts/hosted-short-search'};
for(const file of ['short-search-browser.mjs','short-search-followthrough-browser.mjs','short-search-analytics-browser.mjs']){
 const child=spawn(process.execPath,[new URL(file,import.meta.url).pathname],{env,stdio:['ignore','pipe','pipe']});
 const emit=chunk=>{const safe=chunk.toString().replaceAll(config.bypass,'[redacted]');output+=safe;process.stdout.write(safe);};child.stdout.on('data',emit);child.stderr.on('data',emit);
 const code=await new Promise(resolve=>child.on('exit',resolve));if(code!==0){failed=true;break;}
}
await mkdir('artifacts/hosted-short-search',{recursive:true});await writeFile('artifacts/hosted-short-search/results.log',output);process.exit(failed?1:0);
