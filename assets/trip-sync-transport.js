import { decodeRemote } from './trip-sync-model.js';

const sdk='https://www.gstatic.com/firebasejs/13.4.0/';
const configuration={
  apiKey:'AIzaSyBkNJC2JA0dFC9SktJAEScw30I4iCi4qlo',
  authDomain:'travel-itinerary-da8f8.firebaseapp.com',
  projectId:'travel-itinerary-da8f8',
  appId:'1:455579398626:web:de7c04b4bcfe6aeba649bb'
};

// Firebase Auth and Firestore both import and register with the canonical
// firebase-app.js URL. Preload it *as a resource* before entering the module
// graph. A failed module import would poison that URL until the next reload.
async function loadCore(){
  const url=sdk+'firebase-app.js';
  const response=await fetch(url,{cache:'force-cache',credentials:'omit'});
  if(!response.ok)throw Error('Could not download the sync service.');
  // Finish the transfer before importing. The CDN's immutable versioned
  // response can then be reused by the module loader from the HTTP cache.
  await response.arrayBuffer();
  return import(url);
}
const modules=new Map();
function loadModule(name,attempt){
  if(!modules.has(name)){
    const retry=attempt?'#reconnect-'+attempt:'';
    const request=name==='app'?loadCore():import(sdk+'firebase-'+name+'.js'+retry);
    modules.set(name,request.catch(error=>{modules.delete(name);throw error;}));
  }
  return modules.get(name);
}

async function openSyncBackend(attempt=0){
  const core=await loadModule('app',attempt);
  const [identity,cloud]=await Promise.all([loadModule('auth',attempt),loadModule('firestore',attempt)]);
  const firebase=core.initializeApp(configuration,'itinerary-sync');
  // The itinerary has its own persistent local data. Do not create a second
  // persistent Firestore cache that survives sign-out or holds stale writes.
  const db=cloud.getFirestore(firebase);
  const auth=identity.initializeAuth(firebase,{persistence:identity.browserLocalPersistence});
  const forUser=uid=>syncCollection(cloud,db,uid);
  return {
    onUser:callback=>identity.onAuthStateChanged(auth,callback),
    signIn:(email,password)=>identity.signInWithEmailAndPassword(auth,email,password),
    register:async(email,password)=>{
      const result=await identity.createUserWithEmailAndPassword(auth,email,password);
      await identity.sendEmailVerification(result.user);
    },
    verify:()=>auth.currentUser&&identity.sendEmailVerification(auth.currentUser),
    reloadUser:async()=>{
      if(!auth.currentUser)return null;
      await identity.reload(auth.currentUser);
      await identity.getIdToken(auth.currentUser,true);
      return auth.currentUser;
    },
    reset:email=>identity.sendPasswordResetEmail(auth,email),
    signOut:()=>identity.signOut(auth),
    forUser
  };
}

function syncCollection(cloud,db,uid){
  const collection=cloud.collection(db,'users',uid,'tripSync');
  const revision=cloud.doc(db,'users',uid,'syncMeta','revision');
  const revisionOf=snap=>snap.data()?.value??'';
  return {
    watch(callback,error){return cloud.onSnapshot(revision,snap=>{if(!snap.metadata.fromCache)callback();},error);},
    async read(previous){
      for(let attempt=0;attempt<3;attempt++){
        const marker=revisionOf(await cloud.getDocFromServer(revision));
        if(marker&&previous?.marker===marker)return previous;
        const snap=await cloud.getDocsFromServer(collection);
        if(marker===revisionOf(await cloud.getDocFromServer(revision)))
          return {marker,records:new Map(snap.docs.map(d=>[d.id,decodeRemote(d.id,d.data())]))};
      }
      throw Error('Sync is busy on another device. Try again.');
    },
    async write(expected,changes){
      // One atomic commit keeps other devices from observing a partial trip.
      // Firestore limits request bytes, including document names and escaping.
      const encoder=new TextEncoder();
      let bytes=1024;
      for(const [id,entry] of changes){
        if(entry&&encoder.encode(entry.payload).byteLength>680000)throw Error('A trip is too large to sync. Your local copy is safe.');
        bytes+=encoder.encode(JSON.stringify([id,entry])).byteLength+512;
      }
      if(bytes>8*1024*1024)throw Error('This update is too large to sync safely in one pass.');
      try{
        const next=crypto.randomUUID();
        await cloud.runTransaction(db,async tx=>{
          const marker=await tx.get(revision);
          if(revisionOf(marker)!==expected)throw Error('sync/revision-changed');
          for(const [id,record] of changes){
            const ref=cloud.doc(collection,id);
            if(record)tx.set(ref,record);else tx.delete(ref);
          }
          tx.set(revision,{value:next});
        });
        return next;
      }catch(error){if(error.message==='sync/revision-changed')return false;throw error;}
    }
  };
}
export { openSyncBackend, syncCollection };
