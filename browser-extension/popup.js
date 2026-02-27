// Popup controller — asks active tab to start scan and listens for results

const scanBtn = document.getElementById('scanBtn');
const clearBtn = document.getElementById('clearBtn');
const statusText = document.getElementById('statusText');
const totalCountEl = document.getElementById('totalCount');
const fakeCountEl = document.getElementById('fakeCount');
const realCountEl = document.getElementById('realCount');

scanBtn.addEventListener('click', async () => {
  statusText.textContent = 'Scanning...';
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) {
    statusText.textContent = 'No active tab';
    return;
  }

  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'startScan' });
  } catch (e) {
    console.error('Failed to send startScan to tab', e);
    statusText.textContent = 'Unable to contact page. Is the extension allowed on this site?';
  }
});

clearBtn.addEventListener('click', () => {
  // Ask the active tab to clear borders/marks
  (async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab) {
      statusText.textContent = 'No active tab';
      return;
    }
    try {
      await chrome.tabs.sendMessage(tab.id, { type: 'clearBorders' });
      // Reset UI counts locally
      totalCountEl.textContent = '0';
      fakeCountEl.textContent = '0';
      realCountEl.textContent = '0';
      statusText.textContent = 'Markings cleared';
    } catch (e) {
      statusText.textContent = 'Unable to clear markings on this page';
    }
  })();
});

// Receive results from content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || !message.type) return;
  if (message.type === 'scanResults') {
    totalCountEl.textContent = String(message.total || 0);
    fakeCountEl.textContent = String(message.fake || 0);
    realCountEl.textContent = String(message.real || 0);
    statusText.textContent = `Scan complete — ${message.total || 0} images analyzed`;
  }

  if (message.type === 'scanError') {
    statusText.textContent = message.message || 'Scan error';
  }
});
