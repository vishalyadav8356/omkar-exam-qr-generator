# OM-KAR Tutorials | Exam barcodes

Open index.html in a modern browser. The folder contains the complete static site and its local libraries. There is no build step or database.

## Use the generator
1. Enter the name and seat number, then select Add student. For a class, use Bulk upload. Fill students.csv or paste two columns from Excel. Format the seat column as text before entering seats to preserve leading zeros.
2. Use unique seats. Imports append in file order. If any row fails validation, the list stays unchanged. Use UTF-8 CSV up to 2 MB. Keep batches at 1,000 students or fewer to limit memory usage.
3. Check each record. The Code 128 scan reads the seat, a space, a vertical bar, a space and the student name. Both fields use printable ASCII and cannot contain the separator. Use school-approved Roman spellings for names. The app rejects records too wide for a legible A4 label.
4. Save an individual PNG, a ZIP of all PNGs, or an A4 PDF. A search changes the view only. Exports include every saved row in the original order. If an automatic download is blocked, click Save again. On devices that support file sharing you can use Share file to save locally.
5. Print on A4 portrait at 100% without browser headers or footers. The PDF has 10 rows, 27 mm apart. The first label is centred 27 mm below the top. Bar height is 20.32 mm. Keep white space on both sides. Test a printed page with your intended scanner before distributing labels. Keep the roster separately because only bars appear on paper.
6. Open Scan barcode to read the label. Allow the rear camera on HTTPS or choose an image of a single label. Camera availability depends on browser permissions. You can also open scan.html directly.

## Privacy and deployment

The app retains the list in the current tab only. Save your exports before refreshing or leaving. Camera images and student data stay on the device. Any compatible scanner can read the encoded details. A barcode is an identifier, not proof of identity.

For hosting, upload this folder's contents to an HTTPS static host with index.html at the root. Keep assets/ and vendor/ intact. GitHub Pages can serve the files without a build. Keep students.csv empty in the published site and store private rosters and generated files outside the repository. Apply access controls through your host if the site is staff-only. Verify that camera permission and downloads work on the intended devices.

## Files

- index.html, style.css and app.js contain the generator UI and roster workflow.
- barcode.js contains Code 128 geometry, rendering, printing and export logic.
- scan.html and scanner.js provide the camera and image reader.
- assets/ includes the SVG recreation of the OM-KAR logo, font and icons.
- vendor/ includes JsBarcode, JSZip, Papa Parse, pdf-lib and ZXing. See ThirdPartyNotices.txt.

Designed and developed by [Vishal Yadav](https://www.linkedin.com/in/vishal-yadav-82673534a).
