import { esc } from './ui-primitives.js';
import { AppData } from './storage-repository.js';

function openTripSync(sync,show){
  const ui=show('<p class="sync-intro">Access your trips on all your devices.</p><p id="syncStatus" class="hint" role="status"></p><p id="syncLast" class="hint" hidden></p><div id="syncActions"></div>');
  ui.sheet.dataset.autosave='true';
  const eye='<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="2.5"/><path class="sync-eye-slash" d="M3 3l18 18"/></svg>';
  const actions=ui.$('#syncActions'),status=ui.$('#syncStatus');
  const button=(id,label)=>'<button type="button" class="btn block" id="'+id+'">'+label+'</button>';
  let busy=false,lastLayout;
  const report=message=>{if(ui.isCurrent()){status.textContent=message;status.hidden=!message;}};
  const render=()=>{
    if(!ui.isCurrent())return;
    report(sync.status==='signedout'?'':sync.describe());
    const last=ui.$('#syncLast');
    last.hidden=!sync.active||!sync.lastSuccess;
    last.textContent=last.hidden?'':'Last sync '+new Date(sync.lastSuccess).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'});
    const layout=sync.user?.emailVerified?(sync.active?(sync.status==='conflict'&&sync.conflict?'conflict':'enabled'):'ready'):sync.user?'unverified':sync.backend?'signedout':'loading';
    if(lastLayout===layout)return;
    lastLayout=layout;
    if(layout==='loading'){
      actions.innerHTML=button('syncConnect','Retry connection');
      if(sync.connectionFailures>1)actions.innerHTML+=button('syncReload','Reload and reconnect');
      return;
    }
    if(layout==='signedout'){
      actions.innerHTML='<form id="syncCredentials" class="sync-credentials">'+
        '<div class="sync-field"><label for="syncEmail">Email</label><input id="syncEmail" name="email" type="email" autocomplete="username" inputmode="email" autocapitalize="none" spellcheck="false" placeholder="you@example.com" required></div>'+
        '<div class="sync-field"><div class="sync-label-row"><label for="syncPassword">Password</label><button type="button" class="sync-link" id="syncReset">Forgot password?</button></div>'+
          '<div class="sync-password"><input id="syncPassword" name="password" type="password" autocomplete="current-password" required>'+
          '<button type="button" class="sync-eye" id="syncEye" aria-label="Show password" aria-pressed="false">'+eye+'</button></div></div>'+
        '<button class="btn block sync-submit" type="submit">Sign in</button><button type="button" class="sync-link sync-register" id="syncRegister">Create account</button></form>';
      const toggle=actions.querySelector('#syncEye'),password=actions.querySelector('#syncPassword');
      toggle.onclick=()=>{
        const show=password.type==='password';
        password.type=show?'text':'password';
        toggle.setAttribute('aria-pressed',String(show));
        toggle.setAttribute('aria-label',show?'Hide password':'Show password');
      };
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
    if(operation==='reload'){
      if(AppData.pendingWrites)return report('Wait for changes to finish saving, then try again.');
      if(confirm('Reload the app to reconnect? Saved trips stay on this device.'))location.reload();
      return;
    }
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
      if(operation==='connect'){lastLayout=null;render();return;}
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
  const operations={syncConnect:'connect',syncReload:'reload',syncRegister:'register',syncReset:'reset',syncVerify:'verify',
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
