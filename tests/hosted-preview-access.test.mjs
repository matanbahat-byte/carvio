import {test} from 'node:test';
import assert from 'node:assert/strict';
import {protectHostedPreview} from './hosted-preview-access.mjs';
test('hosted QA blocks third-party telemetry, same-origin POSTs, service routes and WebSockets',async()=>{
 const prior=process.env.CARVIO_PREVIEW_BYPASS;process.env.CARVIO_PREVIEW_BYPASS='test-only-preview-credential';
 try{
 let handler,websocket;
 await protectHostedPreview({route:async(_pattern,fn)=>handler=fn,routeWebSocket:async(_pattern,fn)=>websocket=fn},'https://example.vercel.app');
 const exercise=(url,method='GET')=>{let outcome;handler({request:()=>({url:()=>url,method:()=>method,headers:()=>({})}),abort:()=>outcome={blocked:true},continue:options=>outcome={allowed:options}});return outcome;};
 for(const [url,method]of [['https://example.sentry.io/api/envelope','POST'],['https://example.sentry.io/session','GET'],['https://example.vercel.app/monitoring','POST'],['https://example.vercel.app/_vercel/insights/script.js','GET'],['https://example.vercel.app/api/guest-events','POST'],['https://example.vercel.app/_next/image?url=https://untrusted.example/a.jpg','GET']])assert.deepEqual(exercise(url,method),{blocked:true});
 for(const path of ['/find?lang=he','/?workspace=1','/_next/static/abc.js','/carvio-og.png'])assert.equal(exercise('https://example.vercel.app'+path).allowed.headers['x-vercel-protection-bypass'],'test-only-preview-credential');
 let closed=false;websocket({close:()=>closed=true});assert.equal(closed,true);
 }finally{if(prior===undefined)delete process.env.CARVIO_PREVIEW_BYPASS;else process.env.CARVIO_PREVIEW_BYPASS=prior;}
});
