// Decoding runs entirely on this device. The small orientation pass works on a
// centred window so that edges of the desk or paper don't dominate the bars.
"use strict";
function makeDecoder() {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const reader = window.ZXing?.Code128Reader ? new ZXing.Code128Reader() : null;
  let nativeReader = null;
  try {
    if (window.BarcodeDetector)
      nativeReader = new BarcodeDetector({ formats: ["code_128"] });
  } catch {
    /* The browser may implement only QR codes. */
  }

  // The eigenvector of the largest eigenvalue of the image gradient tensor
  // is normal to the bars. Compute its angle modulo 180 degrees.
  function orientation() {
    const w = canvas.width,
      h = canvas.height;
    if (w < 10 || h < 10) return 0;
    const pixels = ctx.getImageData(0, 0, w, h).data;
    const step = Math.max(1, Math.floor(Math.max(w, h) / 640));
    let xx = 0,
      yy = 0,
      xy = 0;
    for (
      let y = Math.max(1, Math.floor(h * 0.12));
      y < h * 0.88 - 1;
      y += step
    ) {
      for (
        let x = Math.max(1, Math.floor(w * 0.12));
        x < w * 0.88 - 1;
        x += step
      ) {
        const k = 4 * (y * w + x) + 1;
        const dx = pixels[k + 4] - pixels[k - 4];
        const dy = pixels[k + 4 * w] - pixels[k - 4 * w];
        xx += dx * dx;
        yy += dy * dy;
        xy += dx * dy;
      }
    }
    return -0.5 * Math.atan2(2 * xy, xx - yy);
  }
  function render(source, angle, live, scaleBy = 1) {
    const w = source.videoWidth || source.naturalWidth || source.width;
    const h = source.videoHeight || source.naturalHeight || source.height;
    const cs = Math.abs(Math.cos(angle)),
      sn = Math.abs(Math.sin(angle));
    const fullW = Math.round(w * cs + h * sn),
      fullH = Math.round(h * cs + w * sn);
    const cropH = live ? Math.min(fullH, Math.ceil(fullW * 0.105)) : fullH;
    const scale = Math.min(
      scaleBy,
      3600 / fullW,
      3600 / cropH,
      Math.sqrt(6800000 / (fullW * cropH)),
    );
    const targetWidth = Math.max(1, Math.round(fullW * scale));
    const targetHeight = Math.max(1, Math.round(cropH * scale));
    if (canvas.width !== targetWidth) canvas.width = targetWidth;
    if (canvas.height !== targetHeight) canvas.height = targetHeight;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate(angle);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(
      source,
      (-w * scale) / 2,
      (-h * scale) / 2,
      w * scale,
      h * scale,
    );
  }
  // Read a narrow band around the green guide first. For a level barcode
  // this avoids waiting for the OS detector or processing a full frame.
  function readCentre() {
    if (!reader || !ZXing.RGBLuminanceSource) return null;
    try {
      const w = canvas.width,
        h = Math.min(canvas.height, 5);
      const pixels = ctx.getImageData(0, (canvas.height - h) >> 1, w, h).data;
      const luma = new Uint8ClampedArray(w * h);
      for (let i = 0; i < luma.length; i++) luma[i] = pixels[4 * i + 1];
      const src = new ZXing.RGBLuminanceSource(luma, w, h);
      return reader
        .decode(new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(src)))
        .getText();
    } catch {
      return null;
    }
  }
  function decodeLines() {
    if (!reader) return null;
    try {
      const bitmap = new ZXing.BinaryBitmap(
        new ZXing.HybridBinarizer(
          new ZXing.HTMLCanvasElementLuminanceSource(canvas),
        ),
      );
      return reader.decode(bitmap).getText();
    } catch {
      return null;
    }
  }
  function enhance() {
    // Unsharp mask along the scan direction helps soft-focus camera frames.
    const w = canvas.width,
      h = canvas.height;
    const im = ctx.getImageData(0, 0, w, h);
    const d = im.data;
    for (let row = 0; row < h; row++) {
      let left = d[row * w * 4 + 1];
      for (let px = 1; px < w - 1; px++) {
        const k = (row * w + px) * 4,
          v = d[k + 1];
        d[k] = d[k + 1] = d[k + 2] = v + (2 * v - left - d[k + 5]) * 0.85;
        left = v;
      }
    }
    ctx.putImageData(im, 0, 0);
  }
  async function read(source, live = false, pass = 0, valid = () => true) {
    if (!reader && !nativeReader)
      throw Error("The barcode reader did not load. Reopen the complete app.");
    render(source, 0, live);
    if (live) {
      const centre = readCentre();
      if (centre) return centre;
    }
    if (nativeReader) {
      // A platform implementation may be present but disabled on this device.
      let timeout;
      try {
        const results = await Promise.race([
          nativeReader.detect(canvas),
          new Promise((_, reject) => {
            timeout = setTimeout(
              () => reject(Error("Detection timed out")),
              live && reader ? 110 : 550,
            );
          }),
        ]);
        if (!valid()) return null;
        const codes = results.filter(
          (r) => r.format === "code_128" && r.rawValue,
        );
        const unique = new Set(codes.map((r) => r.rawValue));
        if (unique.size > 1)
          throw Error("Multiple barcodes detected. Crop to one label.");
        if (codes.length === 1) return codes[0].rawValue;
      } catch (e) {
        if (e.message?.startsWith("Multiple barcodes")) throw e;
        nativeReader = null;
        if (!reader)
          throw Error(
            "No Code 128 reader is available. Reopen the complete app.",
          );
      } finally {
        clearTimeout(timeout);
      }
    }
    if (!valid()) return null;
    let result = decodeLines();
    if (result) return result;
    const tilt = orientation();
    const angles = live
      ? [tilt]
      : [
          tilt,
          Math.PI / 2,
          -0.19,
          0.19,
          -0.42,
          0.42,
          Math.PI / 2 - 0.24,
          Math.PI / 2 + 0.24,
        ];
    for (const [index, angle] of angles.entries()) {
      if (!valid()) return null;
      if (!live) await new Promise((resolve) => setTimeout(resolve, 0));
      if (!valid()) return null;
      if (Math.abs(angle) > 0.006 || index !== 0) {
        render(source, angle, live);
        if ((result = decodeLines())) return result;
      }
      if (index === 0) {
        enhance();
        if ((result = decodeLines())) return result;
        if (canvas.width < 1700 && (!live || pass % 3 === 0)) {
          render(source, angle, live, 2);
          if ((result = decodeLines())) return result;
        }
      }
    }
    return null;
  }
  return {
    read,
    release() {
      canvas.width = canvas.height = 1;
    },
  };
}
