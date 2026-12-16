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
  let token = '', mode, user, balance, busy = false;
  function clear() {
    token = ''; user = null; balance = null;
    sessionStorage.removeItem(storageKey);
    button.textContent = '로그인 / 회원가입';
  }
  async function api(path, method='GET', data, auth='') {
    const headers = {apikey,'Content-Type':'application/json'};
    if(auth) headers.Authorization = 'Bearer '+auth;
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
    message.textContent = notice || (profile ? user.email+'\n'+(balance==null?'잔여 문항 조회 실패':'잔여 '+balance+'문제')+'\n현재 미리보기는 잔여량을 차감하지 않습니다.' :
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
    } else if(!update) link('로그인으로 돌아가기',()=>view('login'));
    if(!modal.open) modal.showModal();
  }
  async function load(access) {
    const account = await api('/auth/v1/user','GET',undefined,access);
    if(!account?.id) throw new Error();
    user=account; token=access; balance=null;
    sessionStorage.setItem(storageKey,access);
    try {
      const rows = await api('/rest/v1/credits?select=balance&user_id=eq.'+encodeURIComponent(user.id),'GET',undefined,token);
      balance=rows[0]?.balance ?? null;
    } catch { balance=null }
    button.textContent=balance==null?'내 계정':'내 계정 · '+balance+'문제';
  }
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
  modal.onclose=()=>{password.value='';if(mode==='update')token=''};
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
