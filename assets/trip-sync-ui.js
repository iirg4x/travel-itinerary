import { esc } from './ui-primitives.js';

function openTripSync(sync,show){
  const ui=show('<p id="syncStatus" class="hint" role="status"></p><div id="syncActions"></div>');
  const actions=ui.$('#syncActions'),status=ui.$('#syncStatus');
  const button=(id,label)=>'<button type="button" class="btn block" id="'+id+'">'+label+'</button>';
  let busy=false,lastLayout;
  const report=message=>{if(ui.isCurrent())status.textContent=message;};
  const render=()=>{
    if(!ui.isCurrent())return;
    report(sync.describe());
    const layout=sync.user?.emailVerified?(sync.active?(sync.status==='conflict'&&sync.conflict?'conflict':'enabled'):'ready'):sync.user?'unverified':sync.backend?'signedout':'loading';
    if(lastLayout===layout)return;
    lastLayout=layout;
    if(layout==='loading'){
      actions.innerHTML=button('syncConnect','Retry connection');
      return;
    }
    if(layout==='signedout'){
      actions.innerHTML='<form id="syncCredentials"><label>Email<input name="email" type="email" autocomplete="username" required></label>'+
        '<label>Password<input name="password" type="password" autocomplete="current-password" required></label>'+
        '<button class="btn block" type="submit">Sign in</button>'+button('syncRegister','Create sync account')+
        button('syncReset','Reset password')+'</form>';
      actions.querySelector('form').onsubmit=event=>{event.preventDefault();run('signin');};
      return;
    }
    actions.innerHTML='<p class="hint">'+esc(sync.user.email||'')+'</p>'+
      (layout==='unverified'?button('syncVerify','I verified my email')+button('syncResend','Resend verification email'):
        layout==='ready'?'<p class="hint">This uploads trips, stop progress and expenses. It does not upload legacy files, backups or device settings.</p>'+button('syncEnable','Turn on sync'):
        layout==='conflict'?'<p class="hint">'+sync.conflict.tripIds.length+' trip(s) need a choice. This applies to those trips and their expenses and progress only. Both versions are saved in a recovery file.</p>'+
          button('syncKeepLocal','Keep this phone’s version')+button('syncKeepCloud','Keep the cloud version')+button('syncNow','Check again'):
        button('syncNow','Sync now'))+button('syncSignout','Sign out');
  };
  async function run(operation){
    if(busy)return;
    const form=actions.querySelector('form');
    const email=form?.elements.email.value.trim().toLowerCase(),password=form?.elements.password.value;
    if(form&&!form.elements.email.reportValidity())return;
    if(form&&operation!=='reset'&&!form.elements.password.reportValidity())return;
    busy=true;
    try{
      const backend=await sync.connect();
      switch(operation){
        case 'signin':await backend.signIn(email,password);break;
        case 'register':await backend.register(email,password);break;
        case 'reset':await backend.reset(email);report('If that account exists, you’ll receive a reset email.');break;
        case 'verify':sync.setUser(await backend.reloadUser());break;
        case 'resend':await backend.verify();report('Verification email sent.');break;
        case 'enable':sync.enable();break;
        case 'now':sync.schedule(0);break;
        case 'keepLocal':
        case 'keepCloud': {
          const local=operation==='keepLocal';
          if(!confirm('Keep '+(local?'this phone’s':'the cloud')+' version of the conflicting trips? Both versions will be saved in a recovery file.'))return;
          sync.selectConflict(local?'local':'cloud');
          break;
        }
        case 'signout':await sync.signOut();break;
      }
    }catch(error){
      const code=error?.code;
      report(code==='auth/weak-password'?'Choose a stronger password.':
        code==='auth/email-already-in-use'?'That account already exists. Sign in or reset its password.':
        code==='auth/invalid-credential'?'That email or password didn’t match.':
        code==='auth/operation-not-allowed'?'Email sign-in is not enabled for this project.':
        'Could not finish. Your local data is unchanged.');
    }finally{
      if(form&&operation!=='reset')form.elements.password.value='';
      busy=false;
    }
  }
  const operations={syncConnect:'connect',syncRegister:'register',syncReset:'reset',syncVerify:'verify',
    syncResend:'resend',syncEnable:'enable',syncNow:'now',syncKeepLocal:'keepLocal',syncKeepCloud:'keepCloud',syncSignout:'signout'};
  actions.onclick=event=>{const op=operations[event.target.closest('button')?.id];if(op)run(op);};
  sync.events.addEventListener('change',render);
  const observer=new MutationObserver(()=>{
    if(!ui.sheet.isConnected){observer.disconnect();sync.events.removeEventListener('change',render);}
  });
  observer.observe(ui.sheet.parentElement,{childList:true});
  render();
  sync.connect().catch(()=>{});
  return ui;
}
export { openTripSync };
