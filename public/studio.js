const $=id=>document.getElementById(id),types=['문장 삽입','글의 순서','단어 빈칸','어순 배열'],nums='①②③④⑤',example='A school library used to place its most popular books near the entrance. This arrangement made it easy for students to find familiar titles. However, it also meant that many students never explored the shelves at the back. To change that habit, the librarian placed a different mystery box near the door each week. Inside each box was a clue leading to a less familiar book. Within a month, students were borrowing books from every corner of the library.';
let qs=[];
const pick=a=>a[Math.floor(Math.random()*a.length)],shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a},split=s=>Array.from(new Intl.Segmenter('en',{granularity:'sentence'}).segment(s),x=>x.segment.trim()).filter(Boolean),words=s=>s.match(/[a-z]+(?:['’-][a-z]+)*/gi)||[],choices=a=>a.map((x,i)=>nums[i]+' '+x).join('\n');
function build(t,s){
let a=split(s),n=a.length,ask,body,answer,why;
if(t===0){
if(n<4)return;
let k=1+Math.floor(Math.random()*(n-2)),b=a.filter((_,i)=>i!==k),start=Math.max(1,Math.min(k-2,b.length-5));
ask='글의 흐름으로 보아 주어진 문장이 들어가기에 가장 적절한 곳은?';
body='[ '+a[k]+' ]\n\n'+b.map((x,i)=>(nums[i-start]?'( '+nums[i-start]+' ) ':'')+x).join(' ');
answer=nums[k-start];why='원문 '+(k+1)+'번째 문장입니다. 앞뒤 문장의 연결을 확인하세요.\n앞  '+a[k-1]+'\n뒤  '+a[k+1];
}else if(t===1){
if(n<5)return;
let chunks=[0,1,2].map(i=>a.slice(1+Math.floor((n-1)*i/3),1+Math.floor((n-1)*(i+1)/3)).join(' ')),order=pick(['ACB','BAC','BCA','CAB','CBA']),opts=shuffle(['ACB','BAC','BCA','CAB','CBA']);
ask='주어진 글 다음에 이어질 글의 순서로 가장 적절한 것은?';
body=a[0]+'\n\n'+Array.from('ABC',x=>'('+x+') '+chunks[order.indexOf(x)]).join('\n\n')+'\n\n'+choices(opts.map(x=>[...x].join(' → ')));
answer=nums[opts.indexOf(order)]+' '+[...order].join(' → ');why='원문 각 단락의 첫 부분을 순서대로 확인하세요.\n'+chunks.map((x,i)=>order[i]+'  '+words(x).slice(0,6).join(' ')+' …').join('\n');
}else if(t===2){
let pool=[...new Set(words(s).filter(x=>/^[a-z]{5,}$/.test(x)&&!('which there these those would could should their about where after before other every'.split(' ').includes(x))))];
if(pool.length<5)return;
let opts=shuffle(pool).slice(0,5),x=pick(opts),re=new RegExp('\\b'+x+'\\b');
ask='빈칸에 들어갈 단어로 원문에 사용된 것은?';body=s.replace(re,'____________')+'\n\n'+choices(opts);answer=nums[opts.indexOf(x)]+' '+x;why='원문 근거  '+a.find(v=>re.test(v));
}else{
let x=pick(a.filter(v=>words(v).length>=5&&words(v).length<=24&&new Set(v.split(/\s+/)).size>1));if(!x)return;
let tokens=x.replace(/[.!?]$/,'').split(/\s+/),mixed=shuffle(tokens);if(mixed.join(' ')===tokens.join(' '))mixed.push(mixed.shift());
ask='주어진 단어를 모두 한 번씩 사용하여 문장을 완성하시오.';body=mixed.join(' / ')+'\n\n________________________________________________';answer=x;why='원문 '+(a.indexOf(x)+1)+'번째 문장입니다. 다른 어순도 문법과 의미가 맞는지 검토하세요.';
}
return {type:types[t],ask,body,answer,why}
}

const checks=types.map((t,i)=>{
 const l=document.createElement('label'),c=document.createElement('input'),hint=document.createElement('small');
 c.type='checkbox';c.checked=i<2;hint.textContent=['4문장 이상','5문장 이상','원문 어휘','문장 완성'][i];
 l.append(c,t,hint);$('types').append(l);return c
});
const source=()=>$('source').value.trim().replace(/\s+/g,' ');
function update(){
 const n=checks.filter(c=>c.checked).length;
 $('amount').textContent=n+'문제';$('all').textContent=n===4?'전체 해제':'전체 선택';
 $('count').textContent=words(source()).length+' 단어 · '+split(source()).length+' 문장';
 $('output').hidden=true;$('status').className='';$('status').textContent='무료 미리보기 · AI 연결 전이라 기본 유형만 제공해요.';
}
$('sample').onclick=()=>{if(source()&&!confirm('현재 지문을 예시로 바꿀까요?'))return;$('source').value=example;update()};
$('clear').onclick=()=>{$('source').value='';update();$('source').focus()};
$('source').oninput=$('types').onchange=update;
$('all').onclick=()=>{let on=checks.some(c=>!c.checked);checks.forEach(c=>c.checked=on);update()};
$('make').onclick=()=>{
 const warn=text=>{$('status').className='error';$('status').textContent=text};
 if(!words(source()).length)return warn('영어 지문을 입력하거나 예시 지문을 선택하세요.');
 if(!checks.some(c=>c.checked))return warn('유형을 한 가지 이상 선택하세요.');
 qs=[];let missing=[];
 checks.forEach((c,i)=>{if(c.checked){const q=build(i,source());if(q)qs.push(q);else missing.push(types[i])}});
 if(missing.length)return warn(missing.join(', ')+'에 필요한 문장이나 어휘가 부족해요. 지문이나 유형을 바꿔 주세요.');
 $('items').replaceChildren();$('answers').textContent='정답 보기';
 qs.forEach((q,i)=>{const a=document.createElement('article'),h=document.createElement('h3'),p=document.createElement('p');h.textContent=(i+1)+'. '+q.ask;p.textContent='정답  '+q.answer+'\n'+q.why;p.hidden=true;a.append(h,q.body,p);$('items').append(a)});
 $('status').textContent='원문 기준 초안입니다. 정답과 문맥을 확인하세요.';$('status').className='';$('output').hidden=false;$('output').scrollIntoView()
};
$('answers').onclick=()=>document.querySelectorAll('article p').forEach(p=>{p.hidden=!p.hidden;$('answers').textContent=p.hidden?'정답 보기':'정답 숨기기'});
$('print').onclick=()=>window.print();
function show(title,text){
 const h=document.createElement('h2'),p=document.createElement('p');h.textContent=title;p.textContent=text;$('info').replaceChildren(h,p);document.querySelector('dialog').showModal()
}
$('close').onclick=()=>document.querySelector('dialog').close();
const plans=[
 ['무료 체험',0,3],['1천 원',1000,10],['3천 원',3000,31],['5천 원',5000,52],
 ['1만 원',10000,105],['3만 원',30000,320],['월간',29900,350,1],
 ['연간',239000,280,12],['학원',69900,1150,1]
];
$('price').onclick=()=>{
 show('요금제 모의 계산','현재 모든 문제는 무료입니다. 아래 숫자는 계산 예시이며 결제나 구독은 이루어지지 않습니다.');
 const box=document.createElement('div'),result=document.createElement('output');
 box.className='plans';
 const won=n=>n.toLocaleString('ko-KR')+'원';
 plans.forEach(([title,price,count,months])=>{
   const b=document.createElement('button');
   for(const value of [title,won(price),(months?'월 ':'')+count.toLocaleString('ko-KR')+'문제']){
     const cell=document.createElement('span');cell.textContent=value;b.append(cell);
   }
   b.onclick=()=>{
     for(const el of box.children)el.setAttribute('aria-pressed',String(el===b));
     const total=count*(months||1);
     result.textContent=title+' · '+(months===12?'연간 ':'총 ')+total.toLocaleString('ko-KR')+'문제 · 문항당 약 '+won(Math.round(price/total));
   };
   box.append(b);
 });
 $('info').append(box,result);box.children[0].click()
};
$('guide').onclick=()=>show('사용 가이드','1. 영어 지문을 붙여 넣거나 예시 지문을 선택하세요.\n2. 원하는 유형을 고르면 유형별로 한 문제씩 만들어요. 단어 빈칸은 서로 다른 긴 단어가 5개 이상, 어순 배열은 5~24단어 문장이 필요해요.\n3. 문제 만들기를 누르고 정답과 문맥을 확인하세요.\n4. 정답을 숨긴 뒤 인쇄하면 학생용으로 저장돼요.\n\n지문은 브라우저에서만 처리하며 저장하지 않아요.');
update();
