let rowCount = 0;

function addRow(){
  rowCount++;
  const tbody = document.getElementById('itemsBody');
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td style="text-align:center;">${rowCount}</td>
    <td><textarea class="itemName" rows="2" placeholder="Service name" enterkeyhint="next"></textarea></td>
    <td><input type="number" class="itemQty" value="1" min="0" oninput="calcTotal()" enterkeyhint="next"></td>
    <td><input type="number" class="itemRate" value="0" min="0" step="0.01" oninput="calcTotal()" enterkeyhint="next"></td>
    <td class="amt-cell"><span class="itemAmt">0.00</span></td>
    <td><button class="rm-btn" onclick="removeRow(this)"><svg class="ic" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5l14 14M19 5L5 19"/></svg></button></td>
  `;
  tbody.appendChild(tr);
  const nameInput = tr.querySelector('.itemName');
  const qtyInput = tr.querySelector('.itemQty');
  const rateInput = tr.querySelector('.itemRate');

  qtyInput.addEventListener('input', calcTotal);
  rateInput.addEventListener('input', calcTotal);

  // Auto-select existing value on focus so the default (1 or 0) disappears
  // the moment the user starts typing — whether they tapped in or arrived
  // here via the keyboard's "next" (➡️) button.
  qtyInput.addEventListener('focus', function(){ this.select(); });
  rateInput.addEventListener('focus', function(){ if(this.value === '0') this.value = ''; });
  rateInput.addEventListener('blur', function(){ if(this.value === ''){ this.value = 0; calcTotal(); } });

  // Keyboard "next" (➡️) button navigation: Naam -> Qty -> Rate -> next row's Naam
  nameInput.addEventListener('keydown', (e)=> handleFieldEnter(e, 'name'));
  qtyInput.addEventListener('keydown', (e)=> handleFieldEnter(e, 'qty'));
  rateInput.addEventListener('keydown', (e)=> handleFieldEnter(e, 'rate'));

  calcTotal();
}

function handleFieldEnter(e, type){
  if(e.key !== 'Enter') return;
  e.preventDefault();
  const tr = e.target.closest('tr');
  if(type === 'name'){
    const qtyInput = tr.querySelector('.itemQty');
    qtyInput.focus();
    qtyInput.select();
  } else if(type === 'qty'){
    const rateInput = tr.querySelector('.itemRate');
    rateInput.focus();
    // cursor only: the price is not selected
  } else if(type === 'rate'){
    const nextTr = tr.nextElementSibling;
    if(nextTr){
      nextTr.querySelector('.itemName').focus();
    } else {
      addRow();
      const rows = document.querySelectorAll('#itemsBody tr');
      rows[rows.length-1].querySelector('.itemName').focus();
    }
  }
}

function removeRow(btn){
  btn.closest('tr').remove();
  renumberRows();
  calcTotal();
}

function renumberRows(){
  const rows = document.querySelectorAll('#itemsBody tr');
  rowCount = rows.length;
  rows.forEach((r,i) => r.children[0].textContent = i+1);
}

function calcTotal(){
  let total = 0;
  document.querySelectorAll('#itemsBody tr').forEach(tr=>{
    const qty = parseFloat(tr.querySelector('.itemQty').value) || 0;
    const rate = parseFloat(tr.querySelector('.itemRate').value) || 0;
    const amt = qty * rate;
    tr.querySelector('.itemAmt').innerHTML = fmtAmountCell(amt.toFixed(2));
    total += amt;
  });
  const discount = getDiscount();
  const net = billBalance(total, discount);
  const sub = document.getElementById('subTotalLine');
  sub.style.display = discount ? 'block' : 'none';
  sub.textContent = `Subtotal ₹${total.toFixed(2)} − Discount ₹${discount.toFixed(2)}`;
  document.getElementById('totalPreview').textContent = net.toFixed(2);
  updatePaySummary(net);
  return net;
}
function getDiscount(){
  const n = parseFloat(document.getElementById('discount').value);
  return n > 0 ? n : 0;
}
// Stops a bill with more discount or payment than it can take.
function paymentError(){
  const net = calcTotal();
  if(net < 0) return 'Discount cannot be more than the bill total.';
  const paid = getPaidAmount();
  if(paid !== null && billBalance(net, paid) < 0) return `The bill is ₹${net.toFixed(2)}. You cannot take more than that.`;
  return '';
}
// The received box never holds more than the bill amount.
function limitPaid(){
  const net = calcTotal();
  if(net > 0 && getPaidAmount() > net){
    alert(`The bill is ₹${net.toFixed(2)}. You cannot take more than that.`);
    document.getElementById('paidAmount').value = net;
  }
  updatePaySummary();
}

// ---------------- PAYMENT: RECEIVED / BALANCE ----------------
// null means "not filled in": the bill then looks as it did before.
function getPaidAmount(){
  const v = document.getElementById('paidAmount').value.trim();
  const n = parseFloat(v);
  return v === '' || isNaN(n) || n < 0 ? null : n;
}
function billBalance(total, paid){
  return Math.round((total - (paid || 0)) * 100) / 100;
}
function updatePaySummary(total){
  if(typeof total !== 'number'){
    total = parseFloat(document.getElementById('totalPreview').textContent) || 0;
  }
  const paid = getPaidAmount();
  document.getElementById('payTotal').textContent = total.toFixed(2);
  document.getElementById('payPaid').textContent = (paid || 0).toFixed(2);
  document.getElementById('payDue').textContent = billBalance(total, paid).toFixed(2);
}
function togglePayBox(){
  const box = document.getElementById('payBox');
  box.style.display = box.style.display === 'none' ? 'block' : 'none';
  calcTotal();
}
function markFullPaid(){
  document.getElementById('paidAmount').value = calcTotal().toFixed(2);
  updatePaySummary();
}
function escPay(v){
  return String(v == null ? '' : v).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
}
// Payments already noted on a bill, each with its amount, mode and date-time.
function paymentsOf(rec){
  if(!rec) return [];
  if(Array.isArray(rec.payments)) return rec.payments;
  return rec.paid > 0 ? [{ amount: rec.paid, mode: '', at: rec.dateTime }] : [];
}
// The payment list after the total received on a bill becomes `paid`.
function nextPayments(prev, paid, mode, at){
  if(typeof paid !== 'number' || paid <= 0) return [];
  const list = paymentsOf(prev).map(x => Object.assign({}, x));
  const sum = list.reduce((t, x) => t + (Number(x.amount) || 0), 0);
  const extra = billBalance(paid, sum);
  if(extra > 0) list.push({ amount: extra, mode, at });
  return list;
}
function paymentLines(total, payments){
  let left = total;
  return (payments || []).map(x => {
    left = billBalance(left, Number(x.amount));
    return `${x.at ? x.at + ' — ' : ''}₹${Number(x.amount).toFixed(2)} received · Due ₹${left.toFixed(2)}`;
  });
}
function setPaidField(paid, payments){
  const has = typeof paid === 'number';
  document.getElementById('paidAmount').value = has ? paid : '';
  const last = payments && payments[payments.length - 1];
  document.getElementById('payMode').value = (last && last.mode) || 'Cash';
  document.getElementById('payBox').style.display = has ? 'block' : 'none';
  updatePaySummary();
}
// When a saved bill was changed or paid again later: when it was made, when revised.
function revisionText(rec){
  return rec && rec.edited ? `Revised on: ${rec.dateTime}${rec.firstSavedAt ? ' · Bill created: ' + rec.firstSavedAt : ''}` : '';
}
function fillInvoiceRevision(text){
  const el = document.getElementById('p_revInfo');
  el.closest('tr').style.display = text ? '' : 'none';
  el.textContent = text;
}
function fillInvoiceDiscount(net, discount){
  document.getElementById('p_discRow').style.display = discount ? '' : 'none';
  document.getElementById('p_netRow').style.display = discount ? '' : 'none';
  document.getElementById('p_disc').innerHTML = fmtAmountCell('−₹' + (discount || 0).toFixed(2));
  document.getElementById('p_net').innerHTML = fmtAmountCell('₹' + net.toFixed(2));
}
// Each payment gets its own row right under the total, inside the table.
function fillInvoicePayment(total, paid, payments){
  const has = typeof paid === 'number';
  const list = has && Array.isArray(payments) ? payments : [];
  const dueRow = document.getElementById('p_dueRow');
  dueRow.parentNode.querySelectorAll('.p_payRow').forEach(r => r.remove());
  const due = has ? billBalance(total, paid) : 0;
  // The heading says where the payment stands.
  document.getElementById('p_title').textContent = !has ? 'BILL / CASH MEMO'
    : due > 0 ? (list.length > 1 ? 'REVISED BILL · PAYMENT DUE' : 'BILL · PAYMENT DUE')
    : (list.length > 1 ? 'REVISED BILL · FINAL PAYMENT' : 'BILL / CASH MEMO');
  dueRow.querySelectorAll('td').forEach(td => td.style.color = !has ? '' : due > 0 ? '#c62828' : '#1a7a3e');
  let left = total; // what was still due after each payment
  list.forEach(x => {
    left = billBalance(left, Number(x.amount));
    const tr = document.createElement('tr');
    tr.className = 'inv-total-row p_payRow';
    tr.innerHTML = `<td colspan="4" style="text-align:right;">PAYMENT RECEIVED · ${escPay(x.at)} · <span style="color:${left > 0 ? '#c62828' : '#1a7a3e'};">Due ₹${left.toFixed(2)}</span></td><td class="num">${fmtAmountCell('₹' + Number(x.amount).toFixed(2))}</td>`;
    tr.querySelectorAll('td').forEach(td => td.style.color = '#1a7a3e');
    dueRow.parentNode.insertBefore(tr, dueRow);
  });
  // Money received is shown in green, money still due in red.
  document.querySelectorAll('#p_paidRow td').forEach(td => td.style.color = paid > 0 ? '#1a7a3e' : '');
  // The single RECEIVED row is only needed when nothing has been paid yet.
  document.getElementById('p_paidRow').style.display = has && !list.length ? '' : 'none';
  dueRow.style.display = '';
  // Nothing entered as received: the whole amount is shown as due.
  if(!has){
    dueRow.querySelectorAll('td').forEach(td => td.style.color = '#c62828');
    dueRow.querySelector('td').textContent = 'PAYMENT DUE';
    document.getElementById('p_due').innerHTML = fmtAmountCell('₹' + total.toFixed(2));
    return;
  }
  document.getElementById('p_paid').innerHTML = fmtAmountCell('₹' + paid.toFixed(2));
  document.getElementById('p_due').innerHTML = fmtAmountCell('₹' + due.toFixed(2));
  document.querySelector('#p_dueRow td').textContent = due <= 0 ? 'BALANCE DUE (PAID ✔)' : paid > 0 ? 'BALANCE DUE' : 'PAYMENT DUE';
}

// ---------------- BAKI (PENDING PAYMENT) BILLS ----------------
function dueBills(){
  return (getBillHistory() || []).filter(r => typeof r.paid === 'number' && billBalance(r.total, r.paid) > 0);
}
let dueOnlyBillNo = null; // set when one particular bill was opened
function openDueBills(billNo){
  dueOnlyBillNo = billNo || null;
  document.getElementById('dueOverlay').style.display = 'block';
  renderDueBills();
}
function closeDueBills(){
  document.getElementById('dueOverlay').style.display = 'none';
}
function renderDueBills(){
  const list = dueOnlyBillNo
    ? (getBillHistory() || []).filter(r => r.billNo === dueOnlyBillNo && billBalance(r.total, r.paid) > 0)
        .map(r => Object.assign({}, r, { paid: r.paid || 0 }))
    : dueBills();
  const listEl = document.getElementById('dueList');
  const sum = list.reduce((t, r) => t + billBalance(r.total, r.paid), 0);
  document.getElementById('dueSummary').textContent = list.length ? `${list.length} due bill(s) · Total due ₹${sum.toFixed(2)}` : '';
  listEl.innerHTML = list.length ? '' : '<p style="text-align:center; color:#1a7a3e; padding:20px;">No due bills ✔</p>';
  const esc = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  list.forEach(rec => {
    const due = billBalance(rec.total, rec.paid);
    const card = document.createElement('div');
    card.style.cssText = 'border:1px solid #f1c4c4; border-radius:8px; padding:12px; margin-bottom:12px; background:#fffafa;';
    card.innerHTML = `
      <div style="font-weight:700; color:#1a3e8c;">Bill No. ${esc(rec.billNo)}</div>
      <div style="font-weight:600; font-size:14px; margin-top:2px;">${esc(rec.custName || 'Customer')} ${rec.custMobile ? '(' + esc(rec.custMobile) + ')' : ''}</div>
      <div style="font-size:12px; color:#666;">${esc(revisionText(rec) || rec.dateTime)}</div>
      <div style="font-size:13px; margin:6px 0;">Total ₹${rec.total.toFixed(2)} · Received ₹${rec.paid.toFixed(2)} · <b style="color:#c62828;">Due ₹${due.toFixed(2)}</b></div>
      ${paymentLines(rec.total, paymentsOf(rec)).map(t => `<div style="font-size:11px; color:#555;">${t}</div>`).join('')}
      ${rec.discount ? `<div style="font-size:12px;">Discount given: ₹${rec.discount.toFixed(2)}</div>` : ''}
      <label style="display:block; font-size:12px; font-weight:700; margin:6px 0 4px;">Discount, if any (₹)</label>
      <input type="number" data-role="disc" inputmode="decimal" min="0" max="${due}" step="any" placeholder="0" style="width:100%; box-sizing:border-box;">
      <label style="display:block; font-size:12px; font-weight:700; margin:6px 0 4px;">Amount received now (₹)</label>
      <input type="number" data-role="amount" inputmode="decimal" min="0" max="${due}" step="any" value="${due}" style="width:100%; box-sizing:border-box;">
      <label style="display:block; font-size:12px; font-weight:700; margin:8px 0 4px;">Payment mode</label>
      <select style="width:100%; box-sizing:border-box; padding:8px;"><option value="Cash">Cash</option><option value="UPI">UPI (PhonePe / GPay / Paytm)</option><option value="Bank Transfer">Bank Transfer</option><option value="Card">Card</option><option value="Cheque">Cheque</option></select>
      <div style="display:flex; gap:8px; margin-top:8px;">
        <button type="button" data-role="pay" class="add-row-btn" style="flex:1; margin:0; background:#1a7a3e;">✅ Payment received</button>
      </div>`;
    const amountEl = card.querySelector('[data-role="amount"]');
    const discEl = card.querySelector('[data-role="disc"]');
    discEl.oninput = () => { amountEl.value = Math.max(0, billBalance(due, parseFloat(discEl.value) || 0)); };
    card.querySelector('[data-role="pay"]').onclick = () => receiveDuePayment(rec.billNo, parseFloat(amountEl.value) || 0, card.querySelector('select').value, parseFloat(discEl.value) || 0);
    listEl.appendChild(card);
  });
}
function receiveDuePayment(billNo, amount, mode, discount = 0){
  const rec = (getBillHistory() || []).find(r => r.billNo === billNo);
  if(!rec) return;
  rec.paid = rec.paid || 0;
  const due = billBalance(rec.total, rec.paid);
  const left = billBalance(due, amount + discount);
  if(amount < 0 || discount < 0 || !(amount + discount > 0) || left < 0){
    alert(`Payment plus discount cannot be more than ₹${due.toFixed(2)}.`);
    return;
  }
  applyDuePayment(rec, amount, mode, discount);
  renderDueBills();
  const idx = (getBillHistory() || []).findIndex(r => r.billNo === billNo);
  if(idx >= 0) redownloadBill(idx);
}
function applyDuePayment(rec, amount, mode, discount, requestId){
  const left = billBalance(rec.total, rec.paid + amount + discount);
  const now = formatNowParts();
  const total = billBalance(rec.total, discount);
  const paid = left > 0 ? billBalance(rec.paid + amount, 0) : total;
  const updated = Object.assign({}, rec, {
    total,
    subtotal: rec.subtotal || rec.total,
    discount: billBalance((rec.discount || 0) + discount, 0),
    paid,
    payments: nextPayments(rec, paid, mode, `${now.date}, ${now.time}`),
    dateTime: `${now.date}, ${now.time}`,
    savedAt: Date.now()
  });
  if(requestId && updated.payments.length) updated.payments[updated.payments.length - 1].requestId = requestId;
  saveBillToHistory(updated);
}

// ---------------- LONG NUMBER AUTO-FIT (no more cut-off amounts) ----------------
// When an item's Qty x Rate becomes a very large number (e.g. ₹9,79,70,404.00),
// it shrinks to a smaller font so it fits inside its cell instead of getting
// cut off outside the table. Smaller amounts look exactly the same as before.
function fmtAmountCell(text){
  const len = String(text).length;
  let fs = 13;
  if(len > 10) fs = 11.5;
  if(len > 13) fs = 10;
  if(len > 16) fs = 8.5;
  if(len > 19) fs = 7.5;
  if(len > 22) fs = 6.5;
  return `<span style="font-size:${fs}px; white-space:nowrap;">${text}</span>`;
}

// ---- Poster-style company heading (drawn on a canvas so it saves correctly in the bill PDF) ----
// Letter outlines of Montserrat ExtraBold (SIL Open Font License).
const BILL_GLYPHS = {"logo":{"d":"M-17 700 291 0H505L812 700H588L354 104H438L205 700ZM159 571 214 413H546L602 571ZM1091 700 793 0H1027L1274 598H1135L1389 0H1602L1305 700ZM1664 700V0H1983Q2141 0 2224 70Q2307 140 2307 261Q2307 342 2269 400Q2230 458 2160 488Q2089 519 1992 519H1784L1881 429V700ZM2089 700 1917 445H2147L2322 700ZM1881 453 1784 354H1979Q2034 354 2061 329Q2088 304 2088 261Q2088 218 2061 194Q2034 169 1979 169H1784L1881 70ZM2781 715Q2696 715 2624 688Q2552 661 2500 612Q2447 562 2418 496Q2389 429 2389 350Q2389 270 2418 204Q2447 138 2500 89Q2552 39 2624 12Q2696 -15 2781 -15Q2866 -15 2937 12Q3009 39 3061 88Q3114 138 3143 204Q3172 270 3172 350Q3172 429 3143 496Q3114 562 3061 612Q3009 661 2937 688Q2866 715 2781 715ZM2780 538Q2817 538 2848 525Q2880 512 2903 487Q2927 463 2940 428Q2953 393 2953 350Q2953 307 2940 272Q2927 237 2903 213Q2880 189 2849 175Q2817 162 2781 162Q2744 162 2713 175Q2681 189 2657 213Q2634 237 2621 272Q2608 307 2608 350Q2608 393 2621 428Q2634 463 2657 487Q2681 512 2712 525Q2744 538 2780 538ZM3476 547 3464 307 3746 0H3983L3686 326L3565 450ZM3282 700V0H3495V700ZM3747 700 3529 420 3671 270 3998 700Z","w":3977,"h":700},"title":{"d":"M-17 700 291 0H505L812 700H588L354 104H438L205 700ZM159 571 214 413H546L602 571ZM1091 700 793 0H1027L1274 598H1135L1389 0H1602L1305 700ZM1664 700V0H1983Q2141 0 2224 70Q2307 140 2307 261Q2307 342 2269 400Q2230 458 2160 488Q2089 519 1992 519H1784L1881 429V700ZM2089 700 1917 445H2147L2322 700ZM1881 453 1784 354H1979Q2034 354 2061 329Q2088 304 2088 261Q2088 218 2061 194Q2034 169 1979 169H1784L1881 70ZM2781 715Q2696 715 2624 688Q2552 661 2500 612Q2447 562 2418 496Q2389 429 2389 350Q2389 270 2418 204Q2447 138 2500 89Q2552 39 2624 12Q2696 -15 2781 -15Q2866 -15 2937 12Q3009 39 3061 88Q3114 138 3143 204Q3172 270 3172 350Q3172 429 3143 496Q3114 562 3061 612Q3009 661 2937 688Q2866 715 2781 715ZM2780 538Q2817 538 2848 525Q2880 512 2903 487Q2927 463 2940 428Q2953 393 2953 350Q2953 307 2940 272Q2927 237 2903 213Q2880 189 2849 175Q2817 162 2781 162Q2744 162 2713 175Q2681 189 2657 213Q2634 237 2621 272Q2608 307 2608 350Q2608 393 2621 428Q2634 463 2657 487Q2681 512 2712 525Q2744 538 2780 538ZM3476 547 3464 307 3746 0H3983L3686 326L3565 450ZM3282 700V0H3495V700ZM3747 700 3529 420 3671 270 3998 700ZM4720 715Q4636 715 4566 688Q4495 662 4442 613Q4390 564 4361 497Q4333 431 4333 350Q4333 269 4361 203Q4390 136 4443 87Q4495 38 4566 12Q4637 -15 4720 -15Q4820 -15 4898 20Q4976 55 5027 121L4890 244Q4858 205 4819 184Q4779 162 4731 162Q4691 162 4658 175Q4625 188 4602 213Q4578 238 4565 273Q4552 308 4552 350Q4552 392 4565 427Q4578 462 4602 487Q4625 512 4658 525Q4691 538 4731 538Q4779 538 4819 516Q4858 495 4890 455L5027 579Q4976 644 4898 680Q4820 715 4720 715ZM5473 715Q5388 715 5316 688Q5244 661 5192 612Q5139 562 5110 496Q5081 429 5081 350Q5081 270 5110 204Q5139 138 5192 89Q5244 39 5316 12Q5388 -15 5473 -15Q5558 -15 5629 12Q5701 39 5753 88Q5806 138 5835 204Q5864 270 5864 350Q5864 429 5835 496Q5806 562 5753 612Q5701 661 5629 688Q5558 715 5473 715ZM5472 538Q5509 538 5540 525Q5572 512 5595 487Q5619 463 5632 428Q5645 393 5645 350Q5645 307 5632 272Q5619 237 5595 213Q5572 189 5541 175Q5509 162 5473 162Q5436 162 5405 175Q5373 189 5349 213Q5326 237 5313 272Q5300 307 5300 350Q5300 393 5313 428Q5326 463 5349 487Q5373 512 5404 525Q5436 538 5472 538ZM6334 715Q6249 715 6177 688Q6105 661 6053 612Q6000 562 5971 496Q5942 429 5942 350Q5942 270 5971 204Q6000 138 6053 89Q6105 39 6177 12Q6249 -15 6334 -15Q6419 -15 6490 12Q6562 39 6614 88Q6667 138 6696 204Q6725 270 6725 350Q6725 429 6696 496Q6667 562 6614 612Q6562 661 6490 688Q6419 715 6334 715ZM6333 538Q6370 538 6401 525Q6433 512 6456 487Q6480 463 6493 428Q6506 393 6506 350Q6506 307 6493 272Q6480 237 6456 213Q6433 189 6402 175Q6370 162 6334 162Q6297 162 6266 175Q6234 189 6210 213Q6187 237 6174 272Q6161 307 6161 350Q6161 393 6174 428Q6187 463 6210 487Q6234 512 6265 525Q6297 538 6333 538ZM6835 700V0H7052V530H7377V700ZM7463 700V0H7680V700ZM7821 700V0H7999L8370 446H8286V0H8498V700H8320L7949 254H8033V700ZM8996 715Q8912 715 8841 688Q8770 662 8718 613Q8665 564 8636 497Q8608 431 8608 350Q8608 269 8636 203Q8665 136 8718 87Q8771 38 8843 12Q8914 -15 9001 -15Q9102 -15 9182 19Q9261 53 9314 116L9175 240Q9141 201 9100 182Q9060 162 9012 162Q8970 162 8935 175Q8901 188 8877 213Q8853 238 8840 272Q8827 307 8827 350Q8827 391 8840 426Q8853 461 8877 486Q8901 511 8935 524Q8968 538 9009 538Q9051 538 9091 524Q9131 510 9174 476L9296 626Q9233 669 9153 692Q9073 715 8996 715ZM9296 626 9105 598V333H9296ZM9986 715Q9899 715 9818 694Q9737 674 9686 641L9756 481Q9805 511 9867 530Q9928 548 9987 548Q10025 548 10047 542Q10069 536 10080 525Q10090 515 10090 500Q10090 479 10068 467Q10047 454 10012 446Q9977 438 9936 429Q9894 420 9852 406Q9810 392 9775 369Q9740 347 9719 309Q9698 272 9698 216Q9698 153 9733 100Q9768 48 9839 16Q9910 -15 10016 -15Q10085 -15 10153 0Q10221 15 10274 46L10209 205Q10158 178 10109 165Q10060 152 10014 152Q9976 152 9954 159Q9932 167 9922 179Q9912 191 9912 205Q9912 226 9933 238Q9955 250 9990 258Q10024 265 10066 274Q10109 282 10150 296Q10192 310 10227 333Q10262 355 10283 392Q10304 429 10304 484Q10304 546 10269 599Q10233 651 10163 683Q10092 715 9986 715ZM10577 700V398L10627 528L10311 0H10541L10761 372H10628L10850 0H11060L10746 528L10794 398V700ZM11367 715Q11280 715 11199 694Q11118 674 11067 641L11137 481Q11186 511 11248 530Q11309 548 11368 548Q11406 548 11428 542Q11450 536 11461 525Q11471 515 11471 500Q11471 479 11449 467Q11428 454 11393 446Q11358 438 11317 429Q11275 420 11233 406Q11191 392 11156 369Q11121 347 11100 309Q11079 272 11079 216Q11079 153 11114 100Q11149 48 11220 16Q11291 -15 11397 -15Q11466 -15 11534 0Q11602 15 11655 46L11590 205Q11539 178 11490 165Q11441 152 11395 152Q11357 152 11335 159Q11313 167 11303 179Q11293 191 11293 205Q11293 226 11314 238Q11336 250 11371 258Q11405 265 11447 274Q11490 282 11531 296Q11573 310 11608 333Q11643 355 11664 392Q11685 429 11685 484Q11685 546 11650 599Q11614 651 11544 683Q11473 715 11367 715ZM11930 700V170H11720V0H12357V170H12147V700ZM12439 700V0H12997V166H12652V534H13010V700ZM12637 424V266H12956V424ZM13126 700V0H13304L13589 467H13495L13772 0H13951L13952 700H13754L13752 301H13785L13586 634H13490L13285 301H13324V700Z","w":14016,"h":700},"sub":{"d":"M64 700V0H281V700ZM572 700V170H362V0H999V170H789V700ZM1081 700V0H1298V700ZM1749 700V0H2307V166H1962V534H2320V700ZM1947 424V266H2266V424ZM2436 700V0H2614L2985 446H2901V0H3113V700H2935L2564 254H2648V700ZM3611 715Q3527 715 3456 688Q3385 662 3333 613Q3280 564 3251 497Q3223 431 3223 350Q3223 269 3251 203Q3280 136 3333 87Q3386 38 3458 12Q3529 -15 3616 -15Q3717 -15 3797 19Q3876 53 3929 116L3790 240Q3756 201 3715 182Q3675 162 3627 162Q3585 162 3550 175Q3516 188 3492 213Q3468 238 3455 272Q3442 307 3442 350Q3442 391 3455 426Q3468 461 3492 486Q3516 511 3550 524Q3583 538 3624 538Q3666 538 3706 524Q3746 510 3789 476L3911 626Q3848 669 3768 692Q3688 715 3611 715ZM3911 626 3720 598V333H3911ZM4038 700V0H4255V700ZM4396 700V0H4574L4945 446H4861V0H5073V700H4895L4524 254H4608V700ZM5215 700V0H5773V166H5428V534H5786V700ZM5413 424V266H5732V424ZM5902 700V0H6460V166H6115V534H6473V700ZM6100 424V266H6419V424ZM6589 700V0H6908Q7066 0 7149 70Q7232 140 7232 261Q7232 342 7194 400Q7155 458 7085 488Q7014 519 6917 519H6709L6806 429V700ZM7014 700 6842 445H7072L7247 700ZM6806 453 6709 354H6904Q6959 354 6986 329Q7013 304 7013 261Q7013 218 6986 194Q6959 169 6904 169H6709L6806 70Z","w":7268,"h":700}};
// The bill's 844x273 header art: AVROK mark, company name and ITI ENGINEER.
function buildCompanyHeadingImage(){
  const K = 3;
  const c = document.createElement('canvas');
  c.width = 844 * K; c.height = 273 * K;
  const g = c.getContext('2d');
  g.scale(K, K);
  g.lineJoin = 'round';
  const shade = (y1, y2, stops) => {
    const gr = g.createLinearGradient(0, y1, 0, y2);
    stops.forEach((col, i) => gr.addColorStop(i / (stops.length - 1), col));
    return gr;
  };
  const place = (name, x, y, w, h) => {
    const src = BILL_GLYPHS[name], out = new Path2D();
    out.addPath(new Path2D(src.d), new DOMMatrix([w / src.w, 0, 0, h / src.h, x, y]));
    return out;
  };
  // layers: depth (offset copies), outline, bright rim, gradient face
  const solid = (path, o) => {
    for(let d = o.depth; d >= 1; d--){
      g.save(); g.translate(d * 0.4, d); g.strokeStyle = o.deep; g.fillStyle = o.deep; g.lineWidth = o.line; g.stroke(path); g.fill(path); g.restore();
    }
    g.strokeStyle = o.edge; g.lineWidth = o.line; g.stroke(path);
    g.strokeStyle = o.rim; g.lineWidth = o.rimW; g.stroke(path);
    g.fillStyle = o.face; g.fill(path);
  };

  solid(place('logo', 2, 19, 182, 36), { depth: 3, deep: '#6b5a2e', line: 5, edge: '#b99a55', rim: '#f6ecc9', rimW: 1.8,
    face: shade(19, 55, ['#22e0e6', '#10b4d4', '#0b62a8']) });

  const blue = { depth: 5, deep: '#0a1a4a', line: 7, edge: '#0d2766', rim: '#dff3ff', rimW: 2.2,
    face: shade(152, 198, ['#ffffff', '#d4eeff', '#7cc4f4', '#1f74c9', '#45a6ea', '#a9e0ff']) };
  solid(place('title', 75, 152, 735, 46), blue);
  // swoosh running out of the first A
  const sw = new Path2D('M112 156 C100 174 82 182 58 191 C42 198 32 206 27 215 C44 204 62 199 82 195 C98 191 110 184 117 174 L104 180 C92 184 80 186 68 187 C90 180 104 170 112 156 Z');
  solid(sw, { depth: 3, deep: '#0a1a4a', line: 4, edge: '#0d2766', rim: '#bfe6ff', rimW: 1.2,
    face: shade(154, 214, ['#c9ecff', '#3f9fe4', '#0e4f9e']) });

  const gold = { depth: 4, deep: '#0a1a4a', line: 7, edge: '#10275c', rim: '#f8e7ab', rimW: 1.8,
    face: shade(224, 257, ['#fff6cc', '#f0cd6a', '#b9832a', '#e2b44c', '#fbe9a6']) };
  solid(place('sub', 276, 224, 310, 32), gold);
  [[210, 263], [602, 655]].forEach(([x1, x2]) => {
    const bar = new Path2D(); bar.rect(x1, 237, x2 - x1, 6); solid(bar, gold);
  });
  return c.toDataURL('image/png');
}

function prepareCompanyHeading(){
  const img = document.getElementById('p_companyImg');
  img.src = buildCompanyHeadingImage();
  return img.decode ? img.decode().catch(() => {}) : Promise.resolve();
}

// ---------------- Work done photos + description (added as a page after the bill) ----------------
window.workPhotos = [null, null];

function readWorkPhoto(file){
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const max = 1400;
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.round(img.naturalWidth * k);
      const h = Math.round(img.naturalHeight * k);
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve({ dataUrl: c.toDataURL('image/jpeg', 0.85), w: w, h: h });
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image load failed')); };
    img.src = url;
  });
}

function handleWorkPhoto(i, input){
  const f = input.files && input.files[0];
  if(!f) return;
  readWorkPhoto(f).then(p => {
    window.workPhotos[i-1] = p;
    const pv = document.getElementById('workPreview' + i);
    pv.src = p.dataUrl;
    pv.style.display = 'block';
  }).catch(() => alert('Photo did not load, please try again.'));
}

function clearWorkPhotos(){
  window.workPhotos = [null, null];

  [1, 2].forEach(i => {
    const pv = document.getElementById('workPreview' + i);
    const fi = document.getElementById('workFile' + i);
    if(pv){ pv.removeAttribute('src'); pv.style.display = 'none'; }
    if(fi){ fi.value = ''; }
  });
  const d = document.getElementById('workDesc');
  if(d) d.value = '';
}

// Adds a page after the bill with the work description and work photos.
function appendWorkPhotosPage(pdf, billNo){
  const photos = (window.workPhotos || []).filter(Boolean);
  const desc = (document.getElementById('workDesc').value || '').trim();
  if(!photos.length && !desc) return;

  pdf.addPage('a4', 'p');
  pdf.setFont(undefined, 'bold');
  pdf.setFontSize(16);
  pdf.text('WORK DONE DETAILS', 105, 18, { align: 'center' });
  pdf.setFont(undefined, 'normal');
  pdf.setFontSize(10);
  pdf.text('Bill No. ' + (billNo || ''), 10, 26);

  let y = 34;
  const fit = (p, maxW, maxH) => {
    const k = Math.min(maxW / p.w, maxH / p.h);
    return { w: p.w * k, h: p.h * k };
  };

  if(desc){
    pdf.setFont(undefined, 'bold'); pdf.setFontSize(11);
    pdf.text('Work Done', 10, y);
    pdf.setFont(undefined, 'normal'); pdf.setFontSize(10);
    const lines = pdf.splitTextToSize(desc, 190);
    pdf.text(lines, 10, y + 6);
    y += 6 + lines.length * 5 + 8;
  }

  if(photos.length){
    pdf.setFont(undefined, 'bold'); pdf.setFontSize(11);
    pdf.text('Work Photos', 10, y);
    y += 4;
    photos.forEach((p, i) => {
      const remaining = photos.length - i;
      const avail = (282 - y) / remaining - 8;
      const maxH = Math.max(40, Math.min(115, avail));
      const d = fit(p, 190, maxH);
      pdf.addImage(p.dataUrl, 'JPEG', 10 + (190 - d.w) / 2, y, d.w, d.h, undefined, 'FAST');
      y += d.h + 8;
    });
  }

  pdf.setFont(undefined, 'normal');
  pdf.setFontSize(9);
  pdf.text('AVROK COOLING SYSTEM', 105, 290, { align: 'center' });
}

// A long bill must never be cut (total, stamp and signatures are at the bottom).
// It is shrunk to fit one A4 page; a very long one gets a taller page instead,
// so that the text stays readable.
function billImagePdf(jsPDF, imgData, canvas){
  let w = 190, h = canvas.height * w / canvas.width, pageH = 297;
  if(h > 277){
    const k = 277 / h;
    if(k >= 0.7){ w *= k; h = 277; }
    else pageH = h + 20;
  }
  const pdf = new jsPDF({ orientation: 'p', unit: 'mm', format: pageH === 297 ? 'a4' : [210, pageH], compress: true });
  pdf.addImage(imgData, 'JPEG', (210 - w) / 2, 10, w, h, undefined, 'FAST');
  return pdf;
}

function generateBill(openFile = true, saveOnly = false){
  const problem = paymentError();
  if(problem){ alert(problem); return Promise.reject(new Error(problem)); }
  const usedNo = document.getElementById('sno').value;
  if(usedNo !== window.editingBillNo && (getBillHistory() || []).some(r => r.billNo === usedNo)) generateNextBillNo();
  // Fill invoice template with entered data
  const snoInput = document.getElementById('sno');
  const currentSno = snoInput.value;
  document.getElementById('p_sno').textContent = currentSno;
  // Live current date & time is stamped automatically at the moment of generation
  const nowParts = formatNowParts();
  document.getElementById('p_date').textContent = nowParts.date;
  document.getElementById('p_time').textContent = nowParts.time;
  document.getElementById('p_cust').textContent = document.getElementById('custName').value;
  document.getElementById('p_mobile').textContent = document.getElementById('custMobile').value;
  document.getElementById('p_addr').textContent = document.getElementById('custAddr').value;
  document.getElementById('p_product').textContent = document.getElementById('product').value;
  document.getElementById('p_model').textContent = document.getElementById('model').value;

  const pBody = document.getElementById('p_itemsBody');
  pBody.innerHTML = '';
  let total = 0;
  const itemList = [];
  const byName = tr => tr.querySelector('.itemName').value.trim();
  [...document.querySelectorAll('#itemsBody tr')]
    .sort((a, b) => !byName(a) - !byName(b) || byName(a).localeCompare(byName(b)))
    .forEach((tr, i)=>{
    const name = tr.querySelector('.itemName').value || '-';
    const qty = parseFloat(tr.querySelector('.itemQty').value) || 0;
    const rate = parseFloat(tr.querySelector('.itemRate').value) || 0;
    const amt = qty * rate;
    total += amt;
    itemList.push({ name, qty, rate, amt });
    const row = document.createElement('tr');
    row.innerHTML = `<td style="text-align:center;">${i+1}</td><td>${name}</td><td class="num">${qty}</td><td class="num">${fmtAmountCell('₹'+rate.toFixed(2))}</td><td class="num">${fmtAmountCell('₹'+amt.toFixed(2))}</td>`;
    pBody.appendChild(row);
  });
  // pad empty rows for visual look (min 6 rows)
  const minRows = 6;
  const existing = document.querySelectorAll('#itemsBody tr').length;
  for(let i=existing; i<minRows; i++){
    const row = document.createElement('tr');
    row.innerHTML = `<td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td>`;
    pBody.appendChild(row);
  }
  document.getElementById('p_total').innerHTML = fmtAmountCell('₹' + total.toFixed(2));
  const subtotal = total;
  const discount = getDiscount();
  total = billBalance(subtotal, discount);   // from here on: the amount to be paid
  fillInvoiceDiscount(total, discount);
  const paid = getPaidAmount();
  const previous = (getBillHistory() || []).find(r => String(r.billNo || '') === String(currentSno || ''));
  const payments = nextPayments(previous, paid, document.getElementById('payMode').value, `${nowParts.date}, ${nowParts.time}`);
  fillInvoicePayment(total, paid, payments);
  fillInvoiceRevision(previous ? revisionText({ edited: true, dateTime: `${nowParts.date}, ${nowParts.time}`, firstSavedAt: previous.firstSavedAt || previous.dateTime }) : '');

  // Apply the captured Receiver Signature (if any) into the invoice template
  const recvImg = document.getElementById('p_receiverSign');
  if(window.receiverSignatureDataUrl){
    recvImg.src = window.receiverSignatureDataUrl;
    recvImg.style.display = 'block';
  } else {
    recvImg.removeAttribute('src');
    recvImg.style.display = 'none';
  }

  // Capture and export as PDF
  const el = document.getElementById('invoiceCapture');
  el.style.left = saveOnly ? '-9999px' : '0px';
  el.style.top = '-9999px';

  // Advance the sequence only now that this bill is really being issued
  const snoParts = String(currentSno || '').split('/');
  const issuedYear = snoParts[2];
  const issuedSeq = parseInt(snoParts[3], 10);
  if (issuedYear && !isNaN(issuedSeq)) setLastBillSeq(issuedYear, issuedSeq);

  window.lastGeneratedBillNo = currentSno;
  window.lastGeneratedTotal = total;
  window.lastGeneratedDiscount = discount;
  window.lastGeneratedPaid = paid;
  window.lastGeneratedPayments = payments;
  window.lastGeneratedCustName = document.getElementById('custName').value;
  window.lastGeneratedItems = itemList;

  // Save this bill into local history (works once opened in a real browser/APK;
  // Claude's own preview sandbox blocks storage, so history won't persist there)
  saveBillToHistory({
    billNo: currentSno,
    dateTime: `${nowParts.date}, ${nowParts.time}`,
    savedAt: Date.now(),
    custName: document.getElementById('custName').value,
    custMobile: document.getElementById('custMobile').value,
    address: document.getElementById('custAddr').value,
    product: document.getElementById('product').value,
    model: document.getElementById('model').value,
    items: itemList,
    total: total,
    subtotal: subtotal,
    discount: discount,
    paid: paid,
    payments: payments,
    receiverSignature: window.receiverSignatureDataUrl || null
  });

  if(saveOnly){
    newBillCreate(true); // saved: the form is emptied for the next bill
    return Promise.resolve(currentSno);
  }

  return prepareCompanyHeading().then(() => html2canvas(el, {scale: 2, backgroundColor: '#ffffff'})).then(canvas => {
    el.style.left = '-9999px';
    const imgData = canvas.toDataURL('image/jpeg', 0.8);
    const { jsPDF } = window.jspdf;
    const pdf = billImagePdf(jsPDF, imgData, canvas);
    const filename = buildBillFilename(currentSno, `${nowParts.date}, ${nowParts.time}`, document.getElementById('custName').value);
    appendWorkPhotosPage(pdf, currentSno);
    downloadPDF(pdf, filename, openFile);

    // A new bill moves on to the next number. A bill that was opened from
    // history keeps its own number, so saving it again only updates that bill.
    // Once a payment is saved on an opened bill, the form is cleared so that
    // the received amount cannot be changed.
    if(!(window.editingBillNo && window.editingBillNo === currentSno)) generateNextBillNo();
    else newBillCreate(true);
    return { pdf, filename };
  });
}

// Saves the bill to history without a PDF, then gives a blank form.
function saveBillOnly(){
  if(![...document.querySelectorAll('#itemsBody .itemName')].some(i => i.value.trim())){ alert('Please add at least one service.'); return; }
  generateBill(false, true).then(billNo => alert(`Bill ${billNo} saved ✔`)).catch(() => {});
}

// ---------------- HAMBURGER SIDE MENU ----------------
function openDrawer(){
  refreshDrawerAccount();
  renderDrawerRecents();
  if(window.prStart) window.prStart();
  document.getElementById('drawerOverlay').style.display = 'block';
  document.getElementById('drawerPanel').classList.add('open');
}

let drawerDueOnly = false;
function renderDrawerRecents(){
  const el = document.getElementById('drawerRecentsList');
  if(!el) return;
  const history = getBillHistory();
  if(!Array.isArray(history) || history.length === 0){
    el.innerHTML = '<div class="drawer-recent-empty">No recent bills yet.</div>';
    return;
  }
  el.innerHTML = '';
  const isDue = r => typeof r.paid === 'number' && billBalance(r.total, r.paid) > 0;
  const dueCount = history.filter(isDue).length;
  const tabs = document.createElement('div');
  tabs.style.cssText = 'display:flex; gap:8px; padding:0 8px 8px;';
  [[false, 'Sab Bills'], [true, `Due Bills (${dueCount})`]].forEach(([dueOnly, label]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    const on = drawerDueOnly === dueOnly, color = dueOnly ? '#c62828' : '#1a3e8c';
    b.style.cssText = `flex:1; padding:8px; border-radius:8px; font-size:13px; font-weight:800; cursor:pointer; border:1px solid ${color}; background:${on ? color : '#fff'}; color:${on ? '#fff' : color};`;
    b.onclick = () => { drawerDueOnly = dueOnly; renderDrawerRecents(); };
    tabs.appendChild(b);
  });
  el.appendChild(tabs);
  // Keep each bill's position in the full history: it is what opens the bill.
  let rows = history.map((rec, idx) => ({ rec, idx }));
  rows = drawerDueOnly ? rows.filter(x => isDue(x.rec)) : rows.slice(0, 8);
  if(!rows.length) el.insertAdjacentHTML('beforeend', '<div class="drawer-recent-empty">No due bills ✔</div>');
  rows.forEach(({ rec, idx }) => {
    const row = document.createElement('div');
    row.className = 'drawer-recent-row';
    const fullName = String(rec.custName || 'Customer').trim() || 'Customer';
    const shortName = fullName.length > 24 ? fullName.slice(0,24).trim() + '…' : fullName;
    const words = fullName.split(/\s+/).filter(Boolean);
    const initials = ((words[0] || 'C')[0] + (words.length > 1 ? words[1][0] : (words[0] || 'C')[1] || '')).toUpperCase();
    let time = String(rec.dateTime || '').trim();
    if(time.includes(',')) time = time.split(',').pop().trim();
    if(time.includes('·')) time = time.split('·').pop().trim();
    const amount = '₹' + Number(rec.total || 0).toFixed(2);
    const status = typeof rec.paid !== 'number' ? ''
      : `<div style="font-size:11px; font-weight:700; margin-top:3px;"><span style="color:#1a7a3e;">Received ₹${rec.paid.toFixed(2)}</span> · <span style="color:${isDue(rec) ? '#c62828' : '#1a7a3e'};">Due ₹${billBalance(rec.total, rec.paid).toFixed(2)}</span></div>`;
    const revised = rec.edited ? `<div style="font-size:11px; color:#555; margin-top:3px;">Revised: ${escPay(rec.dateTime)}</div>` : '';
    row.innerHTML = `<div class="drawer-recent-avatar">${initials}</div><div class="drawer-recent-main"><div class="drawer-recent-name">${shortName}</div><div class="drawer-recent-meta">${time || ('Bill ' + (rec.billNo || ''))}</div>${status}${revised}</div><div class="drawer-recent-amount">${amount}</div>`;
    row.onclick = () => {
      closeDrawer();
      setTimeout(() => { if(typeof restoreBillToForm === 'function') restoreBillToForm(idx); }, 280);
    };
    el.appendChild(row);
    addBillMenu(el, row, rec.billNo);
  });
  const seeAll = document.createElement('div');
  seeAll.className = 'drawer-recent-seeall';
  seeAll.textContent = 'See all…';
  seeAll.onclick = () => { closeDrawer(); openBillHistory(); };
  el.appendChild(seeAll);
}
function closeDrawer(){
  document.getElementById('drawerOverlay').style.display = 'none';
  document.getElementById('drawerPanel').classList.remove('open');
}

// ---------------- ACCOUNT MENU ----------------
function getCurrentAccountInfo(){
  const u = window.currentFirebaseUser || null;
  const name = (u && (u.displayName || u.email)) || 'My Account';
  const email = (u && u.email) || '';
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  const initials = parts.length > 1 ? (parts[0][0] + parts[1][0]) : String(parts[0] || 'NA').slice(0,2);
  return {name, email, initials: initials.toUpperCase()};
}
function refreshDrawerAccount(){
  const a = getCurrentAccountInfo();
  ['drawerAccountAvatar','accountSheetAvatar'].forEach(id=>{const e=document.getElementById(id);if(e)e.textContent=a.initials;});
  ['drawerAccountName','accountSheetName'].forEach(id=>{const e=document.getElementById(id);if(e)e.textContent=a.name;});
  ['drawerAccountEmail','accountSheetEmail'].forEach(id=>{const e=document.getElementById(id);if(e)e.textContent=a.email;});
}
function openAccountSheet(){ refreshDrawerAccount(); document.getElementById('accountOverlay').style.display='flex'; }
function closeAccountSheet(){ document.getElementById('accountOverlay').style.display='none'; }
function switchAvrokAccount(){
  // Sign out, then open the login card so another account can be chosen
  // (email + password works in the app; the Google button is also shown there).
  closeAccountSheet();
  const reopen = () => setTimeout(() => {
    if (typeof window.openLoginCard === 'function') window.openLoginCard();
  }, 400);
  try {
    if (typeof window.logoutAccount === 'function') {
      const result = window.logoutAccount();
      if (result && typeof result.then === 'function') {
        result.then(reopen);
      } else {
        reopen();
      }
    } else {
      reopen();
    }
  } catch(e) { reopen(); }
}

function newBillCreate(skipConfirm){
  if(!skipConfirm && !confirm('Create a new bill? All fields currently filled in the form will be cleared (history will remain safe).')) return;
  if(window.avrokAiStop) window.avrokAiStop();
  document.getElementById('custName').value = '';
  document.getElementById('custMobile').value = '';
  document.getElementById('custAddr').value = '';
  document.getElementById('product').value = '';
  document.getElementById('model').value = '';
  clearWorkPhotos();
  rowCount = 0;
  document.getElementById('itemsBody').innerHTML = '';
  addRow();
  calcTotal();
  setPaidField(null);
  document.getElementById('discount').value = '';
  calcTotal();
  window.editingBillNo = null;
  generateNextBillNo();
  updateLiveClock();
  window.receiverSignatureDataUrl = null;
  updateSignatureButtonLabel();
  window.scrollTo({top:0, behavior:'smooth'});
}

// ---------------- RECEIVER SIGNATURE PAD ----------------
// The canvas buffer itself is built landscape-shaped (wide x short) and then
// only visually rotated 90deg with CSS so a customer can sign comfortably
// while the phone stays upright in portrait. Because only the on-screen
// display is rotated (not the underlying pixel data), the saved signature
// image is already correctly oriented — it drops straight into the bill's
// Receiver Signature spot with no further rotation needed.
let sigCanvasBound = false;

function openSignaturePad(){
  const canvas = document.getElementById('sigCanvas');
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = Math.round(vh - 24);   // landscape width  = phone height (minus small margin)
  const h = Math.round(vw - 110);  // landscape height = phone width (leaves room for toolbar/hint)
  canvas.width = w;
  canvas.height = h;
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  canvas.style.transform = 'translate(-50%, -50%) rotate(90deg)';

  const ctx = canvas.getContext('2d');
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#14213d';
  window.sigHasContent = false;

  if(!sigCanvasBound){
    bindSignatureDrawing(canvas);
    sigCanvasBound = true;
  }

  document.getElementById('sigOverlay').style.display = 'block';
}

function bindSignatureDrawing(canvas){
  const ctx = canvas.getContext('2d');
  let drawing = false;
  let last = null;

  function getPoint(e){
    const rect = canvas.getBoundingClientRect();
    const t = (e.touches && e.touches[0]) ? e.touches[0] : e;
    const relX = t.clientX - rect.left;
    const relY = t.clientY - rect.top;
    // Inverse of the 90deg CSS rotation: maps on-screen touch position
    // back into the canvas's own (unrotated) landscape pixel coordinates.
    return { x: relY, y: canvas.height - relX };
  }

  function start(e){
    e.preventDefault();
    drawing = true;
    last = getPoint(e);
  }
  function move(e){
    if(!drawing) return;
    e.preventDefault();
    const p = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last = p;
    window.sigHasContent = true;
  }
  function stop(){ drawing = false; }

  canvas.addEventListener('mousedown', start);
  canvas.addEventListener('mousemove', move);
  window.addEventListener('mouseup', stop);
  canvas.addEventListener('touchstart', start, {passive:false});
  canvas.addEventListener('touchmove', move, {passive:false});
  canvas.addEventListener('touchend', stop);
}

function clearSignature(){
  const canvas = document.getElementById('sigCanvas');
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  window.sigHasContent = false;
}

function closeSignaturePad(){
  document.getElementById('sigOverlay').style.display = 'none';
}

function saveSignature(){
  if(!window.sigHasContent){
    alert('Please sign first, then press Save.');
    return;
  }
  const canvas = document.getElementById('sigCanvas');
  window.receiverSignatureDataUrl = canvas.toDataURL('image/png');
  updateSignatureButtonLabel();
  closeSignaturePad();
}

function updateSignatureButtonLabel(){
  const btn = document.getElementById('signBtnLabel');
  if(!btn) return;
  btn.innerHTML = window.receiverSignatureDataUrl
    ? '<svg class="ui-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="m9 11 3 3L22 4"/></svg> Receiver Signature (Saved) — Tap to redo'
    : '<svg class="ui-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg> Receiver Signature';
}

// ---------------- CUSTOMER RECORD PDF (all bills, one PDF) ----------------
function generateCustomerRecordPDF(){
  const history = getBillHistory();
  if(history === null){
    alert('Storage is not available in this environment (Claude preview sandbox). This feature will only work when the file is opened in a real browser or APK.');
    return;
  }
  if(history.length === 0){
    alert('No bill has been generated yet, so there is nothing to create a record PDF from.');
    return;
  }

  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ orientation: 'l', unit: 'mm', format: 'a4' });
  const pageWidth = 297;
  const pageHeight = 210;
  const marginX = 10;
  const bottomLimit = pageHeight - 15;
  let y = 18;

  const cols = [
    { label: 'Sl.No',           x: marginX,       w: 12 },
    { label: 'Customer Name',   x: marginX + 12,  w: 52 },
    { label: 'Address',         x: marginX + 64,  w: 62 },
    { label: 'Contact Number',  x: marginX + 126, w: 32 },
    { label: 'Date & Time',     x: marginX + 158, w: 48 },
    { label: 'Bill No.',        x: marginX + 206, w: 24 },
    { label: 'Total Amount',    x: marginX + 230, w: 40 }
  ];

  function drawHeader(){
    pdf.setFontSize(15);
    pdf.setFont(undefined, 'bold');
    pdf.text('AVROK COOLING SYSTEM - Customer Record', pageWidth / 2, y, { align: 'center' });
    y += 7;
    pdf.setFontSize(9);
    pdf.setFont(undefined, 'normal');
    pdf.text(`Total Bills: ${history.length}  |  Generated: ${formatNow()}`, pageWidth / 2, y, { align: 'center' });
    y += 8;
    pdf.setFontSize(10);
    pdf.setFont(undefined, 'bold');
    cols.forEach(c => pdf.text(c.label, c.x, y));
    y += 2;
    pdf.setLineWidth(0.3);
    pdf.line(marginX, y, pageWidth - marginX, y);
    y += 6;
    pdf.setFont(undefined, 'normal');
    pdf.setFontSize(9.5);
  }

  drawHeader();

  // history is already stored newest-first (unshift on save), so top of the
  // PDF = most recent customer, bottom = oldest customer, exactly as needed.
  history.forEach((rec, i) => {
    if(y > bottomLimit){
      pdf.addPage();
      y = 18;
      drawHeader();
    }
    pdf.text(String(i + 1), cols[0].x, y);
    pdf.text((rec.custName || '-').toString(), cols[1].x, y, { maxWidth: cols[1].w - 2 });
    pdf.text((rec.address || '-').toString(), cols[2].x, y, { maxWidth: cols[2].w - 2 });
    pdf.text((rec.custMobile || '-').toString(), cols[3].x, y);
    pdf.text((rec.dateTime || '-').toString(), cols[4].x, y);
    pdf.text(String(rec.billNo || '-'), cols[5].x, y);
    pdf.text('Rs. ' + (parseFloat(rec.total) || 0).toFixed(2), cols[6].x, y);
    y += 7;
  });

  const stamp = formatNow().replace(/[/,: ]/g, '-');
  const filename = `AVROK_Customer_Record_${stamp}.pdf`;

  // Download directly with a proper AVROK-style filename. (window.open on a
  // blob URL was unreliable in this webview — it showed a blank black screen
  // and saved the file under a generic "generated.pdf" name instead.)
  downloadPDF(pdf, filename);
}

function openSearchBill(){
  document.getElementById('searchOverlay').style.display = 'flex';
  const input = document.getElementById('billSearchInput');
  input.value = '';
  renderSearchResults();
  setTimeout(()=> input.focus(), 100);
}
function closeSearchBill(){
  document.getElementById('searchOverlay').style.display = 'none';
}

function renderSearchResults(){
  const query = (document.getElementById('billSearchInput').value || '').trim().toLowerCase();
  const history = getBillHistory();
  const listEl = document.getElementById('searchResultsList');
  listEl.innerHTML = '';

  if(history === null){
    listEl.innerHTML = '<p style="text-align:center; color:#e63946; padding:20px;">Storage is not available in this environment (Claude preview sandbox). This feature will only work when the file is opened in a real browser or APK.</p>';
    return;
  }
  if(history.length === 0){
    listEl.innerHTML = '<p style="text-align:center; color:#777; padding:20px;">No bill has been generated yet.</p>';
    return;
  }

  const matches = [];
  history.forEach((rec, idx) => {
    if(!query){ matches.push(idx); return; }
    const haystack = [rec.custName, rec.custMobile, rec.address, rec.billNo]
      .map(v => (v === undefined || v === null) ? '' : String(v).toLowerCase())
      .join(' | ');
    if(haystack.includes(query)) matches.push(idx);
  });

  if(matches.length === 0){
    listEl.innerHTML = '<p style="text-align:center; color:#777; padding:20px;">No bill found. Please check the name, mobile number, address or bill number and try again.</p>';
    return;
  }

  matches.forEach(idx => {
    const rec = history[idx];
    const card = document.createElement('div');
    card.style.cssText = 'border:1px solid #dde3ee; border-radius:8px; padding:10px 12px; margin-bottom:10px; background:#fafcff; cursor:pointer;';
    const itemsSummary = (rec.items || []).map(it => `${it.name} (₹${it.amt.toFixed(2)})`).join(', ');
    card.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:flex-start; font-weight:700; color:#1a3e8c;">
        <span>Bill No. ${rec.billNo}</span>
        <span>₹${rec.total.toFixed(2)}</span>
      </div>
      <div style="font-size:12px; color:#555; margin:4px 0;">${rec.dateTime}</div>
      <div style="font-size:13px; font-weight:600;">${rec.custName || 'Customer'} ${rec.custMobile ? '('+rec.custMobile+')' : ''}</div>
      <div style="font-size:12px; color:#777; margin:2px 0;">${rec.address || ''}</div>
      <div style="font-size:12px; color:#777; margin:4px 0;">${itemsSummary}</div>
      <div style="font-size:11px; color:#1a7a3e; margin-top:6px;"><svg class="ui-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 11V6a2 2 0 0 0-4 0"/><path d="M14 10V4a2 2 0 0 0-4 0v2"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/></svg> Tap to open PDF</div>
    `;
    card.addEventListener('click', () => { redownloadBill(idx); });
    listEl.appendChild(card);
  });
}

// ---------------- BILL HISTORY (localStorage + Firebase cloud) ----------------
const BILL_HISTORY_KEY = 'avrok_bill_history';

function getBillHistoryStorageKey(){
  const user = window.currentFirebaseUser;
  return user && user.uid ? ('avrok_bill_history_' + user.uid) : BILL_HISTORY_KEY;
}

function saveBillToHistory(record){
  try {
    const key = getBillHistoryStorageKey();
    const existing = JSON.parse(localStorage.getItem(key) || '[]');
    // One entry per bill number: saving a bill that already exists (opened from
    // history and saved again) replaces it, keeping the same bill number. The
    // time shown becomes the time of this latest save.
    const sameNo = r => String(r.billNo || '') === String(record.billNo || '');
    const previous = existing.find(sameNo);
    if(previous){
      record.firstSavedAt = previous.firstSavedAt || previous.dateTime;
      record.edited = true;
      record.editCount = (previous.editCount || 0) + 1;
    }
    const filtered = existing.filter(r => !sameNo(r));
    filtered.unshift(record); // newest first
    localStorage.setItem(key, JSON.stringify(filtered));
    if(typeof renderDrawerRecents === 'function') renderDrawerRecents();
    if(window.syncDueMirror) window.syncDueMirror();
    if(window.saveBillToFirebase){
      window.saveBillToFirebase(record).catch(err =>
        console.warn('Firebase bill history save failed; local copy is still safe:', err)
      );
    }
  } catch(e){
    console.warn('Bill history storage not available in this environment:', e);
  }
}

// Time a bill was last saved, as a number (newest = biggest).
function billRecordTime(rec){
  if(rec && rec.savedAt) return Number(rec.savedAt) || 0;
  const m = String((rec && rec.dateTime) || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4}),?\s*(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?/i);
  if(!m) return 0;
  let h = +m[4];
  const ap = (m[7] || '').toUpperCase();
  if(ap === 'PM' && h < 12) h += 12;
  if(ap === 'AM' && h === 12) h = 0;
  return new Date(+m[3], +m[2] - 1, +m[1], h, +m[5], +(m[6] || 0)).getTime();
}

// If the same bill number appears more than once (duplicates created by older
// versions when an opened bill was saved again), keep only its latest save.
function dedupeBillsByNo(list){
  if(!Array.isArray(list)) return list;
  const best = new Map();
  list.forEach(r => {
    const k = String((r && r.billNo) || '');
    if(!k) return;
    const cur = best.get(k);
    if(!cur || billRecordTime(r) > billRecordTime(cur)) best.set(k, r);
  });
  return list.filter(r => {
    const k = String((r && r.billNo) || '');
    return !k || best.get(k) === r;
  });
}

// Deleted bills are remembered, so an older copy cannot bring them back.
const deletedBillKey = rec => encodeURIComponent(String((rec && rec.billNo) || '')).replace(/\./g, '%2E');
function rememberDeletedBills(records, forget){
  try{
    const key = getBillHistoryStorageKey() + '_deleted';
    const map = JSON.parse(localStorage.getItem(key) || '{}');
    records.forEach(r => { if(!r || !r.billNo) return; if(forget) delete map[deletedBillKey(r)]; else map[deletedBillKey(r)] = Date.now(); });
    localStorage.setItem(key, JSON.stringify(map));
  }catch(e){}
}

function getBillHistory(){
  try {
    return dedupeBillsByNo(JSON.parse(localStorage.getItem(getBillHistoryStorageKey()) || '[]'));
  } catch(e){
    return null; // storage blocked (e.g. Claude preview sandbox)
  }
}

// When cloud history arrives after Google login, refresh the open history UI.
window.addEventListener('avrokFirebaseBillHistoryReady', () => {
  generateNextBillNo();
  const overlay = document.getElementById('historyOverlay');
  if(overlay && overlay.style.display !== 'none') renderBillHistory();
  if(document.getElementById('dueOverlay').style.display !== 'none') renderDueBills();
  if(typeof renderDrawerRecents === 'function') renderDrawerRecents();
});

let historySelectionMode = false;
let historySelectedSet = new Set();
let historyLongPressTimer = null;
let historySuppressClick = false;

function openBillHistory(){
  historySelectionMode = false;
  historySelectedSet.clear();
  renderBillHistory();
  document.getElementById('historyOverlay').style.display = 'flex';
}

function renderBillHistory(){
  const history = getBillHistory();
  const listEl = document.getElementById('historyList');
  const toolbar = document.getElementById('historySelectToolbar');
  listEl.innerHTML = '';

  if (history === null){
    toolbar.style.display = 'none';
    listEl.innerHTML = '<p style="text-align:center; color:#e63946; padding:20px;">Storage is not available in this environment (Claude preview sandbox). This feature will only work when the file is opened in a real browser or APK.</p>';
    return;
  }
  if (history.length === 0){
    toolbar.style.display = 'none';
    listEl.innerHTML = '<p style="text-align:center; color:#777; padding:20px;">No bill has been generated yet.</p>';
    return;
  }

  toolbar.style.display = historySelectionMode ? 'flex' : 'none';
  document.getElementById('historySelectAllCheckbox').checked = historySelectedSet.size === history.length;
  document.getElementById('historyDeleteSelectedBtn').innerHTML = `<svg class="pro-icon history-trash-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 15H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg> Delete Selected (${historySelectedSet.size})`;

  history.forEach((rec, idx) => {
    const card = document.createElement('div');
    const isSelected = historySelectedSet.has(idx);
    card.style.cssText = `border:1px solid ${isSelected ? '#1a3e8c' : '#dde3ee'}; border-radius:8px; padding:10px 12px; margin-bottom:10px; background:${isSelected ? '#e8edfb' : '#fafcff'}; display:flex; gap:10px; align-items:flex-start; cursor:pointer;`;
    const pending = typeof rec.paid === 'number' && billBalance(rec.total, rec.paid) > 0;
    if(pending && !isSelected){
      card.style.background = '#ffe3e3';
      card.style.border = '2px solid #e63946';
    }
    const itemsSummary = (rec.items || []).map(it => `${it.name} (₹${it.amt.toFixed(2)})`).join(', ');

    card.innerHTML = `
      ${historySelectionMode ? `<input type="checkbox" ${isSelected ? 'checked' : ''} style="margin-top:4px; width:20px; height:20px; flex-shrink:0; pointer-events:none;">` : ''}
      <div style="flex:1;">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; font-weight:700; color:#1a3e8c;">
          <span>Bill No. ${rec.billNo}</span>
          <span style="display:flex; align-items:center; gap:8px;">
            <span>₹${rec.total.toFixed(2)}</span>
            ${!historySelectionMode ? `<button data-role="delete" style="background:#e63946; color:#fff; border:none; border-radius:6px; width:26px; height:26px; font-size:13px; cursor:pointer; flex-shrink:0; display:flex; align-items:center; justify-content:center;"><svg class="pro-icon history-trash-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 15H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg></button>` : ''}
          </span>
        </div>
        <div style="font-size:12px; color:#555; margin:4px 0;">${escPay(revisionText(rec) || rec.dateTime)}</div>
        <div style="font-size:13px; font-weight:600;">${rec.custName || 'Customer'} ${rec.custMobile ? '('+rec.custMobile+')' : ''}</div>
        ${typeof rec.paid === 'number' ? `<div style="font-size:12px; font-weight:700; margin-top:2px;"><span style="color:#1a7a3e;">Received ₹${rec.paid.toFixed(2)}</span> · <span style="color:#c62828;">Due ₹${billBalance(rec.total, rec.paid).toFixed(2)}</span> ${pending ? '<span style="background:#e63946; color:#fff; border-radius:5px; padding:1px 7px; font-size:11px;">DUE</span>' : '<span style="background:#1a7a3e; color:#fff; border-radius:5px; padding:1px 7px; font-size:11px;">✔ PAID</span>'}</div>${paymentLines(rec.total, paymentsOf(rec)).map(t => `<div style="font-size:11px; color:#555;">${t}</div>`).join('')}` : ''}
        <div style="font-size:12px; color:#777; margin:4px 0;">${itemsSummary}</div>
        <div style="font-size:11px; color:${historySelectionMode ? '#1a3e8c' : '#1a7a3e'}; margin-top:6px;">${historySelectionMode ? '<svg class="ui-ic" viewBox="0 0 24 24" aria-hidden="true"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg> Tap to select' : '<svg class="ui-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 11V6a2 2 0 0 0-4 0"/><path d="M14 10V4a2 2 0 0 0-4 0v2"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/></svg> Tap for payment / PDF · Press and hold to delete'}</div>
      </div>
    `;

    const delBtn = card.querySelector('[data-role="delete"]');
    if(delBtn){
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        deleteHistoryRecord(idx);
      });
    }

    // Long-press (hold) detection — works for both touch and mouse
    const startPress = () => {
      historyLongPressTimer = setTimeout(() => {
        historyLongPressTimer = null;
        historySuppressClick = true;
        historySelectionMode = true;
        historySelectedSet.add(idx);
        renderBillHistory();
      }, 500);
    };
    const cancelPress = () => {
      if(historyLongPressTimer){ clearTimeout(historyLongPressTimer); historyLongPressTimer = null; }
    };
    card.addEventListener('touchstart', startPress, {passive:true});
    card.addEventListener('touchend', cancelPress);
    card.addEventListener('touchmove', cancelPress);
    card.addEventListener('mousedown', startPress);
    card.addEventListener('mouseup', cancelPress);
    card.addEventListener('mouseleave', cancelPress);

    card.addEventListener('click', () => {
      if(historySuppressClick){ historySuppressClick = false; return; }
      if(historySelectionMode){
        if(historySelectedSet.has(idx)) historySelectedSet.delete(idx);
        else historySelectedSet.add(idx);
        renderBillHistory();
      } else {
        restoreBillToForm(idx);
      }
    });

    listEl.appendChild(card);
  });
}

function toggleSelectAllHistory(){
  const history = getBillHistory() || [];
  const checkbox = document.getElementById('historySelectAllCheckbox');
  if(checkbox.checked){
    historySelectedSet = new Set(history.map((_, i) => i));
  } else {
    historySelectedSet.clear();
  }
  renderBillHistory();
}

function deleteSelectedHistory(){
  if(historySelectedSet.size === 0){
    alert('Please select at least one bill first.');
    return;
  }
  if(!confirm(`Delete ${historySelectedSet.size} bill(s)? This cannot be undone.`)) return;
  let history = getBillHistory() || [];
  const deletedRecords = history.filter((_, idx) => historySelectedSet.has(idx));
  history = history.filter((_, idx) => !historySelectedSet.has(idx));
  rememberDeletedBills(deletedRecords);
  try { localStorage.setItem(getBillHistoryStorageKey(), JSON.stringify(history)); } catch(e){}
  deletedRecords.forEach(rec => {
    if(window.deleteBillFromFirebase) window.deleteBillFromFirebase(rec).catch(err => console.warn('Firebase delete failed:', err));
  });
  historySelectionMode = false;
  historySelectedSet.clear();
  renderBillHistory();
}

function cancelHistorySelection(){
  historySelectionMode = false;
  historySelectedSet.clear();
  renderBillHistory();
}

function closeBillHistory(){
  document.getElementById('historyOverlay').style.display = 'none';
}

function clearBillHistory(){
  if(confirm('Are you sure you want to delete the entire bill history? This cannot be undone.')){
    const all = getBillHistory() || [];
    rememberDeletedBills(all);
    try { localStorage.removeItem(getBillHistoryStorageKey()); } catch(e){}
    if(window.clearBillHistoryFromFirebase) window.clearBillHistoryFromFirebase(all).catch(err => console.warn('Firebase history clear failed:', err));
    openBillHistory();
  }
}

function deleteHistoryRecord(idx){
  const history = getBillHistory();
  if(!history || !history[idx]) return;
  if(confirm(`Delete Bill No. ${history[idx].billNo} from history?`)){
    const deletedRecord = history[idx];
    history.splice(idx, 1);
    rememberDeletedBills([deletedRecord]);
    try { localStorage.setItem(getBillHistoryStorageKey(), JSON.stringify(history)); } catch(e){}
    if(window.deleteBillFromFirebase) window.deleteBillFromFirebase(deletedRecord).catch(err => console.warn('Firebase delete failed:', err));
    openBillHistory();
  }
}

// ---------------- PERMANENT FILE BACKUP (survives app/browser data clearing) ----------------
// Browser storage (localStorage) can get wiped when an app's data is cleared,
// when a WebView session ends, or when Chrome's site data is reset. A real
// downloaded file in the phone's Downloads folder does NOT get touched by any
// of that, so this is the reliable way to keep bills safe long-term.

function backupHistoryToFile(silent){
  const history = getBillHistory();
  if(history === null){
    if(!silent) alert('Storage is not available in this environment, so there is no data to back up.');
    return;
  }
  if(history.length === 0){
    if(!silent) alert('No bill has been generated yet, so there is nothing to back up.');
    return;
  }
  const stamp = formatNow().replace(/[/,: ]/g, '-');
  downloadTextFile(JSON.stringify(history, null, 2), `AVROK_Bill_History_Backup_${stamp}.json`, 'application/json');
  if(!silent){
    alert('The backup file has been saved in the Downloads folder of your phone. Please keep it safe - you can restore your old history from this file.');
  }
}

function triggerRestoreFile(){
  document.getElementById('restoreFileInput').click();
}

function restoreHistoryFromFile(event){
  const file = event.target.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = function(e){
    try {
      const imported = JSON.parse(e.target.result);
      if(!Array.isArray(imported)) throw new Error('Invalid file');
      const existing = getBillHistory() || [];
      // Loading a backup brings its bills back on purpose.
      rememberDeletedBills(imported.filter(Boolean), true);
      if(window.undeleteBillsInFirebase) window.undeleteBillsInFirebase(imported.filter(Boolean)).catch(err => console.warn('Firebase undelete failed:', err));
      // Merge: one entry per bill number, the most recently saved copy wins
      const merged = dedupeBillsByNo([...existing, ...imported.filter(Boolean)]);
      // newest first
      merged.sort((a,b) => billRecordTime(b) - billRecordTime(a));
      try { localStorage.setItem(getBillHistoryStorageKey(), JSON.stringify(merged)); } catch(e2){}
      merged.forEach(rec => {
        if(window.saveBillToFirebase) window.saveBillToFirebase(rec).catch(err => console.warn('Firebase restore-sync failed:', err));
      });
      alert(`${imported.length} bills were loaded from the backup file. There are now ${merged.length} bills in total.`);
      openBillHistory();
    } catch(err){
      alert('This file is not in the correct format. Please select the backup file that was previously saved from this app.');
    }
  };
  reader.readAsText(file);
  event.target.value = '';
}

// Refills the bill form from a saved bill (customer, address, product, model,
// all items with quantity/rate, and the receiver signature) so it can be
// continued or edited. Used when a bill is tapped in the history list.
function restoreBillToForm(idx){
  const history = getBillHistory();
  if(!history || !history[idx]) return;
  const rec = history[idx];

  // A saved bill is never edited again: it only takes the payment still due.
  closeBillHistory();
  if(billBalance(rec.total, rec.paid) > 0) openDueBills(rec.billNo);
  else if(confirm(`Bill ${rec.billNo} has nothing due. Download the PDF again? (To change it, use ⋮ > Edit in the menu.)`)) redownloadBill(idx);
}

function redownloadBill(idx){
  const history = getBillHistory();
  if(!history || !history[idx]) return;
  const rec = history[idx];
  savedBillPdf(rec).then(({ pdf, filename }) => downloadPDF(pdf, filename));
}

function savedBillPdf(rec){
  document.getElementById('p_sno').textContent = rec.billNo;
  const [d, t] = rec.dateTime.split(', ');
  document.getElementById('p_date').textContent = d;
  document.getElementById('p_time').textContent = t;
  document.getElementById('p_cust').textContent = rec.custName;
  document.getElementById('p_mobile').textContent = rec.custMobile || '';
  document.getElementById('p_addr').textContent = rec.address;
  document.getElementById('p_product').textContent = rec.product;
  document.getElementById('p_model').textContent = rec.model;

  const pBody = document.getElementById('p_itemsBody');
  pBody.innerHTML = '';
  (rec.items || []).forEach((it, i) => {
    const row = document.createElement('tr');
    row.innerHTML = `<td style="text-align:center;">${i+1}</td><td>${it.name}</td><td class="num">${it.qty}</td><td class="num">${fmtAmountCell('₹'+it.rate.toFixed(2))}</td><td class="num">${fmtAmountCell('₹'+it.amt.toFixed(2))}</td>`;
    pBody.appendChild(row);
  });
  const minRows = 6;
  for(let i=(rec.items||[]).length; i<minRows; i++){
    const row = document.createElement('tr');
    row.innerHTML = `<td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td>`;
    pBody.appendChild(row);
  }
  document.getElementById('p_total').innerHTML = fmtAmountCell('₹' + (rec.total + (rec.discount || 0)).toFixed(2));
  fillInvoiceDiscount(rec.total, rec.discount || 0);
  fillInvoicePayment(rec.total, rec.paid, paymentsOf(rec));
  fillInvoiceRevision(revisionText(rec));

  const recvImg = document.getElementById('p_receiverSign');
  if(rec.receiverSignature){
    recvImg.src = rec.receiverSignature;
    recvImg.style.display = 'block';
  } else {
    recvImg.removeAttribute('src');
    recvImg.style.display = 'none';
  }

  const el = document.getElementById('invoiceCapture');
  el.style.left = '0px';
  el.style.top = '-9999px';

  return prepareCompanyHeading().then(() => html2canvas(el, {scale: 2, backgroundColor: '#ffffff'})).then(canvas => {
    el.style.left = '-9999px';
    const imgData = canvas.toDataURL('image/jpeg', 0.8);
    const { jsPDF } = window.jspdf;
    const pdf = billImagePdf(jsPDF, imgData, canvas);
    return { pdf, filename: buildBillFilename(rec.billNo, rec.dateTime, rec.custName) };
  });
}

// ---------------- THREE-DOT ACTIONS ON A RECENT BILL ----------------
const savedBill = billNo => (getBillHistory() || []).find(r => r.billNo === billNo);

function editSavedBill(billNo){
  const rec = savedBill(billNo);
  if(!rec) return;
  if(!confirm(`Edit bill ${rec.billNo}? Anything now in the bill form will be replaced.`)) return;
  newBillCreate(true);
  window.editingBillNo = rec.billNo;
  document.getElementById('sno').value = rec.billNo;
  [['custName', rec.custName], ['custMobile', rec.custMobile], ['custAddr', rec.address], ['product', rec.product], ['model', rec.model], ['discount', rec.discount || '']]
    .forEach(([id, value]) => { document.getElementById(id).value = value || ''; });
  (rec.items || []).forEach((it, i) => {
    if(i) addRow();
    const tr = document.getElementById('itemsBody').lastElementChild;
    tr.querySelector('.itemName').value = it.name;
    tr.querySelector('.itemQty').value = it.qty;
    tr.querySelector('.itemRate').value = it.rate;
  });
  setPaidField(rec.paid, paymentsOf(rec));
  calcTotal();
  window.receiverSignatureDataUrl = rec.receiverSignature || null;
  updateSignatureButtonLabel();
  setDocMode('bill');
}

function whatsAppSavedBill(billNo){
  const rec = savedBill(billNo);
  if(!rec) return;
  window.lastGeneratedBillNo = rec.billNo;
  window.lastGeneratedCustName = rec.custName;
  window.lastGeneratedItems = rec.items || [];
  window.lastGeneratedTotal = rec.total;
  window.lastGeneratedDiscount = rec.discount || 0;
  window.lastGeneratedPaid = typeof rec.paid === 'number' ? rec.paid : null;
  window.lastGeneratedPayments = paymentsOf(rec);
  const mobile = String(rec.custMobile || '').replace(/\D/g, '').slice(-10);
  // opened during the tap, so that it is not blocked as a popup
  const waWindow = window.open('', '_blank');
  const ready = savedBillPdf(rec).then(out => { downloadPDF(out.pdf, out.filename, false); return out; });
  deliverBillOnWhatsApp(mobile.length === 10 ? mobile : '', waWindow, ready);
}

// Adds the three dots to a recent bill row; tapping them shows the choices under the row.
function addBillMenu(list, row, billNo){
  const dots = document.createElement('button');
  dots.type = 'button';
  dots.textContent = '⋮';
  dots.setAttribute('aria-label', 'Bill options');
  dots.style.cssText = 'flex:0 0 auto; background:none; border:0; font-size:22px; font-weight:800; color:#444; padding:6px 4px 6px 10px; cursor:pointer;';
  const menu = document.createElement('div');
  menu.className = 'drawer-bill-menu';
  menu.style.cssText = 'display:none; margin:0 8px 8px 52px; border:1px solid #dde3ee; border-radius:10px; overflow:hidden; background:#fff; box-shadow:0 4px 12px rgba(0,0,0,.12);';
  [['📄 PDF View', () => { closeDrawer(); const rec = savedBill(billNo); if(rec) savedBillPdf(rec).then(({ pdf, filename }) => downloadPDF(pdf, filename)); }],
   ['✏️ Edit', () => { closeDrawer(); editSavedBill(billNo); }],
   ['🟢 Share on WhatsApp', () => { closeDrawer(); whatsAppSavedBill(billNo); }]
  ].forEach(([text, action]) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.textContent = text;
    item.style.cssText = 'display:block; width:100%; text-align:left; background:#fff; border:0; border-bottom:1px solid #eee; padding:12px 14px; font-size:14px; font-weight:700; color:#222; cursor:pointer;';
    item.onclick = action;
    menu.appendChild(item);
  });
  dots.onclick = e => {
    e.stopPropagation(); // the row itself must not open
    const show = menu.style.display === 'none';
    list.querySelectorAll('.drawer-bill-menu').forEach(m => { m.style.display = 'none'; });
    menu.style.display = show ? 'block' : 'none';
  };
  row.appendChild(dots);
  list.appendChild(menu);
}

// ---------------- WEBVIEW-FRIENDLY DOWNLOAD HELPERS ----------------
// Many simple "HTML to APK" wrapper tools don't implement download handling
// for blob: URLs (which jsPDF's .save() and Blob-based downloads use by
// default). Using a data: URI directly on the <a download> link works more
// reliably across basic WebViews. This is a best-effort fix — some very
// restrictive WebView wrappers may still block ANY programmatic download,
// in which case a proper native/Capacitor rebuild is the only real fix.

// ---------------- IN-APP PDF VIEWER (pdf-viewer.html) ----------------
// Every PDF the app shows opens here; Share and Save are buttons inside it.
let pdfView = null; // { blob, name, url, el }

function openPdfViewer(blob, filename){
  removePdfViewer();
  const url = URL.createObjectURL(blob);
  const el = document.createElement('iframe');
  el.id = 'pdfViewerFrame';
  el.title = 'PDF viewer';
  el.allow = 'web-share; screen-wake-lock; clipboard-write';
  el.style.cssText = 'position:fixed; inset:0; width:100%; height:100%; border:0; z-index:2147483000; background:#0A0F1E;';
  el.src = `/pdf-viewer.html?f=${encodeURIComponent(url)}&t=${encodeURIComponent(filename)}&n=${encodeURIComponent(filename)}`;
  pdfView = { blob, name: filename, url, el };
  if(document.activeElement && document.activeElement.blur) document.activeElement.blur();
  history.pushState({ avrokPdf: 1 }, '');
  document.body.appendChild(el);
}

function removePdfViewer(){
  if(!pdfView) return;
  const v = pdfView; pdfView = null;
  v.el.remove();
  URL.revokeObjectURL(v.url);
}

// Back arrow inside the viewer: step back over its own menus and our entry.
window.avrokClosePdf = function(layers){
  history.go(-((layers || 0) + 1));
  setTimeout(removePdfViewer, 500);
};
// Phone back button. Registered first so the app's own back handling is skipped.
window.addEventListener('popstate', e => {
  if(!pdfView) return;
  e.stopImmediatePropagation();
  removePdfViewer();
});

function viewerToast(text){
  try { pdfView.el.contentWindow.avrokToast(text); } catch(e){}
}

function blobToBase64(blob){
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1]);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

window.avrokSavePdf = async function(){
  if(!pdfView) return;
  const { blob, name, url } = pdfView;
  try {
    if(window.AvrokNative && window.AvrokNative.saveFile){
      window.AvrokNative.saveFile(await blobToBase64(blob), name, 'application/pdf');
      return; // the app shows where it was saved
    }
    if(window.median && window.median.share && window.median.share.downloadFile){
      window.median.share.downloadFile({ url: url, open: false, filename: name });
      return;
    }
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    viewerToast('Saved to Downloads');
  } catch(e){
    console.warn('PDF save failed:', e);
    viewerToast('Could not save the PDF');
  }
};

window.avrokSharePdf = async function(){
  if(!pdfView) return;
  const { blob, name } = pdfView;
  try {
    if(window.AvrokNative && window.AvrokNative.shareFile){
      window.AvrokNative.shareFile(await blobToBase64(blob), name, 'application/pdf');
      return;
    }
    const file = new File([blob], name, { type: 'application/pdf' });
    if(navigator.canShare && navigator.canShare({ files: [file] })){
      await navigator.share({ files: [file] });
      return;
    }
    viewerToast(window.AvrokNative ? 'Update the app to share' : 'Sharing is not supported here. Use Save PDF.');
  } catch(e){
    if(!e || e.name !== 'AbortError') viewerToast('Could not share the PDF');
  }
};

function downloadPDF(pdf, filename, openFile = true){
  // Viewing: show it in the app's own viewer. openFile is false for the
  // WhatsApp flows, which save the file without opening anything.
  if(openFile){
    openPdfViewer(pdf.output('blob'), filename);
    return;
  }
  // Prefer Median's own native download bridge when running inside the
  // Median-wrapped app. Unlike a plain <a download> click (which the
  // webview just treats as a raw data: navigation, with no native
  // "Download complete" handling), median.share.downloadFile() goes
  // through Median's real download system — and passing open:true makes
  // an "Open with" dialog appear automatically the instant the download
  // finishes. When openFile is false (WhatsApp-send flows), the file is
  // still saved to Downloads, just without popping the PDF viewer open,
  // so WhatsApp can come to the foreground uninterrupted.
  try {
    if (window.median && window.median.share && window.median.share.downloadFile){
      const blob = pdf.output('blob');
      const blobUrl = URL.createObjectURL(blob);
      // filename is passed so the saved file keeps its name (customer name + bill/quotation no.)
      window.median.share.downloadFile({ url: blobUrl, open: openFile, filename: filename });
      return;
    }
  } catch(e){
    console.warn('Median native download failed, falling back to data-URI download:', e);
  }
  try {
    const dataUri = pdf.output('datauristring');
    const link = document.createElement('a');
    link.href = dataUri;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch(e){
    console.warn('data-URI download failed, falling back to default save():', e);
    pdf.save(filename);
  }
}

function downloadTextFile(content, filename, mimeType){
  try {
    const dataUri = `data:${mimeType};charset=utf-8,${encodeURIComponent(content)}`;
    const link = document.createElement('a');
    link.href = dataUri;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch(e){
    console.warn('data-URI download failed:', e);
  }
}

function formatNow(){
  const d = new Date();
  const dd = String(d.getDate()).padStart(2,'0');
  const mm = String(d.getMonth()+1).padStart(2,'0');
  const yy = d.getFullYear();
  let h = d.getHours();
  const min = String(d.getMinutes()).padStart(2,'0');
  const sec = String(d.getSeconds()).padStart(2,'0');
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12; if (h === 0) h = 12;
  return `${dd}/${mm}/${yy}, ${h}:${min}:${sec} ${ampm}`;
}

function formatNowParts(){
  const d = new Date();
  const dd = String(d.getDate()).padStart(2,'0');
  const mm = String(d.getMonth()+1).padStart(2,'0');
  const yy = d.getFullYear();
  let h = d.getHours();
  const min = String(d.getMinutes()).padStart(2,'0');
  const sec = String(d.getSeconds()).padStart(2,'0');
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12; if (h === 0) h = 12;
  return {
    date: `${dd}/${mm}/${yy}`,
    time: `${h}:${min}:${sec} ${ampm}`
  };
}

function updateLiveClock(){
  document.getElementById('billDateTime').value = formatNow();
}

// Builds the PDF file name as: AVROK_Bill_<BillNumber>_<DD-MM-YYYY>_<HH-MM-SS-AMPM>.pdf
// Makes a customer name safe for a file name (no / \ : * ? " < > |), e.g. "Ram Kumar" -> "Ram-Kumar"
function pdfSafeName(name){
  return String(name || '')
    .replace(/[\\/:*?"<>|\r\n]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)
    .replace(/ /g, '-');
}
// File name starts with the customer name, then the bill number: Customer-Name_ACS-BILL-2026-0001_<time>.pdf
function buildBillFilename(billNo, dateTimeStr, custName){
  const stamp = (dateTimeStr || formatNow()).replace(/[/,: ]/g, '-');
  const safeNo = String(billNo || 'bill').replace(/[\/\\]/g, '-');
  const who = pdfSafeName(custName) || 'Customer';
  return `${who}_${safeNo}_${stamp}.pdf`;
}

// Bill number: ACS/BILL/<year>/<0001>. The serial carries on into the new year; it does not restart.
// ACS = AVROK COOLING SYSTEM. The last issued number is kept per user and per year,
// and only advances when a bill is actually saved.
const BILL_SEQ_KEY = 'avrok_bill_seq';
const BILL_NO_PREFIX = 'ACS/BILL';
let billSeqMemory = {}; // fallback when browser storage is blocked, keyed by year

function getBillSeqStorageKey(year){
  const user = window.currentFirebaseUser;
  const base = BILL_SEQ_KEY + '_' + year;
  return user && user.uid ? (base + '_' + user.uid) : base;
}
// Highest bill number already used in this year, from the saved history on this device / account.
function maxSeqFromHistory(list, prefix, year){
  let max = 0;
  (list || []).forEach(r => {
    const no = String((r && (r.billNo || r.qNo)) || '');
    if(no.indexOf(prefix + '/' + year + '/') === 0){
      const n = parseInt(no.split('/')[3], 10);
      if(!isNaN(n) && n > max) max = n;
    }
  });
  return max;
}
function getLastBillSeq(year){
  let history = [];
  try { history = getBillHistory() || []; } catch(e){}
  let max = 0;
  // Highest serial of this year or any earlier one.
  for(let y = 2025; y <= Number(year); y++){
    let stored = 0;
    try { stored = parseInt(localStorage.getItem(getBillSeqStorageKey(String(y))) || '0', 10) || 0; } catch(e){}
    max = Math.max(max, stored, billSeqMemory[y] || 0, maxSeqFromHistory(history, BILL_NO_PREFIX, y));
  }
  return max;
}
function setLastBillSeq(year, n){
  billSeqMemory[year] = Math.max(billSeqMemory[year] || 0, n);
  try { localStorage.setItem(getBillSeqStorageKey(year), String(getLastBillSeq(year))); } catch(e){}
  if(window.saveBillSeqToFirebase) window.saveBillSeqToFirebase(year, getLastBillSeq(year));
}
function formatBillNo(year, seq){
  return `${BILL_NO_PREFIX}/${year}/${String(seq).padStart(4, '0')}`;
}
function generateNextBillNo(){
  if(window.editingBillNo) return;
  const year = String(new Date().getFullYear());
  const next = getLastBillSeq(year) + 1;
  document.getElementById('sno').value = formatBillNo(year, next);
}

function toRoman(num){
  const romanMap = [
    [1000,'m'],[900,'cm'],[500,'d'],[400,'cd'],[100,'c'],[90,'xc'],
    [50,'l'],[40,'xl'],[10,'x'],[9,'ix'],[5,'v'],[4,'iv'],[1,'i']
  ];
  let result = '';
  for (const [val, sym] of romanMap){
    while(num >= val){ result += sym; num -= val; }
  }
  return result;
}

function buildBillMessage(){
  const custName = window.lastGeneratedCustName || 'Customer';
  const billNo = window.lastGeneratedBillNo || '';
  const total = (window.lastGeneratedTotal || 0).toFixed(2);
  const items = window.lastGeneratedItems || [];
  const line = '━━━━━━━━━━━━━━━━━━━━';

  // Note: WhatsApp/Android auto-highlights a "₹" glued directly to a number
  // (like ₹3500.00) as a tappable amount. Item amounts keep a space after ₹
  // so they stay plain; the Total is left glued on purpose so it stands out.

  let msg = '';
  msg += `🔧 *AVROK COOLING SYSTEM* 🔧\n`;
  msg += `_(ITI Engineer)_\n`;
  msg += `${line}\n\n`;
  msg += `Dear *${custName}*,\n\n`;
  msg += `Thank you for choosing *AVROK Cooling System*! 🙏\n`;
  msg += `Your service bill is ready. Please find the details below.\n\n`;
  msg += `🧾 *Bill No:* ${billNo}\n`;
  msg += `${line}\n`;
  msg += `*SERVICE DETAILS*\n`;
  items.forEach((it, idx) => {
    msg += `${idx+1}. ${it.name}\n`;
    msg += `     Qty ${it.qty} × ₹ ${it.rate.toFixed(2)} = ₹ ${it.amt.toFixed(2)}\n`;
  });
  msg += `${line}\n`;
  msg += `💰 *TOTAL AMOUNT: ₹${total}*\n`;
  if(window.lastGeneratedDiscount) msg += `🏷️ Discount given: ₹${window.lastGeneratedDiscount.toFixed(2)}\n`;
  if(typeof window.lastGeneratedPaid === 'number'){
    msg += `✅ *Received: ₹${window.lastGeneratedPaid.toFixed(2)}*\n`;
    msg += `⏳ *Balance Due: ₹${billBalance(window.lastGeneratedTotal || 0, window.lastGeneratedPaid).toFixed(2)}*\n`;
    paymentLines(window.lastGeneratedTotal || 0, window.lastGeneratedPayments).forEach(t => { msg += `▪️ ${t}\n`; });
  }
  msg += `${line}\n\n`;
  msg += `📄 Please find your bill PDF attached.\n\n`;
  msg += `For any query, feel free to contact us:\n`;
  msg += `📞 +91-9155944307\n`;
  msg += `📍 Khansa Mandi Shakti Park, Near Rock Ford School, Gurugram (HR) - 122001\n\n`;
  msg += `⭐ _Quality Service | 100% Satisfaction_ ⭐\n`;
  msg += `_Your Satisfaction, Our Responsibility_\n\n`;
  msg += `🙏 *Thank you for your trust!*\n`;
  msg += `— Team AVROK Cooling System`;

  return msg;
}

// Try to share the bill PDF together with the message using the device's
// share sheet (WhatsApp appears in it). Returns true if handled.
async function shareBillFile(file, text){
  try {
    if (!navigator.share || !navigator.canShare || !navigator.canShare({ files: [file] })) return false;
    await navigator.share({ files: [file], text: text, title: 'AVROK Bill' });
    return true;
  } catch(e){
    // User closed the share sheet: nothing more to do.
    if (e && e.name === 'AbortError') return true;
    // Share not allowed here (e.g. the user-tap expired): use the fallback.
    return false;
  }
}

// Sends the bill PDF + message to the customer. Falls back to opening
// WhatsApp with just the text if the browser cannot share files.
function deliverBillOnWhatsApp(mobile, waWindow, billReady){
  return billReady.then(async ({ pdf, filename }) => {
    const message = buildBillMessage();
    const file = new File([pdf.output('blob')], filename, { type: 'application/pdf' });
    if (await shareBillFile(file, message)) {
      if (waWindow) { try { waWindow.close(); } catch(e){} }
      return;
    }
    const waUrl = `https://wa.me/${mobile ? '91' + mobile : ''}?text=${encodeURIComponent(message)}`;
    if (waWindow) { waWindow.location.href = waUrl; }
    else { window.open(waUrl, '_blank'); }
  });
}

function sendWhatsApp(){
  const mobile = document.getElementById('custMobile').value.trim();
  if(!/^\d{10}$/.test(mobile)){
    alert('Please enter a valid 10-digit customer mobile number.');
    return;
  }
  const problem = paymentError();
  if(problem){ alert(problem); return; }
  // Open a tab synchronously so the popup blocker allows the WhatsApp fallback.
  const waWindow = window.open('', '_blank');
  deliverBillOnWhatsApp(mobile, waWindow, generateBill(false));
}

function buildUpiUrl(total, billNo){
  const upiId = '9155944307@ybl';
  const payeeName = 'AVROK COOLING SYSTEM';
  return `upi://pay?pa=${upiId}&pn=${encodeURIComponent(payeeName)}&am=${total.toFixed(2)}&cu=INR&tn=${encodeURIComponent('Bill No '+billNo)}`;
}

// QR button: ONLY generates and shows the QR full-screen for scanning.
// It does NOT touch the bill or WhatsApp — that only happens when the
// shopkeeper manually confirms payment was received (see confirmPaymentAndSend).
function generateUPIQR(typedAmount){
  let total = calcTotal();
  // Nothing billed yet: ask for the amount and make a QR for just that.
  const quick = total <= 0;
  if(quick){
    if(!typedAmount){ askQrAmount(generateUPIQR); return; }
    total = typedAmount;
  }
  // Part payment already received: the QR asks only for the balance.
  const paid = quick ? null : getPaidAmount();
  const due = billBalance(total, paid);
  if(due <= 0){
    alert('This bill is fully paid.');
    return;
  }
  const billNo = document.getElementById('sno').value || '';
  const custName = document.getElementById('custName').value || '';
  const upiUrl = buildUpiUrl(due, billNo);

  // Size the QR to comfortably fit the screen (with room for the white
  // padding around it) instead of a fixed size that can overflow on
  // smaller phones.
  const qrSize = Math.max(180, Math.min(window.innerWidth - 90, 300));

  // Pick a fresh, high-contrast dark color each time a QR is generated, so
  // every bill's QR looks a little different. Colors are curated (not
  // fully random RGB) so the QR always stays dark enough against the
  // white background to scan reliably.
  const qrColorPalette = [
    '#0c1f4a', // navy
    '#7a1a00', // maroon
    '#1b5e20', // dark green
    '#4a148c', // deep purple
    '#b71c1c', // dark red
    '#004d40', // dark teal
    '#3e2723', // dark brown
    '#0d47a1', // deep blue
    '#880e4f', // magenta
    '#33691e', // olive green
    '#37474f', // slate grey
    '#e65100'  // burnt orange
  ];
  const qrColor = qrColorPalette[Math.floor(Math.random() * qrColorPalette.length)];

  const qrDivFull = document.getElementById('qrcodeDivFull');
  qrDivFull.innerHTML = '';
  new QRCode(qrDivFull, {
    text: upiUrl,
    width: qrSize,
    height: qrSize,
    colorDark: qrColor,
    colorLight: '#ffffff',
    // High error-correction (up to ~30% of the code can be obscured and it
    // still scans fine) — this is what lets us safely place a logo badge
    // in the center without breaking the QR.
    correctLevel: QRCode.CorrectLevel.H
  });

  // Center "AVROK" logo badge on top of the QR, for a professional look —
  // colored to match this generation's random QR color.
  const logoSize = Math.round(qrSize * 0.26);
  const logo = document.createElement('div');
  logo.style.cssText = `
    position:absolute; top:50%; left:50%; transform:translate(-50%,-50%);
    width:${logoSize}px; height:${logoSize}px; background:#fff;
    border:3px solid ${qrColor}; border-radius:10px;
    display:flex; align-items:center; justify-content:center;
    box-shadow:0 2px 6px rgba(0,0,0,0.25);
  `;
  logo.innerHTML = `<span style="font-weight:900; font-style:italic; color:${qrColor}; font-size:${Math.round(logoSize*0.24)}px; letter-spacing:0.5px;">AVROK</span>`;
  qrDivFull.appendChild(logo);

  document.getElementById('upiAmountDisplayFull').textContent = due.toFixed(2);
  // A quick QR has no bill behind it, so there is nothing to send after payment.
  const send = document.querySelector('#qrFullscreen [onclick^="confirmPaymentAndSend"]');
  if(send) send.style.display = quick ? 'none' : '';
  document.getElementById('upiCustNameDisplay').textContent = custName ? `Customer: ${custName}` : '';
  document.getElementById('qrFullscreen').style.display = 'flex';

  // Build the matching downloadable "receipt card" version — same random
  // color, same UPI data — rendered into its own off-screen QR container
  // so it doesn't disturb the on-screen dark-theme QR above.
  const qrDivDownload = document.getElementById('qrcodeDivDownload');
  qrDivDownload.innerHTML = '';
  new QRCode(qrDivDownload, {
    text: upiUrl,
    width: 260,
    height: 260,
    colorDark: qrColor,
    colorLight: '#ffffff',
    correctLevel: QRCode.CorrectLevel.H
  });
  const dlLogo = document.createElement('div');
  const dlLogoSize = Math.round(260 * 0.26);
  dlLogo.style.cssText = `
    position:absolute; top:50%; left:50%; transform:translate(-50%,-50%);
    width:${dlLogoSize}px; height:${dlLogoSize}px; background:#fff;
    border:3px solid ${qrColor}; border-radius:10px;
    display:flex; align-items:center; justify-content:center;
    box-shadow:0 2px 6px rgba(0,0,0,0.25);
  `;
  dlLogo.innerHTML = `<span style="font-weight:900; font-style:italic; color:${qrColor}; font-size:${Math.round(dlLogoSize*0.24)}px; letter-spacing:0.5px;">AVROK</span>`;
  qrDivDownload.appendChild(dlLogo);

  document.getElementById('qrDownloadAmount').textContent = '₹ ' + due.toFixed(2);
  document.getElementById('qrDownloadLabel').textContent = paid ? 'Balance Amount is' : 'Total Amount is';
}

// Called when the shopkeeper taps "Payment Received" after confirming the
// UPI payment came in (checked via their own bank/UPI app notification —
// a webpage cannot detect this automatically since the payment happens in
// a separate app with no callback to the browser).
function confirmPaymentAndSend(){
  const mobile = document.getElementById('custMobile').value.trim();
  if(!/^\d{10}$/.test(mobile)){
    alert('Please enter a 10-digit customer mobile number to send on WhatsApp.');
    return;
  }
  const problem = paymentError();
  if(problem){ alert(problem); return; }
  // Open the tab immediately (synchronously) so Chrome doesn't block it as a popup.
  const waWindow = window.open('', '_blank');
  // Capture the QR while it's still visible on screen (downloadQR reads
  // its live DOM element), THEN hide the fullscreen QR overlay. Doing it
  // in this order — instead of closing the overlay first — is what makes
  // the QR image actually contain the QR code instead of coming out
  // blank/empty.
  const billReady = downloadQR(false).then(() => {
    closeQRFullscreen();
    // The QR amount has now been received, so nothing is left to pay.
    if(getPaidAmount() !== null){
      document.getElementById('payMode').value = 'UPI';
      markFullPaid();
    }
    return generateBill(false);
  });
  deliverBillOnWhatsApp(mobile, waWindow, billReady);
}

function closeQRFullscreen(){
  document.getElementById('qrFullscreen').style.display = 'none';
}

function downloadQR(openFile = true){
  const qrDiv = document.getElementById('qrDownloadCard');
  const billNo = document.getElementById('sno').value || 'bill';
  // Captures the styled off-screen "receipt card" (title + orange border +
  // navy-framed QR + amount) built alongside the QR in generateUPIQR(),
  // NOT the plain on-screen QR box — this is what makes the downloaded
  // image look like a proper shareable payment card. Returns a Promise so
  // callers (like confirmPaymentAndSend) can wait for the capture to
  // actually finish BEFORE hiding the on-screen fullscreen QR — capturing
  // after it's hidden produces a blank/failed image.
  return html2canvas(qrDiv, {scale: 2, backgroundColor: '#ffffff'}).then(canvas => {
    const filename = `AVROK_UPI_QR_${String(billNo).replace(/[\/\\]/g, '-')}.png`;
    return new Promise(resolve => {
      canvas.toBlob(blob => {
        try {
          if (blob && window.median && window.median.share && window.median.share.downloadFile){
            const blobUrl = URL.createObjectURL(blob);
            window.median.share.downloadFile({ url: blobUrl, open: openFile });
            resolve();
            return;
          }
        } catch(e){
          console.warn('Median native QR download failed, falling back to data-URI download:', e);
        }
        try {
          const link = document.createElement('a');
          link.download = filename;
          link.href = canvas.toDataURL('image/png');
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        } catch(e){
          console.warn('Fallback QR download also failed:', e);
        }
        resolve();
      }, 'image/png');
    });
  });
}

// ---------------- AI ASSISTANT (Gemini) ----------------
let aiChatHistory = [];
let pendingAiImage = null; // { dataUrl, base64, mimeType }

const AI_KEY_STORE = 'avrok_gemini_api_key';
function getAiKey(){ try { return (localStorage.getItem(AI_KEY_STORE) || '').trim(); } catch(e){ return ''; } }
function setAiKeyStatus(msg, cls){
  const el = document.getElementById('aiKeyStatus');
  if(el){ el.textContent = msg || ''; el.className = 'ai-key-status' + (cls ? ' ' + cls : ''); }
}
function openAiChat(){
  document.getElementById('aiChatOverlay').style.display = 'flex';
  if(aiChatHistory.length === 0){
    addAiMessage('bot', 'Hello! I am the AVROK COOLING SYSTEM AI assistant. Ask any AC or electrical question, or ask me to suggest items and prices for a bill or quotation. You can also send a photo with the camera icon.');
  }
  if(!getAiKey()){
    addAiMessage('bot', 'First paste your Google Gemini API key in Settings at the top right, then I can answer.');
    openAiSettings();
  } else {
    setTimeout(()=> document.getElementById('aiChatInput')?.focus(), 100);
  }
}
function closeAiChat(){
  stopAiSpeech();
  closeAiSettings();
  document.getElementById('aiChatOverlay').style.display = 'none';
}
function openAiSettings(){
  document.getElementById('aiSettings').classList.add('open');
  const inp = document.getElementById('aiKeyInput');
  inp.value = getAiKey();
  inp.type = 'password';
  document.getElementById('aiKeyEye').textContent = 'Show';
  setAiKeyStatus(getAiKey() ? 'API key is saved.' : 'No key saved yet.', getAiKey() ? 'ok' : '');
}
function closeAiSettings(){
  document.getElementById('aiSettings')?.classList.remove('open');
}
function toggleAiKeyVisible(){
  const inp = document.getElementById('aiKeyInput');
  const show = inp.type === 'password';
  inp.type = show ? 'text' : 'password';
  document.getElementById('aiKeyEye').textContent = show ? 'Hide' : 'Show';
}
async function pasteAiKey(){
  try {
    const t = (await navigator.clipboard.readText() || '').trim();
    if(t){ document.getElementById('aiKeyInput').value = t; setAiKeyStatus('Pasted — now tap Save Key.', ''); }
  } catch(e){
    setAiKeyStatus('Clipboard not allowed — long-press the box to paste.', 'bad');
  }
}
function saveAiKey(){
  const v = document.getElementById('aiKeyInput').value.trim();
  if(!v){ setAiKeyStatus('Paste the API key first.', 'bad'); return; }
  if(/\s/.test(v) || v.length < 20){ setAiKeyStatus('The key has a space or is too short — paste the full key again.', 'bad'); return; }
  try { localStorage.setItem(AI_KEY_STORE, v); } catch(e){ setAiKeyStatus('Could not save the key (browser storage is blocked).', 'bad'); return; }
  setAiKeyStatus('API key saved.', 'ok');
  setTimeout(()=>{ closeAiSettings(); document.getElementById('aiChatInput')?.focus(); }, 600);
}
function clearAiKey(){
  try { localStorage.removeItem(AI_KEY_STORE); } catch(e){}
  document.getElementById('aiKeyInput').value = '';
  setAiKeyStatus('Key removed.', '');
}

// Gemini replies mein **bold**, *italic* aur naye lines aate hain — inhe
// safe HTML mein render karo taaki raw ** symbols na dikhein.
function renderAiMarkdown(text){
  const esc = (s) => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  // **bold**, *italic*, `code` — line ke andar ke formatting
  const inline = (s) => {
    s = esc(s);
    s = s.replace(/`([^`\n]+?)`/g, '<code>$1</code>');
    s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*])\*(?!\*)([^*\n]+?)\*(?!\*)/g, '$1<em>$2</em>');
    return s;
  };
  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
  let out = '';
  let inList = false;
  const closeList = () => { if(inList){ out += '</ul>'; inList = false; } };
  for(const raw of lines){
    const line = raw.trim();
    if(!line){ closeList(); out += '<div class="ai-gap"></div>'; continue; }
    if(/^(-{3,}|\*{3,}|_{3,})$/.test(line)){ closeList(); out += '<hr class="ai-hr">'; continue; }
    const h = /^#{1,6}\s+(.*)$/.exec(line);
    if(h){ closeList(); out += '<div class="ai-h">' + inline(h[1]) + '</div>'; continue; }
    const b = /^[*\-\u2022]\s+(.*)$/.exec(line);
    if(b){
      if(!inList){ out += '<ul class="ai-ul">'; inList = true; }
      out += '<li>' + inline(b[1]) + '</li>';
      continue;
    }
    closeList();
    out += '<div>' + inline(line) + '</div>';
  }
  closeList();
  return out;
}

// ---------------- Bot ka jawab bol kar sunana (🔊) ----------------
let aiSpeakingBtn = null;
let aiAudioCtx = null, aiAudioSrc = null, aiSpeakToken = 0;
function resetSpeakBtn(btn){ if(btn){ btn.classList.remove('speaking'); btn.innerHTML = '<svg class="ic" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9v6h4l6 5V4L7 9z" fill="currentColor"/><path d="M16.500 8.500a5 5 0 010 7M19 5.500a9 9 0 010 13"/></svg>'; } }
function stopAiSpeech(){
  aiSpeakToken++;
  try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch(e){}
  try { if(aiAudioSrc){ aiAudioSrc.onended = null; aiAudioSrc.stop(); } } catch(e){}
  aiAudioSrc = null;
  if(aiSpeakingBtn){ resetSpeakBtn(aiSpeakingBtn); aiSpeakingBtn = null; }
}
function cleanTextForSpeech(t){
  return String(t || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s*/gm, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/^(-{3,}|\*{3,}|_{3,})$/gm, ' ')
    .replace(/[⚠️✅❌📷🔊➤▍]/g, ' ')
    .replace(/\s*\n+\s*/g, '. ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
// Android app (WebView) mein phone ki built-in awaaz aksar nahi hoti, isliye
// Gemini ki apni TTS awaaz (aapki hi API key se) se jawab bulwate hain.
async function speakWithGemini(clean, btn, token){
  const apiKey = getAiKey();
  if(!apiKey) throw new Error('Add your Gemini API key in Settings first.');
  const text = clean.length > 1800 ? clean.slice(0, 1800) : clean;
  const models = ['gemini-2.5-flash-preview-tts', 'gemini-2.5-pro-preview-tts'];
  let data = null, lastMsg = 'Could not create audio.';
  for(const m of models){
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ parts: [{ text }] }],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } }
        }
      })
    });
    let j = {};
    try { j = await r.json(); } catch(e){}
    if(token !== aiSpeakToken) return;
    const part = j?.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
    if(r.ok && part){ data = part.inlineData; break; }
    lastMsg = j?.error?.message || lastMsg;
    if(r.status === 401 || r.status === 403 || r.status === 400) break;
  }
  if(!data) throw new Error(lastMsg);
  const bin = atob(data.data);
  const bytes = new Uint8Array(bin.length);
  for(let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const rate = parseInt((/rate=(\d+)/.exec(data.mimeType || '') || [])[1] || '24000', 10);
  const samples = new Int16Array(bytes.buffer, 0, Math.floor(bytes.length / 2));
  const AC = window.AudioContext || window.webkitAudioContext;
  if(!AC) throw new Error('This phone cannot play audio.');
  if(!aiAudioCtx) aiAudioCtx = new AC();
  if(aiAudioCtx.state === 'suspended') await aiAudioCtx.resume();
  const buf = aiAudioCtx.createBuffer(1, samples.length, rate);
  const ch = buf.getChannelData(0);
  for(let i = 0; i < samples.length; i++) ch[i] = samples[i] / 32768;
  if(token !== aiSpeakToken) return;
  const src = aiAudioCtx.createBufferSource();
  src.buffer = buf;
  src.connect(aiAudioCtx.destination);
  src.onended = () => { if(aiSpeakingBtn === btn){ resetSpeakBtn(btn); aiSpeakingBtn = null; } aiAudioSrc = null; };
  aiAudioSrc = src;
  btn.innerHTML = '<svg class="ic" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/></svg> Stop';
  src.start();
}

async function speakAiText(text, btn){
  if(aiSpeakingBtn === btn){ stopAiSpeech(); return; } // dobara dabane par ruk jao
  stopAiSpeech();
  const clean = cleanTextForSpeech(text);
  if(!clean) return;
  const token = aiSpeakToken;
  aiSpeakingBtn = btn;
  btn.classList.add('speaking');

  // 1) Phone ki apni awaaz (agar sach mein maujood ho)
  const synth = window.speechSynthesis;
  if(synth && typeof SpeechSynthesisUtterance !== 'undefined' && (synth.getVoices() || []).length){
    try {
      const u = new SpeechSynthesisUtterance(clean);
      u.lang = 'en-IN';
      const v = synth.getVoices().find(x => /^hi[-_]IN/i.test(x.lang)) || synth.getVoices().find(x => /^en[-_]IN/i.test(x.lang));
      if(v) u.voice = v;
      const done = () => { if(aiSpeakingBtn === btn){ resetSpeakBtn(btn); aiSpeakingBtn = null; } };
      u.onend = done; u.onerror = done;
      btn.innerHTML = '<svg class="ic" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/></svg> Stop';
      synth.speak(u);
      return;
    } catch(e){}
  }

  // 2) Gemini TTS
  btn.innerHTML = '<svg class="ic" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12M6 21h12M7 3c0 6 10 6 10 9s-10 3-10 9M17 3c0 6-10 6-10 9s10 3 10 9"/></svg>';
  try {
    await speakWithGemini(clean, btn, token);
  } catch(e){
    if(token === aiSpeakToken){
      resetSpeakBtn(btn); aiSpeakingBtn = null;
      alert('Could not play audio: ' + (e.message || e));
    }
  }
}
function attachSpeakBtn(div, text){
  div.querySelector('.ai-speak-row')?.remove();
  const row = document.createElement('div');
  row.className = 'ai-speak-row';
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'ai-speak-btn'; btn.innerHTML = '<svg class="ic" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9v6h4l6 5V4L7 9z" fill="currentColor"/><path d="M16.500 8.500a5 5 0 010 7M19 5.500a9 9 0 010 13"/></svg>';
  btn.setAttribute('aria-label', 'Jawab sunein'); btn.title = 'Jawab sunein';
  btn.onclick = () => speakAiText(text, btn);
  row.appendChild(btn);
  div.appendChild(row);
}

function addAiMessage(role, text, id, imageDataUrl){
  const box = document.getElementById('aiChatMessages');
  const div = document.createElement('div');
  div.className = 'ai-msg ' + (role === 'user' ? 'user' : 'bot');
  if(id) div.id = id;
  if(role === 'user'){
    if(imageDataUrl){
      const img = document.createElement('img');
      img.src = imageDataUrl;
      img.style.cssText = 'max-width:180px; max-height:180px; border-radius:8px; display:block; margin-bottom:6px; object-fit:cover;';
      div.appendChild(img);
    }
    if(text){
      const span = document.createElement('span');
      span.textContent = text;
      div.appendChild(span);
    }
  } else {
    div.innerHTML = renderAiMarkdown(text);
    if(!id && !/^Error:/.test(text)) attachSpeakBtn(div, text);
  }
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
  return div;
}

// ---- Gemini ko seedha browser se call karte hain (GitHub Pages par backend nahi hota) ----
const AI_SYSTEM_INSTRUCTION = `
You are AVROK AI Assistant inside the AVROK ACS application.
You have advanced professional knowledge of:
AC SERVICES:
- Split AC
- Window AC
- Inverter AC
- Non-inverter AC
- Compressor
- Condenser
- Evaporator
- Expansion valve
- Capillary
- Refrigerant
- Gas charging
- Gas leakage
- Vacuuming
- Pressure
- Cooling problems
- PCB
- Sensors
- Fan motor
- Capacitor
- Contactor
- Thermostat
- Drain blockage
- Water leakage
- Ice formation
- High/low pressure
- AC installation
- AC servicing
- AC maintenance
- Troubleshooting
ELECTRICAL / ELECTRICIAN:
- Phase
- Neutral
- Earth
- Voltage
- Current
- Resistance
- Power
- Watt
- MCB
- RCCB
- RCBO
- ELCB
- Contactor
- Relay
- Capacitor
- Motor
- Single phase
- Three phase
- Earthing
- Short circuit
- Overload
- House wiring
- AC wiring
- Electrical fault finding
AVROK ACS APP:
- Bill Generator
- Quotation Generator
- Customer information
- Service information
- Billing
- Quotations
- App features and workflows
When the user sends a photo of an AC unit, PCB, wiring, switchboard, or any
electrical/AC component, carefully look at it and:
- Describe what you see relevant to the problem.
- Identify the likely fault or issue.
- Explain, step by step, how to fix it or how to wire it correctly.
- Always prioritize safety, especially for electrical connections.
Answer in the same language as the user.
Always answer in simple English.
Give practical technical explanations. The RESPONSE STYLE instruction at the very end controls how long or short the answer should be, and overrides any general instruction about detail.
Do not invent actual customer, bill, stock,
quotation or app data that has not been provided.
For electrical work, always prioritize safety.
Never instruct the user to work on live electrical wiring.
`;

function planFor(rawMessage, hasImage) {
  // Bill context ke saath aaya ho toh sirf asli sawal nikalo
  let q = String(rawMessage || "");
  const marker = "User question:";
  const idx = q.lastIndexOf(marker);
  if (idx !== -1) q = q.slice(idx + marker.length);
  q = q.trim().toLowerCase();
  const words = q.split(/\s+/).filter(Boolean).length;

  const isChat =
    words <= 5 &&
    /^(hi+|hii+|hia|his|hello|hlo|hey|namaste|namaskar|thanks?|thank you|shukriya|dhanyavad|dhanyawad|ok|okay|theek hai|thik hai|accha|acha|bye)\b/.test(q) ||
    /\b(kaise ho|kese ho|kaisa hai|kya haal|how are you|kaun ho|kon ho|who are you)\b/.test(q);
  const wantsShort =
    /\b(short|chhota|chota|chhoti|choti|sankshep|briefly|brief|ek line|1 line|one line)\b|संक्षेप|छोटा/.test(q);
  const wantsLong =
    /\b(detail|details|detailed|vistar|vistaar|poori jankari|puri jankari|explain|samjha|samjhao|step by step|deep)\b|विस्तार|समझा/.test(q);
  const complexTrigger =
    /\b(kyu|kyun|kyon|why|kaise|kese|kaisey|how|problem|fault|kharab|nahi chal|nhi chal|band ho|error|trip|leak|repair|fix|troubleshoot|wiring|connection|connect|diagram|calculate|calculation|hisab|compare|difference|farq|not working|not cooling|cooling nahi|thanda nahi|garam|awaz|noise|shock|current aa|spark|jal|burn|wire|cable|ampere|amp|amps|load|earthing|kaun si|konsi|kaunsi|tapak|tapakna|tapak raha|chalu nahi|chalu nhi|start nahi|start nhi|on nahi|on nhi|ho raha nahi|nahi ho raha|nhi ho raha|nahi kar raha|nhi kar raha|kaam nahi|kaam nhi|band hai)\b|क्यों|कैसे|समस्या|खराब|वायरिंग/.test(q);

  if (isChat) {
    return {
      mode: "chat", level: "MINIMAL", maxTokens: 400, strong: false,
      hint: "RESPONSE STYLE: This is casual small talk. Reply in 1-2 short friendly lines only."
    };
  }
  if (wantsShort && !hasImage) {
    return {
      mode: "short", level: "MINIMAL", maxTokens: 600, strong: false,
      hint: "RESPONSE STYLE: The user wants a brief answer. Reply in at most 3 short lines, no long introduction."
    };
  }
  if (hasImage || wantsLong || complexTrigger || words > 40) {
    return {
      mode: "complex", level: "LOW", maxTokens: wantsLong ? 4096 : 3072, strong: true,
      hint: "RESPONSE STYLE: This needs a careful, detailed answer. Give a step-by-step explanation: likely causes ordered from most to least likely, what to check or measure, and how to fix it. Prioritize safety for electrical work."
    };
  }
  return {
    mode: "normal", level: "MINIMAL", maxTokens: 1024, strong: false,
    hint: "RESPONSE STYLE: Give a clear, practical answer in about 5-8 short lines. Use short bullet points only if they help. No long introduction, and no safety lecture unless there is real electrical risk. If more depth could help, end with one short line offering more detail."
  };
}

// Jawab real-time stream hota hai; chunks aate hi screen par dikhte hain.
async function streamAiReply(payload, loadingId){
  const apiKey = getAiKey();
  if(!apiKey){
    openAiSettings();
    throw new Error('Gemini API key is not set. Paste it in Settings.');
  }
  const { message, messages = [], model = 'gemini-3.5-flash', image } = payload;

  const contents = messages.slice(-30).map(item => ({
    role: item.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: String(item.content || item.text || '') }]
  }));
  const parts = [];
  if(message) parts.push({ text: message });
  if(image && image.data) parts.push({ inlineData: { mimeType: image.mimeType || 'image/jpeg', data: image.data } });
  if(!parts.length) parts.push({ text: '' });
  contents.push({ role: 'user', parts });

  const cleanModel = String(model).replace(/^models\//, '').trim();
  const FAST = 'gemini-3.1-flash-lite';
  const hasImage = !!(image && image.data);
  const plan = planFor(message, hasImage);
  const modelsToTry = (plan.strong
    ? [cleanModel, FAST, 'gemini-3.8-flash']
    : [FAST, cleanModel, 'gemini-3.8-flash']
  ).filter((m, i, arr) => arr.indexOf(m) === i);
  const FIRST_TOKEN_TIMEOUT_MS = hasImage ? 25000 : 12000;
  const levelFor = (m) => (/3\.[78]/.test(m) ? 'LOW' : plan.level);
  const buildBody = (level) => JSON.stringify({
    systemInstruction: { parts: [{ text: AI_SYSTEM_INSTRUCTION + '\n\n' + plan.hint }] },
    contents,
    generationConfig: {
      maxOutputTokens: plan.maxTokens,
      ...(level ? { thinkingConfig: { thinkingLevel: level } } : {})
    }
  });

  const attempt = async (m, level) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), FIRST_TOKEN_TIMEOUT_MS);
    try {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:streamGenerateContent?alt=sse`,
        { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey }, body: buildBody(level), signal: ctrl.signal }
      );
      if(!r.ok){
        clearTimeout(timer);
        let errData = {};
        try { errData = await r.json(); } catch(e){}
        return { ok: false, status: r.status, message: errData?.error?.message || 'Gemini API error' };
      }
      const reader = r.body.getReader();
      const first = await reader.read();
      clearTimeout(timer);
      return { ok: true, reader, first };
    } catch(err){
      clearTimeout(timer);
      return { ok: false, status: 504, message: err && err.name === 'AbortError' ? 'The model did not respond in time.' : 'Could not connect to Gemini. Check your internet.' };
    }
  };

  let chosen = null;
  let lastErr = { status: 500, message: 'Gemini API error' };
  for(const m of modelsToTry){
    let a = await attempt(m, levelFor(m));
    if(!a.ok && a.status === 400 && /think/i.test(a.message || '')){
      a = await attempt(m, 'LOW');
      if(!a.ok && a.status === 400 && /think/i.test(a.message || '')) a = await attempt(m, null);
    }
    if(a.ok){ chosen = a; break; }
    lastErr = { status: a.status, message: a.message };
    if(a.status === 401 || a.status === 403 || (a.status === 400 && /api key/i.test(a.message || ''))) break;
  }
  if(!chosen){
    if(lastErr.status === 400 || lastErr.status === 401 || lastErr.status === 403){
      throw new Error('API key is wrong or disabled: ' + lastErr.message + ' (enter a correct key in Settings)');
    }
    throw new Error(lastErr.message);
  }

  document.getElementById(loadingId)?.remove();
  const box = document.getElementById('aiChatMessages');
  const div = document.createElement('div');
  div.className = 'ai-msg bot';
  box.appendChild(div);

  const decoder = new TextDecoder();
  let buffer = '', full = '', lastInfo = '';
  const render = (cursor) => {
    div.innerHTML = renderAiMarkdown(full) + (cursor ? '<span class="ai-typing-cursor">▍</span>' : '');
    box.scrollTop = box.scrollHeight;
  };
  const handleEvent = (evt) => {
    const payloadStr = evt.split('\n').filter(l => l.startsWith('data:')).map(l => l.replace(/^data:\s?/, '')).join('\n').trim();
    if(!payloadStr || payloadStr === '[DONE]') return;
    try {
      const json = JSON.parse(payloadStr);
      const cand = json?.candidates?.[0];
      const piece = cand?.content?.parts?.filter(p => !p.thought).map(p => p.text || '').join('') || '';
      if(piece){ full += piece; render(true); }
      if(cand?.finishReason && cand.finishReason !== 'STOP') lastInfo = 'finishReason: ' + cand.finishReason;
      if(json?.promptFeedback?.blockReason) lastInfo = 'blocked: ' + json.promptFeedback.blockReason;
    } catch(e){}
  };
  const processValue = (value) => {
    buffer += decoder.decode(value, { stream: true });
    buffer = buffer.replace(/\r\n/g, '\n');
    const events = buffer.split('\n\n');
    buffer = events.pop();
    for(const evt of events) handleEvent(evt);
  };
  if(!chosen.first.done && chosen.first.value) processValue(chosen.first.value);
  let finished = chosen.first.done;
  while(!finished){
    const { done, value } = await chosen.reader.read();
    if(done) break;
    processValue(value);
  }
  buffer += decoder.decode();
  buffer = buffer.replace(/\r\n/g, '\n');
  if(buffer.trim()) handleEvent(buffer);
  if(!full) full = 'The AI gave no response.' + (lastInfo ? ' (' + lastInfo + ')' : '');
  render(false);
  attachSpeakBtn(div, full);
  return full;
}

// ---------------- Camera / Photo attach ----------------
function handleAiImageSelected(event){
  const file = event.target.files && event.target.files[0];
  event.target.value = ''; // taaki wahi photo dobara select ho sake
  if(!file) return;
  if(!file.type || !file.type.startsWith('image/')){
    addAiMessage('bot', 'Select image files only.');
    return;
  }
  const reader = new FileReader();
  reader.onload = function(ev){
    const rawDataUrl = ev.target.result;
    // Mobile camera photos aksar 3-5 MB ki hoti hain, jo seedha bhejne par
    // server ki request-size limit tod sakti hain. Isliye pehle canvas par
    // resize + compress karo (max 1280px, JPEG quality 0.7).
    const img = new Image();
    img.onload = function(){
      const maxDim = 1280;
      let { width, height } = img;
      if(width > maxDim || height > maxDim){
        const scale = maxDim / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d').drawImage(img, 0, 0, width, height);
      const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.7);
      const match = /^data:(.*?);base64,(.*)$/.exec(compressedDataUrl || '');
      if(!match) return;
      pendingAiImage = { dataUrl: compressedDataUrl, mimeType: match[1] || 'image/jpeg', base64: match[2] };
      showAiImagePreview(compressedDataUrl);
    };
    img.onerror = function(){
      addAiMessage('bot', 'Photo could not load, please try again.');
    };
    img.src = rawDataUrl;
  };
  reader.readAsDataURL(file);
}

function showAiImagePreview(dataUrl){
  const wrap = document.getElementById('aiImagePreviewWrap');
  if(!wrap) return;
  wrap.innerHTML = `
    <img src="${dataUrl}" style="width:44px; height:44px; object-fit:cover; border-radius:8px; border:1px solid #ddd;">
    <span style="font-size:12px; color:#555; flex:1;">Photo attached — type a question or just send</span>
    <button onclick="clearAiImage()" aria-label="Photo hataayein" style="background:#e63946; color:#fff; border:none; border-radius:6px; width:24px; height:24px; cursor:pointer; flex-shrink:0;"><svg class="ic" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5l14 14M19 5L5 19"/></svg></button>
  `;
  wrap.style.display = 'flex';
}

function clearAiImage(){
  pendingAiImage = null;
  const wrap = document.getElementById('aiImagePreviewWrap');
  if(wrap){ wrap.style.display = 'none'; wrap.innerHTML = ''; }
}

// Gathers the current customer/bill/quotation form + recent bill history so
// the AI can answer questions grounded in this business's real billing data.
function collectBillContextForAi(){
  const name = document.getElementById('custName')?.value || '';
  const mobile = document.getElementById('custMobile')?.value || '';
  const items = Array.from(document.querySelectorAll('#itemsBody tr')).map(tr => {
    const n = tr.querySelector('.itemName')?.value || '';
    const q = tr.querySelector('.itemQty')?.value || '';
    const r = tr.querySelector('.itemRate')?.value || '';
    const a = tr.querySelector('.itemAmt')?.textContent || '';
    return n ? `${n} x${q} @₹${r} = ₹${a}` : null;
  }).filter(Boolean);
  const total = document.getElementById('totalPreview')?.textContent || '0';

  let historyText = '';
  try {
    const history = (getBillHistory() || []).slice(-5);
    historyText = history.map(h => `Bill #${h.sno || h.billNo || ''} - ${h.custName || h.name || ''} - Total ₹${h.total || h.grandTotal || ''}`).join('\n');
  } catch(e){ /* history not available on this screen */ }

  return [
    name ? `Customer: ${name}${mobile ? ' (' + mobile + ')' : ''}` : '',
    items.length ? 'Current bill/quotation items:\n' + items.join('\n') : '',
    total ? `Current total: ₹${total}` : '',
    historyText ? 'Recent bill history (last 5):\n' + historyText : ''
  ].filter(Boolean).join('\n\n');
}

async function sendAiMessage(){
  const input = document.getElementById('aiChatInput');
  const text = input.value.trim();
  const image = pendingAiImage;
  if(!text && !image) return;
  input.value = '';

  // User ne kuch text nahi likha, sirf photo bheji hai — AI ko default sawal do.
  const userVisibleText = text || (image ? 'Look at this photo and tell me what the problem is.' : '');
  addAiMessage('user', userVisibleText, null, image ? image.dataUrl : null);
  aiChatHistory.push({ role: 'user', text: userVisibleText });
  clearAiImage();

  const loadingId = 'ai-loading-' + Date.now();
  addAiMessage('bot', 'Thinking...', loadingId).classList.add('loading');

  const model = 'gemini-3.5-flash';
  const useContext = document.getElementById('aiUseContext').checked;
  const contextText = useContext ? collectBillContextForAi() : '';

  // Backend (/api/chat.js) ka apna hardcoded systemInstruction hai aur woh
  // sirf `message` (current sawal) aur `messages` (pichla history) fields
  // padhta hai — `systemPrompt`/`contextText` ko ignore karta hai. Isliye
  // bill/quotation ka context seedha current message ke saath jodo, aur
  // history mein sirf pehle wale messages bhejo (current wala dobara nahi,
  // warna backend usse do baar jod dega).
  const messageForApi = contextText
    ? `(Current bill/quotation context:\n${contextText})\n\nUser question: ${userVisibleText}`
    : userVisibleText;
  const priorHistory = aiChatHistory.slice(0, -1).slice(-12);

  try {
    const replyText = await streamAiReply({
      model,
      message: messageForApi,
      messages: priorHistory,
      image: image ? { mimeType: image.mimeType, data: image.base64 } : undefined
    }, loadingId);
    aiChatHistory.push({ role: 'assistant', text: replyText });
  } catch(e){
    document.getElementById(loadingId)?.remove();
    addAiMessage('bot', 'Error: ' + (e.message || 'Could not reach the AI. Check your internet and API key.'));
  }
}

// init
updateLiveClock();
setInterval(updateLiveClock, 1000);
generateNextBillNo();
addRow();
