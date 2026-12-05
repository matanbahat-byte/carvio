import test from 'node:test';import assert from 'node:assert/strict';
import {generateSocialPost,postHashtags} from '../lib/social-post.ts';
const base={platform:'LinkedIn',topic:'Lessons from cutting delivery delays by 18%',audience:'operations leaders',goal:'Share expertise',tone:'Thoughtful',length:'Medium',keyPoint:'Small fixes at each site beat one big project',callToAction:'Comment with your biggest delay'};
test('post uses only the typed words, no filler and no dash',()=>{
 const out=generateSocialPost(base,'en');
 assert.ok(out.includes('Small fixes at each site beat one big project.'));
 assert.ok(out.includes('Comment with your biggest delay'));
 assert.ok(!/—|–/.test(out));assert.ok(!out.includes('intentional movement'));
 assert.ok(out.includes('thinking about lessons from cutting'));
});
test('hashtags skip short and filler words',()=>{
 assert.deepEqual(postHashtags('Lessons from cutting delivery delays by 18%','en','LinkedIn'),['#Cutting','#Delivery','#Delays']);
 assert.ok(!postHashtags('How to lead','en','Facebook').includes('#How'));
});
test('length changes the draft and hebrew stays hebrew',()=>{
 const short=generateSocialPost({...base,length:'Short'},'en'),long=generateSocialPost({...base,length:'Long'},'en');
 assert.ok(long.length>short.length);assert.ok(!short.includes('operations leaders'));assert.ok(long.includes('1. What is already working?'));
 const he=generateSocialPost({...base,topic:'ניהול שרשרת אספקה',audience:'מנהלי לוגיסטיקה',keyPoint:'תיקונים קטנים עדיפים',callToAction:''},'he');
 assert.ok(he.includes('מה הניסיון שלכם?'));assert.ok(!/[A-Za-z]{6,}/.test(he.replace(/#CareerGrowth/,'')));
});
