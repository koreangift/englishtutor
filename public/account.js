(() => {
  const base = 'https://taanohtqfokruzqqwtxs.supabase.co';
  const apikey = 'sb_publishable_g6-9HbYPn34dtVmWvQEVSQ_31u-yt7U';
  const redirect = location.hostname === 'englishtutor-six.vercel.app'
    ? '?redirect_to=' + encodeURIComponent('https://englishtutor-six.vercel.app/') : '';
  const id = name => document.getElementById(name);
  const modal = id('member'), form = id('memberForm'), button = id('account');
  const email = id('memberEmail'), password = id('memberPassword');
  const message = id('memberMessage'), submit = id('submitMember');
  const storageKey = 'et.auth.v1';
  const labels = {login:'로그인', signup:'회원가입', recover:'재설정 메일 받기', update:'새 비밀번호 저장', profile:'내 계정'};
  let token = '', mode, user, balance, wallet, busy = false;
  labels.profile='마이페이지';
  const rpc=(name,data={},access=token)=>api('/rest/v1/rpc/et_'+name,'POST',data,access);
  const date=value=>new Date(value).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'});
  function wipe(){
    id('leavePassword').value=id('leaveText').value='';
    id('leaveBox').open=false;
  }
  function dashboard(w=wallet){
    const names={monthly:'월간회원',annual:'연간회원',academy:'학원회원'};
    id('planName').textContent=w?(names[w.plan]||'일반회원'):'이용권 조회 불가';
    id('planEnd').textContent=w?.expires?date(w.expires)+' 만료':w?'활성 구독 없음':'';
    const remaining=w?.balance??balance;
    id('remaining').textContent=remaining==null?'—':remaining+'문제';
    id('monthUsed').textContent=w?w.month+'문제':'—';
    const bar=id('planProgress');
    bar.hidden=!w?.quota;
    if(w?.quota){bar.max=w.quota;bar.value=w.used;bar.ariaLabel='이번 이용 기간 사용량'}
    id('balanceDetail').textContent=w?(w.quota?'회원권 '+w.used+' / '+w.quota+'문제 사용 · '+date(w.cycleEnd)+'까지\n':'')+'체험·충전 잔여 '+w.base+'문제':'잠시 후 새로고침해 주세요.';
    id('displayName').value=w?.name||'';
    const list=id('historyRows');list.replaceChildren();
    const kinds={signup:'무료 체험',purchase:'이용권 충전',usage:'문제 생성',refund:'환불',subscription:'회원권 지급'};
    list.textContent=w?.history?.length?'':w?'아직 이용 내역이 없습니다.':'조회하지 못했습니다.';
    for(const h of w?.history||[]){
      const row=document.createElement('div'),num=document.createElement('strong');
      row.className='line';row.textContent=date(h.created_at)+'  '+(kinds[h.kind]||'조정');
      num.textContent=(h.delta>0?'+':'')+h.delta+'문제';
      row.append(num);list.append(row);
    }
  }
  function clear() {
    token = ''; user = null; balance = null;wallet=null;wipe();dashboard();
    sessionStorage.removeItem(storageKey);
    button.textContent = '로그인 / 회원가입';
  }
  async function api(path, method='GET', data, auth='',extra={}) {
    const headers = {apikey,'Content-Type':'application/json'};
    if(auth) headers.Authorization = 'Bearer '+auth;
    Object.assign(headers,extra);
    const response = await fetch(base+path,{headers,method,body:JSON.stringify(data),cache:'no-store',signal:AbortSignal.timeout(15000)});
    if(!response.ok) {
      const error = new Error();
      error.status = response.status;
      throw error;
    }
    return response.status===204 ? null : response.json().catch(()=>null);
  }
  function link(text, action) {
    const el = document.createElement('button');
    el.textContent = text;
    el.onclick = () => { if(!busy) action() };
    id('memberLinks').append(el);
  }
  function view(next, notice='') {
    mode = next;
    password.value = '';
    const profile = mode==='profile';
    wipe();id('myPage').hidden=!profile;
    id('settingsBox').hidden=true;
    id('editProfile').hidden=false;
    if(profile)dashboard();
    const update = mode==='update';
    id('memberTitle').textContent = labels[mode];
    submit.textContent = labels[mode];
    form.hidden = profile;
    id('emailRow').hidden = email.disabled = update;
    id('passwordRow').hidden = password.disabled = mode==='recover';
    password.autocomplete = mode==='login'?'current-password':'new-password';
    password.minLength = mode==='login'?1:10;
    password.placeholder = mode==='login'?'비밀번호 입력':'10자 이상 입력';
    id('memberLinks').replaceChildren();
    message.textContent = notice || (profile ? (wallet?.name?wallet.name+' 선생님 · ':'')+user.email+'\n무료 미리보기는 차감되지 않습니다.' :
      mode==='signup'?'테스트 가입 시 3문제를 지급합니다. 현재 인증 메일은 프로젝트 팀원 주소로만 받을 수 있습니다. 일반 방문자는 가입 없이 문제를 만들 수 있습니다.' :
      mode==='recover'?'가입한 이메일로 재설정 링크를 보내드립니다.' :
      update?'다른 사이트에서 쓰지 않는 비밀번호를 입력하세요.':'이메일로 로그인하면 잔여 문항을 확인할 수 있어요.');
    if(profile) {
      link('잔여량 새로고침',()=>run(async()=>{await load(token);view('profile')}));
      link('로그아웃',()=>run(async()=>{
        let notice='로그아웃했습니다.';
        try {await api('/auth/v1/logout?scope=local','POST',undefined,token)}
        catch {notice='이 탭에서 로그아웃했습니다. 서버 세션 종료는 확인되지 않았습니다.'}
        clear();email.value='';view('login',notice);
      }));
    } else if(mode==='login') {
      link('회원가입',()=>view('signup'));link('비밀번호 찾기',()=>view('recover'));
      link('마이페이지 미리보기',()=>{
        const now=new Date(),end=new Date(now.getTime()+14*86400000);
        form.hidden=true;id('myPage').hidden=false;id('editProfile').hidden=true;
        id('memberTitle').textContent='마이페이지 미리보기';
        message.textContent='예시 데이터입니다. 로그인하면 내 이용권이 표시됩니다.';
        dashboard({plan:'monthly',balance:287,quota:350,used:63,base:0,month:63,expires:end,cycleEnd:end,
          history:[{kind:'usage',delta:-63,created_at:now},{kind:'subscription',delta:350,created_at:now}]});
        id('memberLinks').replaceChildren();link('로그인으로 돌아가기',()=>view('login'));
      });
    } else if(!update) link('로그인으로 돌아가기',()=>view('login'));
    if(!modal.open) modal.showModal();
  }
  async function load(access) {
    const account = await api('/auth/v1/user','GET',undefined,access);
    if(!account?.id) throw new Error();
    user=account; token=access; balance=null;wallet=null;
    sessionStorage.setItem(storageKey,access);
    try {
      const w=await rpc('wallet');
      if(!Number.isInteger(w?.balance))throw Error();
      wallet=w;balance=w.balance;
    } catch {
      try{
        const rows=await api('/rest/v1/credits?select=balance&user_id=eq.'+encodeURIComponent(user.id),'GET',undefined,token);
        balance=rows[0]?.balance??null;
      }catch{balance=null}
    }
    button.textContent=balance==null?'마이페이지':'마이페이지 · '+balance+'문제';
  }
  id('seePlans').onclick=()=>{modal.close();id('price').click()};
  id('editProfile').onclick=()=>{wipe();id('settingsBox').hidden=!id('settingsBox').hidden;id('historyBox').open=id('settingsBox').hidden};
  id('saveName').onclick=()=>run(async()=>{
    const name=id('displayName').value.trim();
    if(!name||name.length>30){message.textContent='이름을 1~30자로 입력하세요.';return}
    await rpc('rename',{p_name:name});await load(token);view('profile','표시 이름을 저장했습니다.');
  });
  id('changePassword').onclick=()=>{if(!busy)view('update')};
  id('leaveAccount').onclick=()=>{
    const pw=id('leavePassword').value;
    if(!pw||id('leaveText').value!=='회원탈퇴'){message.textContent='현재 비밀번호와 회원탈퇴 문구를 입력하세요.';return}
    if(!confirm('이 계정을 영구 삭제하시겠습니까? 되돌릴 수 없습니다.'))return;
    wipe();
    run(async()=>{
      const session=await api('/auth/v1/token?grant_type=password','POST',{email:user.email,password:pw});
      if(!session?.access_token||session.user?.id!==user.id)throw Error();
      try{await rpc('leave',{p_confirm:'회원탈퇴'},session.access_token)}
      catch{message.textContent='탈퇴를 확인하지 못했습니다. 결제·구독 이력이 있으면 운영자에게 문의하세요.';return}
      clear();email.value='';view('login','탈퇴가 완료되었습니다.');
    });
  };
  globalThis.etMember={
    archiveUser(){
      if(busy)throw Error('로그인 확인 중입니다. 잠시 후 다시 시도하세요.');
      return user?.id||null;
    },
    async papers(owner,query,method='GET',data){
      if(!owner||owner!==user?.id||!token)throw Error('다시 로그인해 주세요.');
      const result=await api('/rest/v1/et_papers?'+query,method,data,token,{Prefer:'return=representation'});
      if(user?.id!==owner)throw Error('계정이 변경되었습니다.');
      return result;
    },
    async check(access,n){
      if(token!==access||!user)throw Error('다시 로그인하세요.');
      const w=await rpc('wallet',{},access);
      if(!Number.isInteger(w?.balance)||w.balance<n)throw Error('잔여 문제 수를 확인하세요.');
    },
    async debit(access,request,n){
      if(token!==access||!user)throw Error('세션이 변경됐습니다.');
      const w=await rpc('wallet',{p_request:request,p_count:n},access);
      if(!Number.isInteger(w?.balance))throw Error();
      if(token===access){
        wallet=w;balance=w.balance;button.textContent='마이페이지 · '+balance+'문제';
        if(mode==='profile')dashboard();
      }
    }
  };
  async function run(task) {
    if(busy) return;
    busy=submit.disabled=true;
    message.textContent='잠시만 기다려 주세요.';
    try {await task()}
    catch(e) {
      if(e.status===401||(user&&e.status===403)) {clear();view('login','인증이 만료되었거나 거부됐습니다. 다시 로그인하세요.')}
      else message.textContent=e.status===403?'메일 수신이 허용된 주소인지 확인해 주세요.':e.status===429?'요청이 많습니다. 잠시 후 다시 시도하세요.':
        mode==='login'&&e.status===400?'이메일과 비밀번호, 이메일 인증 여부를 확인해 주세요.':
        '처리하지 못했습니다. 연결 상태와 입력 내용을 확인해 주세요.';
    } finally {busy=submit.disabled=false;password.value=''}
  }
  button.onclick=()=>{
    if(busy)return;
    if(location.protocol==='file:'){
      view('login','회원 기능은 서버에서 실행한 화면에서 사용할 수 있습니다. 개발 주소는 http://localhost:3000 입니다.');
      form.hidden=true;id('memberLinks').replaceChildren();return;
    }
    view(user?'profile':'login');
  };
  id('exitMember').onclick=()=>{if(!busy)modal.close()};
  modal.oncancel=e=>{if(busy)e.preventDefault()};
  modal.onclose=()=>{password.value='';wipe();if(mode==='update'&&!user)token=''};
  form.onsubmit=e=>{
    e.preventDefault();
    if(form.hidden || location.protocol==='file:')return;
    run(async()=>{
      const address=email.value.trim();
      if(mode==='recover'){
        await api('/auth/v1/recover'+redirect,'POST',{email:address});
        return view('login','등록된 주소라면 재설정 메일이 발송됩니다. 스팸함도 확인하세요.');
      }
      if(mode==='update'){
        await api('/auth/v1/user','PUT',{password:password.value},token);
        clear();return view('login','비밀번호를 변경했습니다. 다시 로그인하세요.');
      }
      const signup=mode==='signup';
      const result=await api('/auth/v1/'+(signup?'signup'+redirect:'token?grant_type=password'),'POST',{email:address,password:password.value});
      if(signup&&!result?.access_token)return view('login','팀원은 인증 메일을 확인한 뒤 로그인하세요. 일반 방문자에게는 인증 메일이 발송되지 않습니다.');
      if(!result?.access_token)throw new Error();
      await load(result.access_token);view('profile');
    });
  };
  if(location.protocol==='file:')return;
  const hash=new URLSearchParams(location.hash.slice(1));
  if(hash.has('access_token')||hash.has('error_description')){
    history.replaceState(null,'',location.pathname);
    clear();
    if(hash.get('type')==='recovery'&&hash.get('access_token')){
      token=hash.get('access_token');view('update');
    }else view('login',hash.get('access_token')?'인증 링크를 확인했습니다. 직접 로그인하세요.':'링크가 만료되었거나 유효하지 않습니다.');
  }else if(sessionStorage.getItem(storageKey)){
    busy=true;
    load(sessionStorage.getItem(storageKey)).catch(clear).finally(()=>busy=false);
  }
})();
