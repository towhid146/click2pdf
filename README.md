# Click2PDF

![Click2PDF icon](assets/icon-128.png)

Click2PDF is a Chrome/Edge extension for previewing, selecting, reordering, and exporting photos from an open Facebook post as a PDF.

> Click2PDF is an independent project and is not affiliated with or endorsed by Facebook or Meta.

## Features

- Scan the currently open Facebook post or photo dialog.
- Preview and select individual photos.
- Load additional photos from a Facebook `+N` gallery without synthetic navigation.
- Drag photos into the desired PDF order.
- Export using A4, Letter, or original-image page sizes.
- Choose compact, balanced, or high image quality.
- Set a custom filename.
- Add an editable cover page with post title, author, and date.
- Cancel image downloading or PDF creation while it is running.
- Process images locally without uploading them to an application server.

## Quick installation

1. Download and extract the project.
2. Open `chrome://extensions` or `edge://extensions`.
3. Enable **Developer mode**.
4. Select **Load unpacked** and choose the folder containing `manifest.json`.
5. Open a Facebook post, click Click2PDF, and select **Scan open Facebook post**.

See [USAGE.md](USAGE.md) for the complete workflow and troubleshooting guidance.

## Project structure

```text
assets/          Extension icons
background.js    Facebook image fetching and cancellation
content.js       Post scanning, preview, ordering, and export controls
content.css      Injected interface styles
manifest.json    Chrome/Edge Manifest V3 configuration
pdf-builder.js   Local PDF writer and cover renderer
popup.*          Toolbar popup
USAGE.md         Installation and usage guide
PROOF_OF_WORK.md Implementation and verification record
```

## Development checks

Run JavaScript syntax checks before packaging:

```powershell
node --check background.js
node --check popup.js
node --check content.js
node --check pdf-builder.js
```

The PDF builder also has a headless-browser verification script under the ignored `work/` directory in the development workspace.

## Privacy and permissions

Click2PDF requests access only to Facebook pages and Facebook CDN image hosts needed for the selected post. PDF generation happens in the browser. Review the exact permissions in `manifest.json`.

## Known limitations

- Facebook changes its interface regularly, which can affect post or gallery detection.
- A real user click is required on a highlighted `+N` tile because synthetic clicks can make Facebook navigate or refresh.
- Private Facebook photos remain subject to the signed-in user's access.

## Documentation

- [Full usage guide](USAGE.md)
- [Proof of work](PROOF_OF_WORK.md)
- `CHECKSUMS.md5` verifies the packaged release ZIP.
