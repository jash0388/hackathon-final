// DeepFace Detector - Content Script
// Scans images on the current webpage for deepfake detection

// Content script — offline-ready TF loading, model load, image scanning, prediction, and clearBorders

(function () {
  'use strict';

  const MODEL_PATH = 'model/model.json';
  const TF_LOCAL_PATH = 'libs/tf.min.js';
  const INPUT_SIZE = 224;

  let model = null;
  let isScanning = false;

  async function loadModelSafe() {
    try {
      model = await tf.loadLayersModel(chrome.runtime.getURL(MODEL_PATH));
      return model;
    } catch (err) {
      const msg = 'Model failed to load: ' + (err && err.message ? err.message : String(err));
      chrome.runtime.sendMessage({ type: 'scanError', message: msg });
      throw err;
    }
  }

  // Interpret raw model output array to extract probability that image is FAKE.
  function interpretPredictionData(data) {
    if (!data || data.length === 0) return null;
    if (data.length === 1) return data[0];
    const sum = data.reduce((a, b) => a + b, 0);
    if (Math.abs(sum - 1.0) < 0.2) {
      // likely softmax; assume last value corresponds to FAKE probability
      return data[data.length - 1];
    }
    // fallback: last value
    return data[data.length - 1];
  }

  function getAllImages() {
    return Array.from(document.querySelectorAll('img')).filter(img => {
      return img.naturalWidth >= 64 && img.naturalHeight >= 64 && !img.src.startsWith('data:image/svg');
    });
  }

  function markImage(img, isFake) {
    try {
      if (!img.dataset.originalBorder) img.dataset.originalBorder = img.style.border || '';
      img.style.border = isFake ? '3px solid red' : '3px solid #00c853';
      img.dataset.deepfaceMarked = isFake ? 'fake' : 'real';
    } catch (e) {
      // silent
    }
  }

  function clearAllMarks() {
    const marked = document.querySelectorAll('[data-deepface-marked]');
    marked.forEach(img => {
      try {
        if (img.dataset.originalBorder !== undefined) {
          img.style.border = img.dataset.originalBorder;
          delete img.dataset.originalBorder;
        } else {
          img.style.border = '';
        }
        delete img.dataset.deepfaceMarked;
        delete img.dataset._deepfaceScanned;
      } catch (e) {
        // ignore
      }
    });
  }

  async function predictForImage(img) {
    // safe image -> tensor conversion
    let tensor;
    try {
      tensor = tf.browser.fromPixels(img)
        .resizeBilinear([INPUT_SIZE, INPUT_SIZE])
        .toFloat()
        .div(255.0)
        .expandDims();
    } catch (err) {
      // cross-origin or other issue — skip this image
      return null;
    }

    try {
      // Use tidy to ensure intermediate tensors are cleaned; clone output so we can await data outside tidy
      const output = tf.tidy(() => {
        const r = model.predict(tensor);
        return Array.isArray(r) ? r.map(x => x.clone()) : r.clone();
      });

      let dataArr = [];
      if (Array.isArray(output)) {
        for (const t of output) {
          const d = Array.from(await t.data());
          dataArr.push(...d);
          try { if (t.dispose) t.dispose(); } catch (e) {}
        }
      } else {
        dataArr = Array.from(await output.data());
        try { if (output.dispose) output.dispose(); } catch (e) {}
      }

      try { if (tensor && typeof tensor.dispose === 'function') tensor.dispose(); } catch (e) {}

      const probFake = interpretPredictionData(dataArr);
      if (probFake === null || Number.isNaN(probFake)) return null;
      const isFake = probFake >= 0.5;
      const confidence = Math.round(probFake * 1000) / 10;
      return { isFake, confidence };
    } catch (err) {
      try { if (tensor && typeof tensor.dispose === 'function') tensor.dispose(); } catch (e) {}
      return null;
    }
  }

  async function startScan() {
    if (isScanning) return;
    isScanning = true;

    // Load TF (should already be available when script onload fired)
    if (typeof window.tf === 'undefined') {
      chrome.runtime.sendMessage({ type: 'scanError', message: 'TensorFlow.js library is not available' });
      isScanning = false;
      return;
    }

    try {
      if (!model) await loadModelSafe();
    } catch (err) {
      isScanning = false;
      return;
    }

    const images = getAllImages();
    let fakeCount = 0;
    let realCount = 0;
    let total = 0;

    for (const img of images) {
      try {
        if (img.dataset._deepfaceScanned) continue;
        img.dataset._deepfaceScanned = '1';

        const res = await predictForImage(img);
        if (!res) continue;

        markImage(img, res.isFake);
        total++;
        if (res.isFake) fakeCount++; else realCount++;
      } catch (e) {
        // continue on error per-image
        continue;
      }
    }

    // Also scan current frames from video elements (if available)
    try {
      const videos = Array.from(document.getElementsByTagName('video')).filter(v => v && v.videoWidth >= 64 && v.videoHeight >= 64);
      for (const v of videos) {
        try {
          if (v.dataset && v.dataset._deepfaceScanned) continue;
          v.dataset._deepfaceScanned = '1';

          const canvas = document.createElement('canvas');
          canvas.width = INPUT_SIZE;
          canvas.height = INPUT_SIZE;
          const ctx = canvas.getContext('2d');
          try {
            ctx.drawImage(v, 0, 0, INPUT_SIZE, INPUT_SIZE);
          } catch (err) {
            continue; // could be cross-origin or unavailable frame
          }

          let tensor = null;
          try {
            tensor = tf.browser.fromPixels(canvas)
              .resizeBilinear([INPUT_SIZE, INPUT_SIZE])
              .toFloat()
              .div(255.0)
              .expandDims();
          } catch (err) {
            try { if (tensor && typeof tensor.dispose === 'function') tensor.dispose(); } catch (e) {}
            continue;
          }

          try {
            const output = model.predict(tensor);
            const data = await output.data();
            try { if (output && typeof output.dispose === 'function') output.dispose(); } catch (e) {}
            try { if (tensor && typeof tensor.dispose === 'function') tensor.dispose(); } catch (e) {}
            if (!data || data.length === 0) continue;
            const probFake = data.length === 1 ? data[0] : data[data.length - 1];
            const isFake = probFake >= 0.5;
            // mark video element
            try {
              if (v.dataset.originalBorder === undefined) v.dataset.originalBorder = v.style.border || '';
              v.style.border = isFake ? '3px solid red' : '3px solid #00c853';
              v.dataset.deepfaceMarked = isFake ? 'fake' : 'real';
            } catch (e) {}

            total++;
            if (isFake) fakeCount++; else realCount++;
          } catch (err) {
            try { if (tensor && typeof tensor.dispose === 'function') tensor.dispose(); } catch (e) {}
            continue;
          }
        } catch (e) {
          continue;
        }
      }
    } catch (e) {
      // ignore top-level video scanning errors
    }

    chrome.runtime.sendMessage({ type: 'scanResults', total, fake: fakeCount, real: realCount });
    isScanning = false;
  }

  // Handle messages from popup
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message || !message.type) return;

    if (message.type === 'startScan') {
      // ensure TF is injected locally if needed
      if (typeof window.tf === 'undefined') {
        const script = document.createElement('script');
        script.src = chrome.runtime.getURL(TF_LOCAL_PATH);
        script.onload = async () => {
          try {
            await startScan();
          } catch (e) {
            chrome.runtime.sendMessage({ type: 'scanError', message: 'Scan failed: ' + (e && e.message ? e.message : String(e)) });
          }
        };
        script.onerror = () => {
          chrome.runtime.sendMessage({ type: 'scanError', message: 'Failed to load local TensorFlow library' });
        };
        document.head.appendChild(script);
      } else {
        startScan();
      }

      sendResponse({ started: true });
      return true;
    }

    if (message.type === 'clearBorders') {
      clearAllMarks();
      sendResponse({ cleared: true });
      return true;
    }
  });

  // keep a minimal footprint
})();
