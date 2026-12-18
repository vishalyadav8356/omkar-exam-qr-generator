// One encoding drives the screen preview, standalone PNG, PDF and print output.
"use strict";
const Barcode = (() => {
  const QUIET = 12; // white modules left and right; Code 128 needs at least 10
  const PER_PAGE = 10;
  const PITCH = 27; // mm
  const Y = (297 - PITCH * PER_PAGE) / 2;
  const MM = 25.4 / 300; // millimetres per 300 dpi printer dot
  const HEIGHT = 240 * MM;
  const PT = 72 / 25.4;

  function encode(name, seat) {
    name = name.trim();
    seat = seat.trim();
    if (!name || !seat)
      throw Error("Fill in both the student name and seat number.");
    const payload = seat + " | " + name;
    if (/[^\x20-\x7E]/.test(payload)) {
      throw Error(
        "Use printable English letters, numbers and standard ASCII punctuation for Code 128. Check for hidden line breaks.",
      );
    }
    if ((name + seat).includes("|"))
      throw Error(
        "Remove the | character. It separates the seat number from the name.",
      );
    const tooWide =
      "This barcode is too wide for A4. Use a shorter approved spelling of the name.";
    if (payload.length > 128) throw Error(tooWide);
    const target = {};
    JsBarcode(target, payload, { format: "CODE128", displayValue: false });
    const bits = target.encodings.map((part) => part.data).join("");
    const modules = bits.length + 2 * QUIET;
    // Use 4 printer dots per narrow bar when possible, otherwise 3. Never squeeze a wide code.
    const dots = modules * 4 * MM <= 180 ? 4 : 3;
    if (modules * dots * MM > 180) throw Error(tooWide);
    const bars = Array.from(bits.matchAll(/1+/g), (m) => [
      m.index + QUIET,
      m[0].length,
    ]);
    return { name, seat, payload, modules, dots, bars };
  }

  function svg(code, print = false) {
    const ns = "http://www.w3.org/2000/svg";
    const image = document.createElementNS(ns, "svg");
    image.setAttribute("viewBox", "0 0 " + code.modules + " 100");
    image.setAttribute("preserveAspectRatio", "none");
    image.setAttribute("role", "img");
    image.setAttribute("aria-label", "Code 128 barcode");
    if (print) {
      image.setAttribute("width", code.modules * code.dots * MM + "mm");
      image.setAttribute("height", HEIGHT + "mm");
    } else {
      image.setAttribute("shape-rendering", "crispEdges");
    }
    const path = document.createElementNS(ns, "path");
    path.setAttribute(
      "d",
      code.bars
        .map(([x, w]) => "M" + x + " 0h" + w + "v100h-" + w + "z")
        .join(""),
    );
    path.setAttribute("fill", "black");
    image.append(path);
    return image;
  }

  // Integer pixel widths at 600 dpi prevent grey, blurred bar edges.
  function png(code) {
    const scale = code.dots * 2;
    const canvas = document.createElement("canvas");
    canvas.width = code.modules * scale;
    canvas.height = 600;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "black";
    for (const [x, w] of code.bars) ctx.fillRect(x * scale, 60, w * scale, 480);
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        canvas.width = canvas.height = 1;
        if (blob) resolve(blob);
        else reject(Error("The browser could not create a PNG."));
      }, "image/png");
    });
  }

  function filename(code, index) {
    const safe = code.seat.replace(/[^a-zA-Z0-9_-]+/g, "_");
    return (
      (index === undefined ? "seat" : String(index + 1).padStart(3, "0")) +
      "-" +
      safe +
      ".png"
    );
  }

  async function zip(list, onProgress) {
    const archive = new JSZip();
    for (let i = 0; i < list.length; i++) {
      const image = await png(list[i]);
      archive.file(filename(list[i], i), await image.arrayBuffer());
      onProgress(((i + 1) / list.length) * 0.9);
    }
    return archive.generateAsync({ type: "blob", compression: "STORE" }, (m) =>
      onProgress(0.9 + m.percent / 1000),
    );
  }

  async function pdf(list, onProgress) {
    const { PDFDocument, rectangle, fill } = PDFLib;
    const doc = await PDFDocument.create();
    let page;
    for (let i = 0; i < list.length; i++) {
      const { modules, dots, bars } = list[i];
      const row = i % PER_PAGE;
      if (!row) page = doc.addPage([210 * PT, 297 * PT]);
      const unit = dots * MM * PT;
      const left = (210 * PT - modules * unit) / 2;
      const bottom = (297 - Y - (row + 0.5) * PITCH - HEIGHT / 2) * PT;
      const ops = bars.map(([x, w]) =>
        rectangle(left + x * unit, bottom, w * unit, HEIGHT * PT),
      );
      page.pushOperators(...ops, fill());
      if (row === PER_PAGE - 1) {
        onProgress(((i + 1) / list.length) * 0.85);
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }
    return new Blob([await doc.save()], { type: "application/pdf" });
  }

  function sheets(list) {
    const pages = document.createDocumentFragment();
    let page;
    list.forEach((code, i) => {
      if (i % PER_PAGE === 0) {
        page = document.createElement("div");
        page.className = "sheet";
        pages.append(page);
      }
      page.append(svg(code, true));
    });
    return pages;
  }

  return { encode, svg, png, filename, zip, pdf, sheets, PER_PAGE };
})();
