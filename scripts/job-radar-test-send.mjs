// One-off Gmail send-path test for the Job Radar sender. Manual dispatch only (mode=test-send).
// Same transport as production (lib/job-radar-gmail.ts): token refresh, sender identity check, messages/send.
// Hard-limited: one fixed recipient, no database access, no dispatch rows, no user data, one message.
// Prints only an outcome code. Never logs the recipient, message, ids or tokens.
import {createRadarGmailTransport} from '../lib/job-radar-gmail.ts';
const RECIPIENT='matanbahat@gmail.com';
const {RADAR_GMAIL_CLIENT_ID:clientId,RADAR_GMAIL_CLIENT_SECRET:clientSecret,RADAR_GMAIL_REFRESH_TOKEN:refreshToken}=process.env;
const done=(o,code)=>{console.log(JSON.stringify({mode:'test-send',...o}));process.exit(code);};
if(!clientId||!clientSecret||!refreshToken)done({sent:false,error:'gmail_oauth_missing'},1);
const transport=createRadarGmailTransport({clientId,clientSecret,refreshToken});
try{await transport.verifySender();}catch(e){done({sent:false,stage:'verify_sender',error:e instanceof Error?e.message:'unknown'},1);}
const stamp=new Date().toISOString(); // used only in the unique Message-ID tag, never in the message
const BODY='זהו מייל בדיקה של השליחה מ-CARVIO. אין צורך לעשות דבר.';
const message={subject:'CARVIO: בדיקת שליחה (לא מייל רדאר)',text:BODY,html:`<p dir="rtl">${BODY}</p>`};
try{await transport.send(RECIPIENT,message,`test-send-${stamp}`);done({sent:true},0);}
catch(e){done({sent:false,stage:'send',error:e instanceof Error?e.message:'unknown',detail:e&&typeof e==='object'&&'detail' in e?String(e.detail):undefined},1);}
