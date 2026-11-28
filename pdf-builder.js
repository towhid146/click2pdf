/* A tiny dependency-free PDF writer. Input images are normalized to JPEG first. */
window.FbPdfBuilder = (() => {
  const encoder = new TextEncoder();
  const ascii = (value) => encoder.encode(value);
  const join = (parts) => {
    const size = parts.reduce((sum, part) => sum + part.length, 0);
    const output = new Uint8Array(size);
    let offset = 0;
    for (const part of parts) { output.set(part, offset); offset += part.length; }
    return output;
  };

  const qualityMaxSide = (quality) => {
    if (quality <= 0.68) return 1600;
    if (quality <= 0.86) return 2400;
    return 3200;
  };

  const throwIfCancelled = (signal) => {
    if (signal?.aborted) throw new DOMException('Export cancelled', 'AbortError');
  };

  async function toJpeg(bytes, mimeType, quality, signal) {
    throwIfCancelled(signal);
    const blob = new Blob([bytes], { type: mimeType });
    const bitmap = await createImageBitmap(blob);
    throwIfCancelled(signal);
    const maxSide = qualityMaxSide(quality);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext('2d', { alpha: false });
    context.fillStyle = '#fff';
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const jpeg = await canvas.convertToBlob({ type: 'image/jpeg', quality });
    throwIfCancelled(signal);
    return { bytes: new Uint8Array(await jpeg.arrayBuffer()), width, height, isCover: false };
  }

  const wrapLines = (context, text, maxWidth) => {
    const paragraphs = String(text || '').split(/\r?\n/);
    const lines = [];
    for (const paragraph of paragraphs) {
      const words = paragraph.trim().split(/\s+/).filter(Boolean);
      if (!words.length) { lines.push(''); continue; }
      let line = '';
      for (const word of words) {
        const next = line ? `${line} ${word}` : word;
        if (line && context.measureText(next).width > maxWidth) {
          lines.push(line);
          line = word;
        } else {
          line = next;
        }
      }
      if (line) lines.push(line);
    }
    return lines;
  };

  const drawWrappedText = (context, text, x, y, maxWidth, lineHeight, maxLines) => {
    const allLines = wrapLines(context, text, maxWidth);
    const lines = allLines.slice(0, maxLines);
    lines.forEach((line, index) => {
      const isLastTruncatedLine = index === maxLines - 1 && allLines.length > maxLines;
      let value = isLastTruncatedLine ? `${line}…` : line;
      while (context.measureText(value).width > maxWidth && value.length > 1) value = `${value.slice(0, -2)}…`;
      context.fillText(value, x, y + index * lineHeight);
    });
  };

  async function makeCover(cover, pageSize, signal) {
    throwIfCancelled(signal);
    const letter = pageSize === 'letter';
    const width = 1240;
    const height = letter ? 1604 : 1754;
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext('2d', { alpha: false });
    context.fillStyle = '#f8fafc';
    context.fillRect(0, 0, width, height);

    const gradient = context.createLinearGradient(0, 0, width, 440);
    gradient.addColorStop(0, '#0866ff');
    gradient.addColorStop(1, '#4f46e5');
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, 430);

    context.fillStyle = '#fff';
    context.font = '800 82px system-ui, sans-serif';
    context.fillText('Click', 92, 150);
    context.fillStyle = '#fde047';
    context.fillText('2', 287, 150);
    context.fillStyle = '#fecaca';
    context.fillText('PDF', 342, 150);
    context.fillStyle = '#dbeafe';
    context.font = '600 31px system-ui, sans-serif';
    context.fillText('FACEBOOK PHOTO COLLECTION', 94, 218);

    context.fillStyle = '#fff';
    context.beginPath();
    context.roundRect(72, 330, width - 144, height - 430, 42);
    context.fill();

    context.fillStyle = '#172554';
    context.font = '750 66px system-ui, sans-serif';
    drawWrappedText(context, cover.title || 'Facebook photo post', 130, 500, width - 260, 86, 6);

    context.fillStyle = '#64748b';
    context.font = '600 31px system-ui, sans-serif';
    context.fillText('POSTED BY', 130, 1080);
    context.fillStyle = '#172033';
    context.font = '700 43px system-ui, sans-serif';
    drawWrappedText(context, cover.author || 'Facebook', 130, 1145, width - 260, 55, 2);

    context.fillStyle = '#64748b';
    context.font = '600 31px system-ui, sans-serif';
    context.fillText('POST DATE', 130, 1300);
    context.fillStyle = '#172033';
    context.font = '700 43px system-ui, sans-serif';
    context.fillText(cover.date || '', 130, 1367);

    context.fillStyle = '#e2e8f0';
    context.fillRect(130, height - 205, width - 260, 3);
    context.fillStyle = '#64748b';
    context.font = '500 28px system-ui, sans-serif';
    context.fillText(`${cover.imageCount || 0} selected photo${cover.imageCount === 1 ? '' : 's'}`, 130, height - 135);

    const jpeg = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
    throwIfCancelled(signal);
    return { bytes: new Uint8Array(await jpeg.arrayBuffer()), width, height, isCover: true };
  }

  const pageDimensions = (image, pageSize) => {
    if (image.isCover) return pageSize === 'letter' ? [612, 792] : [595, 842];
    if (pageSize === 'original') return [Math.max(1, image.width * 0.75), Math.max(1, image.height * 0.75)];
    const portrait = pageSize === 'letter' ? [612, 792] : [595, 842];
    return image.width >= image.height ? [portrait[1], portrait[0]] : portrait;
  };

  async function build(images, options = {}) {
    const quality = Number(options.quality) || 0.82;
    const pageSize = ['a4', 'letter', 'original'].includes(options.pageSize) ? options.pageSize : 'a4';
    const signal = options.signal;
    const normalized = [];
    throwIfCancelled(signal);
    if (options.cover) normalized.push(await makeCover(options.cover, pageSize, signal));
    for (const image of images) {
      throwIfCancelled(signal);
      normalized.push(await toJpeg(image.bytes, image.type, quality, signal));
    }

    const objects = [];
    const add = (body) => { objects.push(body); return objects.length; };
    const catalogId = add(null);
    const pagesId = add(null);
    const pageIds = [];

    for (const image of normalized) {
      throwIfCancelled(signal);
      const imageId = add(join([
        ascii(`<< /Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.bytes.length} >>\nstream\n`),
        image.bytes,
        ascii('\nendstream')
      ]));
      const [pageWidth, pageHeight] = pageDimensions(image, pageSize);
      const margin = image.isCover || pageSize === 'original' ? 0 : 28;
      const scale = Math.min((pageWidth - margin * 2) / image.width, (pageHeight - margin * 2) / image.height);
      const drawWidth = image.width * scale;
      const drawHeight = image.height * scale;
      const x = (pageWidth - drawWidth) / 2;
      const y = (pageHeight - drawHeight) / 2;
      const stream = `q ${drawWidth.toFixed(2)} 0 0 ${drawHeight.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Img Do Q`;
      const contentId = add(ascii(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`));
      const pageId = add(ascii(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${pageWidth.toFixed(2)} ${pageHeight.toFixed(2)}] /Resources << /XObject << /Img ${imageId} 0 R >> >> /Contents ${contentId} 0 R >>`));
      pageIds.push(pageId);
    }

    objects[catalogId - 1] = ascii(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
    objects[pagesId - 1] = ascii(`<< /Type /Pages /Count ${pageIds.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] >>`);

    const chunks = [ascii('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')];
    const offsets = [0];
    let cursor = chunks[0].length;
    objects.forEach((body, index) => {
      offsets.push(cursor);
      const object = join([ascii(`${index + 1} 0 obj\n`), body, ascii('\nendobj\n')]);
      chunks.push(object);
      cursor += object.length;
    });
    const xrefOffset = cursor;
    const xref = [`xref\n0 ${objects.length + 1}\n`, '0000000000 65535 f \n'];
    for (let i = 1; i < offsets.length; i += 1) xref.push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
    chunks.push(ascii(xref.join('')));
    chunks.push(ascii(`trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`));
    throwIfCancelled(signal);
    return new Blob(chunks, { type: 'application/pdf' });
  }

  return { build };
})();
