'use strict';
const $ = id => document.getElementById(id);
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const originalDate='2026-10-28';
let shootDate=originalDate, oldDate=null, reviewDate=false;
function dateText(iso,short=false){
 const style=short?'short':'long';
 return new Intl.DateTimeFormat('id-ID',{weekday:style,month:style,day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(iso));
}
const pad = n => String(n).padStart(2,'0');
function clock(n, field=false){
  const v=((n%1440)+1440)%1440;
  return pad(Math.floor(v/60))+(field?':':'.')+pad(v%60)+(field||n>=0&&n<1440?'':n<0?' −1':' +'+Math.floor(n/1440));
}
function minutes(v){const [h,m]=v.split(':').map(Number);return h*60+m}
const duration = n => [n>=60?Math.floor(n/60)+' jam':'',n%60?n%60+' mnt':''].filter(Boolean).join(' ')||'0 mnt';
const pages = n => n===null?'Belum diisi':[n>=8?Math.floor(n/8):'',n%8?n%8+'/8':''].filter(Boolean).join(' ');
const cabin='Rumah Panggung Kampung Cibulao, Bogor';
const castNames=['Ella','Tessi','Adi','Risang','Ning Narok'];
const template=[
 {id:'29A',set:'Kamar Ning Narok',place:cabin,ep:4,story:7,ie:'INT',len:9,dur:75,cast:[0],
 desc:'Ella terbangun dalam keadaan terikat di kursi.',note:'Tali dua lilitan, simpul di belakang kursi.',
 needs:[['Properti','Tali ijuk'],['Properti','Kursi kayu tua'],['Makeup','Memar pergelangan tangan Ella']]},
 {id:'29B',set:'Kamar Ning Narok',place:cabin,ep:4,story:7,ie:'INT',len:11,dur:105,cast:[0,4],
 desc:'Ning Narok bangkit dari tempat tidur sebagai mayit.',note:'Prostetik harus siap sebelum 17.00.',
 needs:[['Makeup FX','Prostetik Ning Narok'],['Stunt','Wire untuk adegan bangkit'],['VFX','Mata putih Ning Narok'],['Musik','Playback tembang Sunda']]},
 {id:'29C',set:'Kamar Ning Narok',place:cabin,ep:4,story:7,ie:'INT',len:17,dur:150,cast:[0,1,2,4],
 desc:'Tessi membuka ikatan Ella. Ning Narok sudah berubah menjadi mayit di tempat tidur.',note:'Pisau di tangan kanan Tessi. Ella mendengar suara Adi di take 2.',
 needs:[['Properti','Tali ijuk'],['Properti','Pisau lipat Tessi'],['Suara','Suara Adi dari luar']]},
 {id:'2',set:'Hutan Larangan',place:'Hutan Pinus Megamendung, Bogor',ep:5,story:8,ie:'EXT',len:13,dur:120,cast:[4,3],
 desc:'Ning Narok menabrak kayu dan mengejar Risang.',note:'GoPro terlihat di take 2. Perlu dihapus di CG.',
 needs:[['Stunt','Stunt double Ning Narok'],['Efek mekanis','Batang kayu breakaway'],['Kamera','GoPro di batang kayu'],['VFX','Hapus GoPro di frame']]}
];
let scenes,selected,view,crew,prep,restAt,rest,move,makeup,fx,department,links,photos,manuals;
function reset(){
  shootDate=originalDate;oldDate=null;scenes=structuredClone(template); selected='29B';messages.replaceChildren(); view='scene';crew=900;prep=60;restAt=1140;rest=60;move=30;makeup=960;fx=180;
  department='Semua';links=[];photos={};manuals={};$('search').value='';render();
}
const active=()=>scenes.find(s=>s.id===selected);
const cast=s=>s.cast.map(k=>castNames[k]).join(', ');
function schedule(){
  let t=crew,paused=false;
  const list=[];
  function add(title,dur,ref=null){
    if(dur>0)list.push({title,start:t,end:t+dur,ref});
    t+=dur;
  }
  function work(title,dur,ref){
    if(!paused&&rest&&t+dur>restAt){
      const first=Math.max(0,restAt-t);
      add(title,first,ref);add('Istirahat',rest);paused=true;dur-=first;
    }
    add(title,dur,ref);
  }
  add('Persiapan',prep);
  for(const [i,s] of scenes.entries()){
    if(i&&s.set!==scenes[i-1].set)work('Pindah set',move);
    const first=list.length;
    work(s.set,s.dur,s);
    s.start=list.slice(first).find(r=>r.ref===s).start;s.end=t;
  }
  return list;
}
function timing(){
  const block=scenes.find(s=>s.cast.includes(4)).start-15;
  return {block,lack:makeup+fx-block};
}
function sidebar(){
  const q=$('search').value.toLowerCase().trim();
  $('scenes').innerHTML=scenes.filter(s=>[s.set,s.id,cast(s),s.needs.flat().join(' '),s.desc].join(' ').toLowerCase().includes(q))
    .map(s=>`<button class="entry" data-id="${s.id}" aria-current="${s.id===selected}"><strong>Sc. ${s.id}</strong><time>${clock(s.start)}</time><span>${esc(s.set)}</span></button>`).join('')||'<p class="sub">Tidak ditemukan. Coba nama set atau pemain lain.</p>';
}
function hero(kicker,title,desc,num){
  return `<div class="hero">
   <svg aria-hidden="true" viewBox="0 0 1000 200" preserveAspectRatio="none">
    <defs>
     <linearGradient id="fold" x1="0" y1="0" x2="0.8" y2="1">
      <stop stop-color="#171319" stop-opacity="0"/><stop offset=".48" stop-color="#d00b20" stop-opacity=".08"/><stop offset=".79" stop-color="#ff3045" stop-opacity=".64"/><stop offset=".86" stop-color="#ff8072"/><stop offset=".92" stop-color="#ef1829"/><stop offset="1" stop-color="#52091a"/>
     </linearGradient>
     <linearGradient id="ink" x1=".8" y1=".1" x2=".52" y2="1">
      <stop stop-color="#14151b" stop-opacity="0"/><stop offset=".56" stop-color="#1b0c1a" stop-opacity=".24"/><stop offset="1" stop-color="#14151b"/>
     </linearGradient>
    </defs>
    <path fill="url(#fold)" d="M180 204 C530 190 605 23 726 -65 L960 -60 C725 6 752 195 360 238Z"/>
    <path fill="url(#ink)" d="M250 210 C680 220 677 -58 966 -12 Q855 22 1030 209Z"/>
    <path fill="url(#fold)" opacity=".78" d="M513 234 C785 182 884 63 1030 36 L1040 165 Q936 248 513 234"/>
   </svg>
   <div><small>${kicker}</small><h1>${esc(title)}</h1><p>${esc(desc)}</p></div><strong>${num}</strong>
  </div>`;
}
const banner=s=>hero('Episode '+s.ep+'　 /　 '+s.ie+'　 /　 Malam',s.set,s.place,s.id);
const fact=(k,v)=>`<div class="fact"><small>${k}</small><b>${v}</b></div>`;
const jump=id=>`<button class="text" data-id="${id}">Sc. ${id}</button>`;
function chart(){
  const {block,lack}=timing();
  const lo=Math.floor(Math.min(makeup,block,780)/60)*60;
  const step=Math.ceil((Math.max(makeup+fx,block+15,960)-lo)/360)*60;
  const left=t=>(t-lo)/step/6*100;
  const axis=Array.from({length:7},(_,i)=>`<time style="left:${100*i/6}%">${clock(lo+i*step).slice(0,2)}</time>`).join('');
  function bar(a,b,c,label){
    const w=left(b)-left(a);
    return `<div class="bar ${c}" style="margin-left:${left(a)}%;width:${w}%" title="${label}">${w>29?label:''}</div>`;
  }
  return `<div class="line"><h2>Jam pemain</h2><button class="text" data-act="editTime">Ubah jam</button></div>
   <p class="desc">Ning Narok · Makeup FX</p>
   <div class="rail" role="img" aria-label="Rias mulai ${clock(makeup)}, selesai ${clock(makeup+fx)}. Blocking ${clock(block)}.">${axis}
    ${bar(makeup,makeup+fx,lack>0?'risk':'','Rias '+duration(fx))}
    ${bar(block,block+15,'plan','Blocking')}
    <i class="marker" style="left:${left(block)}%"></i>
   </div>
   <div class="timelineCaption"><span>Mulai rias ${clock(makeup)}</span><span>Blocking ${clock(block)}</span></div>
   <div class="meta"><div class="alert ${lack<=0?'ok':''}">${lack>0?'Kurang '+duration(lack):lack===0?'Tepat saat blocking':'Sisa '+duration(-lack)+' sebelum blocking'}</div>
    <p class="desc">Prostetik selesai ${clock(makeup+fx)}. ${makeup!==780?'Catatan hari meminta mulai pukul 13.00 di basecamp.':'Jam mulai sesuai catatan hari. Periksa perjalanan ke set.'}</p>
    ${makeup!==780?'<div class="actions"><button class="danger" data-act="review">Tinjau jam 13.00</button></div>':''}
    ${makeup!==960?'<p class="desc">Jam jemput perlu dikonfirmasi ulang.</p>':''}
   </div>`;
}
function sceneView(s){
  return banner(s)+`<div class="facts">
    ${fact('Hari cerita',s.story)}${fact('Halaman',pages(s.len))}${fact('Estimasi',duration(s.dur))}${fact('Waktu syuting',clock(s.start)+' – '+clock(s.end))}
    <button class="outline" data-act="edit">Edit scene</button>
  </div>
  <div class="columns">
    <section><h2>Sinopsis</h2><p class="copy">${esc(s.desc)}</p>
    <div class="line"><h2>Kebutuhan scene</h2><button class="text" data-act="add">+ Elemen</button></div>
    <div class="row"><span>Pemain</span><b>${cast(s)||'Perlu ditinjau'}</b></div>
    ${s.needs.map(([k,v],i)=>`<div class="row"><span>${esc(k)}</span><b>${esc(v)}</b><button data-need="${i}" class="text" aria-label="Ubah ${esc(k)}">${k==='Makeup FX'&&s.id==='29B'&&i===0?duration(fx):'Edit'}</button></div>`).join('')}
    <div class="actions"><button class="outline" data-act="split">Pecah scene</button><button class="text" data-view="cont">Cek continuity</button></div></section>
    <section>${s.id==='29B'?chart():`<h2>Jadwal scene</h2><p class="copy">${clock(s.start)} – ${clock(s.end)} · ${duration(s.dur)} syuting</p><button class="outline" data-view="call">Lihat call sheet</button>`}
    <div class="note"><h3>Catatan scene</h3><p>${esc(s.note)||'Belum ada catatan.'}</p></div></section>
  </div>`;
}
function callView(rows){
 const {lack,block}=timing();
 return hero('Unit utama　 /　 Draf','Call sheet',dateText(shootDate)+' · Zona Merah, musim 2','H3')+
 `<div class="facts">${fact('Crew call',clock(crew))}${fact('Roll',clock(scenes[0].start))}${fact('Wrap',clock(rows.at(-1).end))}${fact('Jumlah scene',scenes.length)}<button class="outline" data-act="hours">Atur jadwal</button></div>
 <div class="line continue"><h2>Urutan kerja</h2><button class="text" data-act="copy">Salin ringkasan</button></div>
 <div class="tableWrap"><table><thead><tr><th>Jam</th><th>Scene</th><th>Set / kegiatan</th><th>Pemain</th></tr></thead><tbody>
 ${rows.map(({title,start,end,ref:s})=>`<tr class="${s?.id===selected?'active':''}"><td>${clock(start)} – ${clock(end)}</td><td>${s?jump(s.id):'—'}</td><td><b>${esc(title)}</b>${s?'<small>'+esc(s.desc)+'</small>':''}</td><td>${s?cast(s)||'Perlu ditinjau':'—'}</td></tr>`).join('')}</tbody></table></div>
 <h2>Persiapan Ning Narok</h2><p class="desc">Rias ${clock(makeup)} · Blocking ${clock(block)} · Set ${clock(block+15)}. ${lack>0?'Kurang '+duration(lack)+'.':'Periksa transport ke set.'}</p>
 <button data-id="29B" class="text">Periksa di 29B</button>`;
}
function continuity(s){
 const relevant=links.filter(l=>l.from===s.id||l.to===s.id);
 const related=scenes.filter(other=>other!==s&&(other.set===s.set||s.needs.some(([,name])=>other.needs.some(([,v])=>name===v))));
 return banner(s)+`<div class="columns"><section><h2>Acuan continuity</h2>
 <p class="desc">Hari cerita ${s.story} · ${esc(s.note)||'Belum ada catatan.'}</p>
 ${relevant.map(l=>`<div class="related"><div><b>${esc(l.dept)} · ${l.from} → ${l.to}</b>${esc(l.text)}</div><button class="text" data-remove="${links.indexOf(l)}">Lepas</button></div>`).join('')||'<p class="copy">Belum ada tautan yang disepakati.</p>'}
 <button class="outline" data-act="link">Tautkan scene</button>
 <h3 class="continue">Scene yang perlu dibandingkan</h3>
 ${related.map(o=>`<div class="related"><div><b>${esc(o.set)}</b><small>${esc(o.note)}</small></div>${jump(o.id)}</div>`).join('')||'<p class="desc">Belum ada set atau barang yang sama.</p>'}</section>
 <section><h2>Kondisi di set</h2><p class="desc">Catat yang terlihat saat syuting. Rencana awal tetap tersimpan selama simulasi.</p>
 <label>Catatan aktual<textarea id="actual" placeholder="Kondisi, shot, dan take acuan">${esc(manuals[s.id]||'')}</textarea></label>
 <label>Foto referensi lokal<input type="file" id="photo" accept="image/jpeg,image/png,image/webp"></label>
 ${photos[s.id]?`<img class="thumb" src="${photos[s.id]}" alt="Acuan scene ${s.id}"><button class="text" data-act="clearPhoto">Lepas foto</button>`:''}
 <small>Foto hanya tampil di tab ini. Tidak diunggah.</small></section></div>`;
}
function departments(){
 const groups=new Map();
 for(const s of scenes)for(const [dept,name] of s.needs){
  const key=JSON.stringify([dept,name]);
  if(!groups.has(key))groups.set(key,{dept,name,ids:[]});
  const ids=groups.get(key).ids;if(!ids.includes(s.id))ids.push(s.id);
 }
 const depts=['Semua',...new Set(Array.from(groups.values(),r=>r.dept))];
 if(!depts.includes(department))department='Semua';
 return hero('Hari 3　 /　 Unit utama','Kebutuhan departemen',dateText(shootDate)+' · Zona Merah, musim 2','H3')+
 `<div class="line continue"><h2>Elemen per scene</h2><select id="filter" aria-label="Departemen">${depts.map(d=>`<option ${d===department?'selected':''}>${esc(d)}</option>`).join('')}</select></div>
 <div class="tableWrap"><table><thead><tr><th>Departemen</th><th>Elemen</th><th>Dipakai di</th></tr></thead><tbody>
 ${Array.from(groups.values()).filter(r=>department==='Semua'||department===r.dept).sort((a,b)=>a.dept.localeCompare(b.dept)).map(r=>`<tr><td>${esc(r.dept)}</td><td><b>${esc(r.name)}</b></td><td>${r.ids.map(jump).join(' · ')}</td></tr>`).join('')}</tbody></table></div>`;
}
function render(){
 const rows=schedule(), s=active();
 $('dateButton').textContent=dateText(shootDate,true);
 $('undoDate').hidden=!oldDate||reviewDate;
 $('demo').textContent='Ganti tanggal hari 3';
 if(typeof renderChange==='function')renderChange();
 if(!chat.hidden)context();
 sidebar();
 document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===view));
 $('main').innerHTML=({scene:()=>sceneView(s),call:()=>callView(rows),cont:()=>continuity(s),dept:departments})[view]();
 if(reviewDate&&['call','dept'].includes(view)){
  const p=$('main').querySelector('.hero p');
  const mark=document.createElement('mark');mark.textContent=dateText(shootDate);
  p.replaceChildren(mark,' · Zona Merah, musim 2');
 }
 if($('actual'))$('actual').oninput=e=>manuals[s.id]=e.target.value;
 if($('photo'))$('photo').onchange=e=>{
  const f=e.target.files[0];if(!f)return;
  if(!['image/jpeg','image/png','image/webp'].includes(f.type))return notify('Pilih foto JPG, PNG atau WebP.');
  if(photos[s.id])URL.revokeObjectURL(photos[s.id]);
  photos[s.id]=URL.createObjectURL(f);render();
 };
 if($('filter'))$('filter').onchange=e=>{department=e.target.value;render();$('filter').focus()};
}
let notice;
function notify(msg){
 clearTimeout(notice);$('toast').textContent=msg;
 notice=setTimeout(()=>$('toast').textContent='',3200);
}
function ask(title,body,confirm,save){
 const form=$('form');
 form.innerHTML=`<h2 id="dialogTitle">${title}</h2>${body}<p id="msg" role="alert"></p>
 <div class="actions end"><button type="button" id="cancel">Batal</button><button class="solid">${confirm}</button></div>`;
 $('cancel').onclick=()=>$('modal').close();
 form.onsubmit=e=>{
  e.preventDefault();
  const data=Object.fromEntries(new FormData(form));
  for(const k in data)data[k]=data[k].trim();
  const err=save(data);
  if(err){$('msg').textContent=err;return}
  messages.replaceChildren();
  $('modal').close();render();
 };
 $('modal').showModal();
}
const num=(label,k,value,min=1,max=600)=>`<label>${label}<input type="number" name="${k}" min="${min}" max="${max}" value="${value}" required></label>`;
const field=(label,k,v,extra='')=>`<label>${label}<input name="${k}" value="${esc(v)}" required maxlength="80" ${extra}></label>`;
const time=(label,k,v)=>`<label>${label}<input type="time" name="${k}" value="${clock(v,true)}" required></label>`;
function element(i){
 const s=active(), old=s.needs[i];
 if(s.id==='29B'&&i===0)return actions.editTime();
 ask(old?'Ubah elemen':'Tambah elemen',field('Departemen','dept',old?.[0]||'','list="categories"')+
 '<datalist id="categories">'+[...new Set(scenes.flatMap(x=>x.needs.map(n=>n[0])))].map(x=>'<option value="'+esc(x)+'"></option>').join('')+'</datalist>'+
 field('Kebutuhan','name',old?.[1]||''),'Simpan',d=>{
  if(!d.dept||!d.name)return 'Isi departemen dan nama elemen.';
  if(s.needs.some(([k,v],j)=>j!==i&&k===d.dept&&v===d.name))return 'Elemen sudah ada di scene ini.';
  s.needs[i??s.needs.length]=[d.dept,d.name];
 });
}
const actions={
 add:()=>element(),
 editTime(){
  ask('Jam Ning Narok',time('Masuk rias','call',makeup)+num('Durasi prostetik (menit)','fx',fx)+'<p>Blocking 15 menit sebelum scene pertama Ning Narok. Jam jemput diperiksa terpisah.</p>','Terapkan',d=>{makeup=minutes(d.call);fx=+d.fx});
 },
 review(){
  ask('Ikuti catatan hari 3?',`<p>Mulai rias ${clock(makeup)} → 13.00 di basecamp.</p><p>Selesai ${clock(780+fx)}, blocking ${clock(timing().block)}. Jam jemput perlu dikonfirmasi lagi.</p>`,'Pakai 13.00',()=>{makeup=780});
 },
 edit(){
  const s=active();
  ask('Edit scene '+s.id,field('Set','set',s.set)+num('Estimasi syuting (menit)','dur',s.dur)+
   `<label>Sinopsis<textarea name="desc" required>${esc(s.desc)}</textarea></label><label>Catatan scene<textarea name="note">${esc(s.note)}</textarea></label>`,'Simpan',d=>{
   if(!d.set||!d.desc)return 'Set dan sinopsis harus diisi.';
   Object.assign(s,{set:d.set,dur:+d.dur,desc:d.desc,note:d.note});
  });
 },
 split(){
  const s=active();
  if(s.dur<2)return notify('Tambahkan estimasi sebelum membagi scene ini.');
  ask('Pecah scene '+s.id,`<p>Bagian baru disisipkan tepat setelah ${s.id}. Durasi dibagi. Periksa ulang pemain, kebutuhan, dan halaman masing-masing bagian.</p>`+
  field('Nomor bagian baru','id','','pattern="[0-9]{1,4}[A-Za-z]{0,2}" placeholder="Mis. 29D"')+field('Set berikutnya','set','')+num('Durasi bagian baru (menit)','dur',Math.floor(s.dur/2),1,s.dur-1),'Sisipkan',d=>{
   const id=d.id.toUpperCase();if(scenes.some(x=>x.id===id))return 'Nomor sudah digunakan. Pilih nomor lain.';
   if(!d.set)return 'Isi set berikutnya.';
   s.dur-=+d.dur;s.len=null;
   scenes.splice(scenes.indexOf(s)+1,0,{...s,id,set:d.set,desc:'Periksa ulang sinopsis dan pemain untuk bagian baru.',needs:[],note:'',dur:+d.dur});
   selected=id;$('search').value='';
  });
 },
 hours(){
  ask('Jadwal hari 3',time('Crew call','crew',crew)+num('Persiapan awal (menit)','prep',prep,0,180)+num('Pindah set (menit)','move',move,0,180)+time('Mulai istirahat','restAt',restAt)+num('Istirahat (menit)','rest',rest,0,180)+'<p>Istirahat dapat memotong scene. Estimasi syuting tidak berkurang. Gunakan 0 untuk meniadakan jeda.</p>','Hitung ulang',d=>{
   const c=minutes(d.crew),b=minutes(d.restAt);
   const r=b<c?b+1440:b;
   if(+d.rest&&r<c+Number(d.prep))return 'Istirahat jatuh pada waktu persiapan. Pilih jam sesudah persiapan.';
   crew=c;prep=+d.prep;move=+d.move;rest=+d.rest;restAt=r;view='call';
  });
 },
 link(){
  const s=active();
  ask('Tautkan ke '+s.id,`<label>Scene acuan<select name="source">${scenes.filter(o=>o!==s).map(o=>`<option value="${o.id}">${o.id} · ${esc(o.set)}</option>`).join('')}</select></label>`+
   field('Departemen','dept','')+field('Apa yang harus sama?','what',''),'Tautkan',d=>{
   if(!d.dept||!d.what)return 'Isi departemen dan kondisi yang menjadi acuan.';
   links.push({from:d.source,to:s.id,dept:d.dept,text:d.what});
  });
 },
 clearPhoto(){URL.revokeObjectURL(photos[selected]);delete photos[selected];render()},
 async copy(){
  const rows=schedule(),{block,lack}=timing();
  const msg=['DRAF · Zona Merah · Hari 3 · '+dateText(shootDate),'Crew call '+clock(crew)+' · Wrap '+clock(rows.at(-1).end),
   ...rows.map(r=>clock(r.start)+'–'+clock(r.end)+' '+(r.ref?'Sc. '+r.ref.id+' · ':'')+r.title),
   'Ning Narok · Rias '+clock(makeup)+' · Blocking '+clock(block),lack>0?'PERIKSA · Waktu kurang '+duration(lack):'Periksa jam jemput.'].join('\n');
  try{await navigator.clipboard.writeText(msg);notify('Draf disalin.')}catch{ask('Salin draf manual','<textarea readonly>'+esc(msg)+'</textarea>','Tutup',()=>{})}
 }
};
$('search').oninput=sidebar;
$('schedule').onclick=actions.hours;
$('print').onclick=()=>window.print();
$('reset').onclick=()=>ask('Ulangi simulasi?','<p>Perubahan, tautan, dan foto lokal di tab ini akan dilepas.</p>','Ulangi',()=>{
 Object.values(photos).forEach(u=>URL.revokeObjectURL(u));reset();
});
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 const d=b.dataset;
 if(d.view||d.id){if(d.id){selected=d.id;if(innerWidth<1360&&!chat.hidden)toggleChat(false)}view=d.view||'scene';render();if(innerWidth<=760)document.querySelector('.stage').scrollIntoView();return}
 if(d.act)actions[d.act]();
 if(d.need!==undefined)element(Number(d.need));
 if(d.remove!==undefined){messages.replaceChildren();links.splice(+d.remove,1);render()}
});

// The demo only looks up fields. Answers always refer back to the current sample.
const chat=$('chat'), scope=$('scope'), messages=$('messages');
function context(){
 const s=active();
 scope.options[0].textContent='Scene '+s.id;
 const ideas=scope.value==='scene'?['Siapa pemainnya?',s.id==='29B'?'Kenapa jam rias bentrok?':'Apa saja kebutuhannya?','Continuity dengan scene mana?']:['Ning Narok main di scene mana?','Tali ijuk dipakai di mana?','Jam berapa wrap?'];
 $('ideas').innerHTML=ideas.map(q=>`<button class="outline" type="button">${q}</button>`).join('');
}
function toggleChat(open){
 chat.hidden=!open;
 $('ask').setAttribute('aria-expanded',String(open));
 document.querySelector('.workspace').classList.toggle('chatOpen',open);
 if(open){
  scope.value=['call','dept'].includes(view)?'day':'scene';context();$('query').focus();
 }else $('ask').focus();
}
function lookup(raw){
 const q=raw.toLowerCase().replace(/\b(?:hari|day) 3\b/g,'').replace(/\b(?:adegan|sc\.?|scene) *(?=[0-9])/g,' '),s=active(),single=scope.value==='scene';
 const pool=single?[s]:scenes,day=scope.value==='project'?'Contoh hanya berisi hari 3. ':'';
 const words=q.match(/\b[0-9]+[a-z]*\b/g)||[];
 const targets=pool.filter(o=>!words.length||words.includes(o.id.toLowerCase()));
 let lines=[],refs=[],source='Breakdown';
 const add=(o,line)=>{lines.push('Sc. '+o.id+' · '+line);refs.push(o.id)};
 if(/hapus|kirim|bagi(?:kan)?|publikasikan|undang/.test(q)){
  lines.push('Saya tidak menjalankan perintah itu. Demo hanya dapat mengubah tanggal dengan konfirmasi.');
 }else if(/bentrok|rias|prostetik|blocking/.test(q)&&targets.some(o=>o.id==='29B')){
  const {block,lack}=timing();
  lines.push(`Rias Ning Narok ${clock(makeup)}–${clock(makeup+fx)}. Blocking ${clock(block)}. `+(lack>0?'Kurang '+duration(lack)+'.':'Waktu cukup untuk prostetik. Periksa perjalanan.')+' Catatan hari menyebut 13.00 di basecamp.');
  source='Jam pemain dan catatan hari 3';refs=['29B'];
 }else if(!single&&/wrap|selesai syuting|selesai hari/.test(q)){
  lines.push('Perkiraan wrap '+clock(schedule().at(-1).end)+'. Termasuk jeda dan pindah set.');source='Call sheet hari 3';refs=[scenes.at(-1).id];
 }else if(/continuity|konti|acuan/.test(q)){
  source='Tautan continuity';
  const found=links.filter(l=>targets.some(o=>[l.from,l.to].includes(o.id)));
  for(const l of found){lines.push(l.dept+' · '+l.from+' → '+l.to+'. '+l.text);refs.push(l.from,l.to)}
  if(!found.length)lines.push('Belum ada tautan yang disepakati. Buka Continuity untuk membandingkan scene.');
 }else{
  const actor=castNames.find(n=>q.includes(n.toLowerCase()));
  for(const o of targets){
   if(actor){if(cast(o).includes(actor))add(o,actor+' · '+o.set+' · '+clock(o.start));continue}
   if(/lokasi|alamat|set mana/.test(q))add(o,o.place+' · '+o.set);
   else if(/catatan|note/.test(q))add(o,o.note||'Belum ada catatan.');
   else if(/sinopsis|cerita apa/.test(q))add(o,o.desc);
   else if(/pemain|cast/.test(q))add(o,cast(o));
   else if(/kebutuhan|elemen/.test(q))add(o,o.needs.map(n=>n[1]).join(', ')||'Belum ada elemen.');
   else if(/jam|jadwal|estimasi/.test(q))add(o,clock(o.start)+'–'+clock(o.end)+' · '+duration(o.dur));
   else{
    const found=o.needs.filter(n=>n.some(x=>q.includes(x.toLowerCase())));
    if(found.length)add(o,found.map(n=>n.join(' · ')).join(', '));
    else {
     const tokens=q.match(/[a-z]{4,}/g)?.filter(w=>!['yang','mana','siapa','apakah','dipakai','scene','untuk','muncul','kapan','tampil','butuh','perlu','dengan','berapa','pada'].includes(w))||[];
     const evidence=[o.note,o.desc,...o.needs.map(n=>n.join(' · '))].find(text=>tokens.length&&tokens.every(w=>text.toLowerCase().includes(w)));
     if(evidence)add(o,evidence);
    }
   }
  }
 }
 if(!lines.length)lines.push('Belum ketemu. Coba nama pemain, nama elemen, jam, atau tautan continuity. Periksa juga cakupan pencarian.');
 return `<div class="reply">${esc(day+lines.join('\n'))}<small>${esc(scope.selectedOptions[0].textContent)} · ${source}</small>${[...new Set(refs)].map(jump).join('')}</div>`;
}
function query(q){
 if(!q.trim())return;
 if(dateRequest(q))return;
 messages.insertAdjacentHTML('beforeend','<p class="question">'+esc(q)+'</p>'+lookup(q));
 $('query').value='';messages.scrollTop=messages.scrollHeight;$('query').focus();
}
scope.onchange=context;
$('ask').onclick=()=>toggleChat(chat.hidden);
$('closeChat').onclick=()=>toggleChat(false);
$('question').onsubmit=e=>{e.preventDefault();query($('query').value)};
$('ideas').onclick=e=>{if(e.target.tagName==='BUTTON')query(e.target.innerText)};
document.addEventListener('keydown',e=>{
 if($('modal').open||$('calendar').open)return;
 if(e.key==='Escape'&&!chat.hidden)toggleChat(false);
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='j'){e.preventDefault();toggleChat(chat.hidden)}
});
reset();
