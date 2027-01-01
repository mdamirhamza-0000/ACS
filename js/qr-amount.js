// Asks for an amount when the QR button is tapped before anything is billed.
function askQrAmount(done){
  const box = document.createElement('div');
  box.id = 'qrAmountBox';
  box.style.cssText = 'position:fixed;inset:0;z-index:10000;background:rgba(8,18,45,.65);display:flex;align-items:center;justify-content:center;padding:20px';
  box.innerHTML = '<form novalidate style="width:100%;max-width:320px;background:#fff;border-radius:16px;padding:22px;box-shadow:0 10px 30px rgba(0,0,0,.3)">' +
    '<label for="qrAmountInput" style="display:block;margin:0 0 10px;font-weight:800;font-size:18px;color:#1c3d8c">QR Amount (₹)</label>' +
    '<input id="qrAmountInput" type="number" inputmode="decimal" min="1" step="any" placeholder="Enter amount" autocomplete="off" style="width:100%;box-sizing:border-box;font-size:24px;padding:12px;border:2px solid #1c3d8c;border-radius:10px">' +
    '<div id="qrAmountError" style="color:#c62828;font-size:13px;min-height:20px;margin:4px 0"></div>' +
    '<div style="display:flex;gap:10px">' +
    '<button type="button" id="qrAmountCancel" style="flex:1;padding:12px;border:0;border-radius:10px;background:#e4e7ee;color:#333;font-weight:700;font-size:15px">Cancel</button>' +
    '<button type="submit" style="flex:1.4;padding:12px;border:0;border-radius:10px;background:#1c3d8c;color:#fff;font-weight:700;font-size:15px">Generate QR</button>' +
    '</div></form>';
  document.body.appendChild(box);
  const input = box.querySelector('input');
  box.querySelector('#qrAmountCancel').onclick = () => box.remove();
  box.querySelector('form').onsubmit = e => {
    e.preventDefault();
    const amount = Math.round(parseFloat(input.value) * 100) / 100;
    if(!(amount > 0)){ box.querySelector('#qrAmountError').textContent = 'Please enter an amount.'; return; }
    box.remove();
    done(amount);
  };
  input.focus();
}
