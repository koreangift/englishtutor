import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const script=readFileSync(new URL('../public/account.js',import.meta.url),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function setup(hash='', protocol='http:',wallet={}){
 const requests=[], elements={}, sessionStorage={setItem(k,v){this[k]=v},getItem(k){return this[k]},removeItem(k){delete this[k]}};
 const get=id=>elements[id]??={children:[],value:'',showModal(){this.open=true},append(x){this.children.push(x)},replaceChildren(){this.children=[]}};
 const fetch=async(url,options)=>{
  requests.push([url,options]);
  const result=url.includes('et_wallet')?wallet:url.includes('token?')?{access_token:'mock'}:url.includes('/user')?{id:'user1',email:'test@example.org'}:url.includes('/credits')?[{balance:3}]:{};
  return Response.json(result);
 };
 vm.runInNewContext(script,{AbortSignal,URLSearchParams,history:{replaceState(){}},document:{getElementById:get,createElement:()=>({})},location:{hash,protocol},sessionStorage,fetch});
 return {get,requests,submit:async()=>{get('memberForm').onsubmit({preventDefault(){}});await tick()}};
}
test('signup, email verification prompt, login, owner credits and logout',async()=>{
 const {get,requests,submit}=setup();
 get('account').onclick();get('memberLinks').children[0].onclick();
 get('memberEmail').value='test@example.org';get('memberPassword').value='example-only';await submit();
 assert.match(requests[0][0],/signup$/);assert.equal(get('memberPassword').value,'');
 get('memberPassword').value='example-only';await submit();
 assert.match(get('account').textContent,/3문제/);assert.match(requests.at(-1)[0],/user_id=eq.user1/);
 assert.equal(requests.at(-1)[1].headers.Authorization,'Bearer mock');
 get('memberLinks').children[1].onclick();await tick();assert.match(get('account').textContent,/로그인/);
});
test('member dashboard uses the authenticated wallet, supports rename and hides expired plans',async()=>{
 const w={balance:287,base:0,quota:350,used:63,month:63,plan:'monthly',expires:'2027-01-15',cycleEnd:'2027-01-15',history:[]};
 const {get,requests,submit}=setup('','http:',w);
 get('account').onclick();await submit();
 assert.equal(get('memberTitle').textContent,'마이페이지');
 assert.equal(get('monthUsed').textContent,'63문제');
 assert.equal(get('remaining').textContent,'287문제');
 assert.equal(get('planName').textContent,'월간회원');
 get('editProfile').onclick();get('displayName').value=' Jane ';
 await get('saveName').onclick();
 const req=requests.find(([url])=>url.endsWith('et_rename'));
 assert.deepEqual(JSON.parse(req[1].body),{p_name:'Jane'});
 assert.equal(req[1].headers.Authorization,'Bearer mock');
 Object.assign(w,{plan:null,quota:0,expires:null,balance:0});
 get('memberLinks').children[0].onclick();await tick();
 assert.equal(get('planEnd').textContent,'활성 구독 없음');
 assert.equal(get('remaining').textContent,'0문제');
});
test('recovery link submits new password only with recovery token',async()=>{
 const {get,requests,submit}=setup('#type=recovery&access_token=example');
 get('memberPassword').value='example-only';await submit();
 assert.equal(requests[0][1].method,'PUT');assert.equal(requests[0][1].headers.Authorization,'Bearer example');
 assert.equal(get('memberTitle').textContent,'로그인');
});
test('offline preview never submits credentials',async()=>{
 const {get,requests,submit}=setup('','file:');get('account').onclick();await submit();
 assert.equal(get('memberForm').hidden,true);assert.equal(requests.length,0);
});
