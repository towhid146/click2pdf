(() => {
  const toast = (message) => {
    document.querySelector('#fbpdf-toast')?.remove();
    const element = document.createElement('div');
    element.id = 'fbpdf-toast';
    element.textContent = message;
    document.documentElement.append(element);
    return element;
  };

  const imageCandidates = (post) => {
    const seen = new Set();
    return [...post.querySelectorAll('img')].filter((image) => {
      const src = image.currentSrc || image.src;
      if (!src || seen.has(src)) return false;
      const width = image.naturalWidth || image.width;
      const height = image.naturalHeight || image.height;
      if (width < 180 || height < 180) return false;
      if (/emoji|profile|avatar/i.test(`${image.alt} ${src}`)) return false;
      seen.add(src);
      return true;
    }).map((image) => ({ src: image.currentSrc || image.src, alt: image.alt || 'Post image' }));
  };

  const cleanText = (element) => (element?.innerText || element?.textContent || '').replace(/\s+/g, ' ').trim();

  const extractPostMetadata = (post) => {
    const headingTexts = [...post.querySelectorAll('h1, h2, h3, [role="heading"]')]
      .map(cleanText)
      .filter(Boolean);
    const ownerHeading = headingTexts.find((text) => /(?:'s|’s) post$/i.test(text));
    let author = ownerHeading?.replace(/(?:'s|’s) post$/i, '').trim() || '';
    if (!author) {
      author = [...post.querySelectorAll('strong a, h2 a, h3 a, a[role="link"]')]
        .map(cleanText)
        .find((text) => text.length >= 2 && text.length <= 100 && !/^(like|comment|share|photo)$/i.test(text)) || '';
    }

    const messageSelectors = [
      '[data-ad-preview="message"]',
      '[data-ad-comet-preview="message"]',
      '[data-testid="post_message"]',
      'div[dir="auto"]'
    ];
    const messageCandidates = [...post.querySelectorAll(messageSelectors.join(','))]
      .map(cleanText)
      .filter((text) => text.length >= 4 && text.length <= 1500)
      .filter((text) => text !== author && !headingTexts.includes(text))
      .filter((text) => !/^(like|comment|share|send|more|all reactions)$/i.test(text));
    const title = messageCandidates[0] || (author ? `${author}'s Facebook photo post` : 'Facebook photo post');

    const dateElement = post.querySelector('time, abbr, a[aria-label*="202"], a[aria-label*="2025"], a[aria-label*="2026"]');
    const date = dateElement?.getAttribute('datetime') || dateElement?.getAttribute('title') || dateElement?.getAttribute('aria-label') || cleanText(dateElement) || new Date().toLocaleDateString();
    return { title, author: author || 'Facebook', date };
  };

  const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

  const decodeBase64 = (value) => {
    const binary = atob(value);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return bytes;
  };

  const waitUntil = async (test, timeout = 6000, interval = 120) => {
    const started = Date.now();
    while (Date.now() - started < timeout) {
      const value = test();
      if (value) return value;
      await wait(interval);
    }
    return null;
  };

  const photoUrlKey = (src) => {
    try {
      const url = new URL(src);
      // Facebook may alter tracking parameters while keeping the same image.
      return `${url.hostname}${url.pathname}`;
    } catch {
      return src;
    }
  };

  const addUniqueImages = (target, additions, replaceExisting = false) => {
    const known = new Map(target.map((image, index) => [photoUrlKey(image.src), index]));
    for (const image of additions) {
      const key = photoUrlKey(image.src);
      if (known.has(key)) {
        if (replaceExisting) target[known.get(key)] = image;
      } else {
        known.set(key, target.length);
        target.push(image);
      }
    }
  };

  const findMorePhotosControl = (post) => {
    const exactCount = [...post.querySelectorAll('span, div')]
      .filter((element) => /^\+\s*\d+$/.test((element.textContent || '').trim()))
      .sort((a, b) => a.children.length - b.children.length)[0];
    return exactCount?.closest('a, [role="button"]') || null;
  };

  const clickWithoutNavigation = (element) => {
    // Facebook's +N tile is often an <a>. HTMLElement.click() can follow its
    // href before Facebook's SPA viewer handles it, which looks like a page
    // refresh. Cancel only the browser's default navigation while allowing the
    // event to bubble to Facebook's own React click handler.
    const blockDefault = (event) => {
      if (event.target === element || element.contains(event.target)) event.preventDefault();
    };
    document.addEventListener('click', blockDefault, true);
    element.dispatchEvent(new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: window,
      button: 0
    }));
    queueMicrotask(() => document.removeEventListener('click', blockDefault, true));
  };

  const largestViewerImage = (dialog) => {
    const candidates = [...dialog.querySelectorAll('img')]
      .map((image) => {
        const box = image.getBoundingClientRect();
        const width = image.naturalWidth || box.width;
        const height = image.naturalHeight || box.height;
        return { image, box, width, height, score: Math.max(box.width * box.height, width * height) };
      })
      .filter(({ image, width, height, box }) =>
        (image.currentSrc || image.src) && width >= 300 && height >= 300 && box.width >= 180 && box.height >= 180
      )
      .sort((a, b) => b.score - a.score);
    return candidates[0]?.image || null;
  };

  const topPhotoDialog = () => [...document.querySelectorAll('[role="dialog"]')]
    .reverse()
    .find((dialog) => largestViewerImage(dialog));

  const findNextPhotoButton = (dialog) => {
    const labelled = [...dialog.querySelectorAll('[aria-label]')].find((element) => {
      const label = element.getAttribute('aria-label') || '';
      return /^(next|next photo|next image)$/i.test(label.trim()) && !element.matches('[aria-disabled="true"], :disabled');
    });
    if (labelled) return labelled.closest('[role="button"], button, a') || labelled;

    // Fallback for Facebook variants where the arrow button's accessible name
    // contains extra words.
    return [...dialog.querySelectorAll('[role="button"], button')].find((element) => {
      const label = element.getAttribute('aria-label') || element.textContent || '';
      return /next.*(photo|image)|^(next)$/i.test(label.trim()) && !element.matches('[aria-disabled="true"], :disabled');
    }) || null;
  };

  const closePhotoDialog = (dialog) => {
    const close = [...dialog.querySelectorAll('[aria-label]')].find((element) =>
      /^(close|close photo viewer)$/i.test((element.getAttribute('aria-label') || '').trim())
    );
    const control = close?.closest('[role="button"], button, a') || close;
    if (control) clickWithoutNavigation(control);
  };

  async function collectHiddenGallery(post, images) {
    const moreControl = findMorePhotosControl(post);
    if (!moreControl) return;

    const previousDialogs = new Set(document.querySelectorAll('[role="dialog"]'));
    moreControl.classList.add('fbpdf-more-target');
    const instruction = toast(`Click Facebook's ${(moreControl.textContent || '+N').trim()} tile once — Click2PDF is waiting`);
    // This must be a real user click. Facebook can treat synthetic clicks as
    // navigation and reload its SPA route, so the extension only observes here.
    const dialog = await waitUntil(() => {
      const candidate = topPhotoDialog();
      if (!candidate) return null;
      return !previousDialogs.has(candidate) || findNextPhotoButton(candidate) ? candidate : null;
    }, 45_000, 150);
    moreControl.classList.remove('fbpdf-more-target');
    instruction.remove();
    if (!dialog) {
      return;
    }

    const visitedViewerUrls = new Set();
    for (let step = 0; step < 60; step += 1) {
      const currentImage = await waitUntil(() => largestViewerImage(dialog), 3500);
      if (!currentImage) break;
      const src = currentImage.currentSrc || currentImage.src;
      const key = photoUrlKey(src);
      if (visitedViewerUrls.has(key)) break;
      visitedViewerUrls.add(key);
      // Replace a collage thumbnail with its full viewer URL when both point to
      // the same Facebook image path.
      addUniqueImages(images, [{ src, alt: currentImage.alt || `Post image ${images.length + 1}` }], true);

      const next = findNextPhotoButton(dialog);
      if (!next) break;
      clickWithoutNavigation(next);
      const changed = await waitUntil(() => {
        const image = largestViewerImage(dialog);
        const nextSrc = image && (image.currentSrc || image.src);
        return nextSrc && photoUrlKey(nextSrc) !== key ? image : null;
      }, 4500);
      if (!changed) break;
      await wait(250);
    }
    // Leave Facebook's viewer open behind our selection screen. Programmatic
    // closing can make Facebook navigate its history and appear to refresh.
  }

  async function prepareGallery(post) {
    const loading = toast('Loading every photo from this post…');
    const images = imageCandidates(post);
    const metadata = extractPostMetadata(post);
    try {
      await collectHiddenGallery(post, images);
    } catch (error) {
      console.warn('[FB PDF] Could not traverse the hidden gallery', error);
    } finally {
      loading.remove();
    }
    showGallery(images, metadata);
  }

  const findOpenPost = () => {
    // Facebook photo viewers and opened-post overlays are dialogs. Prefer the
    // topmost dialog that actually contains large images.
    const dialogs = [...document.querySelectorAll('[role="dialog"]')].reverse();
    const dialog = dialogs.find((element) => imageCandidates(element).length > 0);
    if (dialog) return dialog;

    // On a permalink page, select the visible article with the most post images.
    const articles = [...document.querySelectorAll('[role="article"], article')]
      .filter((element) => {
        const box = element.getBoundingClientRect();
        return box.bottom > 0 && box.top < innerHeight && box.width > 0 && box.height > 0;
      })
      .map((element) => ({ element, count: imageCandidates(element).length }))
      .filter((item) => item.count > 0)
      .sort((a, b) => b.count - a.count);
    return articles[0]?.element || null;
  };

  function showGallery(images, metadata) {
    document.querySelector('#fbpdf-overlay')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'fbpdf-overlay';
    overlay.innerHTML = `
      <div class="fbpdf-panel" role="dialog" aria-modal="true" aria-label="Choose post images">
        <div class="fbpdf-head">
          <h2><span class="fbpdf-count">${images.length}</span> selected</h2>
          <button class="fbpdf-button fbpdf-all" type="button">Select all</button>
          <button class="fbpdf-button fbpdf-none" type="button">Clear</button>
          <button class="fbpdf-button primary fbpdf-export" type="button" ${images.length ? '' : 'disabled'}>Create PDF</button>
          <button class="fbpdf-button danger fbpdf-cancel hidden" type="button">Cancel export</button>
          <button class="fbpdf-button fbpdf-close" type="button">Close</button>
        </div>
        <div class="fbpdf-settings">
          <div class="fbpdf-setting-grid">
            <label>File name<input class="fbpdf-filename" type="text" maxlength="120"></label>
            <label>Page size<select class="fbpdf-page-size"><option value="a4">A4</option><option value="letter">Letter</option><option value="original">Original image size</option></select></label>
            <label>Image quality<select class="fbpdf-quality"><option value="0.65">Compact · 65%</option><option value="0.82" selected>Balanced · 82%</option><option value="0.95">High · 95%</option></select></label>
            <label class="fbpdf-cover-toggle"><input type="checkbox" checked> Include cover page</label>
          </div>
          <div class="fbpdf-cover-fields">
            <label class="wide">Cover title<textarea class="fbpdf-cover-title" rows="2" maxlength="1000"></textarea></label>
            <label>Author<input class="fbpdf-cover-author" type="text" maxlength="150"></label>
            <label>Post date<input class="fbpdf-cover-date" type="text" maxlength="100"></label>
          </div>
          <p class="fbpdf-drag-hint">Drag picture cards to change their order in the PDF.</p>
        </div>
        ${images.length ? '<div class="fbpdf-grid"></div>' : '<div class="fbpdf-empty">No large post images were found. Open the post or its photo gallery, wait for the images to load, and try again.</div>'}
      </div>`;
    document.documentElement.append(overlay);

    const grid = overlay.querySelector('.fbpdf-grid');
    const filenameInput = overlay.querySelector('.fbpdf-filename');
    const coverToggle = overlay.querySelector('.fbpdf-cover-toggle input');
    const coverFields = overlay.querySelector('.fbpdf-cover-fields');
    const titleInput = overlay.querySelector('.fbpdf-cover-title');
    const authorInput = overlay.querySelector('.fbpdf-cover-author');
    const dateInput = overlay.querySelector('.fbpdf-cover-date');
    const exportButton = overlay.querySelector('.fbpdf-export');
    const cancelButton = overlay.querySelector('.fbpdf-cancel');
    let activeExport = null;
    filenameInput.value = `click2pdf-${new Date().toISOString().slice(0, 10)}`;
    titleInput.value = metadata?.title || 'Facebook photo post';
    authorInput.value = metadata?.author || 'Facebook';
    dateInput.value = metadata?.date || new Date().toLocaleDateString();

    const cards = () => [...(grid?.querySelectorAll('.fbpdf-card') || [])];
    const checks = () => cards().map((card) => card.querySelector('input[type="checkbox"]'));
    const updateOrderNumbers = () => cards().forEach((card, index) => { card.querySelector('.fbpdf-order').textContent = index + 1; });
    const updateCount = () => {
      const count = checks().filter((input) => input.checked).length;
      overlay.querySelector('.fbpdf-count').textContent = count;
      overlay.querySelector('.fbpdf-export').disabled = count === 0;
    };

    images.forEach((image, index) => {
      const card = document.createElement('div');
      card.className = 'fbpdf-card selected';
      card.draggable = true;
      card.dataset.imageIndex = index;
      card.innerHTML = `<img alt=""><input type="checkbox" checked aria-label="Select image ${index + 1}"><span class="fbpdf-order"></span><span class="fbpdf-drag-handle" title="Drag to reorder" aria-hidden="true">⠿</span>`;
      card.querySelector('img').src = image.src;
      card.querySelector('img').alt = image.alt;
      const checkbox = card.querySelector('input');
      checkbox.addEventListener('change', () => {
        card.classList.toggle('selected', checkbox.checked);
        updateCount();
      });
      card.addEventListener('click', (event) => {
        if (event.target === checkbox || event.target.closest('.fbpdf-drag-handle')) return;
        checkbox.checked = !checkbox.checked;
        checkbox.dispatchEvent(new Event('change'));
      });
      card.addEventListener('dragstart', (event) => {
        card.classList.add('dragging');
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', String(index));
      });
      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
        updateOrderNumbers();
      });
      grid.append(card);
    });
    updateOrderNumbers();

    grid?.addEventListener('dragover', (event) => {
      event.preventDefault();
      const dragging = grid.querySelector('.dragging');
      const target = event.target.closest('.fbpdf-card');
      if (!dragging || !target || target === dragging) return;
      const box = target.getBoundingClientRect();
      const insertBefore = event.clientY < box.top + box.height / 2 || event.clientX < box.left + box.width / 2;
      grid.insertBefore(dragging, insertBefore ? target : target.nextSibling);
    });
    grid?.addEventListener('drop', (event) => { event.preventDefault(); updateOrderNumbers(); });

    const setAll = (checked) => {
      checks().forEach((input) => { input.checked = checked; input.closest('.fbpdf-card').classList.toggle('selected', checked); });
      updateCount();
    };
    coverToggle.addEventListener('change', () => coverFields.classList.toggle('hidden', !coverToggle.checked));
    overlay.querySelector('.fbpdf-all').addEventListener('click', () => setAll(true));
    overlay.querySelector('.fbpdf-none').addEventListener('click', () => setAll(false));
    overlay.querySelector('.fbpdf-close').addEventListener('click', () => {
      if (activeExport) {
        activeExport.controller.abort();
        chrome.runtime.sendMessage({ type: 'CANCEL_EXPORT', exportId: activeExport.id }).catch(() => {});
      }
      overlay.remove();
    });
    cancelButton.addEventListener('click', async () => {
      if (!activeExport) return;
      const job = activeExport;
      job.controller.abort();
      cancelButton.disabled = true;
      cancelButton.textContent = 'Cancelling…';
      try { await chrome.runtime.sendMessage({ type: 'CANCEL_EXPORT', exportId: job.id }); } catch { /* The local abort still stops PDF work. */ }
    });
    overlay.querySelector('.fbpdf-export').addEventListener('click', async (event) => {
      const button = event.currentTarget;
      const exportId = crypto.randomUUID();
      const controller = new AbortController();
      activeExport = { id: exportId, controller };
      button.disabled = true;
      button.textContent = 'Building PDF…';
      cancelButton.classList.remove('hidden');
      cancelButton.disabled = false;
      cancelButton.textContent = 'Cancel export';
      try {
        const chosen = cards()
          .filter((card) => card.querySelector('input').checked)
          .map((card) => images[Number(card.dataset.imageIndex)]);
        const fetched = [];
        for (let i = 0; i < chosen.length; i += 1) {
          if (controller.signal.aborted) throw new DOMException('Export cancelled', 'AbortError');
          button.textContent = `Loading ${i + 1}/${chosen.length}…`;
          const response = await chrome.runtime.sendMessage({ type: 'FETCH_IMAGE', url: chosen[i].src, requestId: `${exportId}:${i}` });
          if (controller.signal.aborted || response?.cancelled) throw new DOMException('Export cancelled', 'AbortError');
          if (!response?.ok) throw new Error(response?.error || 'Could not download an image');
          if (!response.base64) throw new Error('Facebook returned an empty image');
          fetched.push({ bytes: decodeBase64(response.base64), type: response.type });
        }
        button.textContent = 'Building PDF…';
        const cover = coverToggle.checked ? {
          title: titleInput.value.trim(),
          author: authorInput.value.trim(),
          date: dateInput.value.trim(),
          imageCount: chosen.length
        } : null;
        const pdf = await window.FbPdfBuilder.build(fetched, {
          pageSize: overlay.querySelector('.fbpdf-page-size').value,
          quality: Number(overlay.querySelector('.fbpdf-quality').value),
          cover,
          signal: controller.signal
        });
        if (controller.signal.aborted) throw new DOMException('Export cancelled', 'AbortError');
        const url = URL.createObjectURL(pdf);
        const anchor = document.createElement('a');
        const safeName = (filenameInput.value.trim() || 'click2pdf')
          .replace(/\.pdf$/i, '')
          .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
          .slice(0, 120);
        anchor.href = url;
        anchor.download = `${safeName}.pdf`;
        anchor.click();
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
        button.textContent = 'PDF downloaded';
      } catch (error) {
        if (error.name === 'AbortError' || controller.signal.aborted) {
          button.textContent = 'Export cancelled';
          button.disabled = false;
          return;
        }
        console.error('[FB PDF]', error);
        button.textContent = 'Export failed — try again';
        button.disabled = false;
        const note = toast(`Export failed: ${error.message || 'unknown error'}`);
        setTimeout(() => note.remove(), 8000);
      } finally {
        if (activeExport?.id === exportId) activeExport = null;
        cancelButton.classList.add('hidden');
        cancelButton.disabled = false;
      }
    });
  }

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === 'USE_OPEN_POST') {
      const post = findOpenPost();
      if (post) prepareGallery(post);
      else {
        const note = toast('No open post found. Open a Facebook post or photo gallery and try again.');
        setTimeout(() => note.remove(), 5000);
      }
    }
  });
})();
