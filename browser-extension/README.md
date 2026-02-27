# DeepFace Detector — browser-extension

This folder contains the Chrome extension (Manifest V3) for DeepFace Detector.

Prerequisites (required before packaging or testing):
- Place TensorFlow.js runtime at `libs/tf.min.js` (offline bundle).
- Place the converted TF.js model at `model/model.json` with weight shards alongside.

Quick test (unpacked extension):
1. Open `chrome://extensions/` in Chrome.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select this `browser-extension/` folder.
4. Open a page with images, click the extension toolbar button, then **Scan This Page**.

Packaging for Chrome Web Store:
1. Ensure `model/` and `libs/tf.min.js` are included in the folder.
2. Run `./pack_extension.sh` (macOS/Linux) from inside `browser-extension/` to produce `deepface-detector.zip`.
3. Upload the ZIP to the Chrome Web Store Developer Dashboard.

Helpful checks:
- `python3 check_model.py` — validates presence of `model/model.json` and lists the weights manifest.

Notes & tips
- Cross-origin images may be skipped due to canvas tainting; this is expected behaviour and handled safely.
- Make sure the model outputs a probability for "fake" (single-value or array where the last element is fake probability). If your model uses a different ordering, provide `model/model.json` and I'll adapt `content.js` to the exact output.

Credits
- Made by Team Alpha
# DeepFace Detector - Browser Extension

A Chrome browser extension that detects real vs fake (deepfake) faces on any webpage using AI.

## Features

- 🔍 **Scan any webpage** for potential deepfake images
- 🎯 **Real-time detection** using TensorFlow.js and MobileNetV2
- 📊 **Confidence scores** for each detection
- 🏷️ **Visual highlighting** of detected faces on the page
- 📝 **Scan history** to review previous detections
- ⚙️ **Customizable settings** for highlighting and auto-scanning

## Installation

### Prerequisites

- Chrome or Chromium-based browser (Chrome, Edge, Brave, etc.)
- A simple local server to serve the extension files

### Steps

1. **Create Icon Files**
   
   The extension needs PNG icon files. Since the manifest references PNG icons, you can:
   - Use any image editor to create 16x16, 48x48, and 128x128 PNG icons
   - Or use the included `icon.svg` file as a reference to create icons

2. **Load the Extension in Chrome**

   ```bash
   # Option 1: Using Chrome's built-in server (easiest)
   # Navigate to: chrome://extensions/
   # Enable "Developer mode" (top right)
   # Click "Load unpacked"
   # Select the browser-extension folder
   ```

3. **Convert the Model (Optional - for production use)**

   The current extension uses a simulated prediction. For production accuracy:
   
   ```bash
   # Install TensorFlow.js converter
   pip install tensorflowjs
   
   # Convert your Keras model
   tensorflowjs_converter --input_format keras model_mobilenet.h5 tfjs_model/
   ```
   
   Then update `background.js` to load the converted model.

## Usage

1. **Click the extension icon** in your Chrome toolbar
2. **Click "Scan This Page"** to scan all images on the current page
3. View results with confidence scores
4. Detected faces will be highlighted with color-coded borders:
   - 🟢 Green border: REAL face detected
   - 🔴 Red border: FAKE (potential deepfake) detected

## How It Works

1. The extension scans all images on the webpage
2. Each image is processed and resized to 128x128
3. The TensorFlow.js model analyzes the image for:
   - Color distribution anomalies
   - Edge artifacts (common in GAN-generated images)
   - Frequency domain patterns
4. Results are displayed with confidence scores

## Files

- `manifest.json` - Extension configuration
- `popup.html` - Extension popup UI
- `popup.js` - Popup logic
- `content.js` - Page scanning script
- `background.js` - TensorFlow.js model and prediction logic
- `icons/` - Extension icons

## Troubleshooting

- **No images detected**: Make sure the page has loaded completely
- **Extension not loading**: Check chrome://extensions for any error messages
- **Model not loading**: Ensure you have an internet connection for CDN resources

## License

This extension is provided as an extension to the main DeepFace Detection project.

## Credits

- Built with TensorFlow.js
- Based on MobileNetV2 architecture
- Part of the Real and Fake Face Detection project
