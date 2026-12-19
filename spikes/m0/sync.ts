import { PowerSyncDatabase, WASQLiteVFS, Schema, Table, column } from '@powersync/web';
import { invoke } from '@tauri-apps/api/core';

const schema = new Schema({
  project: new Table({title:column.text, hlc:column.text, created_at:column.integer, updated_at:column.integer}),
  project_member: new Table({project_id:column.text, user_id:column.text, role:column.text})
});
const open = (name: string) => new PowerSyncDatabase({
  schema, database:{dbFilename:name, worker:'/sync/worker.js', enableMultiTabs:false,
    vfs: WASQLiteVFS.IDBBatchAtomicVFS},
});

export async function probe(trace: (s: string) => Promise<unknown>) {
  const token = await invoke<string>('local_token');
  const id = crypto.randomUUID();
  const title='M0 '+id;
  const now=Date.now();
  const file='m0-'+id+'.db';
  await trace('WebView '+location.origin+' · IDBBatchAtomicVFS');
  const first=open(file);
  await first.init();
  await first.execute('INSERT INTO project (id,title,hlc,created_at,updated_at) VALUES (?,?,?,?,?)',
    [id,title,now+'-0000-m0client',now,now]);
  await first.close();
  const a=open(file);
  const row=await a.get<{title:string}>('SELECT title FROM project WHERE id=?',[id]);
  if(row.title!==title)throw Error('Buka ulang gagal');
  await trace('SQLite luring dibuka ulang · '+id);
  const credentials=async()=>({endpoint:'http://localhost:18580',token});
  await a.connect({
    fetchCredentials:credentials,
    async uploadData(db) {
      const tx=await db.getNextCrudTransaction();
      if(!tx)return;
      const reply=await fetch('http://localhost:18581/api/crud',{
        method:'POST', headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
        body:JSON.stringify({device_id:'m0-'+id,ops:tx.crud.map(e=>({
          op_id:e.clientId,op:e.op,table:e.table,id:e.id,data:e.opData
        }))})
      });
      if(!reply.ok)throw Error('Write API '+reply.status);
      const {results}=await reply.json();
      if(results.length!==1 || results[0].status==='rejected')throw Error('Transaksi ditolak');
      await tx.complete();
      await trace('Write API menerima transaksi');
    }
  });
  // Basis data baru tidak pernah menerima INSERT lokal. Hanya replikasi yang bisa mengisinya.
  const b=open('m0-b-'+id+'.db');
  await b.connect({fetchCredentials:credentials,async uploadData(){throw Error('B hanya membaca')}});
  for(let attempt=0;attempt<100;attempt++){
    const copy=await b.getOptional<{title:string,role:string}>(
      'SELECT p.title,m.role FROM project p JOIN project_member m ON p.id=m.project_id WHERE p.id=? AND m.user_id=?',
      [id,'hongscript-m0']);
    if(copy?.title===title && copy.role==='owner'){
      await trace('SQLite B menerima proyek dan peran owner dari server');
      await b.close();
      await a.close();
      return;
    }
    await new Promise(r=>setTimeout(r,300));
  }
  throw Error('Replikasi ke B belum terbukti dalam 30 detik.');
}
