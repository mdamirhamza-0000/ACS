// AI fill: photo of a handwritten list (service name, times, fee) -> bill rows, filled while Gemini streams.
// Uses the owner's own Gemini key (hamburger menu > Gemini API Key); the photo goes straight to Google.
(function(){
  const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.8-flash'];
  const el = id => document.getElementById(id);
  // The two forms that can be filled. `box` is the prefix of the status box ids.
  const FORMS = {
    bill: { box: '', body: 'itemsBody', name: '.itemName', qty: '.itemQty', fee: '.itemRate',
      add: () => addRow(), total: () => calcTotal(), remove: tr => removeRow(tr.querySelector('.rm-btn')), sorted: true,
      who: { name: 'custName', mobile: 'custMobile', address: 'custAddr', product: 'product', model: 'model' } },
    quote: { box: 'qz-', body: 'qz-itemsBody', name: '.qz-f-part', qty: '.qz-f-qty', fee: '.qz-f-rate',
      add: () => quotAddRow(), total: () => { quotUpdateTotal(); quotRenderSlip(); }, remove: tr => quotRemoveRow(tr.querySelector('.rm-btn')), sorted: true,
      who: { name: 'qz-custName', mobile: 'qz-custMobile', address: 'qz-custAddr', product: 'qz-product', model: 'qz-model' } }
  };
  let form = FORMS.bill;
  const $ = id => el(form.box + id);
  const rowsOf = () => [...el(form.body).querySelectorAll('tr')];
  const setRow = (tr, name, qty, fee) => {
    tr.querySelector(form.name).value = name;
    tr.querySelector(form.qty).value = qty;
    const rate = tr.querySelector(form.fee);
    rate.value = fee;
    const amount = tr.querySelector('.qz-f-amt');
    if(amount) amount.value = (qty * (fee || 0)).toFixed(2);
  };
  let ctrl = null;
  let added = []; // rows put in by the last scan, for Undo
  let people = []; // customer fields put in by the last scan, for Undo

  function prompt(){
    const names = getPriceList().items.map(x => x.name);
    return 'The photo is a handwritten note, estimate memo or list of AC / electrical services for one customer. '
      + 'Read ONLY what is written by hand. Ignore everything printed: company names, logos, headings such as Estimate memo or Particulars, adverts, product pictures and camera watermarks. '
      + 'Ignore lines that are struck through, and loose scribbles that are not a name, number, address or service. '
      + 'First, for each customer detail that is written, one line in this form: @field | value  where field is name, mobile, address, product or model. A handwritten person name at the top is the customer name. Skip details that are not written. '
      + 'Then write one line for each service, exactly in this form:\n'
      + 'service name | quantity | price for one\n'
      + 'Copy the service words as written, in English letters, correcting only clear spelling mistakes. Do not add services that are not written. '
      + 'The columns may be in the order Rate, Quantity, Amount: give the quantity from the quantity column and the price from the rate column. '
      + 'The quantity is 1 if it is not written. '
      + 'Leave the price empty if no price is written for that line; never guess a price. If only a total price is written for a line, divide it by the quantity. '
      + 'Do not include a grand total or date. No header, no numbering, no other text. '
      + 'If the photo has neither customer details nor services, write only NONE.'
      + (names.length ? '\nWhen a line means one of these known services, use that exact name: ' + names.join('; ') : '');
  }

  function shrink(file){
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 2048 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', 0.82).split(',')[1]);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('This photo could not be opened. Try a JPG or PNG.')); };
      img.src = url;
    });
  }

  const number = t => parseFloat(String(t || '').replace(/[^0-9.]/g, ''));

  // "@name | Ravi": fills an empty customer field
  function addPerson(line){
    const m = line.match(/^[\s\-*•`]*@?\s*(?:customer[ _]*)?(name|mobile|phone|address|add|product|model)\s*[|:]\s*(.*)$/i);
    if(!m) return false;
    const key = { phone: 'mobile', add: 'address' }[m[1].toLowerCase()] || m[1].toLowerCase();
    let value = m[2].replace(/[`*]/g, '').trim();
    if(key === 'mobile') value = value.replace(/\D/g, '').slice(-10);
    const input = el(form.who[key]);
    if(value && input && input.value.trim() !== value){
      const before = input.value;
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      people.push({ input, value, before });
    }
    return true;
  }

  // A to Z by service name; rows without a name stay at the end.
  function sortRows(){
    const name = tr => tr.querySelector(form.name).value.trim();
    rowsOf().sort((a, b) => !name(a) - !name(b) || name(a).localeCompare(name(b))).forEach(tr => el(form.body).appendChild(tr));
    if(form === FORMS.bill) renumberRows();
    form.total();
  }

  function addService(line){
    const cells = line.replace(/^[\s\-*•]+|[`*]/g, '').split('|').map(c => c.trim());
    if(cells.length && !cells[0]) cells.shift();
    if(cells.length < 2 || !cells[0] || /^-+$|^service name$/i.test(cells[0])) return;
    const qty = number(cells[1]) || 1;
    const known = getPriceList().items.find(x => plainName(x.name) === plainName(cells[0]));
    let fee = number(cells[2]);
    if(!(fee > 0)) fee = known ? known.price : 0;
    let tr = rowsOf().find(r => !r.querySelector(form.name).value.trim() && !(parseFloat(r.querySelector(form.fee).value) > 0));
    const reused = !!tr;
    if(!tr){ form.add(); tr = el(form.body).lastElementChild; }
    setRow(tr, known ? known.name : cells[0], qty, fee || '');
    if(!fee){
      const rate = tr.querySelector(form.fee);
      rate.classList.add('ai-check');
      rate.addEventListener('input', () => rate.classList.remove('ai-check'), { once: true });
    }
    added.push({ tr, reused });
    form.total();
  }

  function undo(){
    people.forEach(({ input, value, before }) => {
      if(input.value === value){ input.value = before; input.dispatchEvent(new Event('input', { bubbles: true })); }
    });
    people = [];
    added.forEach(({ tr, reused }) => {
      if(!tr.isConnected) return;
      if(reused && rowsOf().length === 1){
        setRow(tr, '', 1, '');
        tr.querySelector(form.fee).classList.remove('ai-check');
        form.total();
      } else form.remove(tr);
    });
    if(!rowsOf().length) form.add();
    added = [];
    $('aiFillUndo').style.display = 'none';
    $('aiFillStatus').textContent = 'Removed what AI added.';
  }

  async function ask(model, key, image, signal){
    const level = /3\.[78]/.test(model) ? 'LOW' : 'MINIMAL';
    const send = think => fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':streamGenerateContent?alt=sse', {
      method: 'POST', signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt() }, { inlineData: { mimeType: 'image/jpeg', data: image } }] }],
        generationConfig: Object.assign({ maxOutputTokens: 4096 }, think ? { thinkingConfig: { thinkingLevel: level } } : {})
      })
    });
    let r = await send(true);
    let message = '';
    if(!r.ok){
      message = ((await r.json().catch(() => ({}))).error || {}).message || ('Gemini error ' + r.status);
      if(r.status === 400 && /think/i.test(message)) r = await send(false);
    }
    if(!r.ok) throw Object.assign(new Error(message), { status: r.status });
    return r;
  }

  async function read(response, onText){
    const reader = response.body.getReader(), decoder = new TextDecoder();
    let buf = '';
    for(;;){
      const { done, value } = await reader.read();
      buf += done ? '\n' : decoder.decode(value, { stream: true });
      let i;
      while((i = buf.indexOf('\n')) >= 0){
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if(!line.startsWith('data:')) continue;
        let json; try{ json = JSON.parse(line.slice(5)); }catch(e){ continue; }
        const parts = (((json.candidates || [])[0] || {}).content || {}).parts || [];
        parts.forEach(p => { if(p.text && !p.thought) onText(p.text); });
      }
      if(done) return;
    }
  }

  async function scan(file){
    const key = getAiKey();
    const status = $('aiFillStatus'), live = $('aiFillLive');
    const mine = ctrl = new AbortController();
    const started = Date.now();
    added = [];
    people = [];
    $('aiFillBox').style.display = 'block';
    $('aiFillBox').scrollIntoView({ block: 'nearest' });
    $('aiFillStop').style.display = '';
    $('aiFillUndo').style.display = 'none';
    live.textContent = '';
    status.textContent = 'Reading the photo…';
    let text = '', done = 0, stalled = false, timer = 0;
    // give up if nothing arrives for 30 seconds
    const wait = () => { clearTimeout(timer); timer = setTimeout(() => { stalled = true; mine.abort(); }, 30000); };
    const take = all => {
      const lines = text.split('\n');
      const upto = all ? lines.length : lines.length - 1; // the last line may still be arriving
      for(; done < upto; done++) if(!addPerson(lines[done])) addService(lines[done]);
    };
    try{
      const image = await shrink(file);
      let response = null, failure = null;
      for(const model of MODELS){
        wait();
        try{ response = await ask(model, key, image, mine.signal); break; }
        catch(e){
          failure = e;
          if(mine.signal.aborted || e.status === 401 || e.status === 403 || /api key/i.test(e.message)) break;
        }
      }
      if(!response) throw failure;
      await read(response, chunk => {
        if(mine !== ctrl) return;
        wait();
        text += chunk;
        live.textContent = text;
        live.scrollTop = live.scrollHeight;
        take(false);
        status.textContent = 'AI is writing… ' + added.length + ' added';
      });
      if(mine !== ctrl) return;
      take(true);
      if(form.sorted && added.length) sortRows();
      const missing = added.filter(a => a.tr.querySelector('.ai-check')).length;
      status.textContent = added.length || people.length
        ? '✅ ' + (people.length ? 'Customer details filled, ' : '') + added.length + ' services added in ' + ((Date.now() - started) / 1000).toFixed(1) + ' s. Please check them before making the bill.'
          + (missing ? ' Enter the fee where the box is red (' + missing + ').' : '')
        : 'Nothing could be read. Take a clear, straight photo of the list.';
      if(added.length || people.length) live.textContent = '';
    } catch(e){
      if(mine !== ctrl) return;
      status.textContent = '❌ ' + (stalled ? 'Gemini did not answer. Check the internet and try again.'
        : mine.signal.aborted ? 'Stopped.'
        : /api key/i.test(e.message) || e.status === 401 || e.status === 403 ? 'The Gemini API key is wrong or disabled. Change it in Menu > Gemini API Key.'
        : e.message);
      if(added.length) status.textContent += ' ' + added.length + ' services were already added; check them or tap Undo.';
    } finally {
      clearTimeout(timer);
      if(mine === ctrl){
        ctrl = null;
        $('aiFillStop').style.display = 'none';
        $('aiFillUndo').style.display = added.length || people.length ? '' : 'none';
      }
    }
  }

  // ---------------- PHOTO SOURCE: CAMERA / GALLERY / FILE ----------------
  function layer(css){
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;inset:0;z-index:2147483000;' + css;
    document.body.appendChild(d);
    return d;
  }
  function button(text, css, onclick){
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = text; b.onclick = onclick;
    b.style.cssText = 'display:block;width:100%;padding:14px;margin:0;border:0;border-radius:12px;font-size:16px;font-weight:700;' + css;
    return b;
  }
  function pickFrom(source){
    const input = el('aiFillInput');
    input.value = '';
    if(source === 'camera') input.setAttribute('capture', 'environment'); else input.removeAttribute('capture');
    // tells the Android app which screen to open
    if(window.AvrokNative && AvrokNative.setPickSource) AvrokNative.setPickSource(source);
    input.click();
  }
  function chooseSource(){
    const back = layer('background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center;');
    const sheet = document.createElement('div');
    sheet.style.cssText = 'width:100%;max-width:480px;background:#fff;border-radius:18px 18px 0 0;padding:14px;display:grid;gap:10px;';
    [['📷 Camera', 'camera'], ['🖼️ Gallery', 'gallery'], ['📁 File', 'file']].forEach(([text, source]) =>
      sheet.appendChild(button(text, 'background:#1a3e8c;color:#fff;', () => { back.remove(); pickFrom(source); })));
    sheet.appendChild(button('Cancel', 'background:#eef1f8;color:#14234d;', () => back.remove()));
    back.onclick = e => { if(e.target === back) back.remove(); };
    back.appendChild(sheet);
  }

  // ---------------- CROP: 4 corner + 4 side points ----------------
  function crop(file){
    return new Promise(resolve => {
      const url = URL.createObjectURL(file);
      const back = layer('background:#000;display:flex;flex-direction:column;touch-action:none;');
      const stage = document.createElement('div');
      stage.style.cssText = 'flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:18px;overflow:hidden;';
      const frame = document.createElement('div');
      frame.style.cssText = 'position:relative;line-height:0;';
      const img = document.createElement('img');
      img.alt = 'Photo to crop';
      img.draggable = false;
      const box = document.createElement('div');
      box.id = 'aiCropBox';
      box.style.cssText = 'position:absolute;border:2px solid #e53935;box-shadow:0 0 0 2000px rgba(0,0,0,.5);box-sizing:border-box;cursor:move;touch-action:none;';
      ['nw','n','ne','e','se','s','sw','w'].forEach(side => {
        const dot = document.createElement('i');
        dot.dataset.side = side;
        const x = side.includes('w') ? '0%' : side.includes('e') ? '100%' : '50%';
        const y = side.includes('n') ? '0%' : side.includes('s') ? '100%' : '50%';
        dot.style.cssText = 'position:absolute;left:' + x + ';top:' + y + ';width:36px;height:36px;margin:-18px 0 0 -18px;touch-action:none;'
          + 'background:radial-gradient(circle,#e53935 0 9px,#fff 10px 11px,transparent 12px);';
        box.appendChild(dot);
      });
      // the box as fractions of the photo
      let l = 0.04, t = 0.04, r = 0.96, b = 0.96, drag = null;
      const draw = () => Object.assign(box.style, { left: l * 100 + '%', top: t * 100 + '%', width: (r - l) * 100 + '%', height: (b - t) * 100 + '%' });
      const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
      box.onpointerdown = e => {
        e.preventDefault();
        box.setPointerCapture(e.pointerId);
        drag = { side: e.target.dataset.side || '', x: e.clientX, y: e.clientY, l, t, r, b };
      };
      box.onpointermove = e => {
        if(!drag) return;
        const dx = (e.clientX - drag.x) / img.clientWidth, dy = (e.clientY - drag.y) / img.clientHeight;
        const s = drag.side;
        if(!s){
          l = clamp(drag.l + dx, 0, 1 - (drag.r - drag.l)); r = l + drag.r - drag.l;
          t = clamp(drag.t + dy, 0, 1 - (drag.b - drag.t)); b = t + drag.b - drag.t;
        } else {
          if(s.includes('w')) l = clamp(drag.l + dx, 0, r - 0.08);
          if(s.includes('e')) r = clamp(drag.r + dx, l + 0.08, 1);
          if(s.includes('n')) t = clamp(drag.t + dy, 0, b - 0.08);
          if(s.includes('s')) b = clamp(drag.b + dy, t + 0.08, 1);
        }
        draw();
      };
      box.onpointerup = box.onpointercancel = () => { drag = null; };
      const finish = result => { back.remove(); URL.revokeObjectURL(url); resolve(result); };
      const done = () => {
        const sw = Math.max(1, Math.round((r - l) * img.naturalWidth)), sh = Math.max(1, Math.round((b - t) * img.naturalHeight));
        const k = Math.min(1, 2048 / Math.max(sw, sh));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k));
        c.getContext('2d').drawImage(img, l * img.naturalWidth, t * img.naturalHeight, sw, sh, 0, 0, c.width, c.height);
        c.toBlob(blob => finish(blob || file), 'image/jpeg', 0.92);
      };
      const bar = document.createElement('div');
      bar.style.cssText = 'display:flex;gap:10px;padding:12px;';
      bar.append(button('Cancel', 'background:#333;color:#fff;', () => finish(null)), button('✔ Crop', 'background:#e53935;color:#fff;', done));
      img.onload = () => {
        const k = Math.min((stage.clientWidth - 36) / img.naturalWidth, (stage.clientHeight - 36) / img.naturalHeight);
        img.style.width = img.naturalWidth * k + 'px';
        img.style.height = img.naturalHeight * k + 'px';
        frame.appendChild(box);
        draw();
      };
      img.onerror = () => finish(file); // scan() then shows the "could not be opened" message
      frame.appendChild(img);
      stage.appendChild(frame);
      back.append(stage, bar);
      img.src = url;
    });
  }

  // ---------------- SPELLING CORRECTION FOR THE PRICE LIST ----------------
  const subscript = n => n.replace(/\bN2\b/gi, m => m[0] + '₂');

  async function correctNames(names, key){
    const text = 'Correct the spelling of these AC and electrical service names from an Indian service shop. '
      + 'Fix only spelling mistakes. Keep the meaning, the word order, the capital letters, numbers, sizes and codes such as 1.5 TR, R-22, R-32 and 1/2. '
      + 'Write nitrogen N2 as N₂. Do not add, remove or merge names. '
      + 'Reply with a JSON array of strings, one for each name, in the same order.\n' + JSON.stringify(names);
    let failure;
    for(const model of MODELS){
      try{
        const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
          method: 'POST', signal: AbortSignal.timeout(45000),
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text }] }], generationConfig: { responseMimeType: 'application/json' } })
        });
        const json = await r.json();
        if(!r.ok) throw Object.assign(new Error((json.error || {}).message || 'Gemini error ' + r.status), { status: r.status });
        const out = JSON.parse(json.candidates[0].content.parts.filter(p => p.text && !p.thought).map(p => p.text).join(''));
        if(!Array.isArray(out) || out.length !== names.length) throw new Error('AI sent an incomplete list. Try again.');
        return out;
      }catch(e){
        failure = e;
        if(e.status === 401 || e.status === 403 || /api key/i.test(e.message)) break;
      }
    }
    throw failure;
  }

  // Shows what would change; nothing is saved until the owner taps Save.
  window.avrokSpellFix = async function(){
    const box = el('priceSpellBox'), btn = el('priceSpellBtn');
    const names = getPriceList().items.map(x => x.name);
    if(!names.length){ alert('No services added yet.'); return; }
    const key = getAiKey();
    if(!key){
      alert('First paste your Gemini API key. It is needed only once.');
      closePriceList(); openAiChat(); openAiSettings();
      return;
    }
    const note = text => { const p = document.createElement('div'); p.textContent = text; p.style.cssText = 'padding:4px 0;font-weight:700;'; box.appendChild(p); };
    btn.disabled = true;
    box.style.display = 'block'; box.textContent = '';
    note('AI is checking the names…');
    try{
      const fixed = await correctNames(names, key);
      const changes = names.map((from, i) => ({ from, to: subscript(String(fixed[i] || from).trim() || from), on: true }))
        .filter(c => c.to !== c.from);
      box.textContent = '';
      if(!changes.length){ note('✅ All names are already correct.'); return; }
      note('Untick a name you want to keep as it is.');
      changes.forEach(c => {
        const row = document.createElement('label');
        row.style.cssText = 'display:flex;gap:8px;align-items:flex-start;padding:6px 0;border-top:1px solid #eee;';
        const tick = document.createElement('input');
        tick.type = 'checkbox'; tick.checked = true; tick.style.cssText = 'width:20px;height:20px;flex:0 0 auto;';
        tick.onchange = () => { c.on = tick.checked; };
        const words = document.createElement('span');
        words.style.cssText = 'flex:1;min-width:0;overflow-wrap:anywhere;';
        const old = document.createElement('s'); old.textContent = c.from; old.style.color = '#c62828';
        const now = document.createElement('b'); now.textContent = c.to; now.style.color = '#1a7a3e';
        words.append(old, document.createElement('br'), now);
        row.append(tick, words);
        box.appendChild(row);
      });
      const save = button('✔ Save names', 'background:#1a7a3e;color:#fff;margin-top:8px;', () => {
        const items = getPriceList().items.map(x => Object.assign({}, x));
        changes.filter(c => c.on).forEach(c => {
          const item = items.find(x => x.name === c.from);
          // two services must not end up with the same name
          if(item && !items.some(x => x !== item && x.name.toLowerCase() === c.to.toLowerCase())) item.name = c.to;
        });
        setPriceList(items);
        box.style.display = 'none';
      });
      box.append(save, button('Cancel', 'background:#eef1f8;color:#14234d;margin-top:8px;', () => { box.style.display = 'none'; }));
    }catch(e){
      box.textContent = '';
      note('❌ ' + (/api key/i.test(e.message) ? 'The Gemini API key is wrong or disabled.' : e.message));
    }finally{
      btn.disabled = false;
    }
  };

  // a new bill must not receive the old bill's list
  window.avrokAiStop = function(){
    if(ctrl){ ctrl.abort(); ctrl = null; }
    added = [];
    people = [];
    $('aiFillBox').style.display = 'none';
  };

  window.avrokAiFill = function(which){
    if(ctrl) return; // already reading a photo
    if(form !== (FORMS[which] || FORMS.bill)){ added = []; people = []; $('aiFillBox').style.display = 'none'; }
    form = FORMS[which] || FORMS.bill;
    if(!getAiKey()){
      alert('First paste your Gemini API key. It is needed only once.');
      openAiChat(); openAiSettings();
      return;
    }
    chooseSource();
  };
  el('aiFillInput').addEventListener('change', async e => {
    const f = e.target.files[0];
    const picture = f && await crop(f);
    if(picture) scan(picture);
  });
  Object.values(FORMS).forEach(f => {
    el(f.box + 'aiFillStop').onclick = () => ctrl && ctrl.abort();
    el(f.box + 'aiFillUndo').onclick = undo;
    el(f.box + 'aiFillClose').onclick = () => { if(ctrl) ctrl.abort(); el(f.box + 'aiFillBox').style.display = 'none'; };
  });
})();
