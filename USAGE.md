# How to Use Click2PDF

Click2PDF is a Chrome/Edge extension that converts photos from an open Facebook post into a configurable PDF. Images are processed locally in the browser.

## Install from the source folder

1. Download and extract the Click2PDF project.
2. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge.
3. Enable **Developer mode**.
4. Select **Load unpacked**.
5. Choose the project folder—the folder containing `manifest.json`.

After updating the source, return to the extensions page and press **Reload** on Click2PDF.

## Create a PDF

1. Open Facebook and open the post containing the photos.
2. Click the Click2PDF toolbar icon.
3. Select **Scan open Facebook post**.
4. If the post contains a `+N` photo tile, Click2PDF highlights it in yellow. Click that tile once yourself so Facebook opens the gallery without an automatic page refresh.
5. Wait for the selectable preview to appear.
6. Select or clear photos as needed.
7. Drag photo cards to change their PDF order.
8. Configure the filename, page size, image quality, and optional cover page.
9. Select **Create PDF**.

## Cancel an export

While images are downloading or the PDF is being built, select **Cancel export**. Click2PDF aborts the active image request and stops the PDF builder at its next cancellation checkpoint. A partially built PDF is not downloaded.

## Export settings

- **Page size:** A4, Letter, or one page matching each image's original dimensions.
- **Image quality:** Compact (65%), Balanced (82%), or High (95%).
- **Filename:** Enter any valid filename; `.pdf` is added automatically.
- **Cover page:** Optionally edit the detected post title, author, and date.

## Troubleshooting

- If no post is found, open the post in its own dialog or page and scan again.
- If fewer photos appear, click the highlighted `+N` tile and allow the Facebook gallery to load.
- If the extension was just updated, reload it from the extensions page and refresh Facebook once.
- Facebook changes its interface frequently, so photo detection may occasionally require an update.

## Privacy

Click2PDF does not upload post images to an external server. It fetches the selected Facebook image URLs inside the extension and builds the PDF locally.
