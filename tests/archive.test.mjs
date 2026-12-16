import test from 'node:test';
import assert from 'node:assert/strict';
import vault from '../public/archive.js';
import handler from '../api/index.mjs';
import request from 'supertest';
const item={title:'Midterm',folder:'중간',favorite:true,created_at:'2026-12-16T15:30:00Z',grade:'고2',level:'상'};
const payload={version:1,school:'학교',student:true,theme:'B',cols:2,size:12,mode:'teacher',rows:[{score:4.5,ask:'질문',body:'본문',answer:'②',why:'해설'}]};
test('archive assets are served with the correct content type',async()=>{
 await request(handler).get('/archive.js?v=1').expect(200).expect('Content-Type',/javascript/);
 await request(handler).get('/archive.css?v=1').expect(200).expect('Content-Type',/css/);
});
test('search folder and title with combined filters and Korean dates',()=>{
 const f={query:'중간',star:true,date:'2026-12-17',folder:':중간',grade:'고2',level:'상'};
 const data=[item,...Object.entries({folder:'다른 반',grade:'중1',level:'최상',favorite:false,created_at:'2026-12-16T14:00:00Z'}).map(([k,v])=>({...item,[k]:v}))];
 assert.deepEqual(vault.filter(data,f),[item]);
 assert.deepEqual(vault.filter(data,{...f,query:' midTERM '}),[item]);
 assert.equal(vault.filter(data,{query:'',folder:':'}).length,0);
});
test('reject empty, invalid, remote logo and oversized sheets',()=>{
 vault.validate(payload);
 for(const change of [{rows:[]},{logo:'https://example.org'},{size:8},{version:2},{school:'A'.repeat(1000001)}])
  assert.throws(()=>vault.validate({...payload,...change}));
});
test('account listing excludes answers, writes require version match and reopening does not debit',async()=>{
 const calls=[],record={...item,id:'abc',updated_at:'2026-12-16T00:00:00+00:00',payload};
 const store=vault.cloud('member-id',async(...args)=>{calls.push(args);return args[2]==='DELETE'?[]:[record]});
 await store.list();assert.ok(!calls[0][1].includes('payload'));
 assert.deepEqual((await store.read('abc')).payload,payload);
 await store.write(record,{favorite:false});
 assert.match(calls.at(-1)[1],/id=eq.abc&updated_at=eq.*%2B/);
 await assert.rejects(store.write(record),/다른 창/);
 await store.write(null,{...item,payload});
 assert.equal(calls.at(-1)[2],'POST');
 assert.ok(calls.every(([user,url])=>user==='member-id'&&!url.includes('wallet')));
});
