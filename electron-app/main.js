// Clean single-file main process implementation.
const { app, BrowserWindow, ipcMain, screen, desktopCapturer } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');

let tf = null;
let model = null;
let mainWin = null;
let overlayWin = null;

function createWindow() {
  mainWin = new BrowserWindow({
    width: 360,
    height: 160,
    minWidth: 320,
    minHeight: 140,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: true,
    title: 'DeepFace Floater',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  mainWin.loadFile(path.join(__dirname, 'index.html'));
}

function createOverlayWindow() {
  try {
    const { width, height } = screen.getPrimaryDisplay().size;
    overlayWin = new BrowserWindow({
      x: 0,
      y: 0,
      width,
      height,
      transparent: true,
      frame: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      focusable: false,
      fullscreenable: false,
      resizable: true,
      hasShadow: false,
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        contextIsolation: true,
        nodeIntegration: false
      }
    });
    overlayWin.setIgnoreMouseEvents(true);
    overlayWin.loadFile(path.join(__dirname, 'overlay.html'));
    overlayWin.setAlwaysOnTop(true, 'screen-saver');
  } catch (e) {
    console.warn('Failed to create overlay window', e);
    overlayWin = null;
  }
}

async function tryLoadTfModel() {
  if (!tf) {
    try { tf = require('@tensorflow/tfjs-node'); console.log('tfjs-node loaded'); } catch (e) { tf = null; }
  }
  if (tf && !model) {
    try {
      const modelPath = path.join(__dirname, 'model', 'model.json');
      if (fs.existsSync(modelPath)) { model = await tf.loadLayersModel('file://' + modelPath); console.log('Loaded model:', modelPath); }
    } catch (e) { console.error('Model load error', e); model = null; }
  }
  return { tf, model };
}

async function capturePrimaryScreenPng() {
  const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1280, height: 720 } });
  if (!sources || sources.length === 0) throw new Error('No screen sources');
  return sources[0].thumbnail.toPNG();
}

function choosePythonExecutable() {
  const candidates = [path.resolve(__dirname, '..', '.venv', 'bin', 'python'), path.resolve(__dirname, '..', '.venv', 'bin', 'python3'), 'python3', 'python'];
  for (const c of candidates) { try { if (fs.existsSync(c)) return c; } catch (e) {} }
  return 'python3';
}

function runPythonInfer(imagePath) {
  return new Promise((resolve) => {
    const py = choosePythonExecutable();
    const script = path.join(__dirname, 'python_infer.py');
    const child = spawn(py, [script, imagePath], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    child.stdout.on('data', (c) => (out += c.toString()));
    child.stderr.on('data', (c) => (err += c.toString()));
    child.on('close', () => {
      if (err) console.error('python stderr:', err);
      // Try to parse last JSON-looking line first (robust to logs)
      const lines = out.split(/\r?\n/).filter(Boolean);
      let parsed = null;
      for (let i = lines.length - 1; i >= 0; i--) {
        const line = lines[i].trim();
        if (!line) continue;
        try { parsed = JSON.parse(line); break; } catch (e) { continue; }
      }
      if (!parsed) {
        // fallback: extract first JSON object from output
        const m = out.match(/\{[\s\S]*\}/);
        if (m) {
          try { parsed = JSON.parse(m[0]); }
          catch (e) { /* ignore */ }
        }
      }
      if (parsed) resolve({ success: true, data: parsed });
      else resolve({ success: false, error: 'python parse error', raw: out, stderr: err });
    });
  });
}

app.whenReady().then(async () => { await tryLoadTfModel(); createWindow(); createOverlayWindow(); app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); }); });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

ipcMain.handle('scan-screen', async () => {
  try {
    const pngBuffer = await capturePrimaryScreenPng();
    await tryLoadTfModel();
    if (tf && model) {
      const imgTensor = tf.node.decodeImage(pngBuffer, 3);
      const input = tf.tidy(() => tf.image.resizeBilinear(imgTensor, [224, 224]).div(255.0).expandDims(0));
      const output = model.predict(input);
      let outData = Array.from(await output.data()); if (output.dispose) output.dispose();
      const prob = (outData && outData.length > 0) ? outData[outData.length - 1] : null;
      if (prob === null || Number.isNaN(Number(prob))) {
        console.error('Model produced no numeric probability', { outData });
        return { error: 'model produced no numeric probability', details: { outData } };
      }
      try { input.dispose(); } catch (e) {} try { imgTensor.dispose(); } catch (e) {}
      return { isFake: prob !== null ? prob >= 0.5 : null, confidence: prob !== null ? Math.round(prob * 10000) / 100 : null, probability: prob };
    }
    // Python fallback
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'df-'));
    const tmpPath = path.join(tmp, `screen-${Date.now()}.png`);
    fs.writeFileSync(tmpPath, pngBuffer);
    const py = await runPythonInfer(tmpPath);
    try { fs.unlinkSync(tmpPath); } catch (e) {} try { fs.rmdirSync(tmp); } catch (e) {}
    if (!py.success) return { error: py.error || 'python failed', details: py };
    const data = py.data || {};
    if (typeof data.probability !== 'number') return { error: 'python fallback returned no numeric probability', details: data };
    return { isFake: !!data.is_fake, confidence: data.confidence || null, probability: data.probability };
  } catch (err) { return { error: 'scan-screen failed: ' + (err && err.message ? err.message : String(err)) }; }
});

ipcMain.handle('infer-screen', async (event, pngBuffer) => {
  try {
    if (!pngBuffer || !(pngBuffer instanceof Buffer)) return { error: 'invalid png buffer' };
    await tryLoadTfModel();
    if (tf && model) {
      const imgTensor = tf.node.decodeImage(pngBuffer, 3);
      const resized = tf.image.resizeBilinear(imgTensor, [224, 224]).div(255.0).expandDims(0);
      const output = model.predict(resized);
      const outData = Array.from(await output.data()); if (output.dispose) output.dispose();
      try { resized.dispose(); } catch (e) {} try { imgTensor.dispose(); } catch (e) {}
      const prob = (outData && outData.length > 0) ? outData[outData.length - 1] : null;
      if (prob === null || Number.isNaN(Number(prob))) {
        console.error('Model produced no numeric probability', { outData });
        return { error: 'model produced no numeric probability', details: { outData } };
      }
      return { isFake: prob !== null ? prob >= 0.5 : null, confidence: prob !== null ? Math.round(prob * 10000) / 100 : null, probability: prob };
    }
    // python fallback
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'df-'));
    const tmpPath = path.join(tmp, `buf-${Date.now()}.png`);
    fs.writeFileSync(tmpPath, pngBuffer);
    const py = await runPythonInfer(tmpPath);
    try { fs.unlinkSync(tmpPath); } catch (e) {} try { fs.rmdirSync(tmp); } catch (e) {}
    if (!py.success) return { error: py.error || 'python failed', details: py };
    const data = py.data || {};
    return { isFake: !!data.is_fake, confidence: data.confidence || null, probability: data.probability || null };
  } catch (err) { return { error: 'infer-screen failed: ' + (err && err.message ? err.message : String(err)) }; }
});

ipcMain.handle('scan-page', async (event, dataUrl) => {
  if (!dataUrl || typeof dataUrl !== 'string') return { error: 'Invalid image data' };
  const match = dataUrl.match(/^data:(image\/(png|jpeg|jpg));base64,(.+)$/);
  if (!match) return { error: 'Unsupported image format' };
  const buf = Buffer.from(match[3], 'base64');
  await tryLoadTfModel(); if (!tf || !model) return { error: 'tfjs-node or model not available for scan-page' };
  try {
    const imgTensor = tf.node.decodeImage(buf, 3);
    const [imgH, imgW] = imgTensor.shape.slice(0,2);
    const cols = 4, rows = 3; const cellW = Math.floor(imgW/cols), cellH = Math.floor(imgH/rows);
    let best = { prob: -1, bbox: null };
    for (let ry=0; ry<rows; ry++) for (let rx=0; rx<cols; rx++) {
      const x = rx*cellW, y = ry*cellH; const w = Math.min(cellW, imgW-x), h = Math.min(cellH, imgH-y);
      const crop = tf.tidy(()=>{ const c = imgTensor.slice([y,x,0],[h,w,3]); return tf.image.resizeBilinear(c.expandDims(0), [224,224]).div(255.0); });
      const out = model.predict(crop); const data = Array.from(await out.data()); if (out.dispose) out.dispose(); try { crop.dispose(); } catch(e){}
      const prob = (data && data.length>0)? data[data.length-1]*100 : 0; if (prob>best.prob) best = { prob, bbox:{x,y,w,h} };
    }
    try { imgTensor.dispose(); } catch(e){}
    if (best.prob<0) return { error:'No predictions' };
    const isFake = best.prob>=50; const confidence = Math.round(best.prob*100)/100; const res = { isFake, confidence, probability: best.prob/100, bbox: best.bbox, imgW, imgH };
    if (overlayWin && overlayWin.webContents) overlayWin.webContents.send('overlay-data', res);
    return res;
  } catch (err) { return { error: 'Scan failed: '+(err&&err.message?err.message:String(err)) }; }
});

