const quotSTORAGE_KEY = 'quotation_history_v1';

// ---------------- Fixed company details ----------------
const quotCOMPANY = {
  name: 'AVROK COOLING SYSTEM',
  tagline: 'Service, Maintenance & Repair of Air Conditioners',
  addr: 'Khansa Mandi Shakti Park, Near Rock Ford School, Gurugram (HR) - 122001',
  gst: '',
  mob1: '9155944307',
  mob2: '',
  email: 'avrok.acs.services.24@gmail.com',
  logo: 'AVROK'
};

// Haryana GSTIN only (starts with 06). Typed by the owner and saved on this phone.
const quotGSTIN_KEY = 'avrok_quot_gstin';
const quotGSTIN_RE = /^06[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/;
try{ const g = localStorage.getItem(quotGSTIN_KEY) || ''; if(quotGSTIN_RE.test(g)) quotCOMPANY.gst = g; }catch(e){}
document.getElementById('qz-gstin').value = quotCOMPANY.gst;
function quotSetGstin(input){
  const g = input.value.replace(/\s+/g,'').toUpperCase();
  if(g && !quotGSTIN_RE.test(g)){ alert('Enter the full 15-character Haryana GSTIN (it starts with 06).'); input.value = quotCOMPANY.gst; return; }
  input.value = quotCOMPANY.gst = g;
  try{ localStorage.setItem(quotGSTIN_KEY, g); }catch(e){}
  quotRenderSlip();
}

// ---------------- Embedded Unicode font (subset) for selectable-text PDF ----------------
let quot_fontsRegistered = false;
function quotRegisterPdfFonts(pdf){
  if(quot_fontsRegistered){
    return;
  }
  pdf.addFileToVFS('DejaVuSans.ttf', quotDEJAVU_REGULAR_B64);
  pdf.addFont('DejaVuSans.ttf', 'DejaVuSans', 'normal');
  pdf.addFileToVFS('DejaVuSans-Bold.ttf', quotDEJAVU_BOLD_B64);
  pdf.addFont('DejaVuSans-Bold.ttf', 'DejaVuSans', 'bold');
  quot_fontsRegistered = true;
}

function quotTodayISO(){
  const d = new Date();
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
function quotFmtDateForSlip(iso){
  if(!iso) return '';
  const [y,m,d] = iso.split('-');
  return `${d}/${m}/${y.slice(-2)}`;
}

// ---------------- Live date & time (auto-updating, not user-editable) ----------------
let quotLiveDateISO = quotTodayISO();
let quotLiveTimeStr = '';
function quotUpdateLiveClock(){
  const d = new Date();
  quotLiveDateISO = quotTodayISO();
  let h = d.getHours();
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12; if(h === 0) h = 12;
  const mm = String(d.getMinutes()).padStart(2,'0');
  const ss = String(d.getSeconds()).padStart(2,'0');
  quotLiveTimeStr = `${h}:${mm}:${ss} ${ampm}`;
  const timeEl = document.getElementById('qz-qTimeDisplay');
  const dateEl = document.getElementById('qz-qDateOnlyDisplay');
  if(timeEl) timeEl.value = quotLiveTimeStr;
  if(dateEl) dateEl.value = quotFmtDateForSlipFull(quotLiveDateISO);
}
function quotFmtDateForSlipFull(iso){
  if(!iso) return '';
  const [y,m,d] = iso.split('-');
  return `${d}/${m}/${y}`;
}
quotUpdateLiveClock();
setInterval(quotUpdateLiveClock, 1000);

// ---------------- Quotation number: ACS/QTN/<year>/<0001>, sequence restarts every calendar year ----------------
// ACS = AVROK COOLING SYSTEM, QTN = quotation. The last issued number is kept per user and per year,
// and only advances when a quotation is saved.
const QUOT_SEQ_KEY = 'avrok_quot_seq';
const QUOT_NO_PREFIX = 'ACS/QTN';
let quotSeqMemory = {}; // fallback when browser storage is blocked, keyed by year

function quotCurrentYear(){
  return String(quotLiveDateISO || quotTodayISO()).slice(0, 4);
}
function quotGetSeqStorageKey(year){
  const user = window.currentFirebaseUser;
  const base = QUOT_SEQ_KEY + '_' + year;
  return user && user.uid ? (base + '_' + user.uid) : base;
}
function quotGetLastSeq(year){
  const mem = quotSeqMemory[year] || 0;
  let stored = 0;
  try{
    const n = parseInt(localStorage.getItem(quotGetSeqStorageKey(year)) || '0', 10);
    stored = isNaN(n) ? 0 : n;
  }catch(e){}
  let fromHistory = 0;
  try { fromHistory = maxSeqFromHistory(quotGetHistory(), QUOT_NO_PREFIX, year); } catch(e){}
  return Math.max(stored, mem, fromHistory);
}
function quotSetLastSeq(year, n){
  quotSeqMemory[year] = Math.max(quotSeqMemory[year] || 0, n);
  try{ localStorage.setItem(quotGetSeqStorageKey(year), String(quotGetLastSeq(year))); }catch(e){}
}
function quotFormatNo(year, seq){
  return `${QUOT_NO_PREFIX}/${year}/${String(seq).padStart(4, '0')}`;
}
function quotGenerateNextQNo(){
  const year = quotCurrentYear();
  const next = quotGetLastSeq(year) + 1;
  document.getElementById('qz-qNo').value = quotFormatNo(year, next);
}
// Safe for file names: "/" is not allowed in file names.
function quotFileSafeNo(qNo){
  return String(qNo || 'draft').replace(/[\/\\]/g, '-');
}
quotGenerateNextQNo();

// ---------------- Items table ----------------
function quotAddRow(particulars='', qty=1, rate='', amount=''){
  const tbody = document.getElementById('qz-itemsBody');
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td><input type="text" class="qz-f-part" value="${particulars}" placeholder="Service name" oninput="quotRenderSlip()"></td>
    <td><input type="text" inputmode="numeric" pattern="[0-9]*" class="qz-f-qty" value="${qty}" style="width:100%;" onfocus="this.select()" oninput="this.value=this.value.replace(/[^0-9]/g,''); quotCalcRow(this)"></td>
    <td><input type="text" inputmode="decimal" enterkeyhint="next" class="qz-f-rate" value="${rate}" style="width:100%;" oninput="this.value=this.value.replace(/[^0-9.]/g,''); quotCalcRow(this)" onkeydown="quotHandleRateEnter(event, this)"></td>
    <td><input type="text" class="qz-f-amt" value="${amount}" style="width:100%;" readonly></td>
    <td><button type="button" class="rm-btn" aria-label="Remove service" onclick="quotRemoveRow(this)">✕</button></td>
  `;
  tbody.appendChild(tr);
  quotUpdateTotal();
  quotRenderSlip();
}
function quotHandleRateEnter(e, el){
  if(e.key !== 'Enter') return;
  e.preventDefault();
  const tr = el.closest('tr');
  const isLastRow = tr === tr.parentNode.lastElementChild;
  if(isLastRow){
    quotAddRow();
    const newRow = tr.parentNode.lastElementChild;
    newRow.querySelector('.qz-f-part').focus();
  } else {
    const nextRow = tr.nextElementSibling;
    if(nextRow) nextRow.querySelector('.qz-f-part').focus();
  }
}
function quotCalcRow(el){
  const tr = el.closest('tr');
  const qty = parseFloat(tr.querySelector('.qz-f-qty').value) || 0;
  const rate = parseFloat(tr.querySelector('.qz-f-rate').value) || 0;
  tr.querySelector('.qz-f-amt').value = (qty * rate).toFixed(2);
  quotUpdateTotal();
  quotRenderSlip();
}
// Subtotal, discount, amount to pay, advance and balance of the quotation on screen.
function quotMoney(){
  let sub = 0;
  document.querySelectorAll('#qz-itemsBody tr').forEach(tr=>{ sub += parseFloat(tr.querySelector('.qz-f-amt').value) || 0; });
  const read = id => { const n = parseFloat(document.getElementById(id).value); return n > 0 ? n : 0; };
  const discount = read('qz-discount'), advance = read('qz-advance');
  const net = billBalance(sub, discount);
  return { sub, discount, net, advance, balance: billBalance(net, advance) };
}
function quotMoneyError(){
  const m = quotMoney();
  if(m.net < 0) return 'Discount cannot be more than the quotation total.';
  if(m.balance < 0) return 'Advance cannot be more than the amount to pay.';
  return '';
}
function quotUpdateTotal(){
  const m = quotMoney();
  document.getElementById('qz-liveTotal').textContent = m.net.toFixed(2);
  document.getElementById('qz-balance').textContent = m.balance.toFixed(2);
  const line = document.getElementById('qz-subTotalLine');
  line.style.display = m.discount ? 'block' : 'none';
  line.textContent = `Subtotal ₹${m.sub.toFixed(2)} − Discount ₹${m.discount.toFixed(2)}`;
  return m.net;
}
function quotRemoveRow(btn){
  btn.closest('tr').remove();
  if(!document.querySelector('#qz-itemsBody tr')) quotAddRow();
  quotUpdateTotal();
  quotRenderSlip();
}
// A clean form with the next quotation number.
function quotClearForm(){
  ['qz-custName','qz-custAddr','qz-custMobile','qz-product','qz-model','qz-workDesc','qz-discount','qz-advance'].forEach(id => { document.getElementById(id).value = ''; });
  document.getElementById('qz-payMode').value = 'Cash';
  document.getElementById('qz-itemsBody').innerHTML = '';
  clearQuotPhotos();
  window.quotReceiverSig = null;
  quotAddRow();
}
function quotNew(skipConfirm){
  if(!skipConfirm && !confirm('Create a new quotation? All fields currently filled in the form will be cleared (history will remain safe).')) return;
  if(window.avrokAiStop) window.avrokAiStop();
  quotClearForm();
  quotGenerateNextQNo();
  quotRenderSlip();
  window.scrollTo(0,0);
}
// Carries the quotation over to the Bill Generator.
function quotToBill(){
  const items = quotReadItemsFromForm().filter(i => i.part.trim());
  if(!items.length){ alert('Please add at least one service.'); return; }
  const bad = quotMoneyError(); if(bad){ alert(bad); return; }
  if(!confirm('Make a bill from this quotation? Anything now in the bill form will be replaced.')) return;
  const val = id => document.getElementById(id).value;
  const m = quotMoney();
  newBillCreate(true);
  [['custName','qz-custName'],['custMobile','qz-custMobile'],['custAddr','qz-custAddr'],['product','qz-product'],['model','qz-model'],['workDesc','qz-workDesc'],['discount','qz-discount']]
    .forEach(([to, from]) => { document.getElementById(to).value = val(from); });
  items.forEach((it, i) => {
    if(i) addRow();
    const tr = document.getElementById('itemsBody').lastElementChild;
    tr.querySelector('.itemName').value = it.part;
    tr.querySelector('.itemQty').value = it.qty || 1;
    tr.querySelector('.itemRate').value = it.rate || 0;
  });
  calcTotal();
  if(m.advance){
    document.getElementById('paidAmount').value = m.advance;
    document.getElementById('payMode').value = val('qz-payMode');
    document.getElementById('payBox').style.display = 'block';
    calcTotal();
  }
  setDocMode('bill');
}
quotAddRow();

// ---------------- Amount in words (Indian numbering) ----------------
function quotNumberToWordsIndian(num){
  num = Math.round(num);
  if(num === 0) return 'Zero';
  const ones = ['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten',
    'Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'];
  const tens = ['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
  function twoDigit(n){
    if(n < 20) return ones[n];
    return tens[Math.floor(n/10)] + (n % 10 ? ' ' + ones[n % 10] : '');
  }
  function threeDigit(n){
    let str = '';
    if(n >= 100){ str += ones[Math.floor(n/100)] + ' Hundred'; n = n % 100; if(n) str += ' '; }
    if(n) str += twoDigit(n);
    return str;
  }
  let crore = Math.floor(num / 10000000); num %= 10000000;
  let lakh = Math.floor(num / 100000); num %= 100000;
  let thousand = Math.floor(num / 1000); num %= 1000;
  let hundred = num;
  const parts = [];
  if(crore) parts.push(threeDigit(crore) + ' Crore');
  if(lakh) parts.push(threeDigit(lakh) + ' Lakh');
  if(thousand) parts.push(threeDigit(thousand) + ' Thousand');
  if(hundred) parts.push(threeDigit(hundred));
  return parts.join(' ');
}

// Lines shown around the total when there is a discount or an advance.
function quotExtraRows(m){
  const rows = [];
  if(m.discount) rows.push(['Subtotal', '₹' + m.sub.toFixed(2)], ['Discount', '−₹' + m.discount.toFixed(2)]);
  if(m.advance) rows.push(['Advance (' + document.getElementById('qz-payMode').value + ')', '₹' + m.advance.toFixed(2)], ['Balance', '₹' + m.balance.toFixed(2)]);
  return rows;
}

// ---------------- Live-render the styled slip (no validation, updates as you type) ----------------
function quotRenderSlip(){
  const custName = document.getElementById('qz-custName').value.trim();
  const rows = Array.from(document.querySelectorAll('#qz-itemsBody tr'));

  document.getElementById('qz-outGst').textContent = quotCOMPANY.gst ? ('GSTIN: '+quotCOMPANY.gst) : '';
  const mailIcon = '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="4" width="20" height="16" rx="2" stroke="currentColor" stroke-width="2"/><path d="M3 6L12 13L21 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  document.getElementById('qz-outMob').innerHTML = `
    <div class="qz-s-contact-title">CONTACT US</div>
    ${[quotCOMPANY.mob1?('<div class="qz-s-contact-line">'+quotCOMPANY.mob1+'</div>'):'', quotCOMPANY.mob2?('<div class="qz-s-contact-line">'+quotCOMPANY.mob2+'</div>'):''].join('')}
    ${quotCOMPANY.email?('<div class="qz-s-contact-line">'+mailIcon+'<span style="color:inherit;">'+quotCOMPANY.email+'</span></div>'):''}
  `;
  document.getElementById('qz-outCompany').textContent = quotCOMPANY.name;
  document.getElementById('qz-outTagline').textContent = quotCOMPANY.tagline;
  document.getElementById('qz-outAddr').textContent = quotCOMPANY.addr;
  document.getElementById('qz-outNo').textContent = document.getElementById('qz-qNo').value;
  document.getElementById('qz-outTime').textContent = quotLiveTimeStr;
  document.getElementById('qz-outDateOnly').textContent = quotFmtDateForSlipFull(quotLiveDateISO);
  document.getElementById('qz-outCustName').textContent = custName;
  document.getElementById('qz-outCustAddr').textContent = document.getElementById('qz-custAddr').value;
  const custMobileVal = document.getElementById('qz-custMobile').value.trim();
  document.getElementById('qz-outCustMobile').textContent = custMobileVal;
  document.getElementById('qz-outSignCompany').textContent = 'For ' + quotCOMPANY.name;

  const outBody = document.getElementById('qz-outItemsBody');
  outBody.innerHTML = '';
  let total = 0;
  let sno = 0;
  rows.forEach(tr=>{
    const part = tr.querySelector('.qz-f-part').value.trim();
    if(!part) return;
    sno++;
    const qty = tr.querySelector('.qz-f-qty').value || '0';
    const rate = parseFloat(tr.querySelector('.qz-f-rate').value) || 0;
    const amt = parseFloat(tr.querySelector('.qz-f-amt').value) || 0;
    total += amt;
    const row = document.createElement('tr');
    row.innerHTML = `<td>${sno}</td><td class="qz-s-col-part">${part}</td><td class="qz-s-col-qty">${qty}</td><td class="qz-s-col-rate">₹${rate.toFixed(2)}</td><td class="qz-s-col-amt">₹${amt.toFixed(2)}</td>`;
    outBody.appendChild(row);
  });
  const m = quotMoney();
  total = m.net;
  const extra = document.getElementById('qz-outExtra');
  extra.innerHTML = '';
  quotExtraRows(m).forEach(([label, value]) => {
    const tr = extra.insertRow(); tr.className = 'qz-s-totalrow';
    const a = tr.insertCell(); a.colSpan = 4; a.style.textAlign = 'right'; a.textContent = label;
    const b = tr.insertCell(); b.className = 'qz-s-col-amt'; b.textContent = value;
  });
  document.getElementById('qz-outProduct').textContent = [document.getElementById('qz-product').value, document.getElementById('qz-model').value].filter(Boolean).join(' · ');
  document.getElementById('qz-outTotalLabel').textContent = m.discount ? 'Net Total' : 'Total Amount';
  document.getElementById('qz-outTotal').textContent = '₹' + total.toFixed(2);
  document.getElementById('qz-outAmountWords').textContent = total > 0 ? ('Rupees ' + quotNumberToWordsIndian(total) + ' Only') : '';
  return total;
}
quotRenderSlip();
document.getElementById('qz-custName').addEventListener('input', quotRenderSlip);
document.getElementById('qz-custAddr').addEventListener('input', quotRenderSlip);
document.getElementById('qz-custMobile').addEventListener('input', quotRenderSlip);

// ---------------- Finalize: validate, save to history, download PDF, prep next quotation ----------------
function quotGenerateQuotationPDF(){
  const custName = document.getElementById('qz-custName').value.trim();
  if(!custName){
    alert('Please enter the customer / party name.');
    document.getElementById('qz-custName').focus();
    return;
  }
  const rows = Array.from(document.querySelectorAll('#qz-itemsBody tr'));
  if(rows.length === 0 || !rows.some(tr => tr.querySelector('.qz-f-part').value.trim())){
    alert('Please add at least one service.');
    return;
  }
  const bad = quotMoneyError(); if(bad){ alert(bad); return; }

  const total = quotRenderSlip();
  quotDownloadPDF();
  quotSaveToHistory(total);
  clearQuotPhotos();
  quotGenerateNextQNo();
  quotRenderSlip();
}

// Saves the quotation to history without a PDF, then gives a blank form.
function quotSaveOnly(){
  const custName = document.getElementById('qz-custName').value.trim();
  if(!custName){
    alert('Please enter the customer / party name.');
    document.getElementById('qz-custName').focus();
    return;
  }
  if(![...document.querySelectorAll('#qz-itemsBody .qz-f-part')].some(i => i.value.trim())){ alert('Please add at least one service.'); return; }
  const bad = quotMoneyError(); if(bad){ alert(bad); return; }
  const savedNo = document.getElementById('qz-qNo').value;
  quotSaveToHistory(quotRenderSlip());
  quotNew(true);
  alert(`Quotation ${savedNo} saved ✔`);
}

// ---------------- Capture / download ----------------
function quotCaptureSlip(scale){
  return html2canvas(document.getElementById('qz-slip'), {scale: scale || 2, backgroundColor:'#ffffff'});
}
function quotDownloadImage(){
  quotCaptureSlip(2).then(canvas=>{
    const link = document.createElement('a');
    link.download = `Quotation_${quotFileSafeNo(document.getElementById('qz-qNo').value)}.png`;
    link.href = canvas.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  });
}
// ---------------- Quotation photos (ID card front/back, customer/work photo) ----------------
window.quotPhotos = [null, null, null, null];

function handleQuotPhoto(i, input){
  const f = input.files && input.files[0];
  if(!f) return;
  readWorkPhoto(f).then(p => {
    window.quotPhotos[i] = p;
    const pv = document.getElementById('qzPhotoPv' + (i+1));
    pv.src = p.dataUrl;
    pv.style.display = 'block';
  }).catch(() => alert('Photo did not load, please try again.'));
}

function clearQuotPhotos(){
  window.quotPhotos = [null, null, null, null];
  [0,1,2,3].forEach(i => {
    const pv = document.getElementById('qzPhotoPv' + (i+1));
    const fi = document.getElementById('qzPhoto' + (i+1));
    if(pv){ pv.removeAttribute('src'); pv.style.display = 'none'; }
    if(fi){ fi.value = ''; }
  });
}

// Draws one photo card: navy header bar with label, photo fitted inside a thin frame.
function quotDrawPhotoCard(pdf, x, y, w, label, p, innerH){
  const headerH = 7;
  const cardH = headerH + innerH + 4;
  pdf.setDrawColor(200, 210, 225); pdf.setLineWidth(0.3);
  pdf.setFillColor(255, 255, 255);
  pdf.rect(x, y, w, cardH, 'FD');
  pdf.setFillColor(26, 62, 140);
  pdf.rect(x, y, w, headerH, 'F');
  pdf.setFont('DejaVuSans', 'bold'); pdf.setFontSize(9); pdf.setTextColor(255, 255, 255);
  pdf.text(label, x + 3, y + 4.8);
  pdf.setTextColor(20, 33, 61);
  const areaW = w - 6, top = y + headerH + 2;
  if(p){
    const k = Math.min(areaW / p.w, innerH / p.h);
    const iw = p.w * k, ih = p.h * k;
    pdf.addImage(p.dataUrl, 'JPEG', x + (w - iw) / 2, top + (innerH - ih) / 2, iw, ih, undefined, 'FAST');
  } else {
    pdf.setFont('DejaVuSans', 'normal'); pdf.setFontSize(8); pdf.setTextColor(140, 140, 140);
    pdf.text('Not attached', x + w / 2, top + innerH / 2 + 1, { align: 'center' });
    pdf.setTextColor(20, 33, 61);
  }
  return cardH;
}

// Quotation PDF photo page, in this order: Customer photo, ID card front & back, Work place photo.
function appendQuotPhotosPage(pdf, qNo){
  const [customer, front, back, work] = window.quotPhotos || [];
  if(!customer && !front && !back && !work) return;

  pdf.addPage('a4', 'p');
  pdf.setFillColor(26, 62, 140);
  pdf.rect(10, 10, 190, 14, 'F');
  pdf.setFont('DejaVuSans', 'bold'); pdf.setFontSize(13); pdf.setTextColor(255, 255, 255);
  pdf.text('CUSTOMER, ID CARD & WORK PLACE PHOTOS', 105, 19, { align: 'center' });
  pdf.setFont('DejaVuSans', 'normal'); pdf.setFontSize(9); pdf.setTextColor(20, 33, 61);
  pdf.text('Quotation No. ' + (qNo || ''), 10, 30);

  let y = 34;
  if(customer){
    y += quotDrawPhotoCard(pdf, 10, y, 190, '1. CUSTOMER PHOTO', customer, 70) + 6;
  }
  if(front || back){
    const half = 92;
    quotDrawPhotoCard(pdf, 10, y, half, '2. ID CARD - FRONT', front, 52);
    quotDrawPhotoCard(pdf, 10 + half + 6, y, half, '2. ID CARD - BACK', back, 52);
    y += 7 + 52 + 4 + 6;
  }
  if(work){
    quotDrawPhotoCard(pdf, 10, y, 190, '3. WORK PLACE PHOTO', work, 70);
  }

  pdf.setTextColor(20, 33, 61);
  pdf.setFont('DejaVuSans', 'normal'); pdf.setFontSize(7.5); pdf.setTextColor(120, 120, 120);
  pdf.text('AVROK COOLING SYSTEM', 105, 290, { align: 'center' });
  pdf.setTextColor(20, 33, 61);
}

function quotDownloadPDF(){
  try{
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit:'mm', format:'a4', compress:true });
    quotRegisterPdfFonts(pdf);

    const PAGE_W = 210, PAGE_H = 297, MX = 9, CW = PAGE_W - 2*MX;
    const PAD = 3;
    const partW = CW*0.46, qtyW = CW*0.10, rateW = CW*0.20, amtW = CW*0.24, SNO_W = 12;
    const partX = MX;
    const qtyXc = MX + partW + qtyW/2;
    const rateXr = MX + partW + qtyW + rateW;
    const amtXr = MX + CW;

    const COL_MAROON = [122,22,86];     // #7a1656
    const COL_MAROON2 = [156,31,110];   // #9c1f6e
    const COL_PINKTXT = [243,201,228];  // #f3c9e4
    const COL_BG_LIGHT = [251,241,247]; // #fbf1f7
    const COL_BG_ALT = [251,245,249];   // #fbf5f9
    const COL_BORDER = [240,226,236];   // #f0e2ec
    const COL_DARK = [42,42,42];        // #2a2a2a
    const COL_MIDGRAY = [51,51,51];     // #333
    const COL_GRAY = [136,136,136];     // #888
    const COL_WHITE = [255,255,255];

    // ---------- helpers ----------
    function setColor(mode, rgb){ if(mode==='fill') pdf.setFillColor(rgb[0],rgb[1],rgb[2]); else if(mode==='text') pdf.setTextColor(rgb[0],rgb[1],rgb[2]); else pdf.setDrawColor(rgb[0],rgb[1],rgb[2]); }
    function drawGradient(x,y,w,h,c1,c2){
      const steps = 60, stepW = w/steps;
      for(let i=0;i<steps;i++){
        const t = i/(steps-1);
        const r = Math.round(c1[0]+(c2[0]-c1[0])*t);
        const g = Math.round(c1[1]+(c2[1]-c1[1])*t);
        const b = Math.round(c1[2]+(c2[2]-c1[2])*t);
        pdf.setFillColor(r,g,b);
        pdf.rect(x+i*stepW, y, stepW+0.6, h, 'F');
      }
    }
    function addImageContain(imgEl, boxX, boxY, boxW, boxH, opts){
      opts = opts || {};
      if(!imgEl || !imgEl.src) return;
      const iw = imgEl.naturalWidth || 1, ih = imgEl.naturalHeight || 1;
      const scale = Math.min(boxW/iw, boxH/ih);
      const dw = iw*scale, dh = ih*scale;
      const dx = boxX + (boxW-dw)/2, dy = boxY + (boxH-dh)/2;
      const fmt = /image\/png|\.png(\?|$)/.test(imgEl.src) ? 'PNG' : 'JPEG';
      let data = imgEl.src;
      if(data.indexOf('data:') !== 0){ // image file: jsPDF needs the pixels, not the path
        if(!imgEl.complete || !imgEl.naturalWidth) return;
        const c = document.createElement('canvas'); c.width = iw; c.height = ih;
        c.getContext('2d').drawImage(imgEl, 0, 0);
        data = c.toDataURL(fmt === 'PNG' ? 'image/png' : 'image/jpeg', 0.95);
      }
      const useOpacity = opts.opacity !== undefined && opts.opacity < 1;
      if(useOpacity){ pdf.saveGraphicsState(); pdf.setGState(new pdf.GState({opacity: opts.opacity})); }
      try{
        if(opts.rotation){
          pdf.addImage(data, fmt, dx, dy, dw, dh, undefined, 'FAST', opts.rotation);
        } else {
          pdf.addImage(data, fmt, dx, dy, dw, dh, undefined, 'FAST');
        }
      }catch(e){ /* skip broken image quietly */ }
      if(useOpacity){ pdf.restoreGraphicsState(); }
    }
    function rupee(n){ return '\u20B9' + n.toFixed(2); }

    // ---------- gather data (independent of live-render DOM state) ----------
    const custName = document.getElementById('qz-custName').value.trim();
    const custAddr = document.getElementById('qz-custAddr').value.trim();
    const custMobile = document.getElementById('qz-custMobile').value.trim();
    const qNo = document.getElementById('qz-qNo').value;
    const timeStr = quotLiveTimeStr;
    const dateStr = quotFmtDateForSlipFull(quotLiveDateISO);

    const items = [];
    let total = 0;
    document.querySelectorAll('#qz-itemsBody tr').forEach(tr=>{
      const part = tr.querySelector('.qz-f-part').value.trim();
      if(!part) return;
      const qty = tr.querySelector('.qz-f-qty').value || '0';
      const rate = parseFloat(tr.querySelector('.qz-f-rate').value) || 0;
      const amt = parseFloat(tr.querySelector('.qz-f-amt').value) || 0;
      total += amt;
      items.push({ part, qty, rate, amt });
    });
    const amountWordsText = total > 0 ? ('Rupees ' + quotNumberToWordsIndian(total) + ' Only') : '';

    const logoImg = document.querySelector('#qz-outLogo img');
    const stampImg = document.querySelector('.qz-s-roundstamp img');
    const authSigImg = document.querySelector('.qz-sign img[alt="Authorised Signature"]');
    const receiverSigImg = document.querySelector('#qz-outStamp img');

    // ================= HEADER =================
    const HEADER_H = 54;
    drawGradient(0, 0, PAGE_W, HEADER_H, COL_MAROON2, COL_MAROON);

    // top line: GST (left)
    pdf.setFont('DejaVuSans','normal'); pdf.setFontSize(8.5);
    setColor('text', COL_PINKTXT);
    if(quotCOMPANY.gst) pdf.text('GSTIN: ' + quotCOMPANY.gst, MX, 10);

    // doctitle pill (center)
    pdf.saveGraphicsState(); pdf.setGState(new pdf.GState({opacity:0.18}));
    setColor('fill', COL_WHITE);
    pdf.roundedRect(PAGE_W/2 - 22, 5, 44, 8, 4, 4, 'F');
    pdf.restoreGraphicsState();
    pdf.setFont('DejaVuSans','bold'); pdf.setFontSize(10);
    setColor('text', COL_WHITE);
    pdf.text('QUOTATION', PAGE_W/2, 10.3, { align:'center', charSpace:0.3 });

    // contact block (right)
    let cy = 8;
    pdf.setFont('DejaVuSans','bold'); pdf.setFontSize(7.5);
    setColor('text', COL_WHITE);
    pdf.text('CONTACT US', PAGE_W-MX, cy, { align:'right' });
    pdf.setFont('DejaVuSans','normal'); pdf.setFontSize(7.5);
    setColor('text', COL_PINKTXT);
    [quotCOMPANY.mob1, quotCOMPANY.mob2, quotCOMPANY.email].filter(Boolean).forEach(line=>{
      cy += 4;
      pdf.text(line, PAGE_W-MX, cy, { align:'right' });
    });

    // brand row: logo box
    const logoBoxX = MX, logoBoxY = 17, logoBoxW = 30, logoBoxH = 27;
    setColor('fill', COL_WHITE);
    pdf.roundedRect(logoBoxX, logoBoxY, logoBoxW, logoBoxH, 2, 2, 'F');
    addImageContain(logoImg, logoBoxX+1.5, logoBoxY+1.5, logoBoxW-3, logoBoxH-8, {});
    pdf.setFont('DejaVuSans','bold'); pdf.setFontSize(7.5);
    setColor('text', COL_MAROON);
    pdf.text(quotCOMPANY.name, logoBoxX+logoBoxW/2, logoBoxY+logoBoxH-2.5, { align:'center' });

    // company name / tagline / address
    const brandX = logoBoxX + logoBoxW + 6;
    pdf.setFont('times','bold'); pdf.setFontSize(21);
    setColor('text', COL_WHITE);
    pdf.text(quotCOMPANY.name, brandX, 28);
    pdf.setFont('DejaVuSans','normal'); pdf.setFontSize(9.5);
    setColor('text', COL_PINKTXT);
    pdf.text(quotCOMPANY.tagline, brandX, 34.5);
    pdf.setFontSize(8.5);
    pdf.text(quotCOMPANY.addr, brandX, 39.5);

    // ================= META ROW =================
    const META_Y = HEADER_H, META_H = 18;
    setColor('fill', COL_BG_LIGHT);
    pdf.rect(0, META_Y, PAGE_W, META_H, 'F');
    pdf.setFont('DejaVuSans','bold'); pdf.setFontSize(9);
    setColor('text', COL_MAROON);
    pdf.text('Quotation No. ' + qNo, MX, META_Y+11);

    pdf.setFont('DejaVuSans','normal'); pdf.setFontSize(8.5);
    pdf.text('Time: ' + timeStr, PAGE_W-MX, META_Y+6, { align:'right' });
    pdf.text('Date: ' + dateStr, PAGE_W-MX, META_Y+11, { align:'right' });
    pdf.setFont('DejaVuSans','bold');
    pdf.text('Service Available 24\u00D77', PAGE_W-MX, META_Y+16, { align:'right' });

    // ================= PARTY =================
    const PARTY_Y = META_Y+META_H;
    pdf.setFont('DejaVuSans','bold'); pdf.setFontSize(9.5);
    setColor('text', COL_MAROON);
    pdf.text('M/s.', MX, PARTY_Y+8);
    const msW = pdf.getTextWidth('M/s.  ');
    pdf.setFont('DejaVuSans','normal'); setColor('text', COL_MIDGRAY);
    pdf.text(custName || '-', MX+msW, PARTY_Y+8);

    pdf.setFont('DejaVuSans','bold'); setColor('text', COL_MAROON);
    pdf.text('Address:', MX, PARTY_Y+15);
    const adW = pdf.getTextWidth('Address:  ');
    pdf.setFont('DejaVuSans','normal'); setColor('text', COL_MIDGRAY);
    const addrLines = pdf.splitTextToSize(custAddr || '-', CW - adW - 2);
    pdf.text(addrLines, MX+adW, PARTY_Y+15);

    const addrExtra = Math.max(0,(addrLines.length-1))*4.5;
    // Mobile number is printed large and bold so it is easy to read
    let mobLineY = PARTY_Y+15+addrExtra+9;
    pdf.setFont('DejaVuSans','bold'); pdf.setFontSize(10); setColor('text', COL_MAROON);
    pdf.text('Mobile:', MX, mobLineY);
    const mobW = pdf.getTextWidth('Mobile:  ');
    pdf.setFontSize(13); setColor('text', COL_MIDGRAY);
    pdf.text(custMobile || '-', MX+mobW, mobLineY);
    pdf.setFontSize(9.5);

    const prodText = [document.getElementById('qz-product').value, document.getElementById('qz-model').value].filter(Boolean).join(' · ');
    if(prodText){
      pdf.setFont('DejaVuSans','bold'); setColor('text', COL_MAROON);
      pdf.text('Product:', MX, mobLineY+7);
      const prW = pdf.getTextWidth('Product:  ');
      pdf.setFont('DejaVuSans','normal'); setColor('text', COL_MIDGRAY);
      pdf.text(pdf.splitTextToSize(prodText, CW - prW)[0], MX+prW, mobLineY+7);
    }
    const PARTY_H = 27 + addrExtra + (prodText ? 7 : 0);
    setColor('draw', [238,238,238]); pdf.setLineWidth(0.2);
    pdf.line(MX, PARTY_Y+PARTY_H, PAGE_W-MX, PARTY_Y+PARTY_H);

    // ================= ITEMS TABLE =================
    const TBL_Y = PARTY_Y + PARTY_H + 2;
    const HEAD_H = 9;
    setColor('fill', COL_MAROON);
    pdf.rect(MX, TBL_Y, CW, HEAD_H, 'F');
    pdf.setFont('DejaVuSans','bold'); pdf.setFontSize(8.5);
    setColor('text', COL_WHITE);
    pdf.text('S.NO', partX+PAD, TBL_Y+6);
    pdf.text('SERVICE NAME', partX+SNO_W+PAD, TBL_Y+6);
    pdf.text('QTY.', qtyXc, TBL_Y+6, { align:'center' });
    pdf.text('SERVICE FEE', rateXr-PAD, TBL_Y+6, { align:'right' });
    pdf.text('AMOUNT', amtXr-PAD, TBL_Y+6, { align:'right' });

    pdf.setFont('DejaVuSans','normal'); pdf.setFontSize(8.5);
    const partMaxW = partW - SNO_W - 2*PAD;
    let rowY = TBL_Y + HEAD_H;
    items.forEach((it, i)=>{
      const lines = pdf.splitTextToSize(String(it.part).replace(/₂/g, '2'), partMaxW);
      const rowH = Math.max(8, lines.length*4 + 3);
      if(i % 2 === 1){
        setColor('fill', COL_BG_ALT);
        pdf.rect(MX, rowY, CW, rowH, 'F');
      }
      setColor('text', COL_DARK);
      pdf.text(String(i+1), partX+PAD, rowY+5);
      if(!String(it.part).includes('₂')) pdf.text(lines, partX+SNO_W+PAD, rowY+5);
      else lines.forEach((line, n) => {
        let x = partX+SNO_W+PAD;
        const y = rowY+5 + n * pdf.getLineHeight() / pdf.internal.scaleFactor;
        line.split(/(?<=\bN)(2)(?![0-9])/i).forEach((piece, k) => {
          pdf.setFontSize(k % 2 ? 6 : 8.5);
          pdf.text(piece, x, k % 2 ? y + 0.6 : y);
          x += pdf.getTextWidth(piece);
        });
        pdf.setFontSize(8.5);
      });
      pdf.text(String(it.qty), qtyXc, rowY+5, { align:'center' });
      pdf.text(rupee(it.rate), rateXr-PAD, rowY+5, { align:'right' });
      pdf.text(rupee(it.amt), amtXr-PAD, rowY+5, { align:'right' });
      setColor('draw', COL_BORDER); pdf.setLineWidth(0.15);
      pdf.line(MX, rowY+rowH, PAGE_W-MX, rowY+rowH);
      rowY += rowH;
    });
    if(items.length === 0){
      setColor('text', COL_GRAY); pdf.setFontSize(9);
      pdf.text('No items added.', partX+PAD, rowY+6);
      rowY += 10;
    }
    const itemsBottomY = rowY;

    // ================= TOTAL ROW =================
    const money = quotMoney();
    const extraRows = quotExtraRows(money);
    const extraH = extraRows.length * 6;
    let totalY = Math.max(itemsBottomY + 4, 232 - extraH);
    // no room left for the total and the signatures: carry them to a new page
    if(totalY + 10 + extraH > 243){ pdf.addPage(); totalY = 20; }
    setColor('fill', COL_BG_LIGHT);
    pdf.rect(MX, totalY, CW, 10 + extraH, 'F');
    setColor('draw', COL_MAROON); pdf.setLineWidth(0.7);
    pdf.line(MX, totalY, PAGE_W-MX, totalY);
    pdf.setFont('DejaVuSans','bold'); pdf.setFontSize(10.5);
    setColor('text', COL_MAROON);
    pdf.text(money.discount ? 'Net Total' : 'Total Amount', rateXr-PAD, totalY+7, { align:'right' });
    pdf.text(rupee(money.net), amtXr-PAD, totalY+7, { align:'right' });
    pdf.setFontSize(8.5); setColor('text', COL_MIDGRAY);
    extraRows.forEach(([label, value], i) => {
      pdf.text(label, rateXr-PAD, totalY+13+i*6, { align:'right' });
      pdf.text(value, amtXr-PAD, totalY+13+i*6, { align:'right' });
    });
    const totalBottom = totalY + 10 + extraH;

    // ================= AMOUNT IN WORDS =================
    setColor('draw', COL_BORDER); pdf.setLineWidth(0.2);
    pdf.setLineDashPattern([0.8,0.8], 0);
    pdf.line(MX, totalBottom+2, PAGE_W-MX, totalBottom+2);
    pdf.setLineDashPattern([], 0);
    pdf.setFont('DejaVuSans','bold'); pdf.setFontSize(8.5);
    setColor('text', COL_MIDGRAY);
    pdf.text('Amount in Words: ' + amountWordsText, MX, totalBottom+7);

    // ================= FOOTER (signature / stamp / authorised sign) =================
    const footerNaturalTop = totalBottom + 12;
    const fcy = Math.max(footerNaturalTop + 15, 255); // footer center-line y

    // left: receiver signature
    const leftCX = MX + 30;
    addImageContain(receiverSigImg, leftCX-13, fcy-22, 26, 20, {});
    setColor('draw', [153,153,153]); pdf.setLineWidth(0.2);
    pdf.line(leftCX-25, fcy, leftCX+25, fcy);
    pdf.setFont('DejaVuSans','normal'); pdf.setFontSize(7.5);
    setColor('text', COL_GRAY);
    pdf.text('Receiver Signature', leftCX, fcy+4, { align:'center' });

    // center: round stamp
    addImageContain(stampImg, PAGE_W/2-14, fcy-16, 28, 28, { opacity:0.9 });

    // right: authorised signature
    const rightCX = PAGE_W - MX - 27;
    pdf.setFont('DejaVuSans','bold'); pdf.setFontSize(8.5);
    setColor('text', COL_DARK);
    pdf.text('For ' + quotCOMPANY.name, rightCX, fcy-19, { align:'center' });
    addImageContain(authSigImg, rightCX-20, fcy-17, 40, 13, {});
    setColor('draw', [153,153,153]); pdf.setLineWidth(0.2);
    pdf.line(rightCX-25, fcy, rightCX+25, fcy);
    pdf.setFont('DejaVuSans','normal'); pdf.setFontSize(7.5);
    setColor('text', COL_GRAY);
    pdf.text('Authorised Signatory', rightCX, fcy+4, { align:'center' });

    // ================= EOE + TERMS =================
    const footerBottom = fcy + 8;
    setColor('draw', COL_BORDER); pdf.setLineWidth(0.2);
    pdf.line(MX, footerBottom, PAGE_W-MX, footerBottom);
    pdf.setFont('DejaVuSans','bold'); pdf.setFontSize(7.5);
    setColor('text', [102,102,102]);
    pdf.text('Terms & Conditions:', MX, footerBottom+5);
    pdf.setFont('DejaVuSans','normal'); pdf.setFontSize(6.8);
    setColor('text', COL_GRAY);
    pdf.text('1. No warranty on general service. Manufacturer warranty applies to new parts only.', MX, footerBottom+9);
    pdf.text('2. Any extra work/parts found during service will be charged separately.', MX, footerBottom+12.5);

    appendQuotWorkPage(pdf, qNo);
    appendQuotPhotosPage(pdf, qNo);
    // Same path as the bill: opens the PDF after it is made (Median app and browser)
    downloadPDF(pdf, `${pdfSafeName(custName) || 'Customer'}_${quotFileSafeNo(qNo)}.pdf`, true);
  }catch(err){
    console.error('PDF generation failed:', err);
    alert('Something went wrong while generating the PDF. Please try again.');
  }
}
function appendQuotWorkPage(pdf, qNo){
  const text = document.getElementById('qz-workDesc').value.trim();
  if(!text) return;
  pdf.addPage();
  pdf.setTextColor(122,22,86); pdf.setFont('DejaVuSans','bold'); pdf.setFontSize(14);
  pdf.text('WORK DETAILS', 105, 20, { align:'center' });
  pdf.setTextColor(42,42,42); pdf.setFont('DejaVuSans','normal'); pdf.setFontSize(10);
  pdf.text('Quotation No. ' + qNo, 14, 32);
  pdf.text(pdf.splitTextToSize(text, 182), 14, 42);
}
function quotBuildWhatsAppMessage(){
  const custName = document.getElementById('qz-custName').value.trim() || 'Customer';
  const total = document.getElementById('qz-outTotal').textContent;

  // Collect items (name + amount) for the numbered list
  const items = [];
  document.querySelectorAll('#qz-outItemsBody tr').forEach(tr=>{
    const tds = tr.querySelectorAll('td');
    if(tds.length >= 5){
      items.push({ name: tds[1].textContent.trim(), amount: tds[4].textContent.trim() });
    }
  });

  // ---------- English block ----------
  const englishLines = [];
  englishLines.push(`Hello ${custName},`);
  englishLines.push(`Welcome to AVROK COOLING SYSTEM.`);
  englishLines.push('');
  items.forEach((it, i)=>{
    englishLines.push(`${i+1}. ${it.name} - ${it.amount}`);
  });
  englishLines.push('');
  quotExtraRows(quotMoney()).forEach(([label, value]) => englishLines.push(`${label}: ${value}`));
  englishLines.push(`Total Amount: ${total}`);
  englishLines.push('');
  englishLines.push(`Thank you for taking service from AVROK COOLING SYSTEM.`);
  englishLines.push(`Have a nice day.`);

  return englishLines.join('\n');
}

function quotShareWhatsApp(){
  const custName = document.getElementById('qz-custName').value.trim();
  if(!custName){
    alert('Please enter the customer / party name.');
    document.getElementById('qz-custName').focus();
    return;
  }
  const rows = Array.from(document.querySelectorAll('#qz-itemsBody tr'));
  if(rows.length === 0 || !rows.some(tr => tr.querySelector('.qz-f-part').value.trim())){
    alert('Please add at least one service.');
    return;
  }

  const bad = quotMoneyError(); if(bad){ alert(bad); return; }
  const mobile = document.getElementById('qz-custMobile').value.trim();
  quotRenderSlip();

  // 1) Download the PDF in the background first
  quotDownloadPDF();

  // 2) Then open WhatsApp with the bilingual message
  const message = quotBuildWhatsAppMessage();
  const url = /^\d{10}$/.test(mobile)
    ? `https://wa.me/91${mobile}?text=${encodeURIComponent(message)}`
    : `https://wa.me/?text=${encodeURIComponent(message)}`;
  window.open(url, '_blank');
}

// ---------------- UPI Payment QR ----------------
const quotUPI_ID = '9155944307@ybl';
function quotGenerateUPIQR(typedAmount){
  const money = quotMoney();
  if(money.net <= 0 && !(typedAmount > 0)){ askQrAmount(quotGenerateUPIQR); return; }
  const total = money.net <= 0 ? typedAmount : Math.max(0, money.balance);
  const qNo = document.getElementById('qz-qNo').value;
  const upiUrl = `upi://pay?pa=${encodeURIComponent(quotUPI_ID)}&pn=${encodeURIComponent(quotCOMPANY.name)}&am=${total.toFixed(2)}&cu=INR&tn=${encodeURIComponent('Quotation '+qNo)}`;

  const qrDiv = document.getElementById('qz-qrcodeDiv');
  qrDiv.innerHTML = '';
  const qrSize = Math.max(180, Math.min(window.innerWidth - 90, 280));
  new QRCode(qrDiv, {
    text: upiUrl,
    width: qrSize,
    height: qrSize,
    colorDark: '#14213d',
    colorLight: '#ffffff',
    correctLevel: QRCode.CorrectLevel.H
  });
  document.getElementById('qz-qrAmountDisplay').textContent = total > 0 ? ('₹ ' + total.toFixed(2)) : 'Scan to pay';
  document.getElementById('qz-qrUpiIdDisplay').textContent = quotUPI_ID;
  document.getElementById('qz-qrFullscreen').classList.add('qz-show');
}
function quotCloseQRFullscreen(){
  document.getElementById('qz-qrFullscreen').classList.remove('qz-show');
}
function quotDownloadQRImage(){
  const qrDiv = document.getElementById('qz-qrcodeDiv');
  html2canvas(qrDiv, {scale:2, backgroundColor:'#ffffff'}).then(canvas=>{
    const link = document.createElement('a');
    link.download = `UPI_QR_${quotFileSafeNo(document.getElementById('qz-qNo').value)}.png`;
    link.href = canvas.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  });
}

// ---------------- Receiver Signature ----------------
let quotSigCtx = null;
let quotSigDrawing = false;
function quotOpenSignaturePad(){
  const overlay = document.getElementById('qz-sigOverlay');
  const canvas = document.getElementById('qz-sigCanvas');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  quotSigCtx = canvas.getContext('2d');
  quotSigCtx.lineWidth = 2.5;
  quotSigCtx.lineCap = 'round';
  quotSigCtx.strokeStyle = '#14213d';
  overlay.classList.add('qz-show');

  const getPos = (e) => {
    const rect = canvas.getBoundingClientRect();
    const t = e.touches ? e.touches[0] : e;
    return { x: t.clientX - rect.left, y: t.clientY - rect.top };
  };
  const start = (e) => { quotSigDrawing = true; const p = getPos(e); quotSigCtx.beginPath(); quotSigCtx.moveTo(p.x, p.y); e.preventDefault(); };
  const move = (e) => { if(!quotSigDrawing) return; const p = getPos(e); quotSigCtx.lineTo(p.x, p.y); quotSigCtx.stroke(); e.preventDefault(); };
  const end = () => { quotSigDrawing = false; };

  canvas.onmousedown = start; canvas.onmousemove = move; canvas.onmouseup = end; canvas.onmouseleave = end;
  canvas.ontouchstart = start; canvas.ontouchmove = move; canvas.ontouchend = end;
}
function quotClearSignature(){
  const canvas = document.getElementById('qz-sigCanvas');
  quotSigCtx.clearRect(0, 0, canvas.width, canvas.height);
}
function quotCloseSignaturePad(){
  document.getElementById('qz-sigOverlay').classList.remove('qz-show');
}
function quotTrimSignatureCanvas(canvas){
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  const imgData = ctx.getImageData(0, 0, w, h).data;
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for(let y = 0; y < h; y++){
    for(let x = 0; x < w; x++){
      const alpha = imgData[(y * w + x) * 4 + 3];
      if(alpha > 10){
        if(x < minX) minX = x;
        if(x > maxX) maxX = x;
        if(y < minY) minY = y;
        if(y > maxY) maxY = y;
      }
    }
  }
  if(maxX < minX || maxY < minY) return canvas; // nothing drawn
  const pad = 10;
  minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad);
  maxX = Math.min(w - 1, maxX + pad); maxY = Math.min(h - 1, maxY + pad);
  const cw = maxX - minX + 1, ch = maxY - minY + 1;
  const trimmed = document.createElement('canvas');
  trimmed.width = cw; trimmed.height = ch;
  trimmed.getContext('2d').drawImage(canvas, minX, minY, cw, ch, 0, 0, cw, ch);
  return trimmed;
}
function quotRotateCanvas90(canvas){
  const w = canvas.width, h = canvas.height;
  const rotated = document.createElement('canvas');
  rotated.width = h;
  rotated.height = w;
  const ctx = rotated.getContext('2d');
  ctx.translate(rotated.width, 0);
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(canvas, 0, 0);
  return rotated;
}
function quotSaveSignature(){
  const canvas = document.getElementById('qz-sigCanvas');
  const trimmed = quotTrimSignatureCanvas(canvas);
  const rotated = quotRotateCanvas90(trimmed);
  const dataUrl = rotated.toDataURL('image/png');
  const stamp = document.getElementById('qz-outStamp');
  stamp.style.border = 'none';
  stamp.style.fontStyle = 'normal';
  stamp.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;">
      <img src="${dataUrl}" style="max-height:100px;max-width:90px;">
      <div style="font-size:11px;font-weight:700;color:#7a1656;border-top:1px solid #999;padding-top:3px;margin-top:2px;">Receiver Signature</div>
    </div>`;
  quotCloseSignaturePad();
}

// ---------------- History (saved locally in this browser) ----------------
// ---------------- Quotation History (saved locally in this browser, shown from the hamburger menu) ----------------
function quotGetHistoryStorageKey(){
  const user = window.currentFirebaseUser;
  return user && user.uid ? ('avrok_quotation_history_' + user.uid) : quotSTORAGE_KEY;
}
function quotSaveToHistory(total){
  const savedNo = document.getElementById('qz-qNo').value || '';
  const parts = savedNo.split('/');
  const savedYear = parts[2];
  const savedSeq = parseInt(parts[3], 10);
  if(savedYear && !isNaN(savedSeq)) quotSetLastSeq(savedYear, savedSeq);
  try{
    const key = quotGetHistoryStorageKey();
    let history = [];
    try{ history = JSON.parse(localStorage.getItem(key) || '[]'); }catch(e){}
    const record = {
      qNo: document.getElementById('qz-qNo').value,
      date: quotLiveDateISO,
      time: quotLiveTimeStr,
      dateTime: quotFmtDateForSlipFull(quotLiveDateISO) + ' ' + quotLiveTimeStr,
      custName: document.getElementById('qz-custName').value.trim(),
      custMobile: document.getElementById('qz-custMobile').value.trim(),
      custAddr: document.getElementById('qz-custAddr').value.trim(),
      total: total.toFixed(2),
      items: quotReadItemsFromForm(),
      product: document.getElementById('qz-product').value.trim(),
      model: document.getElementById('qz-model').value.trim(),
      workDesc: document.getElementById('qz-workDesc').value.trim(),
      discount: quotMoney().discount,
      advance: quotMoney().advance,
      payMode: document.getElementById('qz-payMode').value,
      savedAt: Date.now()
    };
    history = history.filter(r => r.qNo !== record.qNo);
    history.unshift(record);
    history = history.slice(0, 200);
    localStorage.setItem(key, JSON.stringify(history));
    if(window.avrokCloudPut) window.avrokCloudPut('quotes', record.qNo, record);
    if(typeof renderDrawerRecents === 'function') renderDrawerRecents();
  }catch(e){
    console.warn('Quotation history storage not available:', e);
  }
}
function quotGetHistory(){
  try{ return JSON.parse(localStorage.getItem(quotGetHistoryStorageKey()) || '[]'); }
  catch(e){ return null; }
}
function openQuotationHistory(){
  const ov = document.getElementById('quotHistoryOverlay');
  ov.style.display = 'flex';
  try{
    quotRenderHistoryOverlay();
  }catch(e){
    console.error('Quotation history render failed:', e);
    document.getElementById('quotHistoryList').innerHTML = '<p style="text-align:center; color:#e63946; padding:20px;">History did not load. Refresh the page and try again.</p>';
  }
}
function openQuotationHistoryFromMenu(){
  try{ if(window.setDocMode) window.setDocMode('quotation'); }catch(e){ console.warn(e); }
  openQuotationHistory();
}

function quotReadItemsFromForm(){
  return Array.from(document.querySelectorAll('#qz-itemsBody tr')).map(tr => ({
    part: tr.querySelector('.qz-f-part').value,
    qty: tr.querySelector('.qz-f-qty').value,
    rate: tr.querySelector('.qz-f-rate').value,
    amt: tr.querySelector('.qz-f-amt').value
  }));
}

// Puts a saved quotation (or a form snapshot) back into the quotation form.
function quotLoadForm(d){
  document.getElementById('qz-qNo').value = d.qNo || '';
  document.getElementById('qz-custName').value = d.custName || '';
  document.getElementById('qz-custAddr').value = d.custAddr || '';
  document.getElementById('qz-custMobile').value = d.custMobile || '';
  ['product','model','workDesc'].forEach(k => { document.getElementById('qz-' + k).value = d[k] || ''; });
  document.getElementById('qz-discount').value = d.discount || '';
  document.getElementById('qz-advance').value = d.advance || '';
  document.getElementById('qz-payMode').value = d.payMode || 'Cash';
  document.getElementById('qz-itemsBody').innerHTML = '';
  const items = d.items || [];
  if(items.length === 0){
    quotAddRow();
    return;
  }
  items.forEach(it => {
    quotAddRow('', it.qty || '1', it.rate || '', it.amt || '');
    const tr = document.getElementById('qz-itemsBody').lastElementChild;
    tr.querySelector('.qz-f-part').value = it.part || '';
  });
}

// Builds the quotation PDF again from a saved history entry, without changing what is on the form.
function quotHistoryPdf(qNo){
  const rec = (quotGetHistory() || []).find(r => r.qNo === qNo);
  if(!rec){ alert('Quotation record not found.'); return; }
  if(!rec.items || !rec.items.length){
    alert('This old entry has no saved items. Create and save a new quotation to get its PDF from history.');
    return;
  }
  const snap = {
    qNo: document.getElementById('qz-qNo').value,
    custName: document.getElementById('qz-custName').value,
    custAddr: document.getElementById('qz-custAddr').value,
    custMobile: document.getElementById('qz-custMobile').value,
    items: quotReadItemsFromForm()
  };
  ['product','model','workDesc','discount','advance','payMode'].forEach(k => { snap[k] = document.getElementById('qz-' + k).value; });
  const savedPhotos = window.quotPhotos;
  try{
    quotLiveDateISO = rec.date || quotLiveDateISO;
    quotLiveTimeStr = rec.time || quotLiveTimeStr;
    quotLoadForm(rec);
    window.quotPhotos = [null, null, null, null];   // photos are not stored in history
    quotRenderSlip();
    quotDownloadPDF();
  } finally {
    window.quotPhotos = savedPhotos;
    quotLoadForm(snap);
    quotRenderSlip();
    quotUpdateLiveClock();
  }
}
// Puts a saved quotation back on the form to change it or make its bill.
function quotOpenRecord(qNo){
  const rec = (quotGetHistory() || []).find(r => r.qNo === qNo);
  if(!rec || !rec.items || !rec.items.length){ alert('This entry has no saved services.'); return; }
  quotLoadForm(rec);
  quotUpdateTotal();
  quotRenderSlip();
  closeQuotationHistory();
  setDocMode('quotation');
}
function closeQuotationHistory(){
  document.getElementById('quotHistoryOverlay').style.display = 'none';
}
function quotRenderHistoryOverlay(){
  let history = quotGetHistory();
  const listEl = document.getElementById('quotHistoryList');
  let search = document.getElementById('quotHistorySearch');
  if(!search){
    search = document.createElement('input');
    search.id = 'quotHistorySearch'; search.type = 'search'; search.placeholder = 'Search name, mobile or number';
    search.style.cssText = 'width:100%; box-sizing:border-box; padding:10px; margin-bottom:10px; border:1px solid #ccc; border-radius:8px; flex:0 0 auto;';
    search.oninput = () => quotRenderHistoryOverlay();
    listEl.parentNode.insertBefore(search, listEl);
  }
  const q = search.value.trim().toLowerCase();
  if(history && q) history = history.filter(r => [r.qNo, r.custName, r.custMobile].join(' ').toLowerCase().includes(q));
  if(history === null){
    listEl.innerHTML = '<p style="text-align:center; color:#e63946; padding:20px;">Storage is not available in this environment. This feature will only work when the file is opened in a real browser or APK.</p>';
    return;
  }
  if(history.length === 0){
    listEl.innerHTML = '<p style="text-align:center; color:#777; padding:20px;">' + (q ? 'Nothing matches your search.' : 'No quotation has been generated yet.') + '</p>';
    return;
  }
  listEl.innerHTML = history.map((r) => `
    <div style="border:1px solid #f0d9e8; border-radius:8px; padding:10px 12px; margin-bottom:10px; background:#fbf5f9;">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; font-weight:700; color:#7a1656;">
        <span>Quotation No. ${r.qNo}</span>
        <span style="display:flex; align-items:center; gap:8px;">
          <span>₹${r.total}</span>
          <button onclick="quotOpenRecord('${r.qNo}')" style="background:#7a1656; color:#fff; border:none; border-radius:6px; height:26px; padding:0 8px; font-size:12px; font-weight:700; cursor:pointer;">Open</button>
          <button onclick="quotHistoryPdf('${r.qNo}')" title="Download PDF" style="background:#1a3e8c; color:#fff; border:none; border-radius:6px; height:26px; padding:0 8px; font-size:12px; font-weight:700; cursor:pointer; flex-shrink:0;">PDF</button>
          <button onclick="quotDeleteHistoryRecord('${r.qNo}')" style="background:#e63946; color:#fff; border:none; border-radius:6px; width:26px; height:26px; font-size:13px; cursor:pointer; flex-shrink:0; display:flex; align-items:center; justify-content:center;"><svg class="pro-icon history-trash-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 15H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg></button>
        </span>
      </div>
      <div style="font-size:12px; color:#555; margin:4px 0;">${r.dateTime || quotFmtDateForSlip(r.date)}</div>
      <div style="font-size:13px; font-weight:600; color:#333;">${r.custName || 'Customer'} ${r.custMobile ? '('+r.custMobile+')' : ''}</div>
      <div style="font-size:12px; color:#777; margin-top:2px;">${r.custAddr || ''}</div>
    </div>
  `).join('');
}
function quotDeleteHistoryRecord(qNo){
  if(!confirm(`Delete Quotation No. ${qNo} from history?`)) return;
  const key = quotGetHistoryStorageKey();
  let history = quotGetHistory() || [];
  history = history.filter(r => r.qNo !== qNo);
  try{ localStorage.setItem(key, JSON.stringify(history)); }catch(e){}
  if(window.avrokCloudPut) window.avrokCloudPut('quotes', qNo, { qNo, deleted: true, savedAt: Date.now() });
  quotRenderHistoryOverlay();
}
function quotClearHistory(){
  if(!confirm('Are you sure you want to delete the entire quotation history? This cannot be undone.')) return;
  if(window.avrokCloudPut) (quotGetHistory() || []).forEach(r => window.avrokCloudPut('quotes', r.qNo, { qNo: r.qNo, deleted: true, savedAt: Date.now() }));
  try{ localStorage.removeItem(quotGetHistoryStorageKey()); }catch(e){}
  quotRenderHistoryOverlay();
}

// ---------------- Bill / Quotation / Service Orders mode switch (same app banner, same page) ----------------
function avrokTopNew(){
  if(window.currentDocMode === 'quotation'){ quotNew(true); return; }
  newBillCreate(true);
  setDocMode('bill');
}
function setDocMode(mode){
  const views = { bill: 'billFormView', quotation: 'quotationFormView', orders: 'ordersFormView' };
  const btnIds = { bill: ['billModeBtn','billModeBtn2','billModeBtn3'], quotation: ['quotationModeBtn','quotationModeBtn2','quotationModeBtn3'], orders: ['ordersModeBtn','ordersModeBtn2','ordersModeBtn3'] };
  const activeStyle = 'flex:1; padding:11px 4px; border-radius:10px; border:2px solid #1a3e8c; background:#1a3e8c; color:#fff; font-weight:700; font-size:13px; cursor:pointer;';
  const inactiveStyle = 'flex:1; padding:11px 4px; border-radius:10px; border:2px solid #1a3e8c; background:#fff; color:#1a3e8c; font-weight:700; font-size:13px; cursor:pointer;';
  if(!views[mode]) mode = 'bill';
  Object.keys(views).forEach(k => {
    const v = document.getElementById(views[k]);
    if(v) v.style.display = (k === mode) ? 'block' : 'none';
    btnIds[k].forEach(id => { const b = document.getElementById(id); if(b) b.setAttribute('style', k === mode ? activeStyle : inactiveStyle); });
  });
  if(mode === 'quotation' && typeof quotRenderSlip === 'function') quotRenderSlip();
  if(mode === 'orders'){ ordersLoad(); if(window.avrokDashboard) window.avrokDashboard(); }
  window.currentDocMode = mode;
  window.scrollTo(0,0);
}
window.setDocMode = setDocMode;
setDocMode('quotation'); // the app opens on the Quotation Generator

// ---------------- SERVICE ORDERS (view only for avrok.ac.services.01@gmail.com) ----------------
let ordersCache = [];
function ordEsc(v){ return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function ordIsAdmin(){ return typeof window.isOrdersAdmin === 'function' && window.isOrdersAdmin(); }
function ordFmt(ts){
  if(!ts) return '-';
  try{ return new Date(ts).toLocaleString('en-IN', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit', hour12:true }); }catch(e){ return '-'; }
}
function ordPhone(p){
  const d = String(p || '').replace(/\D/g, '');
  if(d.length === 10) return '91' + d;
  if(d.length === 11 && d[0] === '0') return '91' + d.slice(1);
  return d;
}
const ordIsEmp = () => !!(window.ordersIsEmployee && window.ordersIsEmployee());
let ordEmployees = null, ordCacheUid = '', ordShowHistory = false, ordHistory = null;
const ordPick = {};
window.ordersDropEmployees = () => { ordEmployees = null; };
function ordUpdateBadge(){
  const n = ordIsAdmin() ? ordersCache.filter(o => ordIsEmp() ? o.status === 'assigned' : o.status !== 'done').length : 0;
  document.querySelectorAll('.ord-badge').forEach(b => { b.textContent = n; b.style.display = n ? 'inline-block' : 'none'; });
}
function ordShowLocked(html){
  const l = document.getElementById('ordersLocked'), b = document.getElementById('ordersBody');
  if(l){ l.innerHTML = html; l.style.display = 'block'; }
  if(b) b.style.display = 'none';
}
async function ordersLoad(silent){
  const view = document.getElementById('ordersFormView');
  const list = document.getElementById('ordersList'), body = document.getElementById('ordersBody'), locked = document.getElementById('ordersLocked');
  if(!view || !list) return;
  if(!ordIsAdmin() && typeof window.refreshOrdersUser === 'function'){
    // Login ke baad email-verified ka status purana ho sakta hai: Firebase se taaza karo
    try{ await window.refreshOrdersUser(); }catch(e){}
  }
  if(!ordIsAdmin()){
    ordersCache = []; ordUpdateBadge();
    const cu = window.currentFirebaseUser;
    const diag = cu
      ? '<br><small>Logged in: <b>' + ordEsc(cu.email || '(no email)') + '</b> • email verified: <b>' + (cu.emailVerified ? 'yes' : 'NO') + '</b></small>'
      : '<br><small>No account is logged in.</small>';
    ordShowLocked('Service orders can only be seen by the Avrok owner account.<br><b>' + ordEsc(window.ORDERS_ADMIN_EMAIL || 'avrok.ac.services.01@gmail.com') + '</b>' + diag + '<br><button type="button" onclick="ordersLoad()">Try again</button> ' + (cu && !cu.emailVerified ? '<button type="button" onclick="window.sendOwnerVerification()">Verify email</button> ' : '') + '<button type="button" onclick="window.signInWithGoogle && window.signInWithGoogle()">Sign in with Google</button>');
    return;
  }
  locked.style.display = 'none'; body.style.display = 'block';
  if(!silent) list.innerHTML = '<div class="ord-empty">Loading orders...</div>';
  const uid = (window.currentFirebaseUser && window.currentFirebaseUser.uid) || '';
  if(uid !== ordCacheUid){ ordersCache = []; ordCacheUid = uid; ordEmployees = null; ordShowHistory = false; ordHistory = null; }
  try{
    ordersCache = await window.fetchServiceOrders();
    if(!ordIsEmp()){
      try{ await window.numberServiceOrders(ordersCache); }catch(e){ console.warn('Booking number not set:', e); }
      if(!ordEmployees || !silent){ try{ ordEmployees = await window.listOrderEmployees(); }catch(e){ console.warn(e); } }
      if(ordShowHistory) await ordersLoadHistory();
    }
    // dropdown khula ho to list dobara mat banao
    if(silent && document.activeElement && document.activeElement.tagName === 'SELECT' && list.contains(document.activeElement)) return;
    ordersRender();
  }catch(err){
    console.warn('Service orders load failed:', err);
    const denied = /permission/i.test(String(err && (err.code || err.message)));
    if(silent && ordersCache.length) return; // background refresh: purani list mat hatao
    ordShowLocked(denied
      ? 'Firebase is not allowing this account to read orders yet.<br>Please update the Realtime Database rules (serviceOrders) and tap Refresh.<br><button type="button" onclick="ordersLoad()">Try again</button>'
      : 'Could not load orders. Check your internet connection.<br><button type="button" onclick="ordersLoad()">Try again</button>');
  }
}
const ORD_LABEL = { new: 'NEW', assigned: 'ASSIGNED', completed: 'AWAITING APPROVAL', done: 'DONE' };
function ordersRender(){
  const list = document.getElementById('ordersList'), cnt = document.getElementById('ordersCount');
  if(!list) return;
  const emp = ordIsEmp();
  const openIds = new Set(Array.from(list.querySelectorAll('.ord-card.open')).map(c => c.getAttribute('data-id')));
  const total = ordersCache.length;
  const count = (st) => ordersCache.filter(o => (o.status || 'new') === st).length;
  if(cnt) cnt.textContent = !total ? '' : total + ' order' + (total > 1 ? 's' : '') + (emp ? ' • ' + count('assigned') + ' karne baaki' : ' • ' + count('new') + ' new • ' + count('completed') + ' approve baaki');
  ordUpdateBadge();
  if(window.avrokDashboardOrders) window.avrokDashboardOrders();
  const top = emp ? '' : ordersHistoryHtml();
  if(!total){ list.innerHTML = top + '<div class="ord-empty">' + (emp ? 'No service assigned to you yet.<br>It appears here when the manager transfers one.' : 'No service orders yet.<br>Orders sent from avrok-acs.kesug.com will appear here.') + '</div>'; return; }
  list.innerHTML = top + ordersCache.map(o => {
    const st = ORD_LABEL[o.status] ? o.status : 'new';
    const id = ordEsc(o.id);
    const ph = ordPhone(o.phone);
    const mapUrl = (o.mapsLink && /^https:\/\/(www\.)?google\.com\/maps/.test(o.mapsLink)) ? o.mapsLink : '';
    const btn = (fn, label, cls) => '<button type="button"' + (cls ? ' class="' + cls + '"' : '') + ' onclick="' + fn + '(\'' + id + '\')">' + label + '</button>';
    let acts = (mapUrl ? '<a href="' + ordEsc(mapUrl) + '" target="_blank" rel="noopener"><svg class="ic" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><path d="M12 1.500a8 8 0 018 8c0 5.500-8 13-8 13s-8-7.500-8-13a8 8 0 018-8z" fill="#e53935"/><circle cx="12" cy="9.5" r="3" fill="#fff"/></svg> Map</a>' : '')
      + (ph ? '<a class="wa" href="https://wa.me/' + ph + '" target="_blank" rel="noopener">WhatsApp</a><a href="tel:+' + ph + '">Call</a>' : '');
    let transfer = '';
    if(emp){
      if(st === 'assigned') acts += btn('ordersComplete', 'Service completed', 'ok');
      if(st === 'completed') transfer = '<div class="ord-note">Waiting for manager approval.</div>';
    } else {
      if(st === 'completed') acts += btn('ordersApprove', 'Approve', 'ok');
      else acts += btn('ordersToggleDone', st === 'done' ? 'Mark as new' : 'Mark as done');
      if(st === 'completed') acts += btn('ordersToggleDone', 'Mark as new again');
      acts += btn('ordersDelete', 'Delete', 'del');
      if(st !== 'done'){
        const people = ordEmployees || [];
        transfer = people.length
          ? '<div class="ord-transfer"><select aria-label="Choose employee" onchange="ordersPick(\'' + id + '\', this.value)"><option value="">Choose employee</option>' +
            people.map(p => '<option value="' + ordEsc(p.uid) + '"' + (ordPick[o.id] === p.uid ? ' selected' : '') + '>' + ordEsc(p.name) + ' (' + ordEsc(p.empId) + ')</option>').join('') +
            '</select>' + btn('ordersAssign', o.assignedTo ? 'Transfer again' : 'Transfer', 'ok') + '</div>'
          : '<div class="ord-note">Add an employee in Manage Employees before transferring.</div>';
      }
    }
    const row = (k, v) => '<div class="ord-row"><b>' + k + '</b><span>' + v + '</span></div>';
    return '<div class="ord-card' + (st === 'done' ? '' : ' is-new') + (openIds.has(o.id) ? ' open' : '') + '" data-id="' + id + '">'
      + '<div class="ord-head" onclick="this.parentNode.classList.toggle(\'open\')"><div class="ord-main">' + (o.orderNo ? '<div class="ord-no">' + ordEsc(o.orderNo) + '</div>' : '') + '<div class="ord-name">' + ordEsc(o.name || 'Customer') + '</div><div class="ord-meta">' + ordEsc(o.service || '-') + ' • ' + ordEsc(ordFmt(o.createdAt)) + '</div>'
      + (!emp && o.assignedName ? '<div class="ord-meta">Assigned to: <b>' + ordEsc(o.assignedName) + '</b></div>' : '') + '</div><span class="ord-pill ' + st + '">' + (emp && st === 'assigned' ? 'TO DO' : ORD_LABEL[st]) + '</span></div>'
      + '<div class="ord-det">'
      + (o.orderNo ? row('Booking No.', ordEsc(o.orderNo)) : '')
      + row('Name', ordEsc(o.name || '-'))
      + row('Mobile', ordEsc(o.phone || 'Not given'))
      + row('Service', ordEsc(o.service || '-'))
      + row('Work details', ordEsc(o.message || '-'))
      + row('Location', mapUrl ? '<a href="' + ordEsc(mapUrl) + '" target="_blank" rel="noopener"><svg class="ic" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><path d="M12 1.500a8 8 0 018 8c0 5.500-8 13-8 13s-8-7.500-8-13a8 8 0 018-8z" fill="#e53935"/><circle cx="12" cy="9.5" r="3" fill="#fff"/></svg> View on Google Map</a>' : 'Customer did not share location')
      + row('Received', ordEsc(ordFmt(o.createdAt)))
      + row('From', ordEsc(o.source || '-'))
      + (o.assignedName ? row('Employee', ordEsc(o.assignedName) + ' • ' + ordEsc(ordFmt(o.assignedAt))) : '')
      + (o.completedAt ? row('Complete', ordEsc(ordFmt(o.completedAt))) : '')
      + (o.approvedAt ? row('Approved', ordEsc(ordFmt(o.approvedAt))) : '')
      + transfer
      + '<div class="ord-act">' + acts + '</div></div></div>';
  }).join('');
}
// ---- Service record: kis employee ko kaunsi service di (sirf manager) ----
function ordersHistoryHtml(){
  const head = '<button type="button" class="ord-histbtn" onclick="ordersToggleHistory()">Service Record: who got what ' + (ordShowHistory ? '(close)' : '') + '</button>';
  if(!ordShowHistory) return head;
  if(!ordHistory) return head + '<div class="ord-hist">Loading...</div>';
  if(typeof ordHistory === 'string') return head + '<div class="ord-hist">' + ordHistory + '</div>';
  if(!ordHistory.length) return head + '<div class="ord-hist">No service has been transferred yet.</div>';
  const byEmp = {};
  ordHistory.forEach(h => { (byEmp[h.empUid] = byEmp[h.empUid] || []).push(h); });
  const names = { done: 'Approved', transferred: 'Transferred to another', wapas: 'Taken back', deleted: 'Order deleted' };
  return head + '<div class="ord-hist">' + Object.values(byEmp).map(items => {
    const done = items.filter(h => h.status === 'done').length;
    return '<details><summary><b>' + ordEsc(items[0].empName) + '</b> (' + ordEsc(items[0].empId) + ')<br>' + items.length + ' service di • ' + done + ' approved</summary>' + items.map(h => {
      // chal rahi service ki taaza haalat order se lo
      const o = ordersCache.find(x => x.id === h.orderId && x.assignedAt === h.assignedAt);
      const state = names[h.status] || (o && o.status === 'completed' ? 'Completed, awaiting approval' : 'In progress');
      const doneAt = h.completedAt || (o && o.completedAt);
      return '<div>' + (h.orderNo ? ordEsc(h.orderNo) + '<br>' : '') + '<b>' + ordEsc(h.service) + '</b> • ' + ordEsc(h.customer) + (h.phone ? ' • ' + ordEsc(h.phone) : '') + '<br>Assigned: ' + ordEsc(ordFmt(h.assignedAt))
        + (doneAt ? '<br>Complete: ' + ordEsc(ordFmt(doneAt)) : '') + '<br>Status: ' + ordEsc(state) + '</div>';
    }).join('') + '</details>';
  }).join('') + '</div>';
}
async function ordersLoadHistory(){
  try{ ordHistory = await window.fetchOrderHistory(); }
  catch(e){ console.warn(e); ordHistory = 'Could not load the record. Publish the Firebase rules or check your internet.'; }
}
async function ordersToggleHistory(){
  ordShowHistory = !ordShowHistory; ordHistory = null; ordersRender();
  if(ordShowHistory){ await ordersLoadHistory(); ordersRender(); }
}
async function ordersAct(work, fail){
  try{ await work(); await ordersLoad(true); }
  catch(e){ console.warn(e); alert(/permission/i.test(String(e && (e.code || e.message))) ? 'Publish the new Firebase rules, then try again.' : fail); }
}
function ordersPick(id, uid){ ordPick[id] = uid; }
async function ordersAssign(id){
  const o = ordersCache.find(x => x.id === id); if(!o) return;
  const p = (ordEmployees || []).find(x => x.uid === ordPick[id]);
  if(!p){ alert('Choose an employee first.'); return; }
  if(!confirm((o.service || 'Service') + ' (' + (o.name || 'Customer') + ') ' + p.name + ': transfer to this employee?')) return;
  delete ordPick[id];
  await ordersAct(() => window.assignServiceOrder(o, p), 'Transfer failed. Check your internet.');
}
async function ordersComplete(id){
  if(!confirm('Is the service complete? It will go to the manager for approval.')) return;
  await ordersAct(() => window.completeServiceOrder(id), 'Save failed. Check your internet.');
}
async function ordersApprove(id){
  const o = ordersCache.find(x => x.id === id); if(!o) return;
  await ordersAct(() => window.setServiceOrderStatus(o, 'done'), 'Approval failed. Check your internet.');
}
async function ordersToggleDone(id){
  const o = ordersCache.find(x => x.id === id); if(!o) return;
  const next = (o.status === 'done' || o.status === 'completed') ? 'new' : 'done';
  await ordersAct(() => window.setServiceOrderStatus(o, next), 'Could not update this order. Please try again.');
}
async function ordersDelete(id){
  const o = ordersCache.find(x => x.id === id); if(!o) return;
  if(!confirm('Delete the order from ' + (o.name || 'this customer') + '? This cannot be undone.')) return;
  await ordersAct(() => window.deleteServiceOrder(o), 'Could not delete this order. Please try again.');
}
Object.assign(window, { ordersLoad, ordersToggleDone, ordersDelete, ordersPick, ordersAssign, ordersComplete, ordersApprove, ordersToggleHistory });
// Called whenever the login state changes
window.refreshOrdersAccess = function(){
  if(ordIsAdmin()){ ordersLoad(true).catch(()=>{}); }
  else { ordersCache = []; ordUpdateBadge(); if(window.currentDocMode === 'orders') ordersLoad(); }
};
// Keep the list fresh while the Service Orders tab is open
// (tab band ho tab bhi chalta hai, taaki naye orders ka badge dikhe)
setInterval(function(){ if(ordIsAdmin() && !document.hidden) ordersLoad(true); }, 30000);

// init (quotation side)
quotUpdateLiveClock();
setInterval(quotUpdateLiveClock, 1000);
quotGenerateNextQNo();
quotAddRow();
window.refreshDocumentNumbers = function(){
  try { generateNextBillNo(); } catch(e){ console.warn(e); }
  try { if(document.getElementById('qz-qNo')) quotGenerateNextQNo(); } catch(e){ console.warn(e); }
};
