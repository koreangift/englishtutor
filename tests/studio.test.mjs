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
 for(let i=0;i<100;i++){
 get('make').onclick();assert.equal(get('items').children.length,4);
 const answers=document.querySelectorAll();assert.ok(answers.every(p=>p.hidden));get('answers').onclick();assert.ok(answers.every(p=>!p.hidden));
 }
 get('clear').onclick();assert.equal(get('output').hidden,true);
});
