// A4 layout in PostScript points. Preview, PDF and printing use identical lines.
(()=>{
'use strict';
const W=595,H=842,M=36,labels={student:'학생용 문제지',teacher:'교사용 문제지',key:'정답 및 해설지'};
const theme={A:['내신 평가','181818'],B:['영어 영역','162338'],C:['ENGLISH  /  WORKSHEET','1555BD']};
const textBytes=s=>new TextEncoder().encode(s);
const bytes=v=>typeof v==='string'?textBytes(v):v;
const binary=url=>Uint8Array.from(atob(url.split(',')[1]),c=>c.charCodeAt(0));
function content(s){
 const heading=[s.school,theme[s.theme][0],labels[s.mode]].filter(Boolean).join('   ·   ');
 const info=s.rows.length+'문항    총 '+total(s.rows)+'점';
 const student=s.student&&s.mode!=='key'?'학년 ______   반 ______   이름 ______________   점수 ______':'';
 const blocks=s.rows.map((q,i)=>{
  const n=(s.theme==='B'?'['+(i+1)+']':(i+1)+'.')+' ';
  const lines=[];
  if(s.mode!=='key')lines.push(['ask',n+q.ask+'  ['+q.score+'점]'],['body',q.body]);
  if(s.mode!=='student')lines.push(['answer',(s.mode==='key'?n:'')+'정답  '+q.answer],['why',q.why]);
  return lines;
 });
 return {heading,info,student,blocks};
}
const total=rows=>Math.round(rows.reduce((sum,r)=>sum+Number(r.score),0)*10)/10;
function asText(s){
 const c=content(s);
 return [c.heading,s.title,c.info,c.student,...c.blocks.map(block=>block.map(x=>x[1]).join('\n'))].filter(Boolean).join('\n\n');
}
function font(s,size,bold){
 return (bold?'bold ':'')+size+'px '+(s.theme==='B'?'"Times New Roman","Batang",serif':'Arial,"Malgun Gothic",sans-serif');
}
function wrap(ctx,text,max){
 const lines=[];
 for(const para of text.replace(/\[ +([^\n]+?) +\]/g,'[$1]').split(/\r?\n/)){
  let line='';
  for(const part of para.match(/\S+|\s+/gu)||[]){
   if(ctx.measureText(line+part).width<=max){line+=part;continue}
   if(line.trim())lines.push(line.trimEnd());
   line='';
   if(!part.trim())continue;
   if(ctx.measureText(part).width<=max){line=part;continue}
   for(const ch of part){
    if(ctx.measureText(line+ch).width>max){lines.push(line);line=''}
    line+=ch;
   }
  }
  lines.push(line.trimEnd());
 }
 return lines;
}
function layout(s,ctx){
 const c=content(s),gap=24,colW=(W-2*M-gap*(s.cols-1))/s.cols,end=H-45;
 const color='#'+theme[s.theme][1],pages=[];
 let page,y,col,top;
 function start(){
  col=0;page=[];pages.push(page);
  const first=pages.length===1;
  const add=(txt,x,y,size,bold=false,ink=color,limit=W-2*M)=>page.push({txt,x,y,size,bold,ink,limit});
  if(first&&s.logo)page.push({logo:true});
  const indent=first&&s.logo?60:0;
  add(first?c.heading:s.title,M+indent,41,10,true,color,W-2*M-indent-100);
  add(c.info,W-M-94,41,10,true,color,94);
  if(first){
   add(s.title,M+indent,69,s.theme==='B'?22:19,true,color,W-2*M-indent);
   if(c.student)add(c.student,M,95,11);
  }
  top=y=first?(c.student?119:97):67;
  page.push({line:[M,y-12,W-M,y-12],ink:color,weight:s.theme==='C'?3:1.4});
  if(s.cols===2)page.push({line:[W/2,y-6,W/2,end],ink:'#b4bdc7',weight:.55});
 }
 function advance(){if(++col>=s.cols)start();else y=top}
 start();
 for(const block of c.blocks){
  const lines=[];
  for(const [kind,value] of block){
   const bold=kind==='ask'||kind==='answer',size=s.size;
   ctx.font=font(s,size,bold);
   const chunks=wrap(ctx,value,colW);
   chunks.forEach((txt,i)=>lines.push({txt,size,bold,ink:bold?color:'#1b2028',height:size*1.48+(i===chunks.length-1?5:0)}));
  }
  const height=lines.reduce((a,l)=>a+l.height,0);
  if(y>top&&y+height>end&&(height<=end-top||end-y<Math.min(height,105)))advance();
  for(const l of lines){
   if(y+l.height>end)advance();
   page.push({...l,first:l===lines[0],x:M+col*(colW+gap),y:y+l.size,limit:colW});
   y+=l.height;
  }
  y+=11;
 }
 // Balance the last sheet only when the right column would otherwise be blank.
 if(s.cols===2&&col===0){
  const starts=page.filter(o=>o.first&&o.y>top+s.size);
  const middle=(top+y-11)/2;
  const split=starts.sort((a,b)=>Math.abs(a.y-middle)-Math.abs(b.y-middle))[0];
  if(split){
   const delta=split.y-top-s.size;
   for(const op of page.slice(page.indexOf(split))){op.x+=colW+gap;op.y-=delta}
  }
 }
 return pages;
}
function draw(canvas,s,pages,index,scale){
 canvas.width=W*scale;canvas.height=H*scale;
 const ctx=canvas.getContext('2d');
 ctx.scale(scale,scale);ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);
 for(const op of pages[index]){
  if(op.logo){ctx.drawImage(s.logo.image,M,32,s.logo.w,s.logo.h);continue}
  if(op.line){
   const [x,y,u,v]=op.line;ctx.strokeStyle=op.ink;ctx.lineWidth=op.weight;
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();continue;
  }
  ctx.font=font(s,op.size,op.bold);ctx.fillStyle=op.ink;ctx.fillText(op.txt,op.x,op.y,op.limit);
 }
 ctx.textAlign='center';ctx.font=font(s,10,false);ctx.fillStyle='#505968';
 ctx.fillText((index+1)+'  /  '+pages.length,W/2,H-21);
}
function pdf(count,getImage){
 const parts=[],offsets=[0];let len=0;
 function write(v){const b=bytes(v);parts.push(b);len+=b.length}
 function obj(id,...body){offsets[id]=len;write(id+' 0 obj\n');body.forEach(write);write('\nendobj\n')}
 write('%PDF-1.4\n%âãÏÓ\n');
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
 obj(2,'<< /Type /Pages /Count '+count+' /Kids ['+Array.from({length:count},(_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>');
 for(let i=0;i<count;i++){
  const id=3+3*i,img=getImage(i);
  obj(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /P '+(id+2)+' 0 R >> >> /Contents '+(id+1)+' 0 R >>');
  const stream='q 595 0 0 842 0 0 cm /P Do Q';
  obj(id+1,'<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream');
  obj(id+2,'<< /Type /XObject /Subtype /Image /Width '+img.width+' /Height '+img.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+img.data.length+' >>\nstream\n',img.data,'\nendstream');
 }
 const pos=len;
 write('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
 offsets.slice(1).forEach(off=>write(String(off).padStart(10,'0')+' 00000 n \n'));
 write('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+pos+'\n%%EOF');
 return new Blob(parts,{type:'application/pdf'});
}
// Stored ZIP entries keep the Word package editable without external libraries.
function zip(files){
 const parts=[],dir=[];let pos=0,size=0;
 const u16=n=>[n&255,(n>>>8)&255],u32=n=>[...u16(n),...u16(n>>>16)];
 for(const [name,value] of Object.entries(files)){
  const path=textBytes(name),data=bytes(value);let crc=-1;
  for(const b of data){crc^=b;for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
  const fields=[20,0,0,0,0,0,0,0,33,0,...u32(~crc),...u32(data.length),...u32(data.length),...u16(path.length),0,0];
  const local=Uint8Array.from([80,75,3,4,...fields,...path]);
  const central=Uint8Array.from([80,75,1,2,20,0,...fields,...Array(10).fill(0),...u32(pos),...path]);
  parts.push(local,data);dir.push(central);size+=central.length;pos+=local.length+data.length;
 }
 return new Blob([...parts,...dir,Uint8Array.from([80,75,5,6,0,0,0,0,...u16(dir.length),...u16(dir.length),...u32(size),...u32(pos),0,0])],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
}
const esc=x=>String(x).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function word(s){
 const c=content(s),accent=theme[s.theme][1],base='http://schemas.openxmlformats.org/',rel=base+'officeDocument/2006/relationships';
 const ns='xmlns:w="'+base+'wordprocessingml/2006/main" xmlns:r="'+rel+'"';
 const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 const face=s.theme==='B'?'Times New Roman':'Arial';
 function p(txt,size=s.size,bold=false,keep=false,after=100){
  return '<w:p><w:pPr>'+(keep?'<w:keepNext/>':'')+'<w:spacing w:after="'+after+'" w:line="330" w:lineRule="auto"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="'+face+'" w:hAnsi="'+face+'" w:eastAsia="'+(s.theme==='B'?'Batang':'Malgun Gothic')+'"/>'+(bold?'<w:b/>':'')+'<w:color w:val="'+(bold?accent:'202020')+'"/><w:sz w:val="'+size*2+'"/></w:rPr>'+txt.split(/\r?\n/).map(line=>'<w:t xml:space="preserve">'+esc(line)+'</w:t>').join('<w:br/>')+'</w:r></w:p>';
 }
 function section(cols){
  return '<w:sectPr><w:footerReference w:type="default" r:id="foot"/><w:type w:val="continuous"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="850" w:right="760" w:bottom="850" w:left="760" w:header="380" w:footer="400" w:gutter="0"/><w:cols w:num="'+cols+'" w:space="480" w:sep="'+(cols===2?1:0)+'"/></w:sectPr>';
 }
 let body='';
 if(s.logo){
  const dims='cx="'+Math.round(s.logo.w*12700)+'" cy="'+Math.round(s.logo.h*12700)+'"';
  body='<w:p><w:r><w:drawing><wp:inline xmlns:wp="'+base+'drawingml/2006/wordprocessingDrawing" xmlns:a="'+base+'drawingml/2006/main" xmlns:pic="'+base+'drawingml/2006/picture"><wp:extent '+dims+'/><wp:docPr id="1" name="Logo"/><a:graphic><a:graphicData uri="'+base+'drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="1" name="logo.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="logo"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext '+dims+'/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
 }
 body+=p(c.heading+'      '+c.info,10,true,true)+p(s.title,19,true,true)+(c.student?p(c.student,11):'');
 if(s.cols===2)body+='<w:p><w:pPr>'+section(1)+'</w:pPr></w:p>';
 for(const block of c.blocks){
  for(const [kind,value] of block){
   const strong=kind==='answer'||kind==='ask';
   body+=p(value,s.size,strong,strong,strong?60:240);
  }
 }
 const relationships=items=>xml+'<Relationships xmlns="'+base+'package/2006/relationships">'+items.map(([id,type,target])=>'<Relationship Id="'+id+'" Type="'+rel+'/'+type+'" Target="'+target+'"/>').join('')+'</Relationships>';
 const links=[['foot','footer','footer1.xml']];
 if(s.logo)links.push(['logo','image','media/logo.png']);
 const files={
  '[Content_Types].xml':xml+'<Types xmlns="'+base+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>',
  '_rels/.rels':relationships([['doc','officeDocument','word/document.xml']]),
  'word/_rels/document.xml.rels':relationships(links),
  'word/document.xml':xml+'<w:document '+ns+'><w:body>'+body+section(s.cols)+'</w:body></w:document>',
  'word/footer1.xml':xml+'<w:ftr '+ns+'><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:fldSimple w:instr="PAGE"/><w:r><w:t xml:space="preserve"> / </w:t></w:r><w:fldSimple w:instr="NUMPAGES"/></w:p></w:ftr>'
 };
 if(s.logo)files['word/media/logo.png']=s.logo.png;
 return zip(files);
}
if(typeof document==='undefined'){module.exports={content,asText,word,pdf,layout,wrap,total};return}
const el=id=>document.getElementById(id),panel=el('paper'),canvas=el('paperCanvas');
const msg=t=>{el('paperMsg').textContent=t};
const make=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node};
let original=[],rows=[],design='A',index=0,logo=null,logoVersion=0,loading=false,timer;
let source=null,prior=null,savedGrade,savedLevel,dirty=false;
function applySettings(s){
 design=s.theme;logo=s.logo;logoVersion++;loading=false;
 for(const b of el('themes').children)b.ariaPressed=String(b.dataset.theme===design);
 for(const [id,key] of Object.entries({paperName:'title',paperSchool:'school',paperCols:'cols',paperSize:'size',paperMode:'mode'}))el(id).value=s[key];
 el('paperStudent').checked=s.student;el('clearLogo').hidden=!logo;
}
function markEdited(){dirty=true}
panel.addEventListener('input',markEdited);
panel.addEventListener('click',e=>{
 if(e.target.closest('#themes,.moveRow,#undoPaper,#clearLogo'))markEdited();
});
panel.oncancel=e=>{if(prior&&dirty&&!confirm('저장하지 않은 변경 사항을 닫을까요?'))e.preventDefault()};
panel.onclose=()=>{
 if(!prior)return;
 clearTimeout(timer);
 const back=prior;prior=null;
 original=back.original;rows=back.settings.rows;index=back.index;source=back.source;
 savedGrade=back.grade;savedLevel=back.level;dirty=back.dirty;
 applySettings(back.settings);
 el('paperList').replaceChildren();el('paperText').value='';canvas.width=1;
 el('paperTitle').textContent='시험지 편집';
};
function settings(){
 return {theme:design,rows,logo,cols:Number(el('paperCols').value),size:Number(el('paperSize').value),mode:el('paperMode').value,
  title:el('paperName').value.trim()||'영어 실전 문제지',school:el('paperSchool').value.trim(),student:el('paperStudent').checked};
}
function paginate(s){return layout(s,canvas.getContext('2d'))}
function refresh(){
 clearTimeout(timer);
 const s=settings(),pages=paginate(s);
 index=Math.max(0,Math.min(index,pages.length-1));
 draw(canvas,s,pages,index,2);
 el('paperTotal').textContent=rows.length+'문항 · 총 '+total(rows)+'점';
 el('pageCount').textContent='A4  ·  '+(index+1)+' / '+pages.length;
 el('paperPrev').disabled=!index;el('paperNext').disabled=index===pages.length-1;
 el('paperText').hidden=true;msg('');
}
function changed(){clearTimeout(timer);timer=setTimeout(refresh,110)}
function editList(){
 const list=el('paperList');list.replaceChildren();
 rows.forEach((q,i)=>{
  const d=make('details'),summary=make('summary'),moves=make('div');moves.className='moveRow';
  const label=()=>{summary.textContent=(i+1)+'. '+q.ask.slice(0,17)+(q.ask.length>17?'…':'')+' · '+q.score+'점'};
  label();d.append(summary,moves);
  function action(title,disabled,fn){
   const b=make('button',title);b.disabled=disabled;b.onclick=fn;moves.append(b);
  }
  function move(to){
   rows.splice(to,0,...rows.splice(i,1));editList();
   list.children[to].open=true;list.children[to].querySelector('summary').focus();
  }
  action('↑ 위로',!i,()=>move(i-1));action('↓ 아래로',i===rows.length-1,()=>move(i+1));
  action('삭제',rows.length===1,()=>{if(confirm((i+1)+'번 문항을 편집본에서 삭제할까요?')){rows.splice(i,1);editList()}});
  for(const [key,title,n] of [['score','배점',0],['ask','발문',2],['body','본문 · 보기',7],['answer','정답',2],['why','해설',4]]){
   const l=make('label',title),field=make(n?'textarea':'input');field.value=q[key];
   if(!n){field.type='number';field.min='0';field.max='100';field.step='0.1';field.required=true}
   else{field.rows=n;field.required=true}
   field.oninput=()=>{
    q[key]=key==='score'?Number(field.value):field.value;
    label();changed();
   };
   l.append(field);d.append(l);
  }
  list.append(d);
 });
 refresh();
}
function restore(){
 rows=original.map((q,i)=>({...q,score:q.score??(Math.floor(100/original.length)+(i<100%original.length?1:0))}));
 index=0;editList();
}
globalThis.Paper={
 reset(items){
  if(panel.open)panel.close();
  original=items.map(x=>({...x}));rows=[];source=null;dirty=false;
  savedGrade=el('grade').value;savedLevel=el('level').value;
 },
 open(){
  if(!original.length)return;
  if(!rows.length){el('paperMode').value='student';restore()}else editList();
  panel.showModal();
 },
 async loadSaved(record,owner){
  const s=record.payload;
  let restored=null;
  if(s.logo){
   const image=new Image();image.src=s.logo;await image.decode();
   const f=Math.min(52/image.width,40/image.height);
   restored={image,w:f*image.width,h:f*image.height,png:binary(s.logo)};
  }
  if(!el('archive').open||panel.open)return;
  prior={original,settings:settings(),index,source,grade:savedGrade,level:savedLevel,dirty};
  source={record,owner};savedGrade=record.grade;savedLevel=record.level;
  original=s.rows.map(q=>({...q}));dirty=false;
  applySettings({...s,title:record.title,logo:restored});
  el('paperTitle').textContent='보관함 · 편집';
  restore();
  panel.showModal();
 }
};
el('paperClose').onclick=()=>{if(!prior||!dirty||confirm('저장하지 않은 변경 사항을 닫을까요?'))panel.close()};
el('undoPaper').onclick=()=>{if(confirm('수정한 문항과 배점을 초기화할까요?'))restore()};
el('paperNext').onclick=()=>{index++;refresh()};
el('paperPrev').onclick=()=>{index--;refresh()};
for(const b of el('themes').children)b.onclick=()=>{
 design=b.dataset.theme;
 for(const t of el('themes').children)t.ariaPressed=String(t===b);
 el('paperCols').value=design==='C'?'1':'2';index=0;refresh();
};
for(const id of ['paperMode','paperCols','paperSize','paperStudent'])el(id).onchange=()=>{index=0;refresh()};
for(const id of ['paperName','paperSchool'])el(id).oninput=changed;
el('paperLogo').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 const ticket=++logoVersion;
 loading=true;
 try{
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>3*1024*1024)throw Error();
  const img=await createImageBitmap(file);
  try{
   if(ticket!==logoVersion)return;
   const scale=Math.min(52/img.width,40/img.height),w=img.width*scale,h=img.height*scale;
   const image=make('canvas');image.width=Math.max(1,Math.round(w*4));image.height=Math.max(1,Math.round(h*4));
   image.getContext('2d').drawImage(img,0,0,image.width,image.height);
   logo={image,w,h,png:binary(image.toDataURL())};el('clearLogo').hidden=false;index=0;refresh();
  }finally{img.close()}
 }catch{msg('3MB 이하의 PNG, JPG, WebP 이미지를 선택하세요.')}
 finally{if(ticket===logoVersion)loading=false;e.target.value=''}
};
el('clearLogo').onclick=()=>{logoVersion++;loading=false;logo=null;el('clearLogo').hidden=true;refresh()};
function save(blob,s,ext){
 const a=make('a');a.href=URL.createObjectURL(blob);a.download=s.title.replace(/[\\/:*?"<>|]/g,'_')+'_'+labels[s.mode]+'.'+ext;
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function output(fn){
 return async()=>{
  clearTimeout(timer);
  if(loading)return msg('로고를 불러오는 중입니다.');
  if(!prior&&(el('output').hidden||el('print').hidden||el('output').classList.contains('hold')))return msg('검수를 먼저 완료하세요.');
  for(const field of el('paperList').querySelectorAll('input,textarea')){
   if(!field.validity.valid||!field.value.trim()){
    field.closest('details').open=true;field.focus();return msg('빈칸과 배점을 확인하세요. 배점은 0~100점, 소수 첫째 자리까지 가능합니다.');
   }
  }
  try{
   const s=settings();msg('');await fn(s);
  }catch{msg('내보내지 못했습니다. 문항 수를 줄여 다시 시도하세요.')}
 };
}
el('archiveSave').onclick=output(s=>{
 const {title,logo,...payload}=s;
 try{
  globalThis.Archive.save({...payload,version:1,logo:logo?logo.image.src||logo.image.toDataURL():null},
   title,savedGrade,savedLevel,source,(record,owner)=>{
    source={record,owner};el('paperName').value=record.title;dirty=false;
    if(prior)original=rows.map(q=>({...q}));
    refresh();msg('보관함에 저장했습니다.');
    if(prior)el('archiveRefresh').click();
   });
 }catch(e){msg(e.message)}
});
el('paperCopy').onclick=output(async s=>{
 const text=asText(s);
 try{await navigator.clipboard.writeText(text);msg('텍스트 복사 완료 · 한글에서 붙여넣으세요.')}
 catch{const box=el('paperText');box.hidden=false;box.value=text;box.select();msg('선택한 글을 직접 복사하세요.')}
});
el('paperWord').onclick=output(s=>save(word(s),s,'docx'));
el('paperPdf').onclick=output(s=>{
 const pages=paginate(s),page=make('canvas');
 const blob=pdf(pages.length,i=>{
  draw(page,s,pages,i,3);
  return {data:binary(page.toDataURL('image/jpeg',.95)),width:page.width,height:page.height};
 });
 save(blob,s,'pdf');
});
function clearPrint(){el('printStack')?.remove()}
window.addEventListener('afterprint',clearPrint);
el('paperPrint').onclick=output(async s=>{
 clearPrint();
 const stack=make('div'),page=make('canvas');stack.id='printStack';
 const pages=paginate(s);
 for(let i=0;i<pages.length;i++){
  draw(page,s,pages,i,3);
  const img=make('img');img.src=page.toDataURL('image/jpeg',.95);stack.append(img);
 }
 panel.append(stack);await Promise.all([...stack.children].map(img=>img.decode()));window.print();
});
})();
