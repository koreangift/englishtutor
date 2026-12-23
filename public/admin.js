(()=>{
 const el=id=>document.getElementById(id);
 let setup=false,ticket='',timer;
 const note=text=>el('note').textContent=text;
 async function rpc(op,proof='',replacement=''){
  const r=await fetch('https://taanohtqfokruzqqwtxs.supabase.co/rest/v1/rpc/et_staff_access',{method:'POST',headers:{apikey:'sb_publishable_g6-9HbYPn34dtVmWvQEVSQ_31u-yt7U','Content-Type':'application/json'},body:JSON.stringify({op,proof,replacement,username:'admin'}),signal:AbortSignal.timeout(18000),cache:'no-store'});
  if(!r.ok)throw Error();
  return r.json();
 }
 async function init(){
  clearTimeout(timer);ticket='';el('auth').reset();el('count').textContent='';
  el('home').hidden=el('retry').hidden=el('auth').hidden=true;
  try{
   const state=await rpc('state');
   if(typeof state.setup!=='boolean')throw Error();
   setup=state.setup;
   el('setup').hidden=el('repeat').hidden=!setup;
   el('code').required=el('again').required=setup;
   el('heading').textContent=setup?'관리자 첫 비밀번호 설정':'관리자 로그인';
   el('pw').autocomplete=setup?'new-password':'current-password';
   el('submit').textContent=setup?'비밀번호 설정 후 로그인':'로그인';
   note(setup?'설정 코드와 새 비밀번호를 입력하세요. 비밀번호는 12자 이상, UTF-8 기준 72바이트 이하입니다.':'일반 회원 계정과 별도로 로그인합니다.');
   el('auth').hidden=false;
  }catch{note('관리자 인증 서버에 연결하지 못했습니다.');el('retry').hidden=false}
 }
 el('retry').onclick=init;
 el('auth').onsubmit=async e=>{
  e.preventDefault();
  const pw=el('pw').value,code=el('code').value.trim();
  if(setup&&(pw!==el('again').value||pw.trim().length<12||new TextEncoder().encode(pw).length>72||pw===code))return note('비밀번호 길이와 확인 입력을 확인하세요. 설정 코드와 다른 비밀번호를 사용하세요.');
  el('submit').disabled=true;
  try{
   const r=await rpc(setup?'setup':'login',setup?code:pw,setup?pw:'');
   if(!r.ticket)return note(r.wait?'5분 뒤 다시 시도하세요.':'설정 코드 또는 비밀번호를 확인하세요.');
   ticket=r.ticket;
   const info=await rpc('dashboard',ticket);
   if(!Number.isInteger(info.members))throw Error();
   el('auth').hidden=true;el('home').hidden=false;
   el('heading').textContent='관리자 admin';
   el('count').textContent='일반 회원 '+info.members+'명';
   note('테스트 환경 · 30분 후 또는 새로고침 시 다시 로그인하세요.');
   timer=setTimeout(init,1800000);
  }catch{await init();note('연결을 확인한 후 다시 시도하세요.')}
  finally{el('auth').reset();el('submit').disabled=false}
 };
 el('exit').onclick=async()=>{const t=ticket;await init();try{await rpc('logout',t)}catch{note('이 화면에서 로그아웃했습니다. 서버 세션 종료는 확인되지 않았습니다.')}};
 window.addEventListener('pageshow',e=>{if(e.persisted)init()});
 init();
})();
