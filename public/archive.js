(()=>{
'use strict';
const meta='id,title,folder,grade,level,favorite,qty,created_at,updated_at';
const conflict='다른 창에서 변경되었거나 삭제됐습니다. 새로고침 후 다시 열어 주세요.';
const dateKey=iso=>new Date(Date.parse(iso)+9*3600000).toISOString().slice(0,10);
function filter(items,f){
 const q=f.query.trim().toLowerCase();
 return items.filter(r=>(!f.star||r.favorite)&&(!f.grade||r.grade===f.grade)&&(!f.level||r.level===f.level)
  &&(!f.date||dateKey(r.created_at)===f.date)&&(!f.folder||f.folder===':'+r.folder)
  &&(r.title+' '+r.folder).toLowerCase().includes(q));
}
function validate(p){
 if(!p||p.version!==1||!['A','B','C'].includes(p.theme)||![1,2].includes(p.cols)||![9,10,11,12,13,14].includes(p.size)
 ||!['student','key','teacher'].includes(p.mode)||typeof p.school!=='string'||typeof p.student!=='boolean'
 ||!Array.isArray(p.rows)||!p.rows.length||p.rows.length>300||p.rows.some(q=>!q||!['ask','body','answer','why'].every(k=>typeof q[k]==='string'&&q[k].trim())||!Number.isFinite(q.score)||q.score<0||q.score>100)
 ||(p.logo&&!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(p.logo)))throw Error('시험지 데이터나 문항 형식을 확인하세요.');
 if(new TextEncoder().encode(JSON.stringify(p)).length>1000000)throw Error('시험지가 너무 큽니다. 로고나 문항 수를 줄여 주세요.');
}
function cloud(owner,call){
 const request=(query,method,data)=>call(owner,query,method,data);
 return {
  async list(){
   const all=[];
   for(let offset=0;;offset+=200){
    const part=await request('select='+meta+'&order=updated_at.desc,id.asc&limit=200&offset='+offset);
    all.push(...part);if(part.length<200)return all;
   }
  },
  async read(id){
   const [row]=await request('select='+meta+',payload&id=eq.'+encodeURIComponent(id));
   if(!row)throw Error(conflict);return row;
  },
  async write(before,data){
   const match=before?'&id=eq.'+encodeURIComponent(before.id)+'&updated_at=eq.'+encodeURIComponent(before.updated_at):'';
   const [row]=await request('select='+meta+match,!before?'POST':data?'PATCH':'DELETE',data);
   if(!row)throw Error(conflict);return row;
  }
 };
}
function local(){
 async function transaction(write,work){
  const db=await new Promise((resolve,reject)=>{
   const req=indexedDB.open('et.private.papers',1);
   req.onupgradeneeded=()=>req.result.createObjectStore('papers',{keyPath:'id'});
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
  try{return await new Promise((resolve,reject)=>{
   const tx=db.transaction('papers',write?'readwrite':'readonly');
   let result;
   tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(tx.error||Error(conflict));
   work(tx.objectStore('papers'),r=>{result=r},()=>tx.abort());
  })}finally{db.close()}
 }
 return {
  list:()=>transaction(false,(store,done)=>{
   const req=store.getAll();req.onsuccess=()=>done(req.result.map(({payload,...r})=>r).sort((a,b)=>b.updated_at.localeCompare(a.updated_at)));
  }),
  read:id=>transaction(false,(store,done,abort)=>{
   const req=store.get(id);req.onsuccess=()=>req.result?done(req.result):abort();
  }),
  write:(before,data)=>transaction(true,(store,done,abort)=>{
   const save=old=>{
    const now=new Date().toISOString();
    const r={id:crypto.randomUUID(),favorite:false,created_at:now,...old,...data,updated_at:now};
    r.qty=r.payload.rows.length;store.put(r);
    const {payload,...info}=r;done(info);
   };
   if(!before)return save(null);
   const req=store.get(before.id);
   req.onsuccess=()=>{
    if(!req.result||req.result.updated_at!==before.updated_at)return abort();
    if(!data){store.delete(before.id);done(before)}else save(req.result);
   };
  })
 };
}
if(typeof document==='undefined'){module.exports={filter,validate,cloud,dateKey};return}
const $=id=>document.getElementById(id),dialog=$('archive'),saveBox=$('saveSheet');
const elem=(tag,text)=>{const node=document.createElement(tag);node.textContent=text;return node};
const status=text=>{$('archiveStatus').textContent=text};
const error=e=>e.status===401?'인증이 만료됐습니다. 다시 로그인하세요.':e.status===403?'접근 권한을 확인해 주세요.':
 e.status?'서버 처리 실패 · 잠시 후 다시 시도하세요.':e.name==='Error'&&e.message?e.message:'보관함을 사용할 수 없습니다. 연결과 브라우저 저장 공간을 확인하세요.';
const user=()=>globalThis.etMember.archiveUser();
const repository=owner=>owner?cloud(owner,globalThis.etMember.papers):local();
const notice=owner=>owner?'회원 계정에 비공개로 저장합니다.':'이 브라우저에만 저장됩니다. 공용 기기에서는 사용하지 마세요. 사이트 데이터를 지우면 함께 삭제됩니다.';
let owner=null,records=[],star=false,serial=0,job=null,saving=false;
function option(node,text,value){node.append(new Option(text,value))}
for(const key of ['Grade','Level'])for(const item of $(key.toLowerCase()).options)option($('archive'+key),item.text,item.value);
function folders(items){return [...new Set(items.map(x=>x.folder).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ko'))}
function draw(){
 const target=$('archiveList');target.replaceChildren();
 const results=filter(records,{query:$('archiveSearch').value,folder:$('archiveFolder').value,grade:$('archiveGrade').value,
  level:$('archiveLevel').value,date:$('archiveDate').value,star});
 status(records.length?results.length+' / '+records.length+'개 · 최근 수정순 · 저장일은 한국 시간 기준':'저장한 시험지가 없습니다. 시험지 편집에서 ‘보관함에 저장’을 눌러 보세요.');
 for(const r of results){
  const item=elem('div',''),info=elem('div',''),actions=elem('div','');
  item.className='vaultItem';actions.className='vaultActions';
  const sub=elem('div',[r.folder||'미분류',r.grade,'난이도 '+r.level,r.qty+'문항',dateKey(r.created_at)].join(' · '));
  sub.className='vaultMeta';info.append(elem('strong',r.title),sub);
  const repo=repository(owner),ticket=serial;
  function add(name,fn){
   const b=elem('button',name);actions.append(b);
   b.onclick=async()=>{
    b.disabled=true;
    try{await fn()}catch(e){if(ticket===serial)status(error(e))}finally{b.disabled=false}
   };return b;
  }
  add('열기',async()=>{
   const record=await repo.read(r.id);
   if(ticket!==serial||!dialog.open)return;
   validate(record.payload);
   await globalThis.Paper.loadSaved(record,owner);
  });
  add(r.favorite?'★ 즐겨찾기':'☆ 즐겨찾기',async()=>{
   await repo.write(r,{favorite:!r.favorite});if(ticket===serial)await reload();
  }).ariaPressed=String(r.favorite);
  add('이름 · 이동',()=>prepare({record:r,owner,metaOnly:true}));
  add('삭제',async()=>{
   if(!confirm('“'+r.title+'” 시험지를 삭제할까요? 복구할 수 없습니다.'))return;
   await repo.write(r);if(ticket===serial)await reload();
  });
  item.append(info,actions);target.append(item);
 }
}
async function reload(){
 const ticket=++serial;
 $('archiveList').replaceChildren();records=[];status('보관함을 불러오는 중…');
 try{
  const data=await repository(owner).list();
  if(ticket!==serial)return;
  records=data;
  const select=$('archiveFolder'),prev=select.value;
  select.replaceChildren();option(select,'전체 폴더','');option(select,'미분류',':');
  for(const f of folders(data))option(select,f,':'+f);
  select.value=prev;if(select.selectedIndex<0)select.selectedIndex=0;
  draw();
 }catch(e){if(ticket===serial)status(error(e))}
}
function clearFilters(){
 for(const k of ['Search','Date','Grade','Level','Folder'])$('archive'+k).value='';
 star=false;$('onlyStars').ariaPressed='false';$('onlyStars').textContent='☆ 즐겨찾기';
}
function open(){
 try{owner=user()}catch(e){alert(error(e));return}
 const choice=$('locationChoice');
 choice.options[0].disabled=!owner;choice.value=owner?'cloud':'local';
 $('locationNotice').textContent=notice(owner)+' 다시 열거나 다운로드해도 문제 수는 차감되지 않습니다.';
 clearFilters();dialog.showModal();reload();
}
$('archiveOpen').onclick=open;
$('myPapers').onclick=()=>{$('member').close();open()};
$('archiveClose').onclick=()=>dialog.close();
dialog.onclose=()=>{serial++;records=[];$('archiveList').replaceChildren();$('knownFolders').replaceChildren();$('archiveFolder').replaceChildren();clearFilters()};
$('locationChoice').onchange=()=>{
 owner=$('locationChoice').value==='cloud'?user():null;
 $('locationNotice').textContent=notice(owner);clearFilters();reload();
};
$('archiveRefresh').onclick=reload;
$('archiveClear').onclick=()=>{clearFilters();draw()};
$('onlyStars').onclick=()=>{star=!star;$('onlyStars').ariaPressed=String(star);$('onlyStars').textContent=(star?'★':'☆')+' 즐겨찾기';draw()};
for(const k of ['Search','Date','Grade','Level','Folder'])$('archive'+k).oninput=draw;
function prepare(task){
 job=task;
 const r=job.record;
 $('saveTitle').textContent=job.metaOnly?'이름 변경 · 폴더 이동':'시험지 저장';
 $('saveNamePaper').value=job.title||r.title;$('saveFolder').value=r?.folder||'';
 $('storeNotice').textContent=notice(job.owner)+(job.metaOnly?'':' 문항·정답·해설·로고와 편집 설정이 포함됩니다. 저장 권한이 있고 개인정보가 없는 자료만 저장하세요.');
 $('saveStatus').textContent='';$('saveCopy').hidden=!r||!!job.metaOnly;
 $('commitSave').textContent=r?'변경 저장':'저장';
 const list=$('knownFolders');list.replaceChildren();
 const suggestions=task.metaOnly?Promise.resolve(records):repository(job.owner).list();
 suggestions.then(data=>{if(job===task)for(const name of folders(data))option(list,name,name)}).catch(()=>{});
 saveBox.showModal();
}
async function commit(copy){
 if(saving||!job)return;
 const title=$('saveNamePaper').value.trim(),folder=$('saveFolder').value.trim();
 if(!title){$('saveStatus').textContent='시험지 제목을 입력해 주세요.';return}
 saving=true;
 for(const b of saveBox.querySelectorAll('button'))b.disabled=true;
 try{
  const {record,owner:uid,metaOnly,data,done}=job;
  const row=await repository(uid).write(copy?null:record,{...data,title,folder});
  saveBox.close();
  if(metaOnly){clearFilters();await reload()}else done(row,uid);
 }catch(e){$('saveStatus').textContent=error(e)}
 finally{saving=false;for(const b of saveBox.querySelectorAll('button'))b.disabled=false}
}
$('saveForm').onsubmit=e=>{e.preventDefault();commit(false)};
$('saveCopy').onclick=()=>commit(true);
$('cancelSave').onclick=()=>saveBox.close();
saveBox.oncancel=e=>{if(saving)e.preventDefault()};
saveBox.onclose=()=>{job=null;$('saveForm').reset();$('knownFolders').replaceChildren()};
globalThis.Archive={save(payload,title,grade,level,source,done){
 validate(payload);
 const uid=source?source.owner:user();
 prepare({owner:uid,record:source?.record,title,data:{grade,level,payload},done});
}};
})();
