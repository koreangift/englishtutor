import test from 'node:test';
import assert from 'node:assert/strict';
import paper from '../public/paper.js';
import handler from '../api/index.mjs';
import request from 'supertest';
const rows=[{ask:'발문 & <보기>',body:'A school day.',answer:'secret_answer',why:'secret_explanation',score:4.5}];
const settings={title:'영어 실전',school:'우리 학교',cols:2,size:11,student:true,rows};
test('Nest serves the worksheet editor and styles',async()=>{
 await request(handler).get('/paper.js').expect(200,/paperPdf/);
 await request(handler).get('/paper.css').expect(200,/paperControls/);
});
test('Word, copy and canvas isolate student, teacher and answer content across designs',async()=>{
 for(const theme of ['A','B','C'])for(const mode of ['student','teacher','key']){
  const s={...settings,theme,mode};
  const file=await paper.word(s).arrayBuffer();
  const doc=Buffer.from(file).toString();
  assert.equal(doc.slice(0,2),'PK');
  assert.match(doc,/w:cols w:num="2"/);
  assert.match(doc,/NUMPAGES/);
  if(mode!=='key')assert.match(doc,/&amp; &lt;보기&gt;/);
  const pages=paper.layout(s,{measureText:t=>({width:t.length*6})});
  for(const text of [doc,paper.asText(s),JSON.stringify(pages)]){
   assert.equal(text.includes('secret_answer'),mode!=='student');
   assert.equal(text.includes('secret_explanation'),mode!=='student');
   assert.equal(text.includes('A school day.'),mode!=='key');
   assert.ok(text.includes('4.5점'));
  }
 }
});
test('long passages flow across columns and pages without losing text',()=>{
 for(const cols of [1,2])for(const size of [9,14]){
  const s={...settings,cols,size,mode:'student',theme:'B',rows:[{...rows[0],body:'x'.repeat(7000)}]};
  const pages=paper.layout(s,{measureText:t=>({width:t.length*size*.6})});
  assert.ok(pages.length>=2);
  assert.equal(pages.flat().map(o=>o.txt||'').join('').match(/x/g).length,7000);
  assert.ok(pages.flat().every(o=>!o.txt||o.y<800));
 }
});
test('a short two-column paper starts the second question at the right',()=>{
 const [page]=paper.layout({...settings,theme:'A',mode:'student',rows:[...rows,...rows]},{measureText:t=>({width:t.length*5})});
 const [left,right]=page.filter(o=>o.first);
 assert.ok(left.x<right.x);
 assert.equal(left.y,right.y);
});
test('PDF xref points to each object',async()=>{
 const data=Buffer.from(await paper.pdf(3,()=>({width:1,height:1,data:new Uint8Array([255,216,255,217])})).arrayBuffer()).toString('latin1');
 const start=Number(data.split('startxref\n')[1].split('\n')[0]);
 assert.match(data.slice(start),/^xref\n0 12/);
 data.slice(start).split('\n').slice(3,14).forEach((line,i)=>assert.ok(data.slice(Number(line.slice(0,10))).startsWith((i+1)+' 0 obj')));
});
