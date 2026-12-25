import { spawnSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';
const [capturesArg, summitsArg, outputArg] = process.argv.slice(2);
assert.ok(capturesArg && summitsArg && outputArg,'Usage: render-carvio-demo.mjs CAPTURES_DIR SUMMIT_MP4 OUTPUT_DIR');
const captures=resolve(capturesArg), summit=resolve(summitsArg), output=resolve(outputArg);
const scratch=join(captures,'renders'); await mkdir(scratch,{recursive:true}); await mkdir(output,{recursive:true});
const {chromium}=await import(process.env.CARVIO_PLAYWRIGHT_MODULE || 'playwright');
const ffmpeg=process.env.FFMPEG || 'ffmpeg';
const fps=24;
const duration=[2,3,3,4,3,3,3,4];
const beat={
 en:['Your job search. One place.','Find a role in Israel','Open a job and save it','Tailor your CV to the role','Update your application status','Prepare for your interview','Set up email alerts','Everything you need for your job search. One place. Free.'],
 he:['חיפוש העבודה שלכם, במקום אחד','חפשו תפקיד בישראל','פתחו משרה ושמרו אותה','התאימו קורות חיים למשרה','עדכנו את שלב המועמדות','התכוננו לראיון','הגדירו התראות במייל','כל מה שצריך לחיפוש עבודה. במקום אחד. בחינם.'],
};
const subtitle={ en:['From the first search to interview prep.','Search for Product Manager','Keep the role in your tracker','See what matches and what’s missing','Move it to Interview','Get a brief for this role','Choose the role and frequency'], he:['מהחיפוש הראשון ועד ההכנה לראיון','חיפוש לדוגמה: Product Manager','שמרו את התפקיד ברשימת המעקב','ראו מה מתאים ומה חסר','העבירו את המועמדות לשלב ראיון','קבלו מסמך הכנה לתפקיד','בחרו תפקיד ותדירות']};
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function exec(args){const r=spawnSync(ffmpeg,['-loglevel','error','-y','-filter_threads','2','-filter_complex_threads','2',...args],{stdio:'inherit'});if(r.error)throw r.error;assert.equal(r.status,0,'FFmpeg failed');}
const music=join(scratch,'carvio-original.wav');
await writeFile(music, originalBed());
const browser=await chromium.launch({executablePath:process.env.CARVIO_CHROME||undefined,args:['--no-sandbox','--disable-gpu']});
try {
 for(const lang of ['en','he']) for(const form of ['mobile','desktop']) {
  const variant=`${lang}-${form}`, mob=form==='mobile', he=lang==='he';
  const dir=join(scratch,variant);await mkdir(dir,{recursive:true});
  const size=mob?{width:720,height:1280}:{width:1280,height:720};
  const page=await browser.newPage({viewport:size,deviceScaleFactor:1});
  const cuts=[];
  for(let i=0;i<duration.length;i++){
   const card=i===0||i===7;
   const rect=card ? (mob?[12,481,696,252]:[586,246,682,246]) : (mob?[83,164,554,1072]:[98,122,1084,556]);
   const [x,y,w,h]=rect;
   const bg=join(dir,`card-${i}.png`);
   const close=i===7;
   const dots=duration.slice(1,-1).map((_,k)=>`<i class="${k+1<=i?'done':''}"></i>`).join('');
   const cardLine=close ? (he?'כל מה שצריך<br>לחיפוש עבודה.<br>במקום אחד. בחינם.':'Everything you need<br>for your job search.<br>One place. Free.') : esc(beat[lang][i]);
   await page.setContent(`<!doctype html><html lang="${lang}"><meta charset="utf-8"><style>
    *{box-sizing:border-box}body{margin:0;background:#f4fbf8;font:500 19px 'Noto Sans Hebrew','DejaVu Sans',sans-serif;color:#102e28;-webkit-font-smoothing:antialiased}
    .band{position:absolute;inset:0 0 auto;height:5px;background:linear-gradient(90deg,#048675,#66d6a3,#d2f1d1)}
    .mark{display:flex;align-items:center;gap:10px;font-weight:900;letter-spacing:.17em;direction:ltr;color:#11695d}.mark svg{width:25px;height:25px}
    .top{position:absolute;inset:24px ${mob?40:76}px auto;display:flex;align-items:center;justify-content:space-between;padding-bottom:12px;color:#26746a;font-size:${mob?19:16}px;font-weight:750}
    .tit{margin:0;position:absolute;top:${mob?61:50}px;left:${mob?40:76}px;right:${mob?40:76}px;text-align:${he?'right':'left'};font-weight:900;line-height:1.17;font-size:${mob?39:36}px;letter-spacing:${he?'0':'-.04em'}}
    .sub{position:absolute;top:${mob?112:90}px;left:${mob?41:77}px;right:${mob?41:77}px;color:#3f6a61;text-align:${he?'right':'left'};font-size:${mob?23:18}px;font-weight:700}
    .frame{position:absolute;left:${x-2}px;top:${y-2}px;width:${w+4}px;height:${h+4}px;background:white;box-shadow:0 9px 25px #071f3020;border:2px solid #c5e4d9;border-radius:2px}
    .bottom{position:absolute;bottom:${mob?18:14}px;left:${mob?83:98}px;right:${mob?83:98}px;display:flex;justify-content:space-between;align-items:center;color:#4c7468;font-size:${mob?14:13}px;font-weight:700}
    .ticks{display:flex;gap:5px}.ticks i{width:${mob?19:20}px;height:4px;background:#c8e4d9;border-radius:9px}.ticks i.done{background:#199683}
    ${card?`body{background:#fff}.lock{position:absolute;${mob?'left:45px;right:45px;top:257px;text-align:center':'left:75px;width:500px;top:202px;text-align:'+ (he?'right':'left')};}.lock .mark{font-size:${mob?30:24}px;justify-content:${mob?'center':he?'flex-end':'flex-start'}}.lock h1{font-size:${mob?51:43}px;line-height:1.14;margin:20px 0 0;letter-spacing:${he?'0':'-.045em'};font-weight:950}.lock p{font-size:${mob?25:18}px;color:#52766c;font-weight:700;margin:16px 0}.lock.close{top:${mob?778:218}px}.cap-top{position:absolute;top:${mob?103:63}px;left:0;right:0;text-align:center;color:#196f64;letter-spacing:.15em;font-weight:800;font-size:${mob?16:14}px}.cap-site{position:absolute;bottom:${mob?141:87}px;left:0;right:0;text-align:center;font-size:${mob?22:18}px;letter-spacing:.06em;color:#327267;font-weight:800}`:''}
    </style><div class="band"></div>${card?`
    ${close?`<div class="cap-top">CARVIO</div>`:''}<div class="lock ${close?'close':''}" dir="${he?'rtl':'ltr'}">${close?'':mark()}<h1>${cardLine}</h1>${close?'':`<p>${esc(subtitle[lang][0])}</p>`}</div><div class="cap-site" dir="ltr">${close?'carvio-pi.vercel.app':(he?'סיור מוצר · 25 שניות':'25-SECOND PRODUCT TOUR')}</div>`:`
    <div class="top">${mark()}<span>${he?'סיור מוצר':'PRODUCT TOUR'}</span></div><h1 class="tit" dir="${he?'rtl':'ltr'}">${esc(beat[lang][i])}</h1><div class="sub" dir="${he?'rtl':'ltr'}">${esc(subtitle[lang][i])}</div><div class="frame"></div><div class="bottom"><span>${he?'נתוני דוגמה':'SAMPLE DATA'}</span><div class="ticks">${dots}</div></div>`}</html>`);
   await page.screenshot({path:bg,animations:'disabled'});
   const clip=join(dir,`cut-${i}.mp4`); cuts.push(clip);
   const input=card?summit:join(captures,variant,`scene-${i}.mkv`);
   const timing=card?(close?'trim=start=5:end=8,setpts=(PTS-STARTPTS)*1.333333':'trim=start=0.20:end=2.25,setpts=PTS-STARTPTS'):'';
   const resize=card?`scale=${w}:${h}:flags=lanczos`:`crop=iw-10:ih-8:5:4,scale=${w}:${h}:flags=lanczos`;
   const smooth=card?'':`fade=t=in:st=0:d=0.12:color=0xf4fbf8,`;
   const vf=`[1:v]${timing?timing+',':''}${resize},fps=${fps},${smooth}setsar=1,tpad=stop_duration=1:stop_mode=clone[s];[0:v][s]overlay=${x}:${y}[out]`;
   exec(['-loop','1','-framerate',String(fps),'-i',bg,'-i',input,'-filter_complex',vf,'-map','[out]','-an','-t',String(duration[i]),'-c:v','libx264','-threads','2','-preset','fast','-crf','23','-pix_fmt','yuv420p',clip]);
  }
  await page.close();
  const list=join(dir,'cuts.txt'); await writeFile(list,cuts.map((_,i)=>`file 'cut-${i}.mp4'`).join('\n'));
  const path=join(output,`carvio-demo-${variant}.mp4`);
  exec(['-f','concat','-safe','0','-i',list,'-i',music,'-c:v','copy','-c:a','aac','-b:a','96k','-ac','1','-t','25','-movflags','+faststart',path]);
  console.log(path);
 }
} finally { await browser.close(); }
function mark(){return `<span class="mark"><svg viewBox="0 0 32 32" aria-hidden="true"><path fill="none" stroke="#108575" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" d="M3 25 13 13l5 6 4-4 7 10M14 13l7-9 8 9"/></svg>CARVIO</span>`;}
// Original synthesized bed, with no external recordings, packs, samples or license dependency.
function originalBed(){
 const hz=44100,n=25*hz,p=Buffer.alloc(44+n*2);p.write('RIFF');p.writeUInt32LE(p.length-8,4);p.write('WAVEfmt ',8);p.writeUInt32LE(16,16);p.writeUInt16LE(1,20);p.writeUInt16LE(1,22);p.writeUInt32LE(hz,24);p.writeUInt32LE(hz*2,28);p.writeUInt16LE(2,32);p.writeUInt16LE(16,34);p.write('data',36);p.writeUInt32LE(n*2,40);
 const seq=[[52,55,59,64],[48,52,55,60],[55,59,62,67],[50,54,57,62]];
 const rate=m=>440*2**((m-69)/12), sine=(f,t)=>Math.sin(2*Math.PI*f*t);
 let rng=1337;
 for(let j=0;j<n;j++){
  const t=j/hz, meter=t/.5, beat=Math.floor(meter), chord=seq[Math.floor(beat/4)%4], pulse=(t%.5), phrase=t%2;
  const ar=rate(chord[[0,2,1,3,2,1,3,2][Math.floor(t/.25)%8]]+12), phase=t%.25;
  rng=(Math.imul(1664525,rng)+1013904223)>>>0;
  const note=(sine(ar,phase)+.19*sine(ar*2,phase))*Math.min(1,phase/.012)*Math.exp(-phase*13)*.053;
  const chordPad=chord.map((m,k)=>sine(rate(m),phrase)+.13*sine(rate(m)*2,phrase+k*.02)).reduce((a,b)=>a+b,0)*Math.min(1,phrase/.14,(2-phrase)/.2)*.014;
  const bass=sine(rate(chord[0]-12),pulse)*Math.min(1,pulse/.012)*Math.exp(-pulse*7)*.085;
  const kick=Math.sin(2*Math.PI*(56*pulse+1.6*(1-Math.exp(-pulse*39))))*Math.exp(-pulse*27)*.095;
  const tick=(rng/2147483648-1)*Math.exp(-(t%.25)*100)*.026;
  const fade=Math.min(1,t/.26,(25-t)/.60);
  p.writeInt16LE(Math.round((note+chordPad+bass+kick+tick)*fade*32767),44+j*2);
 }
 return p;
}
