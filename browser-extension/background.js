// Minimal MV3 background service worker
// No DOM, no TensorFlow usage here — all ML logic runs in content scripts

chrome.runtime.onInstalled.addListener(() => {
  // installed
});

chrome.runtime.onStartup.addListener(() => {
  // startup
});

// This service worker acts only as a coordinator. Content scripts perform ML.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // Keep a thin pass-through API for future features
  if (message && message.type === 'ping') {
    sendResponse({ pong: true });
  }
});
