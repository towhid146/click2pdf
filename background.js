const activeImageRequests = new Map();

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'CANCEL_EXPORT') {
    for (const [requestId, controller] of activeImageRequests) {
      if (requestId.startsWith(`${message.exportId}:`)) controller.abort();
    }
    sendResponse({ ok: true });
    return;
  }
  if (message?.type !== 'FETCH_IMAGE') return;

  const requestId = message.requestId || crypto.randomUUID();
  const controller = new AbortController();
  activeImageRequests.set(requestId, controller);

  (async () => {
    try {
      const url = new URL(message.url);
      if (url.protocol !== 'https:' || !/(^|\.)(fbcdn\.net|facebook\.com)$/.test(url.hostname)) {
        throw new Error('Unsupported image host');
      }
      const response = await fetch(url.href, { credentials: 'include', signal: controller.signal });
      if (!response.ok) throw new Error(`Image request failed (${response.status})`);
      const buffer = await response.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let binary = '';
      const chunkSize = 32 * 1024;
      for (let offset = 0; offset < bytes.length; offset += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
      }
      // Chrome extension messaging is JSON-serialized, so ArrayBuffer values
      // do not survive the trip to a content script. Base64 does.
      sendResponse({ ok: true, base64: btoa(binary), type: response.headers.get('content-type') || 'image/jpeg' });
    } catch (error) {
      sendResponse({ ok: false, cancelled: error.name === 'AbortError', error: error.name === 'AbortError' ? 'Export cancelled' : error.message });
    } finally {
      activeImageRequests.delete(requestId);
    }
  })();
  return true;
});
