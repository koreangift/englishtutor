import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import handler from '../api/index.mjs';
import {generateExam} from '../exam.mjs';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const input={passage:'A school library used to place books near the entrance.',grade:'고1',level:'중',counts:[0,0,0,0,1,...Array(11).fill(0)],consent:true};
const q={type:'어법상 틀린 것',ask:'틀린 것은?',body:'A school library used to places books near the entrance.',options:['school','used','places','books','near'],answer:'3',why:'동사원형을 씁니다.',evidence:'A school library used to place',rubric:'',reasons:Array(5).fill('보기 해설')};
const check={number:1,pass:true,issue:'',solution:'3'};
test('invalid size and missing review never publish',async()=>{
 await assert.rejects(generateExam({...input,counts:input.counts.map(()=>1)},assert.fail),/10문제/);
 await assert.rejects(generateExam(input,async()=>({questions:[q],reviews:[]})),/불완전/);
});
test('Nest locks disabled and unauthorized requests, then performs two mocked calls',async t=>{
 const api=request(handler);
 delete process.env.EXAM_AI_ENABLED;
 await api.get('/api/exam').expect(200,{enabled:false});
 await api.post('/api/exam').send(input).expect(503);
 Object.assign(process.env,{EXAM_AI_ENABLED:'true',OPENAI_API_KEY:'dummy',EXAM_OWNER_ID:'owner'});
 let calls=0;
 t.mock.method(globalThis,'fetch',async(url,init)=>{
  if(url.endsWith('/auth/v1/user'))return Response.json({id:init.headers.authorization.slice(7)});
  assert.equal(url,'https://api.openai.com/v1/responses');
  const payload=JSON.parse(init.body);
  assert.equal(payload.store,false);
  assert.equal(payload.text.format.strict,true);
  calls++;
  if(calls===2)assert.deepEqual(JSON.parse(payload.input).questions,[q]);
  return Response.json({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify(calls===1?{questions:[q]}:{reviews:[check]})}]}]});
 });
 await api.post('/api/exam').send(input).expect(401);
 await api.post('/api/exam').set('Authorization','Bearer visitor').send(input).expect(403);
 await api.post('/api/exam').set('Authorization','Bearer owner').send({...input,consent:false}).expect(400);
 assert.equal(calls,0);
 const {body}=await api.post('/api/exam').set('Authorization','Bearer owner').send(input).expect(200);
 assert.equal(calls,2);
 assert.equal(body.questions[0].issue,'');
 assert.equal(body.questions[0].answer,3);
});
test('answer disagreement blocks printing until teacher approval, edits trigger another hold',async()=>{
 const questions=await generateExam(input,async()=>({questions:[q],reviews:[{...check,solution:'4'}]}));
 assert.match(questions[0].issue,/다릅니다/);
 class Element{
  children=[];value='';
  append(...c){this.children.push(...c)}
  replaceChildren(...c){this.children=c}
  scrollIntoView(){}
 }
 const nodes={},get=id=>nodes[id]??=new Element();
 const document={getElementById:get,createElement:()=>new Element()};
 const context={document,sessionStorage:{getItem:()=> 'stub'},fetch:async()=>({ok:true,json:async()=>({enabled:true,questions})})};
 const charges=[];
 context.crypto={randomUUID:()=> 'request1'};
 context.etMember={check:async()=>{},debit:async(...args)=>{charges.push(args);if(charges.length===1)throw Error()}};
 vm.runInNewContext(readFileSync(new URL('../public/studio.js',import.meta.url),'utf8'),context);
 get('source').value=input.passage;get('cloud').checked=true;
 vm.runInNewContext('controls.forEach((c,i)=>c.set(i===4?1:0))',context);
 await get('make').onclick();
 assert.equal(get('print').hidden,true);
 assert.equal(charges.length,0);
 const [retry,editor]=get('editors').children;
 assert.equal(editor.open,true);
 editor.children.at(-1).onclick();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(retry.hidden,false);
 retry.onclick();
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(charges,[['stub','request1',1],['stub','request1',1]]);
 assert.equal(get('print').hidden,false);
 const field=editor.children[2].children[0];field.value='';field.oninput();
 editor.children.at(-1).onclick();
 assert.equal(get('print').hidden,true);
 assert.match(get('auditNote').textContent,/형식 검사 보류/);
});
