function purchaseEncode(value){return encodeURIComponent(value).replace(/'/g,'%27')}
/* Pembayaran pembelian v4.2.2. Nilai barang/stok tetap; arus kas mengikuti pembayaran nyata. */
function splitPurchaseCash(items, amount) {
  let remaining = amount;
  return items.map(item => { const part = Math.min(item.total, remaining); remaining -= part; return part; });
}
function purchaseRefFor(t) { return t.receiptId ? 'r:' + t.receiptId : 't:' + t.id; }
function findPurchase(ref) {
  if (typeof ref !== 'string') return null;
  if (ref.startsWith('r:')) return (db.receipts || []).find(r => r.id === ref.slice(2) && r.type === 'beli') || null;
  const t = db.tx.find(t => ref === 't:' + t.id && t.type === 'beli' && !t.receiptId);
  return t ? {...t, items:[t], initialPaid:t.cashPaid ?? t.total, business:{name:businessName(),address:db.settings.address,phone:db.settings.phone,logo:currentLogo(),thanks:receiptThanks('beli')}} : null;
}
function purchaseInitial(r) { return r.initialPaid ?? r.total; }
function purchasePayments(ref) { return db.tx.filter(t => t.type === 'bayar_beli' && t.purchaseRef === ref); }
function purchasePaid(r, ref) { return purchaseInitial(r) + purchasePayments(ref).reduce((sum,t) => sum + t.total, 0); }
function purchaseOutstanding(r, ref) { return Math.max(0, r.total - purchasePaid(r, ref)); }
function purchaseStorageFresh() {
  try { if (localStorage.getItem(KEY) === JSON.stringify(db)) return true; } catch {}
  toast('Data berubah di tab lain atau penyimpanan tidak dapat dibaca. Buka ulang aplikasi sebelum mengubah pembayaran.'); return false;
}
function validPurchaseDate(date) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date || '') && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0,10) === date;
}
function purchaseList() {
  if (!user || user.role !== 'Owner') return toast('Pengelolaan pembayaran hanya untuk Owner');
  const receipts = (db.receipts || []).filter(r => r.type === 'beli').map(r => ({r,ref:'r:'+r.id}));
  const singles = db.tx.filter(t => t.type === 'beli' && !t.receiptId).map(t => ({r:findPurchase('t:'+t.id),ref:'t:'+t.id}));
  const rows = [...receipts,...singles].sort((a,b) => b.r.date.localeCompare(a.r.date));
  page('Pembayaran & utang pemasok', `<div class="card"><p>Kas keluar hanya sejumlah yang sudah dibayar. Barang tetap masuk stok penuh. Nota lama dianggap lunas sampai Owner mengoreksi pembayaran awal.</p><p class="muted">Jangan catat lagi pembayaran yang sama lewat Kas keluar manual. Jika sudah telanjur dicatat manual, rekonsiliasi dahulu agar tidak ganda.</p>${table(['Tanggal / Nota','Pemasok','Nilai pembelian','Sudah dibayar','Sisa utang',''],rows.map(({r,ref}) => [esc(r.date)+'<br>'+esc(r.number || r.id.slice(0,8)),esc(r.partner),money(r.total),money(purchasePaid(r,ref)),money(purchaseOutstanding(r,ref)),`<button class="secondary" onclick="openPurchasePayment(decodeURIComponent('${purchaseEncode(ref)}'))">Pembayaran / Edit</button>`]))}<button class="secondary" onclick="ledger()">← Buku transaksi</button></div>`);
}
function openPurchasePayment(ref) {
  if (!user || user.role !== 'Owner') return toast('Pengelolaan pembayaran hanya untuk Owner');
  const r = findPurchase(ref); if (!r) return toast('Pembelian tidak ditemukan');
  const payments = purchasePayments(ref), outstanding = purchaseOutstanding(r, ref);
  const hidden = `<input type="hidden" name="ref" value="${esc(ref)}">`;
  const token = () => `<input type="hidden" name="requestId" value="${id()}">`;
  page('Pembayaran pembelian · '+esc(r.number || r.id.slice(0,8)), `<div class="card"><h3>${esc(r.partner)}</h3><p>Tanggal pembelian: ${esc(r.date)}</p>${table(['Total barang','Sudah dibayar','Sisa utang'],[[money(r.total),money(purchasePaid(r,ref)),money(outstanding)]])}<p class="muted">Koreksi pembayaran awal memperbaiki kas pada tanggal pembelian asli. Pembayaran lanjutan masuk kas pada tanggal pembayaran. Tidak mengubah berat, harga atau stok.</p></div><div class="card"><h3>Koreksi pembayaran awal</h3>${form(hidden+token()+field('Nominal awal yang benar-benar dibayar (Rp)','amount','number',purchaseInitial(r),'required min="0" max="'+(r.total-payments.reduce((s,t)=>s+t.total,0))+'" step="1"')+field('Alasan koreksi','reason','text','','required maxlength="300"'),'correctPurchaseInitial')}</div><div class="card"><h3>Bayar sisa / cicilan</h3>${outstanding > 0 ? form(hidden+token()+field('Tanggal pembayaran','date','date',today(),'required min="'+r.date+'"')+field('Dibayar sekarang (Rp)','amount','number','','required min="1" max="'+outstanding+'" step="1"')+field('Keterangan','reason','text','','required maxlength="300"'),'addPurchasePayment') : '<p class="badge">LUNAS — tidak ada sisa utang.</p>'}</div><div class="card"><h3>Riwayat pembayaran lanjutan</h3>${table(['Tanggal','Dibayar','Keterangan','Admin',''],payments.map(t=>[esc(t.date),money(t.total),esc(t.paymentNote || ''),esc(t.by),`<button class="secondary" onclick="editPurchasePayment(decodeURIComponent('${purchaseEncode(ref)}'),decodeURIComponent('${purchaseEncode(t.id)}'))">Koreksi</button>`]))}<div id="purchasePaymentEdit"></div></div><div class="card"><h3>Jejak koreksi / pembayaran</h3>${table(['Waktu','Tindakan','Tanggal kas lama → baru','Sebelum → Sesudah','Alasan','Owner'],(db.purchasePaymentAudit||[]).filter(a=>a.ref===ref).slice().reverse().map(a=>[esc(a.at),esc(({initial:'Koreksi bayar awal',add:'Pembayaran lanjutan',correct:'Koreksi cicilan'})[a.action]||a.action),esc((a.oldDate||'—')+' → '+a.date),money(a.before)+' → '+money(a.after),esc(a.reason),esc(a.by)]))}<p class="muted">Jejak ini catatan lokal, bukan audit server yang tahan perubahan.</p><button class="secondary" onclick="purchaseList()">← Daftar pembayaran</button>${ref.startsWith('r:')?`<button onclick="showCartReceipt(decodeURIComponent('${purchaseEncode(r.id)}'))">Lihat nota terbaru</button>`:''}</div>`);
}
function editPurchasePayment(ref, paymentId) {
  if (!user || user.role !== 'Owner') return;
  const r=findPurchase(ref), t=purchasePayments(ref).find(t=>t.id===paymentId); if(!r||!t)return;
  const max=r.total-purchasePaid(r,ref)+t.total;
  document.getElementById('purchasePaymentEdit').innerHTML = `<h3>Koreksi cicilan</h3><p class="muted">Nominal 0 membatalkan dampak kas cicilan keliru; jejak koreksi tetap disimpan.</p>${form(`<input type="hidden" name="ref" value="${esc(ref)}"><input type="hidden" name="paymentId" value="${esc(paymentId)}"><input type="hidden" name="requestId" value="${id()}">`+field('Tanggal pembayaran yang benar','date','date',t.date,'required min="'+r.date+'"')+field('Nominal cicilan yang benar (Rp)','amount','number',t.total,'required min="0" max="'+max+'" step="1"')+field('Alasan koreksi','reason','text','','required maxlength="300"'),'correctPurchasePayment')}`;
  document.getElementById('purchasePaymentEdit').scrollIntoView({behavior:'smooth',block:'center'});
}
function correctPurchaseInitial(v) { return commitPurchasePayment('initial', v); }
function addPurchasePayment(v) { return commitPurchasePayment('add', v); }
function correctPurchasePayment(v) { return commitPurchasePayment('correct', v); }
function commitPurchasePayment(action, v) {
  if (!user || user.role !== 'Owner') return toast('Hanya Owner yang dapat mengubah pembayaran');
  if (!purchaseStorageFresh()) return;
  const r=findPurchase(v.ref), amount=Number(v.amount), reason=String(v.reason||'').trim(), token=String(v.requestId||'');
  if (!r || !token || !/^[a-zA-Z0-9-]{8,80}$/.test(token) || !String(v.amount).trim() || !Number.isSafeInteger(amount) || amount<0 || (action==='add' && amount===0) || !reason || reason.length>300) return toast('Isi nominal rupiah bulat yang valid dan alasan/keterangan');
  if ((db.purchasePaymentAudit||[]).some(a=>a.requestId===token)) return toast('Perubahan ini sudah tersimpan, tidak dihitung ulang');
  const payments=purchasePayments(v.ref), target=payments.find(t=>t.id===v.paymentId);
  const before=action==='initial'?purchaseInitial(r):action==='correct'?target?.total:0;
  if (before===undefined || !['initial','add','correct'].includes(action)) return toast('Pembayaran tidak ditemukan');
  const paid=purchasePaid(r,v.ref)-before+amount;
  if (!Number.isSafeInteger(paid) || paid>r.total) return toast('Jumlah pembayaran melebihi nilai pembelian / sisa utang');
  if (action!=='initial' && (!validPurchaseDate(v.date) || v.date<r.date)) return toast('Tanggal pembayaran harus valid dan tidak sebelum pembelian');
  const oldTx=db.tx, oldReceipts=db.receipts, oldAudit=db.purchasePaymentAudit;
  const at=new Date().toISOString(); let paymentId=target?.id || '';
  if (action==='initial') {
    const lines=oldTx.filter(t=>t.type==='beli' && (v.ref.startsWith('r:')?t.receiptId===r.id:t.id===r.id&&!t.receiptId));
    if (!lines.length || lines.reduce((sum,t)=>sum+t.total,0)!==r.total) return toast('Rincian pembelian tidak cocok. Pulihkan cadangan yang lengkap dahulu.');
    const parts=splitPurchaseCash(lines,amount), allocation=new Map(lines.map((t,i)=>[t.id,parts[i]]));
    db.tx=oldTx.map(t=>allocation.has(t.id)?{...t,cashPaid:allocation.get(t.id),paid:paid===r.total}:t);
    if (v.ref.startsWith('r:')) db.receipts=oldReceipts.map(x=>x.id===r.id?{...x,initialPaid:amount,received:amount,change:0,paymentUpdatedAt:at}:x);
  } else if (action==='add') {
    paymentId=id();
    db.tx=[...oldTx,{id:paymentId,type:'bayar_beli',date:v.date,total:amount,purchaseRef:v.ref,partner:r.partner,paymentNote:reason,note:'Pembayaran pembelian '+(r.number||r.id.slice(0,8))+' · '+r.partner+' · '+reason,by:user.name,createdAt:at}];
  } else {
    db.tx=oldTx.map(t=>t.id===paymentId?{...t,date:v.date,total:amount,paymentNote:reason,note:'Pembayaran pembelian '+(r.number||r.id.slice(0,8))+' · '+r.partner+' · '+reason,updatedAt:at,updatedBy:user.name}:t);
  }
  db.tx=db.tx.map(t=>t.type==='beli'&&(v.ref.startsWith('r:')?t.receiptId===r.id:t.id===r.id&&!t.receiptId)?{...t,paid:paid===r.total}:t);
  db.purchasePaymentAudit=[...(oldAudit||[]),{id:id(),ref:v.ref,paymentId,requestId:token,action,at,by:user.name,before,after:amount,oldDate:action==='initial'?r.date:target?.date||'',date:action==='initial'?r.date:v.date,reason}];
  try { save(); } catch (e) {
    db.tx=oldTx; db.receipts=oldReceipts;
    if(oldAudit===undefined)delete db.purchasePaymentAudit;else db.purchasePaymentAudit=oldAudit;
    return toast('Gagal menyimpan. Semua perubahan pembayaran dan kas dibatalkan.');
  }
  openPurchasePayment(v.ref); toast('Pembayaran tersimpan; sisa utang dan kas otomatis diperbarui'); return true;
}
function validatePurchasePaymentBackup(data) {
  const tx=data.tx||[], receipts=data.receipts||[];
  const validAmount=n=>Number.isSafeInteger(n)&&n>=0;
  for(const t of tx) if(t.cashPaid!==undefined && (t.type!=='beli'||!validAmount(t.cashPaid)||t.cashPaid>t.total)) throw Error('Nominal kas pembelian tidak valid');
  const refs=new Map();
  for(const r of receipts.filter(r=>r.type==='beli')) {
    const lines=tx.filter(t=>t.type==='beli'&&t.receiptId===r.id);
    if(r.initialPaid!==undefined) {
      if(!validAmount(r.initialPaid)||r.initialPaid>r.total||lines.reduce((s,t)=>s+t.total,0)!==r.total||lines.some(t=>!validAmount(t.cashPaid))||lines.reduce((s,t)=>s+t.cashPaid,0)!==r.initialPaid)throw Error('Rincian pembayaran tidak cocok');
    }
    refs.set('r:'+r.id,{total:r.total,paid:r.initialPaid??r.total,date:r.date});
  }
  for(const t of tx.filter(t=>t.type==='beli'&&!t.receiptId))refs.set('t:'+t.id,{total:t.total,paid:t.cashPaid??t.total,date:t.date});
  for(const t of tx.filter(t=>t.type==='bayar_beli')) {
    const r=refs.get(t.purchaseRef);
    if(!r||!validAmount(t.total)||!validPurchaseDate(t.date)||t.date<r.date)throw Error('Cicilan tidak valid');
    r.paid+=t.total;
  }
  for(const r of refs.values())if(!Number.isSafeInteger(r.paid)||r.paid<0||r.paid>r.total)throw Error('Pembayaran berlebih');
}
