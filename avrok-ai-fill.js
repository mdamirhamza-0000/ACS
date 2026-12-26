// AI fill: photo of a handwritten list (service name, times, fee) -> bill rows, filled while Gemini streams.
// Uses the owner's own Gemini key (hamburger menu > Gemini API Key); the photo goes straight to Google.
(function(){
  const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.8-flash'];
  const $ = id => document.getElementById(id);
  let ctrl = null;
  let added = []; // rows put in by the last scan, for Undo

  function prompt(){
    const names = getPriceList().items.map(x => x.name);
    return 'The photo is a handwritten list of AC / electrical services done for one customer. '
      + 'Read it and write one line for each service, exactly in this form:\n'
      + 'service name | number of times | fee for one time\n'
      + 'Write the service name in English letters. The number of times is 1 if it is not written. '
      + 'Leave the fee empty if no price is written; never guess a price. If only a total price is written for a line, divide it by the number of times. '
      + 'Do not include a grand total, date, customer name or phone number. No header, no numbering, no other text. '
      + 'If there is no list of services in the photo, write only NONE.'
      + (names.length ? '\nWhen a line means one of these known services, use that exact name: ' + names.join('; ') : '');
  }

  function shrink(file){
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 1600 / Math.max(img.width, img.height));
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

  function addService(line){
    const cells = line.replace(/^[\s\-*•]+|[`*]/g, '').split('|').map(c => c.trim());
    if(cells.length && !cells[0]) cells.shift();
    if(cells.length < 2 || !cells[0] || /^-+$|^service name$/i.test(cells[0])) return;
    const qty = number(cells[1]) || 1;
    const known = getPriceList().items.find(x => x.name.toLowerCase() === cells[0].toLowerCase());
    let fee = number(cells[2]);
    if(!(fee > 0)) fee = known ? known.price : 0;
    let tr = [...document.querySelectorAll('#itemsBody tr')].find(r =>
      !r.querySelector('.itemName').value.trim() && !(parseFloat(r.querySelector('.itemRate').value) > 0));
    const reused = !!tr;
    if(!tr){ addRow(); tr = $('itemsBody').lastElementChild; }
    tr.querySelector('.itemName').value = known ? known.name : cells[0];
    tr.querySelector('.itemQty').value = qty;
    const rate = tr.querySelector('.itemRate');
    rate.value = fee;
    if(!fee){
      rate.classList.add('ai-check');
      rate.addEventListener('input', () => rate.classList.remove('ai-check'), { once: true });
    }
    added.push({ tr, reused });
    calcTotal();
  }

  function undo(){
    added.forEach(({ tr, reused }) => {
      if(!tr.isConnected) return;
      if(reused && document.querySelectorAll('#itemsBody tr').length === 1){
        tr.querySelector('.itemName').value = '';
        tr.querySelector('.itemQty').value = 1;
        tr.querySelector('.itemRate').value = 0;
        tr.querySelector('.itemRate').classList.remove('ai-check');
        calcTotal();
      } else removeRow(tr.querySelector('.rm-btn'));
    });
    if(!document.querySelector('#itemsBody tr')) addRow();
    added = [];
    $('aiFillUndo').style.display = 'none';
    $('aiFillStatus').textContent = 'Removed the services added by AI.';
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
    $('aiFillBox').style.display = 'block';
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
      for(; done < upto; done++) addService(lines[done]);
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
      const missing = added.filter(a => a.tr.querySelector('.itemRate.ai-check')).length;
      status.textContent = added.length
        ? '✅ ' + added.length + ' services added in ' + ((Date.now() - started) / 1000).toFixed(1) + ' s. Please check them before making the bill.'
          + (missing ? ' Enter the fee where the box is red (' + missing + ').' : '')
        : 'No services could be read. Take a clear, straight photo of the list.';
      if(added.length) live.textContent = '';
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
        $('aiFillUndo').style.display = added.length ? '' : 'none';
      }
    }
  }

  // a new bill must not receive the old bill's list
  window.avrokAiStop = function(){
    if(ctrl){ ctrl.abort(); ctrl = null; }
    added = [];
    $('aiFillBox').style.display = 'none';
  };

  window.avrokAiFill = function(){
    if(ctrl) return; // already reading a photo
    if(!getAiKey()){
      alert('First paste your Gemini API key. It is needed only once.');
      openAiChat(); openAiSettings();
      return;
    }
    $('aiFillInput').value = '';
    $('aiFillInput').click();
  };
  $('aiFillInput').addEventListener('change', e => { const f = e.target.files[0]; if(f) scan(f); });
  $('aiFillStop').onclick = () => ctrl && ctrl.abort();
  $('aiFillUndo').onclick = undo;
  $('aiFillClose').onclick = () => { if(ctrl) ctrl.abort(); $('aiFillBox').style.display = 'none'; };
})();
