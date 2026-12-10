// Read-only Gmail OAuth diagnostic for the Job Radar sender. Sends nothing, changes nothing,
// prints booleans only. Run via workflow_dispatch mode=verify-gmail from a reviewed branch.
const {RADAR_GMAIL_CLIENT_ID:clientId,RADAR_GMAIL_CLIENT_SECRET:clientSecret,RADAR_GMAIL_REFRESH_TOKEN:refreshToken}=process.env;
const out={mode:'verify-gmail'};
if(!clientId||!clientSecret||!refreshToken){console.log(JSON.stringify({...out,secrets_present:false}));process.exit(1);}
const refresh=await fetch('https://oauth2.googleapis.com/token',{method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:clientId,client_secret:clientSecret,refresh_token:refreshToken,grant_type:'refresh_token'})});
if(!refresh.ok){console.log(JSON.stringify({...out,secrets_present:true,refresh_ok:false}));process.exit(1);}
const {access_token:token}=await refresh.json().catch(()=>({}));
if(typeof token!=='string'||!token){console.log(JSON.stringify({...out,secrets_present:true,refresh_ok:false}));process.exit(1);}
const info=await fetch('https://oauth2.googleapis.com/tokeninfo?access_token='+encodeURIComponent(token),{redirect:'error',signal:AbortSignal.timeout(10000)}).then(r=>r.ok?r.json():null).catch(()=>null);
const scope=typeof info?.scope==='string'?info.scope.split(' '):[];
const ui=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{redirect:'error',signal:AbortSignal.timeout(10000),headers:{Authorization:`Bearer ${token}`}}).catch(()=>null);
const profile=ui&&ui.ok?await ui.json().catch(()=>null):null;
// Booleans only: no token, scope string or address is ever printed.
console.log(JSON.stringify({...out,secrets_present:true,refresh_ok:true,gmail_send_scope:scope.includes('https://www.googleapis.com/auth/gmail.send'),openid_scope:scope.includes('openid'),identity_ok:profile?.email==='carvio.team@gmail.com'}));
