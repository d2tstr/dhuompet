// D-Huompet. Tidak ada kunci atau data pribadi di file ini.
const LINK=/^https:\/\/script\.google\.com\/(?:a\/macros\/[^/?#]+|macros(?:\/u\/\d+)?)\/s\/([\w-]+)\/exec\?(?:.*&)?k=(\w{20,})/;
let link=null;try{link=JSON.parse(localStorage.getItem('dhuompet-link'))}catch{}
async function call(op,arg,to=link){
 let text;
 try{
  const r=await fetch('https://script.google.com/macros/s/'+to.id+'/exec',{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({k:to.key,op,arg}),credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(45000)});
  text=await r.text();
 }catch{throw Error(op==='load'?'Tidak bisa terhubung. Cek internet, lalu coba lagi.':'Koneksi terputus. Muat ulang dan cek dulu, mungkin sudah tersimpan.')}
 let o;try{o=JSON.parse(text)}catch{throw Error('Balasan dari Google tidak dikenal. Pastikan Code.gs sudah versi terbaru dan sudah di-deploy.')}
 if(o.error){const e=Error(o.error);e.locked=/tidak berlaku/.test(o.error);throw e}
 return o;
}
function setup(message=''){
 document.querySelector('main').innerHTML='<form id="link" class="card setup"><h1>Sambungkan D-Huompet</h1><p>Tempel link lengkap dari Google, yang belakangnya ada <b>?k=</b> dan kunci. Cukup sekali, disimpan di perangkat ini.</p><label>Link lengkap<input id="linkUrl" type="url" autocomplete="off" autocapitalize="off" spellcheck="false" required placeholder="https://script.google.com/…/exec?k=…"></label><p id="linkError" role="alert"></p><button class="primary">Sambungkan</button></form>';
 document.querySelector('header').hidden=true;$('linkError').textContent=message;
 $('link').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button'),m=$('linkUrl').value.trim().match(LINK);
  if(!m)return $('linkError').textContent='Link belum lengkap. Harus ada /exec?k= dan kuncinya.';
  b.disabled=true;b.textContent='Menyambungkan…';$('linkError').textContent='';
  try{const to={id:m[1],key:m[2]};await call('load',undefined,to);localStorage.setItem('dhuompet-link',JSON.stringify(to));location.reload()}
  catch(err){$('linkError').textContent=err.message;b.disabled=false;b.textContent='Sambungkan'}};
}
'use strict';
const $=id=>document.getElementById(id), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),rp=n=>'Rp'+Math.round(n).toLocaleString('id-ID'),sum=list=>list.reduce((s,r)=>s+r.amount,0);
const palette=['#2458b7','#5287de','#78a9ef','#a9cafa','#d0e1f6'],pages=['Dashboard','Transaksi','Rekening','Anggaran','Target'];
let data,rev,urls,month,page=pages[0],query='',kind='',archive=false,apply,hidden=false,busy=false;
const stored=(k,v)=>{try{return v===undefined?localStorage.getItem(k):localStorage.setItem(k,v)}catch{return null}};
const isoMonth=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
const shift=(m,n)=>{const [y,b]=m.split('-').map(Number);return isoMonth(new Date(y,b-1+n,1))};
const periodStart=m=>data?.starts?.[m]||shift(m,-1)+'-25';
const periodEnd=m=>{const d=new Date(periodStart(shift(m,1))+'T12:00:00');d.setDate(d.getDate()-1);return localDate(d)};
function period(str){const day=str.slice(0,10),m=day.slice(0,7),n=shift(m,1);return day>=periodStart(n)?n:m}
const nice=s=>new Date(s.slice(0,10)+'T12:00:00').toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'});
// Isi teks ini jika ingin menampilkan petunjuk di dialog Edit saldo.
const EDIT_SALDO_HELP = '';
let serverDay, scanError='', scanned='';
const localDate = d => isoMonth(d) + '-' + String(d.getDate()).padStart(2,'0');
const today = () => serverDay || localDate(new Date());
function recordedBalance(state, account, cutoff=today()) {
 let balance = account.opening;
 for (const row of state.transactions) {
   if (row.date < state.start || row.date.slice(0, 10) > cutoff) continue;
   const incoming = row.dst || (row.kind === 'Pemasukan' ? row.src : '');
   const outgoing = row.src || (row.kind === 'Pengeluaran' ? row.dst : '');
   if (row.kind !== 'Pengeluaran' && incoming === account.name) balance += row.amount;
   if (row.kind !== 'Pemasukan' && outgoing === account.name) balance -= row.amount;
 }
 return balance;
}
function balanceThrough(state, account, cutoff) {
 const deltas = (account.changes || []).filter(e=>e.day<=cutoff);
 return recordedBalance(state,account,cutoff) + deltas.reduce((n,e)=>n+e.delta,0);
}
function openingFor(account, selected) {
 const lastDay = periodEnd(shift(selected,-1));
 if(period(today())<selected || (account.created && account.created>lastDay)) return null;
 return balanceThrough(data,account,lastDay);
}
// Money moved into or out of a stock account keeps its capital up to date.
const flow=(state,name)=>state.transactions.filter(t=>t.date.slice(0,10)<=today()).reduce((n,t)=>n+(t.kind!=='Pengeluaran'&&t.dst===name?t.amount:0)-(t.kind!=='Pemasukan'&&t.src===name?t.amount:0),0);
const capital=(state,a)=>a.modalBase===undefined?null:a.modalBase+flow(state,a.name);
function capitalView(a){
 if(a.kind!=='Saham')return '';
 const m=capital(data,a);
 if(m===null||m<=0)return '<p class="capital muted">Isi modal lewat Edit saldo untuk melihat untung/rugi.</p>';
 const gain=a.balance-m,pct=(Math.abs(gain)/m*100).toLocaleString('id-ID',{maximumFractionDigits:1});
 return '<div class="capital"><div><small>Modal</small><b>'+rp(m)+'</b></div><div><small>'+(gain<0?'Rugi sementara':'Untung sementara')+'</small><b class="'+(gain<0?'expense':'gain')+'">'+(gain<0?'−':'+')+rp(Math.abs(gain))+' ('+pct+'%)</b></div></div>';
}
function editsLeft(account) {
 return Math.max(0,3-(account.changes || []).filter(e=>!e.legacy && period(e.day)===period(today())).length);
}
function changeBalance(state, account, value) {
 const delta = value-balanceThrough(state,account,today());
 if(!delta)return;
 if(!editsLeft(account))throw Error('Batas tiga edit saldo periode ini sudah tercapai.');
 account.changes.push({day:today(),delta});
}
function accept(o){serverDay=o.today;scanError=o.scanError;scanned=o.scanned;document.querySelector('.offline')?.remove();data=JSON.parse(o.json);rev=o.rev;month||=period(today());stored('dhuompet-cache',JSON.stringify(o));render()}
async function load(){accept(await call('load'))}
const START_IDS=['awal-gajian','awal-topup','awal-lupa'];
let endpoint='save';
const canStart=()=>data.accounts.some(a=>!a.removed&&a.kind!=='Saham') && (data.setup!=='done' || data.transactions.some(t=>START_IDS.includes(t.id)&&period(t.date)===period(today())) && data.accounts.every(a=>a.kind==='Saham'||!a.changes?.length) && Date.parse(today())-Date.parse(data.importFrom)<=7*864e5);
function startCard(){
 if(!canStart())return '';
 const done=data.setup==='done';
 return '<article class="card start-card"><div><h2>'+(done?'Angka awalnya ada yang salah?':'Mulai periode baru')+'</h2><small>'+
  (done?'Bisa dihitung ulang sampai 7 hari setelah gajian. Transaksi yang sudah tercatat tetap aman.':'Isi pemasukan dan saldo sekarang. Pembayaran Mandiri diambil dari email, sisanya dihitung otomatis.')+
  '</small></div>'+button(done?'Hitung ulang':'Hitung pengeluaran','start',done?'pill':'primary')+'</article>';
}
function startForm(){
 const active=data.accounts.filter(a=>!a.removed),cash=active.filter(a=>a.kind!=='Saham'),stocks=active.filter(a=>a.kind==='Saham');
 const money='required min="0" step="1" max="9999999999999" inputmode="numeric"',key=a=>'saldo'+data.accounts.indexOf(a);
 dialog('Hitung pengeluaran sejak gajian',
  input('Tanggal gajian','date','date','','required max="'+today()+'"')+
  input('Total pemasukan sejak gajian (Rp)','income','number','','required min="1" step="1" max="9999999999999"')+
  select('Gaji masuk ke','account',cash.map(a=>a.name),cash.some(a=>a.name==='Mandiri')?'Mandiri':cash[0].name)+
  input('Total saldo tepat sebelum gajian'+(stocks.length?', tanpa saham':'')+' (Rp)','before','number','',money)+
  '<small>Jumlahkan semua rekening, e-wallet, dan cash. Angkanya bisa dilihat di mutasi m-banking.</small>'+
  '<h3 class="form-part">Saldo sekarang</h3><div class="rows">'+cash.map(a=>input(esc(a.name),key(a),'number','',money)).join('')+
  stocks.map(a=>input(esc(a.name)+' (nilai sekarang)',key(a),'number','',money)).join('')+
  (stocks.length?input('Top up ke '+esc(stocks[0].name)+' sejak gajian','topup','number',0,money):'')+'</div>'+
  '<output id="startResult" class="start-result">Isi semua angka untuk melihat hasilnya.</output>',
  (d,v)=>({date:v.date,account:v.account,income:+v.income,before:+v.before,topup:+(v.topup||0),balances:Object.fromEntries(active.map(a=>[a.name,+v[key(a)]]))}));
 endpoint='start';
 const el=$('form').elements;
 $('fields').oninput=()=>{
  const box=$('startResult');if(!box)return;
  const num=k=>el[k]?Number(moneyValue(el[k])||0):0;
  if(['income','before',...cash.map(key)].some(k=>el[k].value===''))return box.textContent='Isi semua angka untuk melihat hasilnya.';
  const spent=num('before')+num('income')-num('topup')-cash.reduce((n,a)=>n+num(key(a)),0);
  box.textContent=spent<0?'Saldo sekarang kelebihan '+rp(-spent)+'. Cek lagi angkanya.':'Pengeluaran sejak gajian: '+rp(spent)+'. Yang ada emailnya langsung dirinci.';
 };
}
function splitForm(){
 const lump=data.transactions.find(t=>t.id==='awal-lupa');if(!lump)return;
 dialog('Rincikan pengeluaran','<p class="muted">Belum diketahui: '+rp(lump.amount)+'. Yang dirincikan di sini dipotong dari angka itu, jadi saldo dan total pengeluaran tetap.</p>'+
  input('Nominal (Rp)','amount','number','','required min="1" step="1" max="'+lump.amount+'"')+
  select('Kategori','cat',data.categories.filter(c=>c!==lump.cat))+
  input('Tanggal','date','date',lump.date.slice(0,10),'required min="'+data.start+'" max="'+today()+'"')+
  input('Deskripsi','note','text','','maxlength="180"'),(d,v)=>{
   const i=d.transactions.findIndex(t=>t.id==='awal-lupa'),rest=d.transactions[i];
   if(!rest||+v.amount>rest.amount)throw Error('Nominal melebihi sisa yang belum diketahui.');
   rest.amount-=+v.amount;
   d.transactions.push({...rest,id:Date.now().toString(36)+Math.random().toString(36).slice(2),amount:+v.amount,cat:v.cat,note:v.note||'',date:v.date+'T12:00:00'});
   if(!rest.amount)d.transactions.splice(i,1);
  });
}
function reviewCard(){
 const all=data.transactions.filter(t=>t.check).sort((a,b)=>b.date.localeCompare(a.date));
 const warn=scanError?'<p class="scan-error" role="alert">Email gagal dibaca: '+esc(scanError)+'</p>':'';
 if(!all.length&&!warn)return '';
 return '<article class="card review">'+title('Perlu dicek'+(all.length?' ('+all.length+')':''),'✓')+warn+all.slice(0,allReview?99:phone.matches?3:8).map(t=>
  '<div class="review-row"><div class="review-name" data-act="editTx:'+esc(t.id)+'"><strong>'+esc(t.note)+'</strong><small>'+esc(t.kind==='Transfer'?t.src+' → '+t.dst:t.src||t.dst)+' · '+new Date(t.date.slice(0,10)+'T12:00:00').toLocaleDateString('id-ID',{day:'numeric',month:'short'})+' '+t.date.slice(11,16)+'</small></div><b class="'+(t.kind==='Pemasukan'?'income':t.kind==='Transfer'?'':'expense')+'">'+rp(t.amount)+'</b><div class="review-act">'+
  (t.kind==='Pengeluaran'?'<select data-cat="'+esc(t.id)+'" aria-label="Kategori '+esc(t.note)+'">'+opts([...new Set([...data.categories,t.cat])].filter(Boolean),t.cat)+'</select>':'<span class="muted">'+esc(t.kind)+'</span>')+
  button('Edit','editTx:'+t.id,'link edit')+button('Benar','okTx:'+t.id,'primary')+'</div></div>').join('')+(all.length>1?'<p class="review-all">'+(!allReview&&all.length>(phone.matches?3:8)?button('Lihat semua ('+all.length+')','moreReview','pill'):'')+button('Semua sudah benar','okAll','pill')+'</p>':'')+'</article>';
}
// The next purchase at the same place reuses what was confirmed here.
function learn(d,t){if(t.merchant){d.learn||={};d.learn[t.merchant]={kind:t.kind,cat:t.cat}}}
async function commit(change){
 for(let tries=0;;tries++){
  const copy=JSON.parse(JSON.stringify(data)),next=change(copy),o=await call('save',{rev,data:copy});
  if(!o.conflict){if(next)month=next;return accept(o)}
  if(tries>3)throw Error('Data sedang diperbarui. Coba lagi.');
  const fresh=await call('load');data=JSON.parse(fresh.json);rev=fresh.rev;
 }
}
let queue=Promise.resolve();
function confirmTx(id){
 const cat=document.querySelector('[data-cat="'+CSS.escape(id)+'"]')?.value,row=document.querySelector('[data-act="okTx:'+CSS.escape(id)+'"]');
 if(row){row.disabled=true;row.textContent='…'}
 queue=queue.then(()=>commit(d=>{const t=d.transactions.find(x=>x.id===id);if(!t)return;if(cat)t.cat=cat;delete t.check;learn(d,t)})).catch(e=>{alert(e.message);render()});
}
function confirmAll(){
 const picks=new Map([...document.querySelectorAll('[data-cat]')].map(x=>[x.dataset.cat,x.value])),ids=new Set(data.transactions.filter(t=>t.check).map(t=>t.id));
 dialog('Tandai '+ids.size+' transaksi sudah benar?','<p class="muted">Kategori yang tampil sekarang akan dipakai lagi untuk tempat yang sama. Masih bisa diedit nanti.</p>',d=>{
  for(const t of d.transactions)if(ids.has(t.id)&&t.check){if(picks.has(t.id))t.cat=picks.get(t.id);delete t.check;learn(d,t)}});
 $('save').textContent='Ya, sudah benar';
}
async function scanNow(){
 const b=$('scan');b.disabled=true;b.classList.add('busy');
 try{accept(await call('scan'))}catch(e){alert(e.message)}finally{b.disabled=false;b.classList.remove('busy')}
}
function go(p){page=p;render();scrollTo(0,0)}
function calc(){const rows=data.transactions.filter(r=>period(r.date)===month).sort((a,b)=>b.date.localeCompare(a.date)),exp=rows.filter(r=>r.kind==='Pengeluaran'),income=sum(rows.filter(r=>r.kind==='Pemasukan')),spent=sum(exp),groups={};
 for(const r of exp)groups[r.cat]=(groups[r.cat]||0)+r.amount;
 const cats=Object.entries(groups).sort((a,b)=>b[1]-a[1]),bud=data.budgets.filter(b=>b.month===month),limit=sum(bud);
 const accounts = data.accounts.filter(a=>!a.removed).map(a => ({...a, balance:balanceThrough(data,a,today())}));
 return {rows,spent,income,cats,bud,limit,groups,accounts,total:accounts.reduce((s,r)=>s+r.balance,0)}}
const button=(s,act,cls='link')=>'<button class="'+cls+'" data-act="'+act+'">'+s+'</button>';
const title=(s,icon,act='')=>'<div class="row"><h2><span aria-hidden="true" class="icon">'+icon+'</span>'+s+'</h2>'+act+'</div>';
const empty=s=>'<p class="empty">'+s+'</p>';
const meter=(n,color)=>'<div class="track"><i style="width:'+Math.max(0,Math.min(n*100,100))+'%;background:'+color+'"></i></div>';
function tx(r,editable=false,grouped=false){const inc=r.kind==='Pemasukan',transfer=r.kind==='Transfer';
 return '<div class="line'+(editable?' tap" data-act="editTx:'+r.id:'')+'"><div class="tx"><span class="icon">'+(transfer?'⇄':inc?'＋':'−')+'</span><div><strong>'+esc(r.note||r.cat||r.kind)+'</strong><small>'+esc((transfer?r.src+' → '+r.dst:r.cat||r.dst)+(grouped?(transfer?'':(r.cat?' · '+(r.src||r.dst):'')):' · '+nice(r.date)))+'</small></div></div><div class="amount '+(transfer?'':inc?'income':'expense')+'">'+(transfer?'':inc?'+':'−')+rp(r.amount)+(editable?'<span class="tx-actions">'+(r.id==='awal-lupa'?button('Rincikan','split'):'')+button('Edit','editTx:'+r.id)+button('Hapus','deleteTx:'+r.id,'link delete-link')+'</span>':'')+'</div></div>'}
const budgetSortOptions = [
 ['remaining-desc','Sisa terbesar'], ['remaining-asc','Sisa terkecil'], ['name','Nama A–Z']
];
let budgetSort = stored('dompet-budget-sort') || 'remaining-desc';
if (!budgetSortOptions.some(([id])=>id===budgetSort)) budgetSort='remaining-desc';

function budgetSortControl() {
 const choices=budgetSortOptions.map(([id,label]) =>
   '<option value="'+id+'" '+(id===budgetSort?'selected':'')+'>'+label+'</option>').join('');
 return '<label class="budget-sort" title="Urutkan anggaran"><span aria-hidden="true"></span>'+
   '<select id="budgetSort" aria-label="Urutkan anggaran">'+choices+'</select></label>';
}
function sortedBudgets(model) {
 const limits=new Map(model.bud.map(b=>[b.cat,b.amount]));
 const names=new Set([...limits.keys(),...model.cats.map(([name])=>name)]);
 const rows=Array.from(names,name=>({name,limit:limits.get(name)??0,spent:model.groups[name]??0}));
 return rows.sort((a,b)=>{
   const difference=(b.limit-b.spent)-(a.limit-a.spent);
   if(budgetSort!=='name' && difference) return budgetSort==='remaining-asc'?-difference:difference;
   return a.name.localeCompare(b.name,'id');
 });
}
function budgetCaption(spent, limit) {
 const remaining = limit - spent;
 const label = remaining < 0 ? 'Kelebihan' : 'Sisa';
 const status = remaining < 0 ? 'over' : remaining > 0 ? 'under' : 'exact';
 return '<small class="budget-caption"><span>'+rp(spent)+' / '+rp(limit)+'</span> '+
   '<strong class="budget-'+status+'">('+label+' '+rp(Math.abs(remaining))+')</strong></small>';
}
function dashboard(m){
 let n=0;const slices=m.cats.map(([,v],i)=>{const from=n;n+=v/m.spent*100;return palette[Math.min(i,4)]+' '+from+'% '+n+'%'}).join(',');
 const rate=m.income?Math.round(100*(m.income-m.spent)/m.income):null;
 return '<div class="top"><article class="card hero"><div class="row"><span class="tag">◉ &nbsp; IDR</span><small>'+m.accounts.length+' rekening</small></div><div><small>Total saldo</small><div class="number">'+(hidden?'••••••••':rp(m.total))+'</div></div><div class="actions">'+button('＋ Tambah transaksi','newTx','primary')+button(hidden?'Tampilkan saldo':'Sembunyikan','hide','pill')+'</div></article><article class="card flow"><div><span class="tag">⌁ &nbsp; Arus kas</span></div><div><small>Arus kas bersih</small><div class="number">'+rp(m.income-m.spent)+'</div></div><div class="flowFoot"><div><small>Pemasukan</small><b>'+rp(m.income)+'</b></div><div><small>Pengeluaran</small><b>'+rp(m.spent)+'</b></div></div></article></div><div class="bottom"><article class="card">'+title('Pengeluaran','◔')+'<div class="ring" style="background:'+(slices?'conic-gradient('+slices+')':'#e9eef5')+'"><div><small>Total</small><b>'+rp(m.spent)+'</b></div></div>'+m.cats.slice(0,3).map(([k,v],i)=>'<div class="row"><small><i class="dot" style="background:'+palette[i]+'"></i>'+esc(k)+'</small><small>'+rp(v)+'</small></div>').join('')+'</article><article class="card">'+title('Anggaran','▤',button('Detail','Anggaran'))+'<div class="balance">'+rp(m.limit-m.spent)+'</div><small>Sisa anggaran periode ini</small>'+meter(m.limit?m.spent/m.limit:0,palette[0])+'<small>'+rp(m.spent)+' dari '+rp(m.limit)+'</small>'+[...m.bud].sort((a,b)=>(m.groups[b.cat]||0)/b.amount-(m.groups[a.cat]||0)/a.amount).slice(0,2).map(b=>{const pct=(m.groups[b.cat]||0)/b.amount;return '<div class="budgetRow"><div class="row"><span>'+esc(b.cat)+'</span><b>'+Math.round(100*pct)+'%</b></div>'+meter(pct,pct>1?'#bd7568':palette[2])+'</div>'}).join('')+'</article><article class="card">'+title('Transaksi terbaru','≡',button('Semua','Transaksi'))+(m.rows.slice(0,4).map(r=>tx(r)).join('')||empty('Belum ada transaksi di periode ini.'))+'</article></div>'}
function ledger(){const m=calc(),rows=(archive?[...data.archive].sort((a,b)=>b.date.localeCompare(a.date)):m.rows).filter(r=>(!kind||r.kind===kind)&&[r.note,r.cat,r.src,r.dst].some(v=>v.toLowerCase().includes(query.toLowerCase())));
 let day='',out='';
 for(const r of rows){const d=r.date.slice(0,10);
  if(d!==day){day=d;const spent=sum(rows.filter(x=>x.date.slice(0,10)===d&&x.kind==='Pengeluaran'));out+='<div class="day"><span>'+(d===today()?'Hari ini':new Date(d+'T12:00:00').toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'short'}))+'</span><span>'+(spent?'−'+rp(spent):'')+'</span></div>'}
  out+=tx(r,!archive,true)}
 return out||empty('Tidak ada transaksi yang cocok.')}
let formConflict=false;
let previousView = '';
function render(){if(!data)return;const m=calc();$('month').value=month;$('title').textContent=page;
 const start=new Date(periodStart(month)+'T12:00:00');$('range').textContent=start.toLocaleDateString('id-ID',{day:'numeric',month:'short'})+' – '+nice(periodEnd(month));
 const nav=$('nav');
 const tabs=phone.matches?['Dashboard','Transaksi','+','Rekening','Anggaran']:pages;
 nav.innerHTML=tabs.map(name=>{
   if(name==='+')return '<button type="button" class="fab" data-act="newTx" aria-label="Tambah transaksi"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>';
   const on=name===page||(name==='Anggaran'&&page==='Target'&&phone.matches);
   return '<button type="button" data-act="'+name+'"'+(on?' class="active" aria-current="page"':'')+'>'+svg(name)+'<span>'+(name==='Dashboard'&&phone.matches?'Beranda':name)+'</span></button>';
 }).join('');
 const selected=nav.querySelector?.('.active');
 if(selected && nav.scrollWidth>nav.clientWidth){
   const left=selected.offsetLeft, right=left+selected.offsetWidth;
   if(left<nav.scrollLeft || right>nav.scrollLeft+nav.clientWidth)nav.scrollLeft=left-8;
 }
 let html='';
 if(page==='Dashboard')html=reviewCard()+startCard()+dashboard(m);
 if(page==='Transaksi')html='<article class="card"><div class="tools"><input id="search" placeholder="Cari transaksi atau rekening" aria-label="Cari transaksi" value="'+esc(query)+'"><select id="kind" aria-label="Jenis transaksi">'+opts(['','Pemasukan','Pengeluaran','Transfer'],kind,'Semua jenis')+'</select>'+button(archive?'Kembali ke periode':'Arsip lama','archive','pill')+button('＋ Transaksi','newTx','primary')+'</div>'+(archive?'<p class="muted">Arsip lama · di luar perhitungan saldo dan laporan</p>':'')+'<div id="ledger">'+ledger()+'</div></article>';
 $('accountTools').hidden=page!=='Rekening';
 if(page==='Rekening')html='<div class="tiles">'+(m.accounts.map(a=>{
   const opening=openingFor(a,month), left=editsLeft(a);
   return '<article class="card account"><span class="tag">'+esc(a.kind)+'</span><h2 class="hint">'+esc(a.name)+'</h2>'+
     '<div class="tileValue">'+rp(a.balance)+'</div><small>Saldo awal periode '+(opening===null?'—':rp(opening))+'</small>'+capitalView(a)+
     '<div class="account-footer"><button class="primary edit-balance" data-act="reconcile:'+data.accounts.findIndex(x=>x.name===a.name)+'" '+(left||a.kind==='Saham'?'':'disabled')+'>Edit saldo</button>'+
     '<small>Sisa '+left+' dari 3 edit</small></div></article>';
 }).join('')||empty('Belum ada rekening. Pilih Tambah rekening untuk mulai.'))+'</div>';
 if(page==='Anggaran')html='<article class="card">'+title('Anggaran per kategori','▤','<div class="budget-actions">'+budgetSortControl()+button('＋ Anggaran','budget','primary')+'</div>')+(sortedBudgets(m).map(({name:c,limit:lim,spent:v})=>{return '<div class="budgetRow"><div class="row"><b>'+esc(c)+'</b>'+button('Atur','budgetCat:'+encodeURIComponent(c))+'</div>'+meter(lim?v/lim:0,v>lim?'#bd7568':palette[1])+''+budgetCaption(v,lim)+'</div>'}).join('')||empty('Belum ada anggaran untuk periode ini.'))+'</article>';
 if(page==='Target')html='<article class="card">'+title('Target tabungan','◎',button('＋ Target','goal','primary'))+(data.goals.map((g,i)=>'<div class="budgetRow"><div class="row"><b>'+esc(g.name)+'</b>'+button('Edit','goal:'+i)+'</div>'+meter(g.saved/g.amount,palette[1])+'<small>'+rp(g.saved)+' dari '+rp(g.amount)+(g.deadline?' · '+nice(g.deadline):'')+'</small></div>').join('')||empty('Belum ada target tabungan. Tambahkan target dan catat jumlah yang sudah terkumpul.'))+'</article>';
 if(phone.matches&&['Anggaran','Target'].includes(page))html='<div class="segment">'+['Anggaran','Target'].map(n=>button(n,n,n===page?'on':'')).join('')+'</div>'+html;
 const viewKey = page + '/' + month;
 $('view').className = viewKey !== previousView ? 'enter-view' : '';
 previousView = viewKey;
 $('view').innerHTML=html}
function opts(values,sel,blank=''){return values.map(v=>'<option value="'+esc(v)+'" '+(v===sel?'selected':'')+'>'+esc(v||blank)+'</option>').join('')}
function input(label,k,type,value='',extra='required'){
 if(type!=='number')return '<label>'+label+'<input name="'+k+'" type="'+type+'" value="'+esc(value)+'" '+extra+'></label>';
 const min=extra.match(/min="(\d+)"/)?.[1]??'',max=extra.match(/max="(\d+)"/)?.[1]??'';
 return '<label class="money">'+label+'<input name="'+k+'" type="text" data-money inputmode="numeric" autocomplete="off" placeholder="0" value="'+esc(value===''||value==null?'':grouped(value))+'" data-min="'+min+'" data-max="'+max+'" '+(/required/.test(extra)?'required':'')+'></label>'}
function select(label,k,values,v){return '<label>'+label+'<select required name="'+k+'">'+opts(values,v)+'</select></label>'}
const digits=v=>String(v).replace(/(?!^-)\D/g,'');
const grouped=v=>{const n=digits(v);return n===''||n==='-'?n:(n[0]==='-'?'-':'')+Number(n.replace('-','')).toLocaleString('id-ID')};
const values=form=>{const v=Object.fromEntries(new FormData(form));for(const el of form.elements)if(el.dataset.money!==undefined&&el.name in v)v[el.name]=digits(v[el.name]);return v};
const moneyValue=el=>el.value===''?'':Number(digits(el.value));
const ICONS={Dashboard:'<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',Transaksi:'<path d="M4 8h15l-4-4M20 16H5l4 4"/>',Rekening:'<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10.5h18M7 15h3"/>',Anggaran:'<path d="M12 3v9h9a9 9 0 1 1-9-9z"/><path d="M16 3.5A9 9 0 0 1 20.500 8H16z"/>',Target:'<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4"/>'};
const svg=n=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+ICONS[n]+'</svg>';
const phone=matchMedia('(max-width:720px)');
phone.addEventListener('change',()=>render());
let allReview=false;
function dialog(name,fields,fn){$('dlg').scrollTop=0;endpoint='save';$('fields').oninput=null;$('save').textContent='Simpan';formConflict=false;$('dt').textContent=name;$('fields').innerHTML=fields;$('error').textContent='';$('save').hidden=!fn;apply=fn;if(!$('dlg').open)$('dlg').showModal()}
function txForm(id){const r=data.transactions.find(x=>x.id===id)||{},names=data.accounts.filter(a=>!a.removed||[r.src,r.dst].includes(a.name)).map(a=>a.name),today=new Date(),day=isoMonth(today)+'-'+String(today.getDate()).padStart(2,'0');
 if(!names.length){go('Rekening');return action('addAccount')}
 dialog(id?'Edit transaksi':'Tambah transaksi',select('Jenis','kind',['Pengeluaran','Pemasukan','Transfer'],r.kind)+input('Tanggal','date','date',r.date?.slice(0,10)||day,'required min="'+data.start+'"')+input('Nominal (Rp)','amount','number',r.amount,'required min="1" step="1" max="9999999999999"')+select('Kategori','cat',[...new Set([...data.categories,...data.budgets.map(x=>x.cat)])],r.cat)+select('Rekening asal','src',names,r.src)+select('Rekening tujuan','dst',names,r.dst||(r.kind==='Pemasukan'?r.src:''))+input('Deskripsi','note','text',r.note,'maxlength="180"'),(d,v)=>{
 if(v.kind==='Transfer'&&v.src===v.dst)throw Error('Pilih dua rekening yang berbeda.');
 const item={...(r.id?r:{}),...v,id:r.id||Date.now().toString(36)+Math.random().toString(36).slice(2),amount:+v.amount,date:v.date+(r.date?.slice(10)||'T12:00:00'),src:v.src||'',dst:v.dst||'',cat:v.cat||'',note:v.note||''};delete item.check;if(item.kind!=='Pengeluaran')item.cat='';learn(d,item);
 if(id)d.transactions[d.transactions.findIndex(t=>t.id===id)]=item;else d.transactions.push(item);return period(item.date)});
 const el=$('form').elements;function sync(){for(const [key,on] of [['src',el.kind.value!=='Pemasukan'],['dst',el.kind.value!=='Pengeluaran'],['cat',el.kind.value==='Pengeluaran']]){el[key].disabled=!on;el[key].parentElement.style.display=on?'grid':'none'}}
 el.kind.onchange=sync;sync();
 if(id&&r.id)$('fields').insertAdjacentHTML('beforeend','<button type="button" class="link delete-link in-form" data-act="deleteTx:'+esc(id)+'">Hapus transaksi ini</button>')}
function confirmDeleteTransaction(id) {
 const row=data.transactions.find(t=>t.id===id);
 if(!row)return;
 const account=row.kind==='Transfer' ? row.src+' → '+row.dst : row.src||row.dst;
 const details='<p><strong>'+esc(row.note||row.cat||row.kind)+'</strong></p>'+
   '<p>'+esc(row.kind)+' · '+rp(row.amount)+'</p><p class="muted">'+esc(account)+' · '+nice(row.date)+'</p>';
 dialog('Hapus transaksi ini?',details,(draft)=>{
   const index=draft.transactions.findIndex(t=>t.id===id);
   if(index<0)throw Error('Transaksi sudah dihapus.');
   draft.transactions.splice(index,1);
 });
 $('save').textContent='Hapus transaksi';
 $('close').focus();
}
function action(s){if(!data)return;if(pages.includes(s)){archive=false;go(s);return}
 const [key,arg]=s.split(':');
 if(key==='deleteTx')return confirmDeleteTransaction(arg);
 if(key==='newTx'||key==='editTx')return txForm(arg);
 if(key==='start')return startForm();
 if(key==='okTx')return confirmTx(arg);
 if(key==='scan')return scanNow();
 if(key==='okAll')return confirmAll();
 if(key==='moreReview'){allReview=true;return render()}
 if(key==='split')return splitForm();
 if(key==='hide'){hidden=!hidden;render()}
 if(key==='archive'){archive=!archive;render()}
 if(key==='budget'||key==='budgetCat'){const cat=arg?decodeURIComponent(arg):data.categories[0],old=data.budgets.find(b=>b.month===month&&b.cat===cat);
 dialog('Atur anggaran',select('Kategori','cat',[...new Set([...data.categories,...data.budgets.map(x=>x.cat)])],cat)+input('Anggaran periode ini (Rp)','amount','number',old?.amount,'required min="1"'),(d,v)=>{const b=d.budgets.find(x=>x.month===month&&x.cat===v.cat);if(b)b.amount=+v.amount;else d.budgets.push({month,cat:v.cat,amount:+v.amount})});
 $('form').elements.cat.onchange=e=>{$('form').elements.amount.value=grouped(data.budgets.find(x=>x.month===month&&x.cat===e.target.value)?.amount??'')}}
 if(key==='goal'){const g=data.goals[arg]||{};dialog('Target tabungan',input('Nama target','name','text',g.name)+input('Nominal target (Rp)','amount','number',g.amount,'required min="1"')+input('Sudah terkumpul (Rp)','saved','number',g.saved||0,'required min="0"')+input('Target selesai','deadline','date',g.deadline,''),(d,v)=>{d.goals[arg??d.goals.length]={...v,amount:+v.amount,saved:+v.saved}})}
 if(key==='addAccount'){
   dialog('Tambah rekening',input('Nama rekening','name','text','','required maxlength="60"')+
     select('Jenis','kind',['Bank','E-Wallet','Tunai','Saham','Lainnya'])+
     input('Saldo saat ditambahkan (Rp)','opening','number',0),(d,v)=>{
       const name=v.name.trim();
       if(!name || d.accounts.some(a=>a.name.toLocaleLowerCase()===name.toLocaleLowerCase()))throw Error('Gunakan nama rekening yang unik.');
       d.accounts.push({name,kind:v.kind,opening:Number(v.opening),created:today(),changes:[]});
     });
 }
 if(key==='removeAccount'){
   const names=data.accounts.filter(a=>!a.removed).map(a=>a.name);
   dialog('Hapus rekening',names.length?select('Rekening','name',names)+'<small>Saldo rekening akan dikeluarkan dari total. Riwayat transaksi tetap tersimpan.</small>':empty('Belum ada rekening.'),
     names.length?(d,v)=>{d.accounts.find(a=>a.name===v.name).removed=today()}:null);
   $('save').textContent='Hapus rekening';
 }
 if(key==='reconcile'){
   const account=data.accounts[Number(arg)];
   if(account.kind==='Saham'){
    const left=editsLeft(account),now=capital(data,account);
    return dialog('Edit '+account.name,
     (left?input('Nilai sekarang (Rp)','actual','number',balanceThrough(data,account,today()),'required min="0" max="9999999999999"')+'<small>Nilai semua saham sekarang, ditambah cash RDN.</small>':'<p class="muted">Nilai sekarang sudah diedit 3 kali di periode ini.</p>')+
     input('Modal (Rp)','modal','number',now===null?'':Math.max(0,now),'min="0" max="9999999999999"')+'<small>Total uang yang kamu setor. Transfer ke atau dari '+esc(account.name)+' setelah ini mengubah modal otomatis.</small>',
     (d,v)=>{const a=d.accounts[Number(arg)];if(left)changeBalance(d,a,Number(v.actual));if(v.modal==='')delete a.modalBase;else a.modalBase=Number(v.modal)-flow(d,a.name)});
   }
   if(!editsLeft(account))return;
   dialog('Edit saldo '+account.name,(EDIT_SALDO_HELP?'<p class="muted">'+esc(EDIT_SALDO_HELP)+'</p>':'')+
     input('Saldo (Rp)','actual','number',balanceThrough(data,account,today()),'required step="1"'),
     (d,v)=>changeBalance(d,d.accounts[Number(arg)],Number(v.actual)));
 }

}

document.addEventListener('input',e=>{const el=e.target;if(el.dataset?.money===undefined)return;
 const tail=digits(el.value.slice(el.selectionEnd)).length;el.value=grouped(el.value);
 let p=el.value.length,n=0;while(p>0&&n<tail){p--;if(/\d/.test(el.value[p]))n++}el.setSelectionRange(p,p);
 const n0=Number(digits(el.value)),{min,max}=el.dataset;
 el.setCustomValidity(el.value!==''&&min!==''&&n0<+min?'Minimal '+rp(+min)+'.':max!==''&&n0>+max?'Maksimal '+rp(+max)+'.':'')},true);
$('dlg').addEventListener('click',e=>{if(e.target===$('dlg')&&phone.matches)$('dlg').close()});
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b)action(b.dataset.act)});
document.addEventListener('input',e=>{if(e.target.id==='search'){query=e.target.value;$('ledger').innerHTML=ledger()}});
document.addEventListener('change',e=>{
 if(e.target.id!=='budgetSort')return;
 budgetSort=e.target.value;
 stored('dompet-budget-sort',budgetSort);
 render();
 $('budgetSort').focus();
});
document.addEventListener('change',e=>{if(e.target.id==='month'&&e.target.value){month=e.target.value;render()}if(e.target.id==='kind'){kind=e.target.value;$('ledger').innerHTML=ledger()}});
$('close').onclick=()=>$('dlg').close();
$('form').onsubmit=async e=>{e.preventDefault();if(!apply||busy)return;busy=true;$('save').disabled=true;const label=$('save').textContent;$('save').textContent='Menyimpan…';
 try{const v=values(e.target);
  if(endpoint==='start'){const o=await call('start',apply(null,v));month='';accept(o)}else{await queue;await commit(d=>apply(d,v))}
  $('dlg').close()}catch(err){$('error').textContent=err.message}finally{busy=false;$('save').disabled=false;$('save').textContent=label}};
async function begin(){
 if(!link)return setup();
 // Show the last known figures at once, then replace them with fresh data.
 try{const old=JSON.parse(stored('dhuompet-cache'));if(old)accept(old)}catch{}
 $('scan').classList.add('busy');
 try{const o=await call('load');if(!$('dlg').open)month='';accept(o)}
 catch(e){
  if(e.locked){localStorage.removeItem('dhuompet-link');localStorage.removeItem('dhuompet-cache');return setup(e.message)}
  const p=document.createElement('p');p.className='card offline';p.setAttribute('role','alert');p.textContent=e.message+(data?' Yang tampil adalah data terakhir.':'');$('view').before(p);
 }finally{$('scan')?.classList.remove('busy')}
}
begin();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
async function refresh(){
 if(document.hidden||!data||busy||$('dlg').open||['INPUT','SELECT'].includes(document.activeElement?.tagName))return;
 try{const o=await call('load');if(!busy&&!$('dlg').open&&(o.rev!==rev||o.today!==serverDay||o.scanError!==scanError))accept(o)}catch{}
}
setInterval(refresh,60000);document.addEventListener('visibilitychange',refresh);
