/* CEYLON LEGACY POS – Phase 3 barcode tools
   Adds optional product barcodes, camera scanning where supported,
   keyboard/HID scanner input, and 80mm receipt print styling.
*/
(() => {
  'use strict';
  const $ = (s, root=document) => root.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let stream = null, scanLoop = false;

  const style = document.createElement('style');
  style.textContent = `
    .cl-scan-panel{display:grid;gap:10px;padding:13px;margin-bottom:14px;border:1px solid var(--line);border-radius:11px;background:#fbfaf7}
    .cl-scan-row{display:flex;gap:8px;flex-wrap:wrap}.cl-scan-row .field{flex:1;min-width:150px}
    .cl-camera-wrap{display:none;background:#111;border-radius:10px;padding:8px;max-width:420px}
    .cl-camera-wrap video{display:block;width:100%;max-height:260px;object-fit:cover;border-radius:7px}
    .cl-scan-help{font-size:11px;color:var(--muted)}
    @page{margin:3mm}
    @media print{#printArea{width:74mm!important;padding:0!important;margin:0!important}.receipt{width:74mm!important;max-width:74mm!important;margin:0!important;font-size:11px!important}.receipt h2{font-size:16px!important}.receipt table{font-size:10px!important}}
  `;
  document.head.appendChild(style);

  function stopCamera(){
    scanLoop = false;
    if(stream){ stream.getTracks().forEach(t=>t.stop()); stream=null; }
    const wrap=$('.cl-camera-wrap'); if(wrap) wrap.style.display='none';
  }

  function findProduct(code){
    const value=String(code||'').trim().toLowerCase();
    if(!value) return null;
    return (typeof db!=='undefined' ? db.products : []).find(p => String(p.barcode||'').trim().toLowerCase()===value || String(p.sku||'').trim().toLowerCase()===value) || null;
  }

  function addScannedCode(){
    const input=$('#clBarcodeInput'); if(!input) return;
    const code=input.value.trim();
    if(!code) return;
    const p=findProduct(code);
    if(!p){ if(window.toast) toast('Barcode not found. Add it to the product first.'); else alert('Barcode not found.'); return; }
    if(typeof window.addCart==='function') window.addCart(p.id);
    input.value=''; input.focus();
  }

  async function startCamera(){
    const wrap=$('.cl-camera-wrap'), video=$('#clBarcodeVideo');
    if(!navigator.mediaDevices?.getUserMedia){ toast('Camera scanning is not available in this browser. Use a USB/Bluetooth scanner or type the code.'); return; }
    if(!('BarcodeDetector' in window)){ toast('This browser does not support camera barcode detection. Use a scanner or type the code.'); return; }
    try{
      const detector=new BarcodeDetector({formats:['ean_13','ean_8','upc_a','upc_e','code_128','code_39','qr_code']});
      stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
      video.srcObject=stream; await video.play(); wrap.style.display='block'; scanLoop=true;
      const tick=async()=>{
        if(!scanLoop) return;
        try{const codes=await detector.detect(video); if(codes.length){ const code=codes[0].rawValue; stopCamera(); const input=$('#clBarcodeInput'); if(input){input.value=code;addScannedCode();} return; }}catch(e){}
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }catch(e){ stopCamera(); toast('Camera permission or camera access failed.'); }
  }

  function addBillingScanner(){
    const panel=$('.bill-layout > .panel');
    if(!panel || $('#clScanPanel',panel)) return;
    const box=document.createElement('div'); box.className='cl-scan-panel'; box.id='clScanPanel';
    box.innerHTML=`<div><b>Barcode scanner</b><div class="cl-scan-help">Scan a product barcode, or enter its barcode / SKU. A USB or Bluetooth HID scanner types into this field.</div></div>
      <div class="cl-scan-row"><input class="field" id="clBarcodeInput" autocomplete="off" placeholder="Scan or enter barcode / SKU"><button class="btn gold" type="button" id="clAddBarcode">Add item</button><button class="btn light" type="button" id="clStartCamera">Use camera</button></div>
      <div class="cl-camera-wrap"><video id="clBarcodeVideo" playsinline muted></video><button class="btn small" type="button" id="clStopCamera" style="margin-top:7px">Stop camera</button></div>`;
    const toolbar=$('.toolbar',panel); panel.insertBefore(box,toolbar||panel.firstChild);
    $('#clAddBarcode').addEventListener('click',addScannedCode);
    $('#clBarcodeInput').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addScannedCode();}});
    $('#clStartCamera').addEventListener('click',startCamera);
    $('#clStopCamera').addEventListener('click',stopCamera);
  }

  // Add a barcode field to the existing product form without changing stored products.
  const originalProductForm=window.productForm;
  if(typeof originalProductForm==='function'){
    window.productForm=function(id){
      originalProductForm(id);
      const form=$('#productForm'); if(!form || $('[name="barcode"]',form)) return;
      const p=(typeof db!=='undefined' ? db.products : []).find(x=>x.id===id);
      const group=document.createElement('div'); group.className='form-group';
      group.innerHTML=`<label>BARCODE (OPTIONAL)</label><input class="field" name="barcode" value="${esc(p?.barcode||'')}" placeholder="EAN-13 / UPC / Code 128">`;
      const actions=form.querySelector('.actions'); form.insertBefore(group,actions||null);
    };
  }

  // Billing is rendered dynamically; observe the view so scanner controls appear on each visit.
  const view=$('#view');
  if(view){
    new MutationObserver(()=>{ if($('#billSearch')) addBillingScanner(); }).observe(view,{childList:true,subtree:true});
    if($('#billSearch')) addBillingScanner();
  }
  window.addEventListener('pagehide',stopCamera);
})();
