// Routes the website's downloads to the native saveFile() method.
(function () {
  if (!window.AvrokNative || window.__avrokBridge) return;
  window.__avrokBridge = true;

  function save(url, filename, open) {
    fetch(url).then(function (r) { return r.blob(); }).then(function (blob) {
      var reader = new FileReader();
      reader.onload = function () {
        var data = String(reader.result);
        window.AvrokNative.saveFile(data.substring(data.indexOf(',') + 1),
          filename || '', blob.type || '', !!open);
      };
      reader.readAsDataURL(blob);
    }).catch(function (e) { console.warn('Download failed', e); });
  }

  // The website already calls this interface when it is present.
  window.median = { share: { downloadFile: function (o) {
    save(o.url, o.filename, o.open);
  } } };

  // Plain <a download> links with data: or blob: URLs.
  function isFile(a) { return a.hasAttribute('download') && /^(data|blob):/.test(a.href); }
  var click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (isFile(this)) return save(this.href, this.download, true);
    return click.apply(this, arguments);
  };
  var dispatch = HTMLAnchorElement.prototype.dispatchEvent;
  HTMLAnchorElement.prototype.dispatchEvent = function (ev) {
    if (ev.type === 'click' && isFile(this)) { save(this.href, this.download, true); return true; }
    return dispatch.apply(this, arguments);
  };
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a[download]');
    if (a && isFile(a)) { ev.preventDefault(); save(a.href, a.download, true); }
  }, true);
})();
