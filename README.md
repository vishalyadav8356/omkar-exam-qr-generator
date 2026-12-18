# OM-KAR Tutorials | Exam barcodes

Open index.html in a modern browser. The folder contains the complete static site and its local libraries. There is no build step or database.

## Use the generator
1. Enter the name and seat number, then select Add student. For a class, use Bulk upload. Fill students.csv or paste two columns from Excel. Format the seat column as text before entering seats to preserve leading zeros.
2. Use unique seats. Imports append in file order. If any row fails validation, the list stays unchanged. Use UTF-8 CSV up to 2 MB. Keep batches at 1,000 students or fewer to limit memory usage.
3. Check each record. The Code 128 scan reads the seat, a space, a vertical bar, a space and the student name. Both fields use printable ASCII and cannot contain the separator. Use school-approved Roman spellings for names. The app rejects records too wide for a legible A4 label.
4. Check the preview and the sheet and row beside each seat. Searches change only the visible list. Exports use all saved students in their original order. Save again and Share file (where supported) are alternatives if a browser blocks an automatic download.

## Download and print

Use Download ZIP for the whole batch. The PNGs folder contains one barcode-only image per student, named by list position, seat and name. Punctuation may be replaced with underscores for compatibility. The index preserves the entered text. The four PDF filenames have a matching batch code. If you edit the list, generate all files again and keep each batch separate.

- **Exam-stickers.pdf** is the default layout. Cut full-sheet A4 sticker paper along the guides. Each 98 × 23.5 mm sticker includes the name and seat. Wide codes use a double-width sticker. Up to 24 fit per page. No index is needed.
- **Barcodes-only.pdf** prints ten labels per A4 sheet, with no names, lines or headings. 
- **Student-index.pdf** is for staff. Keep it beside the stack, match sheet numbers, then count each row from the top. Mark the box when you use the label. Keep plain sheets in order because the sheets have no printed identifiers.
- **Cut-off-names.pdf** is useful for cutting a large batch. Cut on the solid lines first. Leave the name and seat with each barcode until you are ready to apply it, then remove the strip on the dashed line. Keep the white margins at both ends of each code.

Print the chosen PDF on A4 portrait, single-sided at actual size (100%). For direct printing, choose the layout first and turn off browser headers and footers to avoid the URL. Use the downloaded PDF when printer settings change the layout. For the optional ten-row layouts, rows are 27 mm apart. Plain bars are 20.32 mm high and bars with a strip are 16.93 mm high. Scan the first printed sheet on the intended phone before printing the full batch.

## Scan a label

Open **Scan barcode** in the generator or open **scan.html** on your HTTPS site. Allow camera access. Place one complete barcode across the green line, including white space at both ends. Keep the code level and the print in focus. Try landscape orientation for wide labels. The result shows the seat number and name.

For several labels, select **Keep camera on between scans** before tapping **Start camera**. Check the result, move to the next label and tap **Scan next**. Consecutive duplicates are ignored in this mode. Stop and restart to read the same label again. Tap **Stop camera** when finished. No scan history is kept.

## If the camera does not work

Open the HTTPS scanner in Chrome or Safari. Tap Start camera and grant Camera permission for this site. If the camera is blocked in a built-in app browser, use the browser menu to open the link externally. If another app is using the camera, close it first. By default the camera stops after a successful read. It also stops after one minute of inactivity, on closing the scanner or when the tab is hidden.

Choose image can read the original PNG directly from your device. For a printed barcode, use Take photo and capture one label with both white margins visible. A live camera cannot read the phone’s own display. If the original PNG works but a photo fails, check focus, lighting, label size and print quality.

## Privacy and deployment

The app retains the list in the current tab only. Save your exports before refreshing or leaving. Camera images and student data stay on the device. Any compatible scanner can read the encoded details. Check student identity separately. Filenames and private index sheets contain student details.

For hosting, upload this folder's contents to an HTTPS static host with index.html at the root. Keep assets/ and vendor/ intact. For GitHub Pages, extract omkar-source.zip and copy the contents of omkar-barcode into the published folder, keeping index.html at its root. Commit and push the complete update. After deployment, reload the site and check the layout selector and scanner. Keep students.csv empty in the published site and store private rosters and generated files outside the repository. Apply access controls through your host if the site is staff-only. Verify that camera permission and downloads work on the intended devices.

## Files

- index.html, style.css and app.js contain the generator UI and roster workflow.
- barcode.js contains Code 128 geometry, rendering, printing and export logic.
- scan.html, scanner.js and decode.js handle camera access, tilt correction and image reading. Keep all three files together when updating an existing site.
- assets/ includes the SVG recreation of the OM-KAR logo, font and icons.
- vendor/ includes JsBarcode, JSZip, Papa Parse, pdf-lib and ZXing. See ThirdPartyNotices.txt.

Designed and developed by [Vishal Yadav](https://www.linkedin.com/in/vishal-yadav-82673534a).
