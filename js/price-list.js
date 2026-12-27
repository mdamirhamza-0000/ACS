// ---------------- PRICE LIST: service name + price; picking one in a bill fills the rate ----------------
let priceEditing = null;
function priceKey(){ return 'avrokPriceList_' + ((window.currentFirebaseUser && window.currentFirebaseUser.uid) || 'local'); }
function plainName(n){ return String(n).replace(/₂/g, '2').trim().toLowerCase(); }
function getPriceList(){
  try{ const d = JSON.parse(localStorage.getItem(priceKey())); if(d && Array.isArray(d.items)) return d; }catch(e){}
  return { items: [], updatedAt: 0 };
}
function setPriceList(items){
  const data = { items: items.sort((a, b) => a.name.localeCompare(b.name)), updatedAt: Date.now() };
  try{ localStorage.setItem(priceKey(), JSON.stringify(data)); }catch(e){ alert('Could not save on this phone.'); }
  if(window.savePriceListToFirebase) window.savePriceListToFirebase(data);
  renderPriceList();
}
function openPriceList(){ priceEditing = null; priceForm('', ''); renderPriceList(); document.getElementById('priceOverlay').style.display = 'block'; }
function closePriceList(){ document.getElementById('priceOverlay').style.display = 'none'; }
function priceForm(name, price){
  document.getElementById('priceName').value = name;
  document.getElementById('priceValue').value = price;
  document.getElementById('priceSaveBtn').textContent = priceEditing === null ? 'Add Price Tag' : 'Save changes';
}
function savePriceEntry(){
  const name = document.getElementById('priceName').value.trim();
  const price = parseFloat(document.getElementById('priceValue').value);
  if(!name){ alert('Enter the service name.'); return; }
  if(!(price >= 0)){ alert('Enter the price.'); return; }
  const same = n => n.toLowerCase() === name.toLowerCase();
  const items = getPriceList().items.filter(x => x.name !== priceEditing && !same(x.name));
  items.push({ name, price });
  priceEditing = null;
  priceForm('', '');
  setPriceList(items);
}
function renderPriceList(){
  const box = document.getElementById('priceRows');
  const items = getPriceList().items;
  box.innerHTML = items.length ? '' : '<p style="text-align:center; color:#777;">No services added yet.</p>';
  items.forEach(x => {
    const row = document.createElement('div');
    row.style.cssText = 'display:flex; gap:8px; align-items:center; padding:8px 0; border-top:1px solid #eee;';
    const label = document.createElement('div');
    label.style.cssText = 'flex:1; min-width:0; font-weight:700; overflow-wrap:anywhere;';
    label.textContent = `${x.name} — ₹${x.price.toFixed(2)}`;
    const button = (text, color, fn) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = text; b.onclick = fn;
      b.style.cssText = `background:${color}; color:#fff; border:none; border-radius:6px; padding:7px 10px; font-weight:700;`;
      return b;
    };
    row.append(label,
      button('Edit', '#1a3e8c', () => { priceEditing = x.name; priceForm(x.name, x.price); document.getElementById('priceOverlay').scrollTop = 0; }),
      button('Delete', '#c62828', () => { if(confirm(`Delete "${x.name}" from the price list?`)) setPriceList(getPriceList().items.filter(y => y.name !== x.name)); }));
    box.appendChild(row);
  });
}
function hidePriceSuggest(){ document.getElementById('priceSuggest').style.display = 'none'; }
const isServiceInput = el => el.classList && (el.classList.contains('itemName') || el.classList.contains('qz-f-part'));
const feeInput = input => input.closest('tr') && input.closest('tr').querySelector('.itemRate, .qz-f-rate');
function fillFromPrice(input, item){
  input.value = item.name;
  const rate = feeInput(input);
  rate.value = item.price;
  if(rate.classList.contains('qz-f-rate')) quotCalcRow(rate); else calcTotal();
  hidePriceSuggest();
}
function showPriceSuggest(input){
  const box = document.getElementById('priceSuggest');
  const q = plainName(input.value);
  const all = getPriceList().items;
  const list = all.some(x => plainName(x.name) === q) ? all : all.filter(x => plainName(x.name).includes(q));
  if(!list.length) return hidePriceSuggest();
  box.innerHTML = '';
  list.forEach(x => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = `${x.name} — ₹${x.price}`;
    b.style.cssText = 'display:block; width:100%; text-align:left; background:#fff; border:none; border-bottom:1px solid #eee; padding:11px 12px; font-size:14px;';
    b.onmousedown = e => e.preventDefault(); // keep the keyboard and the list open while tapping
    b.onclick = () => fillFromPrice(input, x);
    box.appendChild(b);
  });
  const r = input.getBoundingClientRect();
  box.style.display = 'block';
  box.style.top = (r.bottom + window.scrollY + 4) + 'px';
  box.style.left = Math.max(8, Math.min(r.left + window.scrollX, window.innerWidth - box.offsetWidth - 8)) + 'px';
}
['focusin', 'input'].forEach(type => document.addEventListener(type, e => {
  if(isServiceInput(e.target)) showPriceSuggest(e.target);
}));
document.addEventListener('focusout', e => {
  if(!isServiceInput(e.target)) return;
  // a name typed in full picks up its price too
  const hit = getPriceList().items.find(x => plainName(x.name) === plainName(e.target.value));
  const rate = feeInput(e.target);
  if(hit && rate && !(parseFloat(rate.value) > 0)) fillFromPrice(e.target, hit);
  hidePriceSuggest();
});
