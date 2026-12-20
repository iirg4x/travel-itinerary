import { decodeRemote } from './trip-sync-model.js';

const sdk='https://www.gstatic.com/firebasejs/13.4.0/';
const configuration={
  apiKey:'AIzaSyBkNJC2JA0dFC9SktJAEScw30I4iCi4qlo',
  authDomain:'travel-itinerary-da8f8.firebaseapp.com',
  projectId:'travel-itinerary-da8f8',
  appId:'1:455579398626:web:de7c04b4bcfe6aeba649bb'
};

async function openSyncBackend(attempt=0){
  // Failed ES module imports can be cached for the document lifetime. Give a
  // retry a fresh module identity without changing the URL sent to the CDN.
  const retry=attempt?'#reconnect-'+attempt:'';
  const [core,identity,cloud]=await Promise.all([
    import(sdk+'firebase-app.js'+retry),import(sdk+'firebase-auth.js'+retry),import(sdk+'firebase-firestore.js'+retry)
  ]);
  const firebase=core.initializeApp(configuration,'itinerary-sync');
  // The itinerary has its own persistent local data. Do not create a second
  // persistent Firestore cache that survives sign-out or holds stale writes.
  const db=cloud.getFirestore(firebase);
  const auth=identity.initializeAuth(firebase,{persistence:identity.browserLocalPersistence});
  function forUser(uid){
    const collection=cloud.collection(db,'users',uid,'tripSync');
    const revision=cloud.doc(db,'users',uid,'syncMeta','revision');
    const revisionOf=snap=>snap.data()?.value??'';
    return {
      watch(callback,error){return cloud.onSnapshot(revision,snap=>{if(!snap.metadata.fromCache)callback();},error);},
      async read(){
        for(let attempt=0;attempt<3;attempt++){
          const marker=revisionOf(await cloud.getDocFromServer(revision));
          const snap=await cloud.getDocsFromServer(collection);
          if(marker===revisionOf(await cloud.getDocFromServer(revision)))
            return {marker,records:new Map(snap.docs.map(d=>[d.id,decodeRemote(d.id,d.data())]))};
        }
        throw Error('Sync is busy on another device. Try again.');
      },
      async write(expected,changes){
        // Check before applying any part of the batch.
        if(changes.size>400)throw Error('This update is too large to sync safely in one pass.');
        const encoder=new TextEncoder();
        let bytes=0;
        for(const entry of changes.values())if(entry){
          const size=encoder.encode(entry.payload).byteLength;
          if(size>680000)throw Error('A trip is too large to sync. Your local copy is safe.');
          bytes+=size+2048;
        }
        if(bytes>8*1024*1024)throw Error('This update is too large to sync safely in one pass.');
        try{
          await cloud.runTransaction(db,async tx=>{
            const marker=await tx.get(revision);
            if(revisionOf(marker)!==expected)throw Error('sync/revision-changed');
            for(const [id,record] of changes){
              const ref=cloud.doc(collection,id);
              if(record)tx.set(ref,record);else tx.delete(ref);
            }
            tx.set(revision,{value:crypto.randomUUID()});
          });
          return true;
        }catch(error){if(error.message==='sync/revision-changed')return false;throw error;}
      }
    };
  }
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
export { openSyncBackend };
