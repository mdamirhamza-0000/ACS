// App update popup for the Android app. A GitHub release "build-N" is published only
// when the Android code changes; web changes arrive through Vercel without this.
(function(){
  'use strict';
  const app = window.AvrokNative;
  if(!app || !app.saveFile) return; // only inside the AVROK Android app
  const API = 'https://api.github.com/repos/mdamirhamza-0000/ACS/releases/latest';
  // Apps older than the updater have no appBuild(): they are always out of date.
  const mine = app.appBuild ? Number(app.appBuild()) : 0;
  let box = null, latest = null, lastCheck = 0;

  const get = k => { try { return localStorage.getItem(k); } catch(e){ return null; } };
  const put = (k, v) => { try { localStorage.setItem(k, v); } catch(e){} };

  function status(text){ if(box) box.querySelector('[data-status]').textContent = text; }
  function busy(on){ if(box) box.querySelector('[data-go]').disabled = on; }

  function close(){ if(box){ box.remove(); box = null; } }

  function show(){
    close();
    box = document.createElement('div');
    box.style.cssText = 'position:fixed; inset:0; z-index:2147482000; background:rgba(0,0,0,.55); display:flex; align-items:center; justify-content:center; padding:20px;';
    box.innerHTML = '<div style="background:#fff; color:#111; border-radius:18px; padding:20px; width:100%; max-width:340px; font-family:system-ui,sans-serif;">'
      + '<h3 style="margin:0 0 8px; font-size:19px;">App update available</h3>'
      + '<p data-notes style="margin:0 0 12px; font-size:14px; color:#555;"></p>'
      + '<p data-status style="margin:0 0 12px; font-size:14px; font-weight:600;"></p>'
      + '<div style="display:flex; gap:10px;">'
      + '<button data-later style="flex:1; padding:12px; border-radius:12px; border:1px solid #ccc; background:#f4f4f4; color:#111; font-weight:700;">Later</button>'
      + '<button data-go style="flex:1; padding:12px; border-radius:12px; border:0; background:#0c1f4a; color:#fff; font-weight:700;">Update now</button>'
      + '</div></div>';
    box.querySelector('[data-notes]').textContent = latest.notes;
    box.querySelector('[data-later]').onclick = () => { put('avrokUpdateLater', String(latest.build)); close(); };
    box.querySelector('[data-go]').onclick = () => {
      if(app.installUpdate){ busy(true); status('Starting download...'); app.installUpdate(latest.url); }
      else { status('Download opens in your browser. Then tap the file to install.'); window.location.href = latest.url; }
    };
    document.body.appendChild(box);
  }

  // Called by the Android app while it downloads.
  window.__avrokUpdate = (state, percent) => {
    if(state === 'progress'){ status('Downloading... ' + percent + '%'); return; }
    busy(false);
    if(state === 'ready') status('Downloaded. Tap Install on the next screen.');
    else if(state === 'permission') status('Allow "Install unknown apps" for AVROK, come back and tap Update now again.');
    else status('Download failed. Check internet and try again.');
  };

  window.avrokCheckUpdate = async function(manual){
    lastCheck = Date.now();
    try {
      const r = await fetch(API, { headers: { Accept: 'application/vnd.github+json' } });
      if(!r.ok) throw new Error('http ' + r.status);
      const rel = await r.json();
      const m = /^build-(\d+)$/.exec(rel.tag_name || '');
      const apk = (rel.assets || []).find(a => /\.apk$/i.test(a.name));
      const build = m ? Number(m[1]) : 0;
      if(build > mine && apk){
        latest = { build, url: apk.browser_download_url, notes: String(rel.body || '').slice(0, 200) };
        if(manual || get('avrokUpdateLater') !== String(build)) show();
      } else if(manual) alert('The app is up to date.');
    } catch(e){
      if(manual) alert('Could not check for an update. Check your internet.');
    }
  };

  // The menu is further down the page than this script.
  const showMenuItem = () => { const btn = document.getElementById('updateMenuBtn'); if(btn) btn.style.display = ''; };
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', showMenuItem);
  else showMenuItem();
  setTimeout(() => window.avrokCheckUpdate(false), 3000);
  document.addEventListener('visibilitychange', () => {
    if(!document.hidden && Date.now() - lastCheck > 30 * 60 * 1000) window.avrokCheckUpdate(false);
  });
})();
