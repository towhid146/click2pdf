const openPostButton = document.querySelector('#open-post');
const status = document.querySelector('#status');

async function scanOpenPost() {
  openPostButton.disabled = true;
  status.textContent = '';
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !/^https:\/\/(?:www\.)?facebook\.com\//i.test(tab.url || '')) {
      throw new Error('Open a Facebook page first.');
    }
    await chrome.tabs.sendMessage(tab.id, { type: 'USE_OPEN_POST' });
    window.close();
  } catch (error) {
    status.textContent = error.message || 'Could not scan the post. Reload Facebook and try again.';
    openPostButton.disabled = false;
  }
}

openPostButton.addEventListener('click', scanOpenPost);
