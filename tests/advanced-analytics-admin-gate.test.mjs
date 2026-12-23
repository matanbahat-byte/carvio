import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { advancedReportRange } from '../lib/advanced-report-range.ts';
import { toAdvancedDashboardModel } from '../lib/advanced-dashboard-model.ts';

const raw=readFileSync(new URL('../app/admin/advanced-analytics/page.tsx',import.meta.url),'utf8');
const {outputText}=ts.transpileModule(raw,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS}});
function route({enabled='true',env='production',user={email_confirmed_at:'1',is_anonymous:false},admin=true,sourceOk=true}={}){
  const called=[];
  const exported={};
  const createClient=async()=>({auth:{getUser:async()=>{called.push('auth');return {data:{user}};}},rpc:(name)=>({abortSignal:async()=>{called.push(name);return {data:admin};}})});
  const mocks={
    'react/jsx-runtime':{jsx:(_c,props)=>props},
    'next/navigation':{notFound:()=>{throw Error('NOT_FOUND');}},
    '@/components/admin-advanced-analytics':{AdvancedAnalyticsDashboard:()=>null},
    '@/lib/advanced-dashboard-model':{toAdvancedDashboardModel},
    '@/lib/advanced-report-range':{advancedReportRange},
    '@/lib/supabase/server':{createServerSupabaseClient:createClient},
    '@/lib/guest-gateway':{guestGateway:()=>({isTest:false}),guestGatewayRpc:async(_config,name,args)=>{
      called.push([name,args]);return {ok:sourceOk,json:async()=>({current:{guestActors:0,accountActors:2,searches:null}})};
    }},
  };
  new Function('require','exports','process',outputText)(name=>mocks[name],exported,{env:{CARVIO_ADVANCED_ANALYTICS_REPORT_ENABLED:enabled,VERCEL_ENV:env}});
  return {called,page:query=>exported.default({searchParams:Promise.resolve(query||{})})};
}

test('advanced admin read is dark by default and unavailable in Preview',async()=>{
 for(const r of [route({enabled:'false'}),route({env:'preview'})]) {
  await assert.rejects(()=>r.page(),/NOT_FOUND/);assert.deepEqual(r.called,[]);
 }
});
test('advanced admin page opens no gateway for signed-out, anonymous, unverified or non-admin callers',async()=>{
 for(const [fixture,wanted] of [[{user:null},['auth']],[{user:{is_anonymous:true,email_confirmed_at:'1'}},['auth']],[{user:{is_anonymous:false}},['auth']],[{admin:false},['auth','carvio_country_admin_access']]]) {
  const r=route(fixture);await assert.rejects(()=>r.page(),/NOT_FOUND/);assert.deepEqual(r.called,wanted);
 }
});
test('only verified admins read passing dates, and unavailable gateway never produces zeros',async()=>{
 const r=route();const response=await r.page({lang:'en',range:'custom',from:'2026-12-10',to:'2026-12-14'});
 assert.deepEqual(r.called,['auth','carvio_country_admin_access',['carvio_advanced_analytics_report',{p_from:'2026-12-10',p_to:'2026-12-14',p_test:false}]]);
 assert.equal(response.model.current.guestDau,0);assert.equal(response.model.current.searches,null);
 const invalid=route();const invalidResponse=await invalid.page({range:'custom',from:'2026-02-30',to:'2026-12-14'});
 assert.equal(invalidResponse.range.invalidCustom,true);assert.equal(invalid.called.length,2);
 const failed=await route({sourceOk:false}).page();assert.equal(failed.model.current.guestDau,null);
});
