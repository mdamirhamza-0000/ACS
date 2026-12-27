// Dashboard: money, work and customers at a glance, built from the bills, quotations,
// service orders and expenses already in the app. Money figures are for the manager only.
(function(){
  const el = id => document.getElementById(id);
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money = n => '₹' + Math.round(n || 0).toLocaleString('en-IN');
  const short = n => n >= 100000 ? '₹' + (n / 100000).toFixed(1) + 'L' : n >= 1000 ? '₹' + (n / 1000).toFixed(1) + 'k' : '₹' + Math.round(n);
  const DAY = 86400000;
  const isManager = () => document.body.classList.contains('role-manager');
  let period = 'month', chart = 'days', query = '';

  const uid = () => (window.currentFirebaseUser && window.currentFirebaseUser.uid) || 'local';
  const load = key => { try{ return JSON.parse(localStorage.getItem(key)) ; }catch(e){ return null; } };
  const store = (key, v) => { try{ localStorage.setItem(key, JSON.stringify(v)); }catch(e){ alert('Could not save on this phone.'); } };
  const expKey = () => 'avrokExpenses_' + uid();
  const allExpenses = () => load(expKey()) || [];
  const expenses = () => allExpenses().filter(x => !x.deleted);
  const targetKey = () => 'avrokTarget_' + uid();

  // ---------- data ----------
  const timeOf = s => billRecordTime({ dateTime: s });
  function bills(){
    return (getBillHistory() || []).map(r => {
      const at = timeOf(r.firstSavedAt || r.dateTime) || r.savedAt || 0;
      const tracked = typeof r.paid === 'number';
      return { r, at, total: Number(r.total) || 0, tracked, due: tracked ? Math.max(0, billBalance(r.total, r.paid)) : 0,
        name: (r.custName || '').trim() || 'Customer', mobile: String(r.custMobile || '').trim(),
        payments: paymentsOf(r).map(p => ({ amount: Number(p.amount) || 0, mode: p.mode || 'Not noted', at: timeOf(p.at) || at })) };
    });
  }
  const quotes = () => (quotGetHistory() || []).map(q => ({ q, at: q.savedAt || 0, total: Number(q.total) || 0 }));
  function since(){
    const d = new Date(); d.setHours(0,0,0,0);
    if(period === 'today') return d.getTime();
    if(period === 'week') return d.getTime() - 6 * DAY;
    if(period === 'month') { d.setDate(1); return d.getTime(); }
    return 0;
  }
  const sum = (list, f) => list.reduce((t, x) => t + (f(x) || 0), 0);
  const expenseTime = x => new Date(x.date + 'T12:00:00').getTime();
  function customers(list){
    const map = new Map();
    list.forEach(b => {
      const key = b.mobile || b.name.toLowerCase();
      const c = map.get(key) || { name: b.name, mobile: b.mobile, visits: 0, total: 0, due: 0, last: 0, bills: [] };
      c.visits++; c.total += b.total; c.due += b.due; c.bills.push(b);
      if(b.at >= c.last){ c.last = b.at; c.name = b.name; }
      map.set(key, c);
    });
    return [...map.values()];
  }

  // ---------- pieces ----------
  const tile = (label, value, sub, color) => `<div class="db-tile"><span>${label}</span><b style="color:${color || '#14213d'}">${value}</b><small>${sub || '&nbsp;'}</small></div>`;
  const card = (title, body) => `<section class="db-card"><h3>${title}</h3>${body}</section>`;
  const empty = t => `<div class="db-empty">${t}</div>`;
  const bars = rows => {
    const top = Math.max(1, ...rows.map(r => r[1]));
    return rows.map(r => `<div class="db-bar"><div><span>${esc(r[0])}</span><b>${money(r[1])}</b></div><i style="width:${Math.max(2, r[1] / top * 100)}%"></i></div>`).join('');
  };
  const phoneLinks = (mobile, text) => {
    const p = ordPhone(mobile);
    return p ? `<a class="db-wa" href="https://wa.me/${p}?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">WhatsApp</a><a class="db-call" href="tel:+${p}">Call</a>` : '';
  };

  function trend(B){
    const slots = [];
    const now = new Date(); now.setHours(0,0,0,0);
    if(chart === 'days'){
      for(let i = 6; i >= 0; i--){
        const d = new Date(now); d.setDate(d.getDate() - i);
        const e = new Date(d); e.setDate(e.getDate() + 1);
        slots.push({ label: d.toLocaleDateString('en-IN', { weekday: 'short' }), from: d.getTime(), to: e.getTime() });
      }
    } else {
      for(let i = 5; i >= 0; i--){
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        slots.push({ label: d.toLocaleDateString('en-IN', { month: 'short' }), from: d.getTime(), to: new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime() });
      }
    }
    const pays = B.flatMap(b => b.payments);
    slots.forEach(s => {
      s.sales = sum(B.filter(b => b.at >= s.from && b.at < s.to), b => b.total);
      s.got = sum(pays.filter(p => p.at >= s.from && p.at < s.to), p => p.amount);
    });
    const top = Math.max(1, ...slots.flatMap(s => [s.sales, s.got]));
    const col = (v, color) => `<div class="db-col">${v ? `<em>${short(v)}</em>` : ''}<i style="height:${v ? Math.max(3, v / top * 90) : 1}px; background:${color}"></i></div>`;
    return `<div class="db-chips">${[['days','Last 7 days'],['months','Last 6 months']].map(([k, t]) => `<button type="button" data-chart="${k}" class="${chart === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <div class="db-trend">${slots.map(s => `<div class="db-slot"><div class="db-cols">${col(s.sales, '#1a3e8c')}${col(s.got, '#e08a00')}</div><span>${s.label}</span></div>`).join('')}</div>
      <div class="db-legend"><i style="background:#1a3e8c"></i>Sales <i style="background:#e08a00"></i>Payment received</div>`;
  }

  function customerList(B){
    const q = query.trim().toLowerCase();
    const all = customers(B).sort((a, b) => b.last - a.last);
    const list = q ? all.filter(c => (c.name + ' ' + c.mobile).toLowerCase().includes(q)) : all.slice(0, 5);
    if(!list.length) return empty(q ? 'No customer matches.' : 'Customers appear here after the first bill.');
    return list.slice(0, 20).map(c => `<details class="db-row"><summary><span>${esc(c.name)}<small>${esc(c.mobile)} · ${c.visits} bill${c.visits > 1 ? 's' : ''}</small></span><b>${money(c.total)}${c.due ? `<small style="color:#c62828">Due ${money(c.due)}</small>` : ''}</b></summary>
      ${c.bills.slice(0, 8).map(b => `<div class="db-line">${esc(b.r.billNo)} · ${new Date(b.at).toLocaleDateString('en-IN')} · ${money(b.total)}<br><small>${esc((b.r.items || []).map(i => i.name).join(', '))}</small></div>`).join('')}
      <div class="db-acts">${phoneLinks(c.mobile, 'Hello ' + c.name + ', this is AVROK COOLING SYSTEM.')}</div></details>`).join('');
  }

  // ---------- render ----------
  function render(){
    const box = el('dashBody');
    if(!box) return;
    el('dashOrdersTitle').textContent = 'Service Orders';
    if(!isManager()){
      el('dashMoney').innerHTML = '';
      const mine = [['bill','🧾','New Bill'],['quote','📝','New Quotation'],['collect','💰','Collect Payment'],['price','🏷️','Price List'],['account','👤','Account & API Key']];
      if(window.AvrokNative) mine.push(['update','⬆️','Check Update']);
      box.innerHTML = '<h2>Dashboard</h2><div class="db-actions">' + mine.map(a => `<button type="button" data-act="${a[0]}"><span>${a[1]}</span>${a[2]}</button>`).join('') + '</div><div id="dashOrderStats"></div>';
      renderOrders();
      return;
    }
    const B = bills(), Q = quotes(), from = since();
    const sales = B.filter(b => b.at >= from);
    const pays = B.flatMap(b => b.payments).filter(p => p.at >= from);
    const exp = expenses().filter(x => expenseTime(x) >= from);
    const quoted = Q.filter(x => x.at >= from);
    const got = sum(pays, p => p.amount), spent = sum(exp, x => x.amount);
    const untracked = sales.filter(b => !b.tracked);
    const dues = B.filter(b => b.due > 0).sort((a, b) => a.at - b.at);

    const byMode = {}; pays.forEach(p => byMode[p.mode] = (byMode[p.mode] || 0) + p.amount);
    const byService = {};
    sales.forEach(b => (b.r.items || []).forEach(i => { const n = (i.name || '-').trim(); byService[n] = (byService[n] || 0) + (Number(i.amt) || 0); }));
    const byCustomer = customers(sales).sort((a, b) => b.total - a.total).slice(0, 5);
    const sorted = o => Object.entries(o).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const old = customers(B).filter(c => c.mobile && Date.now() - c.last >= 90 * DAY).sort((a, b) => a.last - b.last).slice(0, 10);

    const target = Number(load(targetKey())) || 0;
    const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0,0,0,0);
    const monthSales = sum(B.filter(b => b.at >= monthStart.getTime()), b => b.total);
    const pct = target ? Math.round(monthSales / target * 100) : 0;

    const recent = B.map(b => ({ at: b.r.savedAt || b.at, text: 'Bill ' + b.r.billNo + ' · ' + b.name, amount: b.total }))
      .concat(Q.map(x => ({ at: x.at, text: 'Quotation ' + x.q.qNo + ' · ' + (x.q.custName || 'Customer'), amount: x.total })))
      .sort((a, b) => b.at - a.at).slice(0, 6);

    const actions = [['bill','🧾','New Bill'],['quote','📝','New Quotation'],['search','🔍','Search Bill'],['record','📄','Customer Record'],
      ['due','⏳','Due Bills'],['history','📚','All Bills'],['qhistory','🗂️','Quotations'],['payments','✅','Employee Payments'],
      ['price','🏷️','Price List'],['team','👷','Employees'],['expense','💸','Add Expense'],['csv','⬇️','Export Report'],['account','👤','Account & API Key']];
    if(window.AvrokNative) actions.push(['update','⬆️','Check Update']);

    el('dashMoney').innerHTML = `<h3 class="db-title">Money summary</h3>
      <div class="db-chips">${[['today','Today'],['week','7 days'],['month','This month'],['all','All time']].map(([k, t]) => `<button type="button" data-period="${k}" class="${period === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <div class="db-tiles">
        ${tile('Sales', money(sum(sales, b => b.total)), sales.length + ' bill' + (sales.length === 1 ? '' : 's') + (sales.length ? ' · avg ' + money(sum(sales, b => b.total) / sales.length) : ''), '#1a3e8c')}
        ${tile('Payment received', money(got), untracked.length ? money(sum(untracked, b => b.total)) + ' not marked' : '', '#1a7a3e')}
        ${tile('Expenses', money(spent), exp.length + ' entr' + (exp.length === 1 ? 'y' : 'ies'), '#b45309')}
        ${tile('Cash in hand (received − expenses)', money(got - spent), '', got - spent < 0 ? '#c62828' : '#1a7a3e')}
        ${tile('Total due (all time)', money(sum(dues, b => b.due)), dues.length + ' bill' + (dues.length === 1 ? '' : 's'), '#c62828')}
        ${tile('Quotations', quoted.length, 'worth ' + money(sum(quoted, x => x.total)), '#7a1656')}
      </div>`;
    box.innerHTML = `<h2>Dashboard</h2>
      <div class="db-actions">${actions.map(a => `<button type="button" data-act="${a[0]}"><span>${a[1]}</span>${a[2]}</button>`).join('')}</div>
      <div id="dashOrderStats"></div>
      ${card('Monthly sales target', `${target ? `<div class="db-progress"><i style="width:${Math.min(100, pct)}%"></i></div><div class="db-line">${money(monthSales)} of ${money(target)} (${pct}%)</div>` : empty('Set a target to track this month.')}
        <div class="db-form"><input id="dashTarget" type="number" min="0" inputmode="numeric" placeholder="Target amount (₹)" value="${target || ''}"><button type="button" data-act="target">Save</button></div>`)}
      ${card('Sales trend', trend(B))}
      ${card('Pending payments', dues.length ? dues.slice(0, 8).map(b => `<div class="db-row db-flat"><span>${esc(b.name)}<small>${esc(b.r.billNo)} · ${Math.max(0, Math.floor((Date.now() - b.at) / DAY))} days old</small></span><b style="color:#c62828">${money(b.due)}</b>
          <div class="db-acts">${phoneLinks(b.mobile, 'Hello ' + b.name + ', a payment of ₹' + b.due.toFixed(2) + ' is pending for bill ' + b.r.billNo + ' from AVROK COOLING SYSTEM. Kindly pay when convenient. Thank you.')}</div></div>`).join('') : empty('No payment is pending.'))}
      ${card('Service reminders (90+ days since last visit)', old.length ? old.map(c => `<div class="db-row db-flat"><span>${esc(c.name)}<small>Last visit ${new Date(c.last).toLocaleDateString('en-IN')}</small></span>
          <div class="db-acts">${phoneLinks(c.mobile, 'Hello ' + c.name + ', it has been a while since your last AC service with AVROK COOLING SYSTEM. Shall we book a service visit for you?')}</div></div>`).join('') : empty('No customer is due for a reminder yet.'))}
      ${card('Top services', sorted(byService).length ? bars(sorted(byService)) : empty('No bills in this period.'))}
      ${card('Top customers', byCustomer.length ? bars(byCustomer.map(c => [c.name, c.total])) : empty('No bills in this period.'))}
      ${card('Payment modes', sorted(byMode).length ? bars(sorted(byMode)) : empty('No payment noted in this period.'))}
      ${card('Customers', `<input id="dashSearch" class="db-search" type="search" placeholder="Search name or mobile" value="${esc(query)}"><div id="dashCustomers">${customerList(B)}</div>`)}
      ${card('Expenses', `<div class="db-form db-expform">
          <input id="expAmount" type="number" min="0" step="any" inputmode="decimal" placeholder="Amount (₹)">
          <select id="expCategory">${['Spare parts','Gas','Travel / Fuel','Salary','Rent','Tools','Food','Other'].map(c => `<option>${c}</option>`).join('')}</select>
          <input id="expNote" type="text" placeholder="Note (optional)">
          <button type="button" data-act="addExpense">Add expense</button></div>
        ${exp.length ? exp.slice().sort((a, b) => expenseTime(b) - expenseTime(a)).slice(0, 10).map(x => `<div class="db-row db-flat"><span>${esc(x.category)}<small>${new Date(expenseTime(x)).toLocaleDateString('en-IN')}${x.note ? ' · ' + esc(x.note) : ''}</small></span><b>${money(x.amount)}</b><button type="button" class="db-del" data-del="${esc(x.id)}" aria-label="Delete expense">✕</button></div>`).join('') : empty('No expense in this period.')}`)}
      ${card('Recent activity', recent.length ? recent.map(r => `<div class="db-row db-flat"><span>${esc(r.text)}<small>${new Date(r.at).toLocaleString('en-IN')}</small></span><b>${money(r.amount)}</b></div>`).join('') : empty('Nothing yet.'))}`;
    renderOrders();
  }

  // Order figures are drawn on their own: the order list refreshes every 30 seconds.
  function renderOrders(){
    const box = el('dashOrderStats');
    if(!box) return;
    const list = typeof ordersCache === 'undefined' ? [] : ordersCache;
    const n = st => list.filter(o => (o.status || 'new') === st).length;
    const tiles = isManager()
      ? tile('New orders', n('new'), '', '#c62828') + tile('Assigned', n('assigned'), '', '#1a3e8c') + tile('To approve', n('completed'), '', '#b45309') + tile('Done', n('done'), '', '#1a7a3e')
      : tile('To do', n('assigned'), '', '#c62828') + tile('Waiting approval', n('completed'), '', '#b45309') + tile('Done', n('done'), '', '#1a7a3e');
    const team = {};
    if(isManager()) list.forEach(o => { if(o.assignedName){ const t = team[o.assignedName] || (team[o.assignedName] = { open: 0, done: 0 }); if(o.status === 'done') t.done++; else t.open++; } });
    box.innerHTML = `<div class="db-tiles db-small">${tiles}</div>` + (Object.keys(team).length
      ? card('Team work', Object.entries(team).map(([name, t]) => `<div class="db-row db-flat"><span>${esc(name)}</span><b>${t.done} done<small>${t.open} open</small></b></div>`).join('')) : '');
  }

  function exportCsv(){
    const from = since();
    const cell = v => { let t = String(v == null ? '' : v); if(/^[=+\-@]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; };
    const rows = [['Type','Number / Category','Date','Customer','Mobile','Amount','Received','Due','Details']];
    bills().filter(b => b.at >= from).forEach(b => rows.push(['Bill', b.r.billNo, new Date(b.at).toLocaleDateString('en-IN'), b.name, b.mobile, b.total, b.tracked ? b.r.paid : '', b.tracked ? b.due : '', (b.r.items || []).map(i => i.name + ' x' + i.qty).join('; ')]));
    expenses().filter(x => expenseTime(x) >= from).forEach(x => rows.push(['Expense', x.category, new Date(expenseTime(x)).toLocaleDateString('en-IN'), '', '', x.amount, '', '', x.note || '']));
    if(rows.length === 1){ alert('Nothing to export in this period.'); return; }
    const text = '﻿' + rows.map(r => r.map(cell).join(',')).join('\r\n');
    const name = 'AVROK_report_' + new Date().toISOString().slice(0,10) + '.csv';
    if(window.AvrokNative && window.AvrokNative.saveFile){
      window.AvrokNative.saveFile(btoa(String.fromCharCode(...new TextEncoder().encode(text))), name, 'text/csv');
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
  }

  function saveExpense(x){
    store(expKey(), allExpenses().filter(y => y.id !== x.id).concat(x));
    if(window.avrokCloudPut) window.avrokCloudPut('expenses', x.id, x);
  }

  const ACTIONS = {
    bill: () => { newBillCreate(true); setDocMode('bill'); },
    quote: () => { quotNew(false); setDocMode('quotation'); },
    expense: () => { el('expAmount').scrollIntoView({ block: 'center' }); el('expAmount').focus(); },
    due: () => openDueBills(),
    history: () => openBillHistory(),
    qhistory: () => openQuotationHistory(),
    price: () => openPriceList(),
    team: () => window.openEmpManager(),
    search: () => openSearchBill(),
    record: () => generateCustomerRecordPDF(),
    payments: () => window.openPayApprovals(),
    collect: () => window.openPayApprovals(),
    account: () => openAccountSheet(),
    update: () => window.avrokCheckUpdate && window.avrokCheckUpdate(true),
    csv: exportCsv,
    target: () => { store(targetKey(), Math.max(0, parseFloat(el('dashTarget').value) || 0)); render(); },
    addExpense: () => {
      const amount = parseFloat(el('expAmount').value);
      if(!(amount > 0)){ alert('Enter the expense amount.'); return; }
      const d = new Date();
      const date = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      saveExpense({ id: 'x' + Date.now(), date, amount, category: el('expCategory').value, note: el('expNote').value.trim(), savedAt: Date.now() });
      render();
    }
  };

  const onClick = e => {
    const b = e.target.closest('button');
    if(!b) return;
    if(b.dataset.period){ period = b.dataset.period; render(); }
    else if(b.dataset.chart){ chart = b.dataset.chart; render(); }
    else if(b.dataset.del){
      if(confirm('Delete this expense?')){ saveExpense({ id: b.dataset.del, deleted: true, savedAt: Date.now() }); render(); }
    }
    else if(ACTIONS[b.dataset.act]) ACTIONS[b.dataset.act]();
  };
  el('dashBody').addEventListener('click', onClick);
  el('dashMoney').addEventListener('click', onClick);
  el('dashBody').addEventListener('input', e => {
    if(e.target.id !== 'dashSearch') return;
    query = e.target.value;
    el('dashCustomers').innerHTML = customerList(bills());
  });

  // ---------- cloud: quotations and expenses follow the account to another phone ----------
  function merge(local, cloud, id){
    const map = new Map(local.map(x => [x[id], x]));
    const push = [];
    cloud.forEach(c => { const l = map.get(c[id]); if(!l || (c.savedAt || 0) > (l.savedAt || 0)) map.set(c[id], c); });
    const seen = new Map(cloud.map(c => [c[id], c]));
    map.forEach((x, k) => { const c = seen.get(k); if(!c || (x.savedAt || 0) > (c.savedAt || 0)) push.push(x); });
    return { all: [...map.values()], push };
  }
  async function sync(){
    if(!window.avrokCloudList) return;
    try{
      const cq = await window.avrokCloudList('quotes');
      if(!cq) return;
      const q = merge(quotGetHistory() || [], cq, 'qNo');
      store(quotGetHistoryStorageKey(), q.all.filter(x => !x.deleted).sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0)).slice(0, 200));
      q.push.forEach(x => window.avrokCloudPut('quotes', x.qNo, x));
      const x = merge(allExpenses(), await window.avrokCloudList('expenses') || [], 'id');
      store(expKey(), x.all);
      x.push.forEach(r => window.avrokCloudPut('expenses', r.id, r));
      if(!el('qz-custName').value) { quotGenerateNextQNo(); quotRenderSlip(); }
      if(window.currentDocMode === 'orders') render();
    }catch(e){ console.warn('Quotation / expense sync failed:', e); }
  }
  window.addEventListener('avrokFirebaseBillHistoryReady', () => { sync(); if(window.currentDocMode === 'orders') render(); });

  window.avrokDashboard = render;
  window.avrokDashboardOrders = renderOrders;
  if(window.currentDocMode === 'orders') render();
  if(window.currentFirebaseUser) sync();
})();
