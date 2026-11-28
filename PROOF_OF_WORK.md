# Click2PDF — Proof of Work

## Project record

- **Project:** Click2PDF
- **Version documented:** 0.5.0
- **Record date:** November 29, 2026
- **Purpose:** Convert selected images from an open Facebook post into a configurable PDF.

This file records the work implemented in this repository and the verification performed during development. It can be used as project evidence for a portfolio, demonstration, or review.

## Implemented work

- Chrome/Edge Manifest V3 extension structure.
- Detection of large images in an open Facebook post.
- Selectable image preview with select-all and clear controls.
- Support for Facebook `+N` galleries with a user-click safeguard to avoid synthetic-navigation refreshes.
- Reordering through drag and drop.
- A4, Letter, and original-image PDF page sizing.
- Three image compression/quality levels.
- Custom PDF filenames.
- Optional editable cover page containing the post title, author, date, and selected-photo count.
- Unicode cover rendering through browser canvas, including Bengali text support when a suitable system font is available.
- Cancellable export that aborts active image downloads and stops PDF construction.
- Original Click2PDF branding and extension icons.
- Local-only image processing; no application server is used.

## Technical design

- `manifest.json` configures the Manifest V3 extension.
- `popup.*` starts a scan of the currently open Facebook post.
- `content.js` detects post images and presents the selection/export interface.
- `background.js` retrieves permitted Facebook CDN images and manages cancellable requests.
- `pdf-builder.js` normalizes images, renders the optional cover, and writes a dependency-free PDF 1.4 document.
- `content.css` styles the preview, settings, drag state, and progress controls.

## Verification evidence

The following checks were completed during development:

1. JavaScript syntax checks passed for the background worker, popup, content script, and PDF builder.
2. `manifest.json` parsed successfully at version 0.4.0 before the cancellation/documentation release.
3. The PDF builder was executed in headless Google Chrome using a generated PNG and a Unicode cover title.
4. The generated test document had a valid `%PDF-1.4` header, `%%EOF` trailer, and exactly two pages.
5. The verified test PDF size was 96,223 bytes.
6. An already-cancelled export signal was passed to the PDF builder and correctly produced an `AbortError` instead of a PDF.

Facebook page behavior cannot be fully unit-tested because Facebook's markup and authenticated content are external and change over time. Manual testing on a signed-in Facebook page remains part of release verification.

## Release integrity

The packaged extension is accompanied by `CHECKSUMS.md5`. A matching checksum proves that the ZIP has not changed since it was packaged; it does not by itself prove authorship or security.

## Independence notice

Click2PDF is an independent project and is not affiliated with, endorsed by, or produced by Facebook or Meta.
