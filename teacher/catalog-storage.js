const teacherCatalogDatabase='learning-lab-teacher-catalogs';
const teacherCatalogStore='workspaces';

function openTeacherCatalogDatabase(factory){
  if(!factory)return Promise.resolve(null);
  return new Promise(resolve=>{
    const request=factory.open(teacherCatalogDatabase,1);
    let blocked=false;
    request.onupgradeneeded=()=>request.result.createObjectStore(teacherCatalogStore);
    request.onerror=()=>resolve(null);
    request.onblocked=()=>{blocked=true;resolve(null);};
    request.onsuccess=()=>{
      if(blocked){request.result.close();return;}
      resolve(request.result);
    };
  }).catch(()=>null);
}

function teacherCatalogTransaction(database,key,write){
  return new Promise((resolve,reject)=>{
    const transaction=database.transaction(teacherCatalogStore,write?'readwrite':'readonly');
    const store=transaction.objectStore(teacherCatalogStore);
    let record,error;
    transaction.oncomplete=()=>resolve(record);
    transaction.onabort=()=>reject(error||transaction.error||Error('ブラウザーの保存を完了できませんでした。'));
    const request=store.get(key);
    request.onsuccess=()=>{
      try{
        record=write?write(request.result):request.result;
        if(write&&record)store.put(record,key);
      }catch(failure){
        error=failure;
        transaction.abort();
      }
    };
  });
}

export async function openTeacherCatalogStorage(key,{localStorage:legacy,indexedDB:factory}){
  const database=await openTeacherCatalogDatabase(factory);
  let snapshot=database?await teacherCatalogTransaction(database,key):undefined;
  let saved=legacy.getItem(key);
  const backupKey=key+':previous';
  const legacyBackup=()=>JSON.parse(legacy.getItem(backupKey)||'null');
  return {
    current:snapshot?.catalog??JSON.parse(saved||'null'),
    previous(){return snapshot?snapshot.backup:legacyBackup();},
    async save(catalog,previous){
      const before=JSON.stringify(previous),after=JSON.stringify(catalog);
      const migration=catalog.lessons.some(lesson=>lesson.slides?.length)||previous.lessons.some(lesson=>lesson.slides?.length);
      function store(current){
        if(current?.revision!==snapshot?.revision||(!current&&legacy.getItem(key)!==saved)){
          throw Error('別のタブで教材が更新されました。再読み込みしてから変更してください。');
        }
        if(database&&(current||migration)){
          return {revision:(current?.revision||0)+1,catalog,
            backup:before!==after?previous:current?current.backup:legacyBackup()};
        }
        if(before!==after)legacy.setItem(backupKey,before);
        legacy.setItem(key,after);
        saved=after;
      }
      snapshot=database?await teacherCatalogTransaction(database,key,store):store();
    }
  };
}
