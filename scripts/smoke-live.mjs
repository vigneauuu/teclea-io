// Optional integration test against a running local/hosted installation.
// Creates two clearly labeled test accounts. Never prints their credentials.
// Run manually; it is intentionally not part of the default unit-test command.
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {setTimeout as pause} from 'node:timers/promises';
const base=process.argv[2];
if(!base||!/^https?:\/\//.test(base))throw new Error('Usage: node scripts/smoke-live.mjs <site-url>');
const suffix=randomBytes(4).toString('hex');
function client(label){
 const username=`qa_live_${suffix}_${label}`,password=randomBytes(24).toString('base64url');let cookie='',csrf='';
 return {username,async request(path,body){
  const r=await fetch(new URL('/api/'+path,base),{method:body===undefined?'GET':'POST',redirect:'manual',headers:{'Content-Type':'application/json',Cookie:cookie,'X-CSRF-Token':csrf},body:body===undefined?undefined:JSON.stringify(body)});
  const set=r.headers.getSetCookie().find(c=>c.startsWith('teclea_session='));if(set)cookie=set.split(';')[0];
  const data=await r.json();if(data.csrf)csrf=data.csrf;
  assert.equal(r.status,200,`${path}: ${r.status} ${data.error||''}`);return {data,headers:r.headers};
 },async register(){const r=await this.request('register',{username,password});assert.match(r.headers.get('Set-Cookie'),/HttpOnly/);if(base.startsWith('https:'))assert.match(r.headers.get('Set-Cookie'),/Secure/);assert.equal((await this.request('session')).data.user?.username,username);},
 async login(){await this.request('login',{username,password});await this.request('session');},
 async remove(){await this.request('account/delete',{confirm:username,password});}};
}
const page=await fetch(base,{redirect:'manual'});assert.equal(page.status,200);assert.match(await page.text(),/Teclea\.io/);
const anonymous=await fetch(new URL('/api/session',base));assert.equal((await anonymous.json()).user,null);
const a=client('a'),b=client('b');await a.register();await b.register();
const lesson=(await a.request('lessons')).data.lessons[0];
await a.request('preferences',{layout:'latam',geometry:'iso',sound:false,tutorialStep:3,tutorialDone:true,custom:{}});
await a.request('attempt',{lesson:0,total:lesson.text.length,errors:0,duration:30});
await a.request('logout',{});await a.login();const recovered=(await a.request('session')).data;
assert.equal(recovered.progress[0].passed,1);assert.equal(recovered.preferences.tutorialDone,true);
assert.equal((await b.request('session')).data.progress.length,0);
const room=(await a.request('duels/create',{})).data.duel;const code=room.code;
await b.request('duels/join',{code});await a.request('duels/ready',{code});
const ready=(await b.request('duels/ready',{code})).data.duel;assert.ok(ready.starts);
// Wait beyond the countdown and the server's maximum-pace sanity bound.
await pause(Math.max(0,ready.starts-Date.now()+6000));
await b.request('duels/input',{code,events:room.text.slice(0,12).split('').map((key,i)=>({seq:i+1,key}))});
let result;
for(let offset=0;offset<room.text.length;offset+=60){result=(await a.request('duels/input',{code,events:room.text.slice(offset,offset+60).split('').map((key,i)=>({seq:offset+i+1,key}))})).data.duel;}
assert.equal(result.winner,a.username);assert.equal(result.ended,true);
const other=(await b.request('duels/state?code='+code)).data.duel;assert.equal(other.winner,a.username);assert.equal(other.ended,true);
try{await a.remove();await b.remove();}catch{await a.request('logout',{});await b.request('logout',{});}
console.log(JSON.stringify({url:base,anonymousPage:true,registration:true,secureCookie:base.startsWith('https:'),savedSoloAndTutorial:true,accountIsolation:true,duelWinnerShared:true,testAccounts:[a.username,b.username]},null,2));
