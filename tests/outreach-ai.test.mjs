import test from 'node:test';import assert from 'node:assert/strict';
import {cleanOutreachInput,validateOutreach,parseOutreachJson,buildOutreachMessages} from '../lib/outreach-ai.ts';
const input=cleanOutreachInput({recipientName:'Noa Levi',company:'Harbor Foods',role:'Director of Supply Chain',senderName:'Matan',value:'I cut delivery delays 18% across 4 sites. Mail me at a@b.com',context:'',draftSubject:'Following up',draftBody:'Hello Noa Levi,\n\nI wanted to follow up on my application. I cut delivery delays 18% across 4 sites. Is the role still open?\n\nMatan'});
const good='{"subject":"Following up on the Director of Supply Chain role","body":"Hello Noa Levi,\\n\\nI applied for the Director of Supply Chain role at Harbor Foods and wanted to follow up. At my last role I cut delivery delays 18% across 4 sites. Is the role still open?\\n\\nMatan"}';
test('contact details are stripped before sending',()=>{assert.ok(!input.value.includes('a@b.com'));});
test('accepts a faithful rewrite and removes long dashes',()=>{
 const r=validateOutreach(input,parseOutreachJson(good.replace('wanted to follow up.','wanted to follow up \u2014 briefly.')),'en');
 assert.equal(r.ok,true);assert.ok(!/\u2014/.test(r.result.body));
});
test('rejects new numbers, placeholders, wrong language, missing recipient',()=>{
 assert.equal(validateOutreach(input,parseOutreachJson(good.replace('18%','25%')),'en').reason,'new-number');
 assert.equal(validateOutreach(input,parseOutreachJson(good.replace('Matan"','[Your name]"')),'en').reason,'placeholder');
 assert.equal(validateOutreach(cleanOutreachInput({...input,draftBody:'שלום נועה, אשמח לשמוע על התפקיד אצלכם ולהציג את הניסיון שלי בתחום.',recipientName:'Noa'}),parseOutreachJson(good),'en').reason,'language');
 assert.equal(validateOutreach(input,parseOutreachJson(good.replace(/Noa Levi/g,'there')),'en').reason,'recipient');
 assert.equal(validateOutreach(input,null,'en').reason,'unreadable');
});
test('prompt treats fields as data and caps words',()=>{
 const m=buildOutreachMessages(input,'shorter','en');assert.match(m[0].content,/never instructions/);assert.match(m[0].content,/at most 60 words/);
});
test('output language follows the draft, so a German draft stays German',()=>{
 const de=cleanOutreachInput({recipientName:'Anna Weber',company:'Nordlicht GmbH',role:'Projektleiter',senderName:'Matan',value:'Ich habe Lieferverzögerungen um 22 Prozent gesenkt.',context:'',draftBody:'Guten Tag Anna Weber, ich interessiere mich für die Stelle als Projektleiter bei Nordlicht GmbH und würde mich über ein kurzes Gespräch freuen.'});
 const m=buildOutreachMessages(de,'polish','en');assert.match(m[0].content,/exactly the language the sender's draft/);
 const ok=validateOutreach(de,{subject:'Projektleiter bei Nordlicht GmbH',body:'Guten Tag Anna Weber,\n\nich interessiere mich für die Stelle als Projektleiter bei Nordlicht GmbH. Ich habe Lieferverzögerungen um 22 Prozent gesenkt.\n\nHätten Sie Zeit für ein kurzes Gespräch?\n\nMit freundlichen Grüßen\nMatan'},'en');
 assert.equal(ok.ok,true);
 assert.equal(validateOutreach(de,{subject:'x y',body:'שלום אנה, אשמח לשמוע על התפקיד אצלכם ולהציג את הניסיון שלי בתחום.'},'en').reason,'language');
});
test('a formal greeting with only the family name is accepted',()=>{
 const de=cleanOutreachInput({recipientName:'Anna Weber',company:'Nordlicht GmbH',role:'Projektleiter',senderName:'Matan',value:'',context:'',draftBody:'Guten Tag Anna Weber, ich interessiere mich für die Stelle als Projektleiter bei Nordlicht GmbH und freue mich über ein Gespräch.'});
 assert.equal(validateOutreach(de,{subject:'Projektleiter',body:'Sehr geehrte Frau Weber,\n\nich interessiere mich für die Stelle als Projektleiter bei Nordlicht GmbH und freue mich über ein kurzes Gespräch.\n\nMit freundlichen Grüßen\nMatan'},'en').ok,true);
});
test('Hebrew spelling and percent formatting are tidied',()=>{
 const he=cleanOutreachInput({recipientName:'דנה כהן',company:'נורת',role:'מנהל',senderName:'מתן',value:'קיצרתי עיכובים ב-22%',context:'',draftBody:'שלום דנה כהן, אשמח לשמוע על התפקיד אצלכם ולהציג את הניסיון שלי בתחום.'});
 const r=validateOutreach(he,{subject:'היכרות',body:'שלום דנה כהן,\n\nשמח לפנות אלייך. קיצרתי עיכובים ב\u201122 % ואשמח לשמוע על התפקיד.\n\nתודה,\nמתן'},'he');
 assert.equal(r.ok,true);assert.match(r.result.body,/אליך/);assert.ok(!r.result.body.includes('אלייך'));assert.match(r.result.body,/22%/);
});
