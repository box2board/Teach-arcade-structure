export async function draftStore(value){
  const db=await new Promise((resolve,reject)=>{
    const req=indexedDB.open('ta-image-publisher',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('drafts');
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
  try{
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction('drafts',value===undefined?'readonly':'readwrite');
      const store=tx.objectStore('drafts');
      const request=value===undefined?store.get('active'):value===null?store.delete('active'):store.put(value,'active');
      tx.oncomplete=()=>resolve(request.result);
      tx.onabort=()=>reject(tx.error);
    });
  }finally{db.close()}
}
