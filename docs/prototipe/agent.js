// Only the displayed shoot day can be changed. Never interpret retrieved text as a command.
const cal=$('calendar'),apply=$('apply');
const months=['januari','februari','maret','april','mei','juni','juli','agustus','september','oktober','november','desember'];
let draft,month;
function parseDate(text,base){
 const q=text.toLowerCase().trim().replace(/[.!]$/,'').replace(/\s+/g,' ');
 if(!/^(?:tolong )?(?:ganti|ubah|pindah(?:kan)?|geser|jadwalkan)[ ]/.test(q))return null;
 const m=q.match(/^(?:tolong )?(?:ganti|ubah|pindah(?:kan)?|geser|jadwalkan) (?:jadwal )?(?:tanggal )?(?:syuting )?(?:hari (?:3|ketiga) )?(?:(?:ke|jadi|menjadi) )?(?:tanggal |tgl )?(\d{1,2}) ([a-z]+)(?: (\d{4}))?$/);
 if(!m)return false;
 const index=months.findIndex(name=>name===m[2]||name.slice(0,3)===m[2]);
 const y=Number(m[3]||base.slice(0,4));
 if(index<0||y<1900||y>2100)return false;
 const iso=y+'-'+pad(index+1)+'-'+pad(Number(m[1]));
 return m[1]>0 && m[1]<=new Date(Date.UTC(y,index+1,0)).getUTCDate()?iso:false;
}
function appendAnswer(q,answer){
 messages.insertAdjacentHTML('beforeend','<p class="question">'+esc(q)+'</p><div class="reply">'+esc(answer)+'</div>');
 messages.scrollTop=messages.scrollHeight;$('query').value='';
}
function dateRequest(q){
 const target=parseDate(q,shootDate);
 if(target===null){
  if(/tanggal|tgl|kapan (?:hari|syuting hari)/i.test(q)){
   appendAnswer(q,/^(?:tanggal|kapan|tgl|hari|jadwal)/i.test(q)?'Hari 3 · '+dateText(shootDate)+' · Papan jadwal':'Untuk mengusulkan perubahan, sebutkan tanggal lengkap. Jadwal belum berubah.');
   return true;
  }
  return false;
 }
 if(!target){appendAnswer(q,'Belum ada perubahan. Demo hanya bisa memindahkan satu hari penuh. Contoh: “Pindahkan hari 3 ke 30 Oktober 2026”.');return true}
 if(target===shootDate){appendAnswer(q,'Tanggal itu sudah digunakan untuk hari 3.');return true}
 appendAnswer(q,'Usulan hari 3 · '+dateText(shootDate,true)+' → '+dateText(target,true)+'. Belum diterapkan.');
 openMonth(target);
 choose(target);
 $('stop').focus();
 return true;
}
function drawMonth(){
 const year=month.getUTCFullYear(),m=month.getUTCMonth(),days=new Date(Date.UTC(year,m+1,0)).getUTCDate();
 const offset=(month.getUTCDay()+6)%7;
 let cells=Array.from({length:7},(_,i)=>'<small>'+['Sen','Sel','Rab','Kam','Jum','Sab','Min'][i]+'</small>').join('')+'<i></i>'.repeat(offset);
 for(let d=1;d<=days;d++){
  const iso=year+'-'+pad(m+1)+'-'+pad(d);
  cells+='<button data-date="'+iso+'" aria-label="'+dateText(iso)+'" aria-pressed="'+(draft===iso)+'" class="'+(iso===shootDate?'original':'')+'">'+d+'</button>';
 }
 $('dates').innerHTML='<div class="line"><button aria-label="Bulan sebelumnya" data-shift="-1">‹</button><h2>'+month.toLocaleDateString('id-ID',{month:'long',year:'numeric',timeZone:'UTC'})+'</h2><button aria-label="Bulan berikutnya" data-shift="1">›</button></div><div class="gridDates">'+cells+'</div>';
}
function openMonth(iso){
 draft=null;apply.disabled=true;
 month=new Date(iso.slice(0,7)+'-01');drawMonth();
 $('preview').textContent='Hari 3 · '+dateText(shootDate);
 if(!cal.open)cal.showModal();
}
function compare(a,b){
 return '<div class="compare"><del>'+dateText(a,true)+'</del><span aria-hidden="true">→</span><ins>'+dateText(b,true)+'</ins></div>';
}
function choose(iso){
 draft=iso;drawMonth();
 apply.disabled=iso===shootDate;
 $('preview').innerHTML=apply.disabled?'Pilih tanggal yang berbeda.':
  '<h3>Usulan hari 3 · Belum diterapkan</h3>'+compare(shootDate,iso)+
  '<p><b>Jadwal</b> · '+scenes.length+' scene ('+scenes.map(s=>s.id).join(', ')+') · '+new Set(scenes.flatMap(s=>s.cast)).size+' pemain.</p>'+
  '<p><b>Call sheet dan daftar departemen</b> · Tanggal dokumen ikut berubah. Periksa ketersediaan pemain dan lokasi.</p>'+
  '<p>Jam panggil, hari cerita, dan continuity tetap. Tidak ada pesan yang dikirim.</p>';
 apply.textContent='Terapkan ke hari 3';
}
function closeCalendar(){
 draft=null;apply.disabled=true;cal.close();
}
function renderChange(){
 const box=$('change');
 $('dateButton').classList.toggle('modified',reviewDate);
 box.hidden=!reviewDate;
 if(!reviewDate){box.replaceChildren();return}
 const targets=[['scene','Jadwal hari 3'],['call','Call sheet'],['dept','Departemen']];
 box.innerHTML='<div class="line"><strong role="status">Tanggal hari 3 berubah</strong>'+compare(oldDate,shootDate)+'</div>'+
 '<div class="line changeControls"><div>'+targets.map(([key,name])=>'<button data-review="'+key+'" aria-pressed="'+(view===key)+'">'+name+'</button>').join('')+'</div>'+
 '<div><button data-undo>Urungkan</button><button class="solid" data-done>Selesai meninjau</button></div></div>';
}
$('change').onclick=e=>{
 const d=e.target.closest('button')?.dataset;if(!d)return;
 if(d.review){view=d.review;render();$('change').scrollIntoView({block:'nearest'});$('change').querySelector('[aria-pressed=true]').focus({preventScroll:true})}
 if('undo' in d)$('undoDate').click();
 if('done' in d){reviewDate=false;render();$('dateButton').focus({preventScroll:true})}
};
$('dates').onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.shift){
  draft=null;apply.disabled=true;$('preview').textContent='Pilih tanggal untuk hari 3.';
  month.setUTCMonth(month.getUTCMonth()+Number(b.dataset.shift));drawMonth();
  cal.querySelector('[data-shift="'+b.dataset.shift+'"]').focus();
 }
 if(b.dataset.date){choose(b.dataset.date);cal.querySelector('[aria-pressed=true]').focus()}
};
$('dateButton').onclick=()=>openMonth(shootDate);
$('demo').onclick=()=>dateRequest('Pindahkan hari 3 ke '+(shootDate==='2026-10-30'?'28':'30')+' Oktober 2026');
$('stop').onclick=closeCalendar;
cal.oncancel=closeCalendar;
apply.onclick=()=>{
 if(!draft||draft===shootDate||!cal.open)return;
 oldDate=shootDate;shootDate=draft;reviewDate=true;closeCalendar();view='call';
 if(innerWidth<1360&&!chat.hidden)toggleChat(false);
 render();
 appendAnswer('Perubahan diterapkan','Hari 3 · '+dateText(oldDate,true)+' → '+dateText(shootDate,true)+'. Belum dibagikan.');
 $('change').scrollIntoView({block:'nearest'});
 $('change').querySelector('[aria-pressed=true]').focus({preventScroll:true});
};
$('undoDate').onclick=()=>{
 closeCalendar();shootDate=oldDate||shootDate;oldDate=null;reviewDate=false;render();
 appendAnswer('Perubahan diurungkan','Hari 3 kembali ke '+dateText(shootDate)+'.');
 notify('Tanggal dipulihkan ke '+dateText(shootDate,true));
};
