import { esc } from './ui-primitives.js';
import { AppData } from './storage-repository.js';

const restoreHelp='To restore an older backup, use a separate browser profile where sync has never been enabled. This applies even after signing out.';
const countLabel=(n,label)=>n+' '+label+(n===1?'':'s');
function conflictSummary(records,id){
  const group=[...records.values()].filter(row=>row.tripId===id);
  const plan=group.find(row=>row.kind==='trip');
  const trip=plan&&JSON.parse(plan.payload);
  const stops=new Map(),expenses=new Map(),visits=new Map();
  for(const [d,day] of (trip?.days||[]).entries()){
    for(const [i,stop] of (day.timeline||[]).entries()){
      const key=stop._visitId?'id:'+stop._visitId:'pos:'+d+'-'+i;
      stops.set(key,{data:JSON.stringify([d,i,day.date,stop]),text:[day.title,stop.time,stop.label||stop.placeQuery].filter(Boolean).join(' · ')});
    }
  }
  for(const item of group){
    if(item.kind==='expense'){
      const row=JSON.parse(item.payload);
      expenses.set(item.key,{data:item.payload,text:[row.note||row.cat,row.date,row.cur+' '+row.amt].filter(Boolean).join(' · ')});
    }
    if(item.kind==='stop'&&item.payload==='true')visits.set(item.key,{data:'true',text:stops.get('id:'+item.key)?.text||'Visited stop'});
  }
  return {trip,stops,expenses,visits};
}
function conflictCard(conflict,id,index){
  const local=conflictSummary(conflict.local,id),cloud=conflictSummary(conflict.cloud,id);
  const changed=key=>[...new Set([...local[key].keys(),...cloud[key].keys()])].filter(k=>local[key].get(k)?.data!==cloud[key].get(k)?.data);
  const stops=changed('stops'),expenses=changed('expenses'),visits=changed('visits');
  const version=(side,label,copy)=>{
    const t=copy.trip;
    const details=t?'<strong>'+esc(t.name)+'</strong><span>'+esc(t.startDate)+' – '+esc(t.endDate)+'</span>'+
      '<span>'+countLabel(t.days.length,'day')+' · '+countLabel(copy.stops.size,'stop')+' · '+countLabel(copy.expenses.size,'expense')+' · '+copy.visits.size+' visited</span>'+
      (t.budget?'<span>Budget '+esc(t.homeCurrency)+' '+esc(t.budget)+'</span>':''):'<strong>Deleted here</strong><span>Choosing this removes the trip and its expenses and visits from both copies.</span>';
    const samples=[...stops.map(k=>copy.stops.get(k)),...expenses.map(k=>copy.expenses.get(k)),...visits.map(k=>copy.visits.get(k))].filter(Boolean);
    return '<label class="sync-version"><input type="radio" name="tripChoice'+index+'" value="'+side+'"><span><b>'+label+'</b>'+details+
      (samples.length?'<span class="sync-diff">'+samples.slice(0,4).map(row=>esc(row.text)).join('<br>')+(samples.length>4?'<br>And '+(samples.length-4)+' more':'')+'</span>':'')+'</span></label>';
  };
  return '<fieldset class="sync-trip"><legend>'+esc(local.trip?.name||cloud.trip?.name||id)+'</legend>'+
    '<p>Differences · '+countLabel(stops.length,'stop')+' · '+countLabel(expenses.length,'expense')+' · '+countLabel(visits.length,'visit')+
    (JSON.stringify(local.trip)!==JSON.stringify(cloud.trip)?' · Plan changed':'')+'</p>'+
    version('local','This device',local)+version('cloud','Cloud',cloud)+'</fieldset>';
}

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
    sync.reviewing=layout==='conflict';
    ui.$('.sync-intro').hidden=sync.reviewing;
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
        '<button class="btn block sync-submit" type="submit">Sign in</button><button type="button" class="sync-link sync-register" id="syncRegister">Create account</button></form>'+
        (AppData.hasSyncLink()?'<p class="hint">'+restoreHelp+'</p>':'');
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
    actions.innerHTML=(sync.reviewing?'':'<p class="hint">'+esc(sync.user.email||'')+'</p>')+
      (layout==='unverified'?button('syncVerify','I verified my email')+button('syncResend','Resend verification email'):
        layout==='ready'?'<p class="hint">Sync shares trips, expenses and visits across your devices. Checklists, settings, backups and attachments stay on this device.</p><p class="hint">'+restoreHelp+'</p>'+button('syncEnable','Turn on sync'):
        layout==='conflict'?'<div id="conflictReview"><p>Choose one complete version of each trip. Its plan, expenses and visits will replace the other version on both devices.</p>'+
          sync.conflict.tripIds.map((id,i)=>conflictCard(sync.conflict,id,i)).join('')+
          '<p>Download both recovery files and check that you can open them. Each contains the synced records from one side.</p>'+
          button('syncSaveLocal','Download device copy')+button('syncSaveCloud','Download cloud copy')+
          '<p class="hint">'+restoreHelp+'</p><label class="sync-saved"><input type="checkbox" id="syncSaved" disabled> I saved both recovery files</label>'+
          '<button type="button" class="btn block" id="syncApply" disabled>Apply choices</button>'+
          button('syncCancel','Cancel')+button('syncNow','Check again')+'</div>':
        button('syncNow','Sync now'))+button('syncSignout','Sign out');
    if(layout==='conflict'){
      const review=ui.$('#conflictReview'),saved=ui.$('#syncSaved'),apply=ui.$('#syncApply');
      const requested=new Set(),conflict=sync.conflict;
      const choices=()=>new Map(conflict.tripIds.map((id,i)=>[id,review.querySelector('input[name="tripChoice'+i+'"]:checked')?.value]));
      review.onchange=()=>{apply.disabled=!saved.checked||[...choices().values()].some(side=>!side);};
      for(const [element,side] of [['#syncSaveLocal','local'],['#syncSaveCloud','cloud']]){
        ui.$(element).onclick=()=>{
          try{
            sync.downloadConflict(side);requested.add(side);
            saved.disabled=requested.size!==2;
            report('Download requested. Check your files before continuing.');
          }catch{report('Could not start the download. Retry or cancel to keep both copies unchanged.');}
        };
      }
      ui.$('#syncCancel').onclick=ui.close;
      apply.onclick=()=>{
        if(apply.disabled||sync.conflict!==conflict)return;
        const selected=choices();
        const deleted=[...selected].filter(([id,side])=>!conflictSummary(conflict[side],id).trip).length;
        if(confirm('Replace the other version of each reviewed trip on both devices?'+(deleted?' This deletes '+deleted+' trip(s).':'')))sync.selectConflict(selected);
      };
    }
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
    syncResend:'resend',syncEnable:'enable',syncNow:'now',syncSignout:'signout'};
  actions.onclick=event=>{const op=operations[event.target.closest('button')?.id];if(op)run(op);};
  sync.events.addEventListener('change',render);
  const observer=new MutationObserver(()=>{
    if(!ui.sheet.isConnected){observer.disconnect();sync.reviewing=false;sync.events.removeEventListener('change',render);}
  });
  observer.observe(ui.sheet.parentElement,{childList:true});
  render();
  sync.connect().catch(()=>{});
  return ui;
}
export { openTripSync };
