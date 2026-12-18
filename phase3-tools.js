
/* CEYLON LEGACY POS - Phase 3
   iPhone camera barcode scanning
   USB / Bluetooth HID scanner support
   Product barcode field
   80mm receipt print styling
*/

(() => {
  'use strict';

  if (window.CL_PHASE3_LOADED) return;
  window.CL_PHASE3_LOADED = true;

  const $ = (s, root = document) => root.querySelector(s);

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));

  let cameraControls = null;
  let scannerLoading = null;

  function notify(message) {
    if (typeof window.toast === 'function') {
      window.toast(message);
    } else {
      alert(message);
    }
  }

  const style = document.createElement('style');

  style.textContent = `
    .cl-scan-panel {
      display:grid;
      gap:10px;
      padding:13px;
      margin-bottom:14px;
      border:1px solid var(--line);
      border-radius:11px;
      background:#fbfaf7;
    }

    .cl-scan-row {
      display:flex;
      gap:8px;
      flex-wrap:wrap;
    }

    .cl-scan-row .field {
      flex:1;
      min-width:150px;
    }

    .cl-camera-wrap {
      display:none;
      background:#111;
      border-radius:10px;
      padding:8px;
      max-width:420px;
    }

    .cl-camera-wrap video {
      display:block;
      width:100%;
      max-height:300px;
      object-fit:cover;
      border-radius:7px;
    }

    .cl-scan-help {
      font-size:11px;
      color:var(--muted);
    }

    @page {
      margin:3mm;
    }

    @media print {
      #printArea {
        width:74mm!important;
        padding:0!important;
        margin:0!important;
      }

      .receipt {
        width:74mm!important;
        max-width:74mm!important;
        margin:0!important;
        font-size:11px!important;
      }

      .receipt h2 {
        font-size:16px!important;
      }

      .receipt table {
        font-size:10px!important;
      }
    }
  `;

  document.head.appendChild(style);

  // Stop camera and release resources.
  function stopCamera() {
    if (cameraControls) {
      try {
        cameraControls.stop();
      } catch (e) {
        console.warn(e);
      }

      cameraControls = null;
    }

    const wrap = $('.cl-camera-wrap');
    const video = $('#clBarcodeVideo');

    if (video) {
      video.pause();
      video.srcObject = null;
    }

    if (wrap) {
      wrap.style.display = 'none';
    }
  }

  // Load ZXing browser library only when required.
  function loadZXing() {
    if (window.ZXingBrowser?.BrowserMultiFormatReader) {
      return Promise.resolve();
    }

    if (scannerLoading) return scannerLoading;

    scannerLoading = new Promise((resolve, reject) => {
      const script = document.createElement('script');

      script.src =
        'https://unpkg.com/@zxing/browser@0.2.1/umd/zxing-browser.min.js';

      script.onload = () => {
        if (window.ZXingBrowser?.BrowserMultiFormatReader) {
          resolve();
        } else {
          reject(new Error('ZXing did not initialize'));
        }
      };

      script.onerror = () => {
        reject(new Error('Could not load ZXing'));
      };

      document.head.appendChild(script);
    }).catch(error => {
      scannerLoading = null;
      throw error;
    });

    return scannerLoading;
  }

  // Find matching product by barcode or SKU.
  function findProduct(code) {
    const value = String(code || '').trim().toLowerCase();

    if (!value) return null;

    const products =
      typeof db !== 'undefined' ? db.products : [];

    return products.find(p =>
      String(p.barcode || '').trim().toLowerCase() === value ||
      String(p.sku || '').trim().toLowerCase() === value
    ) || null;
  }

  // Add scanned product to invoice.
  function addScannedCode() {
    const input = $('#clBarcodeInput');

    if (!input) return;

    const code = input.value.trim();

    if (!code) return;

    const product = findProduct(code);

    if (!product) {
      notify('Barcode not found. Add the barcode to the product first.');
      input.focus();
      return;
    }

    if (typeof window.addCart === 'function') {
      window.addCart(product.id);
      input.value = '';
      input.focus();
    } else {
      notify('Billing system is not ready. Please try again.');
    }
  }

  // Start camera using ZXing.
  async function startCamera() {
    const wrap = $('.cl-camera-wrap');
    const video = $('#clBarcodeVideo');

    if (!wrap || !video) return;

    if (!navigator.mediaDevices?.getUserMedia) {
      notify('Camera access is unavailable. Open the POS using HTTPS Safari.');
      return;
    }

    stopCamera();

    try {
      notify('Loading camera scanner...');

      await loadZXing();

      const Reader =
        window.ZXingBrowser.BrowserMultiFormatReader;

      const reader = new Reader();

      wrap.style.display = 'block';

      cameraControls = await reader.decodeFromConstraints(
        {
          audio: false,
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 }
          }
        },
        video,
        (result, error) => {
          if (!result) return;

          const code = result.getText();

          stopCamera();

          const input = $('#clBarcodeInput');

          if (input) {
            input.value = code;
            addScannedCode();
          }
        }
      );

    } catch (error) {
      console.error('Camera scanner error:', error);

      stopCamera();

      notify(
        'Camera could not start. Check Safari camera permission and try again.'
      );
    }
  }

  // Add barcode scanner to billing screen.
  function addBillingScanner() {
    const panel = $('.bill-layout > .panel');

    if (!panel || $('#clScanPanel', panel)) return;

    const box = document.createElement('div');

    box.className = 'cl-scan-panel';
    box.id = 'clScanPanel';

    box.innerHTML = `
      <div>
        <b>Barcode scanner</b>

        <div class="cl-scan-help">
          Scan a product barcode, or enter its barcode / SKU.
          USB and Bluetooth HID scanners are supported.
        </div>
      </div>

      <div class="cl-scan-row">
        <input
          class="field"
          id="clBarcodeInput"
          autocomplete="off"
          placeholder="Scan or enter barcode / SKU"
        >

        <button
          class="btn gold"
          type="button"
          id="clAddBarcode"
        >
          Add item
        </button>

        <button
          class="btn light"
          type="button"
          id="clStartCamera"
        >
          Use camera
        </button>
      </div>

      <div class="cl-camera-wrap">
        <video
          id="clBarcodeVideo"
          playsinline
          muted
          autoplay
        ></video>

        <button
          class="btn small"
          type="button"
          id="clStopCamera"
          style="margin-top:7px"
        >
          Stop camera
        </button>
      </div>
    `;

    const toolbar = $('.toolbar', panel);

    panel.insertBefore(box, toolbar || panel.firstChild);

    $('#clAddBarcode').addEventListener(
      'click',
      addScannedCode
    );

    $('#clBarcodeInput').addEventListener(
      'keydown',
      event => {
        if (event.key === 'Enter') {
          event.preventDefault();
          addScannedCode();
        }
      }
    );

    $('#clStartCamera').addEventListener(
      'click',
      startCamera
    );

    $('#clStopCamera').addEventListener(
      'click',
      stopCamera
    );
  }

  // Add barcode field to product form.
  const originalProductForm = window.productForm;

  if (typeof originalProductForm === 'function') {
    window.productForm = function(id) {
      originalProductForm(id);

      const form = $('#productForm');

      if (!form || $('[name="barcode"]', form)) return;

      const products =
        typeof db !== 'undefined' ? db.products : [];

      const product = products.find(x => x.id === id);

      const group = document.createElement('div');

      group.className = 'form-group';

      group.innerHTML = `
        <label>BARCODE (OPTIONAL)</label>

        <input
          class="field"
          name="barcode"
          value="${esc(product?.barcode || '')}"
          placeholder="EAN-13 / UPC / Code 128"
        >
      `;

      const actions = form.querySelector('.actions');

      form.insertBefore(group, actions || null);
    };
  }

  // Watch dynamically rendered billing screen.
  const view = $('#view');

  if (view) {
    new MutationObserver(() => {
      if ($('#billSearch')) {
        addBillingScanner();
      }
    }).observe(view, {
      childList: true,
      subtree: true
    });

    if ($('#billSearch')) {
      addBillingScanner();
    }
  }

  // Release camera when leaving the page.
  window.addEventListener('pagehide', stopCamera);

})();
