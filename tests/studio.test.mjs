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
 get('sample').onclick();get('all').onclick();
 assert.equal(get('amount').textContent,'4문제');
 assert.equal(get('cost').textContent,'400원');
 get('all').onclick();assert.equal(get('cost').textContent,'0원');get('all').onclick();
 for(let i=0;i<100;i++){
 get('make').onclick();assert.equal(get('items').children.length,4);
 const answers=document.querySelectorAll();assert.ok(answers.every(p=>p.hidden));get('answers').onclick();assert.ok(answers.every(p=>!p.hidden));
 }
 const rows=get('types').children.map(r=>r.children[1].children);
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
 const more=get('advanced').children.map(r=>r.children[1].children[1]);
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
 get('all').onclick();get('all').onclick();get('make').onclick();
 assert.equal(get('items').children.length,0);
 assert.equal(get('task').hidden,false);
 get('resetExtra').onclick();assert.equal(get('amount').textContent,'0문제');
 get('clear').onclick();assert.equal(get('output').hidden,true);
});
