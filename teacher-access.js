const teacherSessionKey='learning-lab-teacher-entry-v1';

export function teacherAccess(scope){
  return sessionStorage.getItem(teacherSessionKey)===scope;
}

export function bindTeacherLogin(entry,dialog,destination){
  const form=dialog.querySelector('form');
  const input=form.querySelector('input');
  const error=dialog.querySelector('[role=alert]');
  const scope=new URL(destination,location.href).href;
  function open(){
    form.reset();
    input.removeAttribute('aria-invalid');
    error.textContent='';
    dialog.showModal();
  }
  entry.onclick=event=>{event.preventDefault();open();};
  dialog.querySelector('#teacher-cancel').onclick=()=>dialog.close();
  form.onsubmit=event=>{
    event.preventDefault();
    // Static entry gate for accidental use. The password is visible in the deployed source.
    if(input.value!=='9999'){
      input.setAttribute('aria-invalid','true');
      error.textContent='パスワードが違います。';
      input.focus();
      input.select();
      return;
    }
    try{sessionStorage.setItem(teacherSessionKey,scope);}
    catch{error.textContent='ブラウザーの設定でセッションを保存できません。';return;}
    const target=new URL(scope);
    const version=document.querySelector('.build-info')?.dataset.version;
    if(version&&target.pathname.endsWith('/teacher/'))target.searchParams.set('v',version);
    location.assign(target.href);
  };
  if(new URLSearchParams(location.search).has('teacher-login'))open();
}

export function guardTeacher(scope,home,logout){
  const entry=new URL(scope,location.href);
  const top=new URL(home,location.href);
  const login=new URL(top);
  login.searchParams.set('teacher-login','1');
  const permitted=()=>{
    try{return teacherAccess(entry.href);}
    catch{return false;}
  };
  if(!permitted()){
    location.replace(login);
    return false;
  }
  logout.onclick=()=>{
    sessionStorage.removeItem(teacherSessionKey);
    location.replace(top);
  };
  window.addEventListener('pagehide',()=>{logout.closest('main').hidden=true;});
  window.addEventListener('pageshow',event=>{
    if(!event.persisted)return;
    if(permitted())logout.closest('main').hidden=false;
    else location.replace(login);
  });
  return true;
}
