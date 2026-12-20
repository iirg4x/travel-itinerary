import { openSyncBackend } from './trip-sync-transport.js';
import { toStorage } from './trip-sync-model.js';
import { syncTripData } from './trip-sync-engine.js';

import { AppData } from './storage-repository.js';

const preference=AppData.syncEnabledKey;
const messages={
  starting:'Connecting to Firestore…',signedout:'Sign in with the same email on both phones.',
  unverified:'Open the verification email, then tap “I verified my email.”',
  ready:'Sync is off on this device. Turning it on will compare your local data with the cloud.',
  waiting:'Offline. Your changes are saved on this device.',syncing:'Syncing…',synced:'Synced',
  conflict:'Sync paused for review.',
  denied:'This verified account is not authorized to sync this itinerary.',
  unavailable:'Could not connect. Your trips and edits are still on this device.',
  oversized:'This update exceeds the sync size limit. Make a full backup, reduce the size of large trip notes or embedded data, then try again. Your local copy is intact.'
};

class TripSync {
  constructor(app){
    this.app=app;this.status='signedout';this.events=new EventTarget();this.generation=0;
    const wake=()=>{
      if(!this.backend&&localStorage.getItem(preference)&&navigator.onLine!==false){
        this.connect().catch(()=>{});
      }else this.schedule(200);
    };
    window.addEventListener('online',wake);
    window.addEventListener('focus',wake);
    window.addEventListener('storage',e=>{
      if(e.key===preference&&this.user)this.setUser(this.user);
      else if(e.key===null||this.isTripKey(e.key))wake();
    });
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)wake();});
    window.addEventListener('itinerary-records-changed',()=>{
      if(localStorage.getItem(preference))this.pending=true;
      this.schedule(200);
    });
    if(localStorage.getItem(preference))this.connect().catch(()=>{});
  }
  isTripKey(key){return key==='trips_v1'||/^(expenses_|visited_)/.test(key);}
  describe(){
    const status=messages[this.status]||messages.unavailable;
    const pending=this.pending&&this.status!=='synced'?' Changes are waiting to sync.':'';
    return status+pending;
  }
  set(status){
    this.status=status;
    if(status==='synced'){
      this.pending=false;
      this.lastSuccess=Date.now();
      try{localStorage.setItem('itinerary_sync_last_v1',JSON.stringify({uid:this.user.uid,at:this.lastSuccess}));}catch{}
    }
    this.events.dispatchEvent(new Event('change'));
  }
  async connect(){
    if(!this.ready){
      this.set('starting');
      if(navigator.onLine===false){
        this.set('waiting');
        throw Error('Offline. Reconnect to sync.');
      }
      this.ready=openSyncBackend(this.connectionFailures||0).then(backend=>{
        this.backend=backend;backend.onUser(user=>this.setUser(user));return backend;
      }).catch(error=>{
        this.connectionFailures=(this.connectionFailures||0)+1;
        this.ready=null;this.set(navigator.onLine===false?'waiting':'unavailable');throw error;
      });
    }
    return this.ready;
  }
  setUser(user){
    this.generation++;this.unsubscribe?.();this.unsubscribe=null;
    this.conflict=null;this.choice=null;
    this.user=user;this.active=!!user?.emailVerified&&localStorage.getItem(preference)===user.uid;
    this.lastSuccess=null;
    try{
      const last=JSON.parse(localStorage.getItem('itinerary_sync_last_v1'));
      if(last&&last.uid===user?.uid&&Number.isFinite(last.at))this.lastSuccess=last.at;
    }catch{}
    if(!this.active)this.pending=false;
    if(!this.active){this.set(!user?'signedout':user.emailVerified?'ready':'unverified');return;}
    const generation=this.generation;
    this.client=this.backend.forUser(user.uid);
    this.unsubscribe=this.client.watch(()=>this.schedule(),error=>{
      if(generation===this.generation)this.error(error);
    });
    this.schedule(0);
  }
  enable(){
    if(!this.user?.emailVerified)return;
    localStorage.setItem(preference,this.user.uid);
    this.setUser(this.user);
  }
  downloadConflict(side){
    if(!this.conflict||!['local','cloud'].includes(side))throw Error('Review the latest versions again.');
    const archive={format:'travel-itinerary-backup',version:1,storage:toStorage(this.conflict[side],{}).data};
    this.app.download('itinerary-recovery-'+side+'.json',JSON.stringify(archive,null,2));
  }
  selectConflict(side){
    if(!this.conflict||this.running||!this.active)return;
    this.choice={...this.conflict,side};
    this.schedule(0);
  }
  async signOut(){
    localStorage.removeItem(preference);
    this.setUser(null);
    await this.backend.signOut();
  }
  error(error){
    this.set(error.code==='permission-denied'?'denied':
      /too large/i.test(error.message)?'oversized':navigator.onLine?'unavailable':'waiting');
  }
  schedule(delay=400){
    if(!this.active)return;
    // Saving a recovery file can move focus away from the page. Keep choices
    // intact while reviewing. Apply and Check again always re-read both sides.
    if(delay>0&&this.conflict&&this.reviewing&&!this.choice)return;
    this.queued=true;
    if(this.running)return;
    clearTimeout(this.timer);
    this.timer=setTimeout(()=>this.run(),delay);
  }
  async run(){
    if(!this.active||this.running)return;
    this.queued=false;
    if(!navigator.onLine){this.set('waiting');return;}
    this.running=true;
    const user=this.user,generation=this.generation,client=this.client;
    const active=()=>this.active&&generation===this.generation;
    const choice=this.choice;this.choice=null;
    this.set('syncing');
    try{
      const result=await syncTripData(user.uid,client,active,()=>{
        this.needsRefresh=true;
        this.refresh();
      },{choice,onConflict:value=>{this.conflict=value;}});
      if(active()){
        if(result==='retry'){this.queued=true;}
        else if(result!=='stopped'){if(result!=='conflict')this.conflict=null;this.set(result);}
      }
    }catch(error){if(active())this.error(error);}
    finally{this.running=false;if(this.queued)this.schedule();}
  }
  refresh(){
    if(!this.needsRefresh||this.app._activeSheet||this.app._closingSheet)return;
    this.needsRefresh=false;
    const id=this.app.router.current?.trip?.id;
    this.app.store.refreshFromStorage();
    if(id&&!this.app.store.get(id))this.app.router.go('/trips',{replaceHistory:true,instant:true});
    else this.app.router.resolve({instant:true,keepScroll:true});
  }
}
export { TripSync };
