(() => {
  const canvas = document.getElementById('overlayCanvas');
  const ctx = canvas.getContext('2d');

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();

  function clear() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  function drawBox(data) {
    clear();
    if (!data || !data.bbox) return;
    const { bbox, imgW = 1280, imgH = 720, isFake, confidence } = data;
    const sx = canvas.width / imgW;
    const sy = canvas.height / imgH;
    const x = Math.round(bbox.x * sx);
    const y = Math.round(bbox.y * sy);
    const w = Math.round(bbox.w * sx);
    const h = Math.round(bbox.h * sy);

    ctx.lineWidth = Math.max(3, Math.min(8, Math.round((canvas.width + canvas.height) / 600)));
    ctx.strokeStyle = isFake ? 'rgba(255,80,80,0.95)' : 'rgba(0,220,120,0.95)';
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.stroke();

    // label
    const label = `${isFake ? 'FAKE' : 'REAL'} ${confidence ? confidence + '%' : ''}`;
    ctx.font = '16px system-ui';
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    const tw = ctx.measureText(label).width + 10;
    ctx.fillRect(x, y - 26, tw, 22);
    ctx.fillStyle = '#fff';
    ctx.fillText(label, x + 5, y - 10);
  }

  // register listener exposed by preload
  if (window.overlayAPI && window.overlayAPI.onOverlay) {
    window.overlayAPI.onOverlay((data) => {
      try {
        if (!data) return clear();
        drawBox(data);
      } catch (e) {
        console.error('overlay draw error', e);
      }
    });
  }
})();
