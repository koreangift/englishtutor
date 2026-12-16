import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import handler from '../server.mjs';
test('studio and library routes',async()=>{
 for(const url of ['/','/index.html','/library.html','/studio.js','/account.js','/studio.css','/app.js','/style.css']){
 let status,body;
 await handler({method:'GET',url,headers:{host:'localhost'}},{setHeader(){},writeHead(n){status=n},end(b){body=b}});
 assert.equal(status,200);assert.ok(body.length>0);
 }
});
test('sample, selection, generation, answers and clearing',()=>{
 class Element{
 children=[];value='';
 append(...c){this.children.push(...c)}
 replaceChildren(...c){this.children=c}
 scrollIntoView(){}
 focus(){}
 }
 const nodes={},get=id=>nodes[id]??=new Element();
 const document={getElementById:get,createElement:()=>new Element(),querySelectorAll:()=>get('items').children.map(a=>a.children[2])};
 vm.runInNewContext(readFileSync(new URL('../public/studio.js',import.meta.url),'utf8'),{document});
 get('sample').onclick();
 const groups=get('types').children;
 assert.equal(groups.length,6);
 const tabs=get('presets').children;
 const fields=groups.map(g=>g.children[0].children[2].children[1]);
 for(const [i,expected] of [[0,[3,2,1,1,1,2]],[1,[1,1,3,2,3,0]],[2,[0,0,0,0,0,10]],[3,[2,2,2,2,1,1]]]){
   tabs[i].onclick();
   assert.deepEqual(fields.map(f=>Number(f.value)),expected);
   assert.equal(get('amount').textContent,'10문제');
   assert.equal(get('cost').textContent,'1,000원');
   get('make').onclick();assert.equal(get('output').hidden,false);
 }
 const panel=groups[1].children;
 panel[0].children[1].onclick();assert.equal(panel[1].hidden,false);
 fields[1].value='4';fields[1].oninput();assert.equal(get('amount').textContent,'12문제');
 assert.equal(tabs[4].ariaPressed,'true');
 const allRows=groups.flatMap(g=>g.children[1].children);
 assert.equal(allRows.length,16);
 const inputs=allRows.map(r=>r.children[1].children);
 const rows=['문장 삽입','글의 순서','단어 빈칸','어순 배열'].map(t=>inputs.find(v=>v[1].ariaLabel===t+' 문제 수'));
 function basic(){get('reset').onclick();for(const r of rows)r[2].onclick()}
 basic();
 assert.equal(get('amount').textContent,'4문제');
 assert.equal(get('cost').textContent,'400원');
 get('reset').onclick();assert.equal(get('cost').textContent,'0원');basic();
 for(let i=0;i<100;i++){
 get('make').onclick();assert.equal(get('items').children.length,4);
 const answers=document.querySelectorAll();assert.ok(answers.every(p=>p.hidden));get('answers').onclick();assert.ok(answers.every(p=>!p.hidden));
 }

 const set=(i,n)=>{rows[i][1].value=String(n);rows[i][1].oninput()};
 set(0,2);set(1,2);set(2,4);set(3,1);rows[3][2].onclick();
 assert.equal(get('amount').textContent,'10문제');
 get('make').onclick();assert.equal(get('items').children.length,10);
 assert.equal(new Set(get('items').children.slice(4,8).map(a=>a.children[1].split('\n')[0])).size,4);
 assert.equal(get('cost').textContent,'1,000원');
 set(0,0);assert.equal(get('cost').textContent,'800원');get('make').onclick();assert.equal(get('items').children.length,8);
 set(0,5);assert.equal(get('cost').textContent,'—');get('make').onclick();assert.match(get('status').textContent,/최대 4/);
 set(0,1.5);assert.match(get('status').textContent,/정수/);
 set(0,1);rows[0][0].onclick();assert.equal(get('amount').textContent,'8문제');
 const more=inputs.filter(r=>!rows.includes(r)).map(r=>r[1]);
 assert.equal(more.length,12);
 for(const input of more){input.value='1';input.oninput()}
 assert.equal(get('amount').textContent,'20문제');
 assert.equal(get('cost').textContent,'2,000원');
 for(const grade of ['중1','중2','중3','고1','고2','고3']){
   for(const level of ['하','중','상','최상']){
     get('grade').value=grade;get('level').value=level;get('level').onchange();
     get('make').onclick();
     const prompt=get('requestText').value;
     assert.ok(prompt.includes(grade+' 영어, 난이도 '+level));
     assert.ok(prompt.includes('빈칸 추론 1문제')&&prompt.includes('조건부 영작 1문제'));
     assert.equal(get('items').children.length,8);
     assert.equal(get('items').children[0].children[1].includes('힌트 ·'),level==='하');
   }
 }
 get('reset').onclick();
 more[2].value='1';more[2].oninput();
 more[10].value='1';more[10].oninput();
 get('make').onclick();
 const evidence='A school library used to place',why='도서관의 배치에 대한 설명입니다.';
 const item={type:'빈칸 추론',ask:'빈칸에 알맞은 말은?',body:'A school ___ used to place',evidence,why,options:['library','garden','bus','gym','pool'],answer:1,reasons:Array(5).fill(why)};
 const essay={type:'서술형 영작',ask:'영작하시오.',body:'학교 도서관을 묘사하세요.',evidence,why,answer:'A school library used to place books near the entrance.',rubric:'어법과 내용 각 1점'};
 function review(a,b=essay){
   get('reply').value=JSON.stringify([a,b]);get('review').onclick();
   return get('reviewStatus').textContent;
 }
 assert.match(review({...item,answer:[1,2]}),/정답 번호/);
 assert.match(review({...item,evidence:'Not in text'}),/근거/);
 assert.match(review({...item,options:Array(5).fill('same')}),/보기/);
 assert.match(review(item,{...essay,rubric:''}),/채점/);
 assert.match(review(item),/반영 완료/);
 assert.match(review(item),/반영 완료/);
 assert.equal(get('items').children.length,2);
 get('answers').onclick();
 assert.match(get('items').children[0].children[2].textContent,/① library/);
 assert.match(get('items').children[1].children[2].textContent,/각 1점/);
 tabs[2].onclick();set(3,0);get('make').onclick();
 assert.equal(get('items').children.length,0);
 assert.equal(get('task').hidden,false);
 get('reset').onclick();assert.equal(get('amount').textContent,'0문제');
 get('clear').onclick();assert.equal(get('output').hidden,true);
});
