(() => {
  'use strict';
  const scanBtn = document.getElementById('scanBtn');
  const resultEl = document.getElementById('result');

  function setStatus(text) {
    resultEl.textContent = 'Status: ' + text;
  }

  scanBtn.addEventListener('click', async () => {
    try {
      setStatus('capturing screen...');
      scanBtn.disabled = true;
      // Request main process to capture primary screen and run inference
      const res = await window.electronAPI.scanScreen();
      if (!res) {
        setStatus('no result');
        resultEl.textContent = 'Status: no result';
      } else if (res.error) {
        setStatus('error');
        resultEl.textContent = 'Status: Error — ' + res.error;
      } else {
        // Show exact probability and formatted confidence
        const prob = typeof res.probability === 'number' ? res.probability : null;
        const confidence = typeof res.confidence === 'number' ? res.confidence : null;
        const label = (res.isFake ? 'Fake' : 'Real');
        const pct = confidence !== null ? confidence + '%' : (prob !== null ? Math.round(prob * 10000) / 100 + '%' : '');
        setStatus(`${label} — ${pct}`);
        resultEl.textContent = `Status: ${label} — ${pct}\nProbability: ${prob !== null ? prob : 'N/A'}`;
      }
    } catch (e) {
      setStatus('error');
      resultEl.textContent = 'Status: Error — ' + (e && e.message ? e.message : String(e));
    } finally {
      scanBtn.disabled = false;
    }
  });

  // Auto-scan loop when window is focused — every 5 seconds
  let autoScanInterval = null;
  function startAutoScan() {
    if (autoScanInterval) return;
    autoScanInterval = setInterval(() => scanBtn.click(), 5000);
  }
  function stopAutoScan() {
    if (!autoScanInterval) return;
    clearInterval(autoScanInterval);
    autoScanInterval = null;
  }

  window.addEventListener('focus', startAutoScan);
  window.addEventListener('blur', stopAutoScan);
  // start immediately
  startAutoScan();

})();
