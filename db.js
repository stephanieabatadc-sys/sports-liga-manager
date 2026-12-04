
// Local-first storage with optional Supabase cloud sync.
// Demo mode stays on this device. Configure Supabase in auth.js for shared cloud data.
const DB = (() => {
  const stores = ['leagues','teams','players','matches','announcements','audit','awards'];
  const INTERNAL = 'pending';
  let dbPromise, context = null, client = null, syncing = false;
  const open = () => dbPromise || (dbPromise = new Promise((resolve,reject) => {
    const req = indexedDB.open('slm', 3);
    req.onupgradeneeded = () => {
      const d = req.result;
      [...stores, INTERNAL].forEach(s => {
        if (!d.objectStoreNames.contains(s)) d.createObjectStore(s,{keyPath:'id'});
      });
    };
    req.onsuccess = () => { req.result.onversionchange=()=>req.result.close(); resolve(req.result); };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('Close other tabs of Sports Liga Manager, then refresh.'));
  }));
  const run = async (store, mode, fn) => {
    const d=await open();
    return new Promise((resolve,reject)=>{
      const tx=d.transaction(store,mode), req=fn(tx.objectStore(store));
      let result;
      if(req){req.onsuccess=()=>result=req.result;req.onerror=()=>reject(req.error);}
      tx.oncomplete=()=>resolve(result);
      tx.onerror=()=>reject(tx.error);
      tx.onabort=()=>reject(tx.error);
    });
  };
  const rawAll = s => run(s,'readonly',o=>o.getAll());
  const rawPut = (s,v) => run(s,'readwrite',o=>o.put(v));
  const rawDel = (s,id) => run(s,'readwrite',o=>o.delete(id));
  const remoteReady = () => !!(client && context && context.workspace_id);
  const queue = async item => rawPut(INTERNAL,{id:crypto.randomUUID(),...item});
  async function flush() {
    if(!remoteReady() || !navigator.onLine || syncing) return;
    syncing=true;
    try {
      const jobs=(await rawAll(INTERNAL)).filter(x=>x.workspace_id===context.workspace_id);
      for(const job of jobs) {
        let q;
        if(job.action==='delete') {
          q=await client.from('app_records').delete().eq('workspace_id',job.workspace_id).eq('table_name',job.table_name).eq('record_id',job.record_id);
        } else {
          q=await client.from('app_records').upsert({
            workspace_id:job.workspace_id, table_name:job.table_name,
            record_id:job.record_id, data:job.data, updated_by:context.user_id
          },{onConflict:'workspace_id,table_name,record_id'});
        }
        if(q.error) throw q.error;
        await rawDel(INTERNAL,job.id);
      }
    } catch(e) { console.warn('Cloud sync is pending:',e.message); }
    finally { syncing=false; }
  }
  async function pull() {
    if(!remoteReady() || !navigator.onLine) return;
    const {data,error}=await client.from('app_records')
      .select('table_name,record_id,data')
      .eq('workspace_id',context.workspace_id);
    if(error) throw error;
    const pending=await rawAll(INTERNAL);
    const pendingKeys=new Set(pending.filter(x=>x.workspace_id===context.workspace_id).map(x=>x.table_name+':'+x.record_id));
    for(const row of data||[]) {
      if(!stores.includes(row.table_name) || pendingKeys.has(row.table_name+':'+row.record_id)) continue;
      await rawPut(row.table_name,{...row.data,id:row.record_id,_workspace_id:context.workspace_id});
    }
  }
  return {
    stores,
    attach(supabase){client=supabase;},
    async setContext(profile){
      context=profile||null;
      if(remoteReady() && navigator.onLine){ await flush(); await pull(); }
    },
    async all(s){
      const rows=await rawAll(s);
      return context?.workspace_id
        ? rows.filter(r=>r._workspace_id===context.workspace_id)
        : rows.filter(r=>!r._workspace_id);
    },
    async put(s,value){
      if(!stores.includes(s)) throw new Error('Unknown data collection: '+s);
      const row={...value};
      if(context?.workspace_id) row._workspace_id=context.workspace_id;
      await rawPut(s,row);
      if(remoteReady()){
        const job={workspace_id:context.workspace_id,table_name:s,record_id:String(row.id),action:'upsert',data:row};
        if(navigator.onLine){
          const {error}=await client.from('app_records').upsert({
            workspace_id:job.workspace_id,table_name:job.table_name,
            record_id:job.record_id,data:job.data,updated_by:context.user_id
          },{onConflict:'workspace_id,table_name,record_id'});
          if(error){await queue(job);console.warn('Saved locally; cloud sync pending:',error.message);}
        } else await queue(job);
      }
      return row;
    },
    async del(s,id){
      await rawDel(s,id);
      if(remoteReady()){
        const job={workspace_id:context.workspace_id,table_name:s,record_id:String(id),action:'delete'};
        if(navigator.onLine){
          const {error}=await client.from('app_records').delete().eq('workspace_id',context.workspace_id).eq('table_name',s).eq('record_id',String(id));
          if(error) await queue(job);
        } else await queue(job);
      }
    },
    async clear(s){
      const rows=await this.all(s);
      for(const r of rows) await this.del(s,r.id);
    },
    async sync(){await flush();await pull();},
    get cloudEnabled(){return remoteReady();}
  };
})();
addEventListener('online',()=>DB.sync().catch(e=>console.warn(e)));
