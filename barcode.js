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

  const ID_AREA = 6.5; // mm below each detachable label
  const STRIP_BAR_HEIGHT = 200 * MM;
  const pad = (n, digits = 2) => String(n).padStart(digits, "0");
  function position(i) {
    const sheet = Math.floor(i / PER_PAGE) + 1,
      row = (i % PER_PAGE) + 1;
    return { sheet, row, label: "Sheet " + sheet + " / Row " + pad(row) };
  }
  function safePart(s) {
    return s.replace(/[^a-zA-Z0-9'-]+/g, "_").replace(/^_+|_+$/g, "") || "ID";
  }
  function filename(code, index) {
    const prefix =
      Number.isInteger(index) && index >= 0 ? pad(index + 1, 4) : "Seat";
    return (
      [prefix, safePart(code.seat), safePart(code.name)].join("_") + ".png"
    );
  }
  // A stable, order-sensitive reference pairs the printout file and the index.
  // It is only a sorting aid, not a security check.
  function batchId(list) {
    let n = 2166136261;
    for (const code of list) {
      for (const ch of code.payload + "\n")
        n = Math.imul(n ^ ch.charCodeAt(0), 16777619);
    }
    return (n >>> 0).toString(16).padStart(8, "0").toUpperCase();
  }
  function batchName(list, kind) {
    const types = {
      pdf: "Barcodes-only",
      sticker: "Exam-stickers",
      strip: "Cut-off-names",
      index: "Student-index",
      zip: "Print-pack",
    };
    return (
      "OMKAR-" +
      batchId(list) +
      "-" +
      types[kind] +
      (kind === "zip" ? ".zip" : ".pdf")
    );
  }

  async function zip(list, onProgress = () => {}) {
    const archive = new JSZip();
    for (let i = 0; i < list.length; i++) {
      const image = await png(list[i]);
      archive.file(
        "PNGs/" + filename(list[i], i),
        new Uint8Array(await image.arrayBuffer()),
        {
          createFolders: false,
        },
      );
      onProgress(((i + 1) / list.length) * 0.7);
    }
    const types = ["sticker", "pdf", "index", "strip"];
    for (const [j, kind] of types.entries()) {
      const file = await pdf(
        list,
        (v) => onProgress(0.7 + 0.06 * (j + v)),
        kind,
      );
      archive.file(
        batchName(list, kind),
        new Uint8Array(await file.arrayBuffer()),
      );
    }
    return archive.generateAsync({ type: "blob", compression: "STORE" }, (m) =>
      onProgress(0.94 + m.percent * 0.0006),
    );
  }

  function plan(list) {
    let slot = 0;
    return list.map((code) => {
      const wide = code.modules * 2 * MM > 92;
      if (wide && slot % 2) slot++;
      const sheet = Math.floor(slot / 24) + 1,
        row = Math.floor((slot % 24) / 2) + 1,
        col = slot % 2;
      const dots = wide ? 3 : Math.min(4, Math.floor(92 / (code.modules * MM)));
      slot += wide ? 2 : 1;
      return {
        code,
        dots,
        wide,
        sheet,
        row,
        x: 7 + 98 * col,
        y: 7.5 + 23.5 * (row - 1),
        width: wide ? 196 : 98,
        label:
          "Sheet " +
          sheet +
          " / Row " +
          pad(row) +
          (wide ? " · Full" : col ? " · Right" : " · Left"),
      };
    });
  }
  async function stickerPDF(list, progress) {
    const { PDFDocument, StandardFonts, rectangle, fill, rgb } = PDFLib;
    const doc = await PDFDocument.create(),
      font = await doc.embedFont(StandardFonts.HelveticaBold);
    let page;
    for (const [i, s] of plan(list).entries()) {
      if (s.sheet > doc.getPageCount())
        page = doc.addPage([210 * PT, 297 * PT]);
      const { x, y, width, code, dots } = s,
        mid = x + width / 2;
      page.drawRectangle({
        x: x * PT,
        y: (297 - y - 23.5) * PT,
        width: width * PT,
        height: 23.5 * PT,
        borderWidth: 0.35,
        borderColor: rgb(0.72, 0.74, 0.77),
      });
      const u = dots * MM;
      page.pushOperators(
        ...code.bars.map(([a, b]) =>
          rectangle(
            (mid + (a - code.modules / 2) * u) * PT,
            (297 - y - 14) * PT,
            b * u * PT,
            12.5 * PT,
          ),
        ),
        fill(),
      );
      for (const [value, dy, size] of [
        [code.name, 17.9, 9.5],
        ["Seat " + code.seat, 21.8, 10],
      ]) {
        const len = Array.from(value, (c) =>
            font.widthOfTextAtSize(c, 1),
          ).reduce((a, b) => a + b, 0),
          pt = Math.min(size, ((width - 6) * PT) / len);
        page.drawText(value, {
          x: mid * PT - (len * pt) / 2,
          y: (297 - y - dy) * PT,
          font,
          size: pt,
        });
      }
      if (i % 24 === 23) {
        progress((0.9 * (i + 1)) / list.length);
        await new Promise((r) => setTimeout(r, 0));
      }
    }
    const out = new Blob([await doc.save()], { type: "application/pdf" });
    progress(1);
    return out;
  }
  function stickerSheets(list) {
    const pages = document.createDocumentFragment();
    let page;
    const ctx = document.createElement("canvas").getContext("2d");
    for (const s of plan(list)) {
      if (s.sheet > pages.childElementCount) {
        page = document.createElement("div");
        page.className = "sheet stickers";
        pages.append(page);
      }
      const cell = document.createElement("div");
      cell.className = "sticker";
      cell.style.cssText =
        "left:" + s.x + "mm;top:" + s.y + "mm;width:" + s.width + "mm";
      const bars = svg({ ...s.code, dots: s.dots }, true);
      bars.setAttribute("height", "12.5mm");
      cell.append(bars);
      for (const [v, size] of [
        [s.code.name, 9.5],
        ["Seat " + s.code.seat, 10],
      ]) {
        const label = document.createElement("b");
        label.textContent = v;
        ctx.font = "bold " + size + "pt Arial,sans-serif";
        label.style.fontSize =
          size *
            Math.min(
              1,
              ((s.width - 7) * 96) / 25.4 / ctx.measureText(v).width,
            ) +
          "pt";
        cell.append(label);
      }
      page.append(cell);
    }
    return pages;
  }
  function stripText(code) {
    return code.seat + "   /   " + code.name;
  }
  async function pdf(list, onProgress = () => {}, kind = "pdf") {
    if (kind === "sticker") return stickerPDF(list, onProgress);
    const { PDFDocument, StandardFonts, rectangle, fill, rgb } = PDFLib;
    const doc = await PDFDocument.create();
    const strips = kind === "strip",
      index = kind === "index";
    const ink = rgb(0.08, 0.13, 0.22),
      muted = rgb(0.28, 0.35, 0.44),
      rule = rgb(0.7, 0.74, 0.8);
    const font =
      strips || index ? await doc.embedFont(StandardFonts.Helvetica) : null;
    const bold =
      strips || index ? await doc.embedFont(StandardFonts.HelveticaBold) : null;
    const dy = (mm) => (297 - mm) * PT;
    const total = Math.ceil(list.length / PER_PAGE),
      id = batchId(list);
    let page;
    // Position all elements in mm from the top left, matching direct printing.
    function line(x, x2, y, dashed = false, weight = 0.5) {
      page.drawLine({
        start: { x: x * PT, y: dy(y) },
        end: { x: x2 * PT, y: dy(y) },
        thickness: weight,
        color: dashed ? muted : rule,
        dashArray: dashed ? [3, 3] : [],
      });
    }
    function text(s, x, y, width, size = 10, face = font, color = ink) {
      const advance = Array.from(s, (c) => face.widthOfTextAtSize(c, 1)).reduce(
        (a, b) => a + b,
        0,
      );
      page.drawText(s, {
        x: x * PT,
        y: dy(y),
        font: face,
        size: Math.min(size, (width * PT) / Math.max(1, advance)),
        color,
      });
    }
    for (const [i, code] of list.entries()) {
      const pos = position(i),
        top = Y + (pos.row - 1) * PITCH;
      if (pos.row === 1) {
        page = doc.addPage([210 * PT, 297 * PT]);
        if (index) {
          text("OM-KAR   /   STUDENT INDEX", 12, 9, 74, 10, bold);
          text("Batch " + id, 90, 9, 55, 9, font, muted);
          text("Sheet " + pos.sheet + " of " + total, 163, 9, 35, 10, bold);
          line(12, 198, Y);
          text(
            "Match each row to the same sheet of barcodes. Count from the top.",
            12,
            291,
            185,
            9,
            font,
            muted,
          );
        }
      }
      if (index) {
        text("ROW " + pad(pos.row), 12, top + 14.5, 22, 10, bold, muted);
        text(code.name, 40, top + 11, 145, 15, bold);
        text("Seat " + code.seat, 40, top + 19, 145, 11, font, muted);
        page.drawRectangle({
          x: 191 * PT,
          y: dy(top + 16),
          width: 5 * PT,
          height: 5 * PT,
          borderWidth: 0.8,
          borderColor: rule,
        });
        line(12, 198, top + PITCH);
      } else {
        const unit = code.dots * MM * PT;
        const height = strips ? STRIP_BAR_HEIGHT : HEIGHT;
        const area = PITCH - (strips ? ID_AREA : 0);
        const bottom = dy(top + (area + height) / 2);
        const left = (210 * PT - code.modules * unit) / 2;
        // One vector path; no bitmap interpolation and no text on a plain label.
        page.pushOperators(
          ...code.bars.map(([x, w]) =>
            rectangle(left + x * unit, bottom, w * unit, height * PT),
          ),
          fill(),
        );
        if (strips) {
          line(10, 200, top + area, true);
          text(stripText(code), 12, top + area + 4.45, 142, 9.5, bold);
          text(pos.label, 160, top + area + 4.45, 38, 8.5, font, muted);
          line(10, 200, top + PITCH);
        }
      }
      if (pos.row === PER_PAGE) {
        onProgress(((i + 1) / list.length) * 0.9);
        await new Promise((done) => setTimeout(done, 0));
      }
    }
    const out = new Blob([await doc.save()], { type: "application/pdf" });
    onProgress(1);
    return out;
  }

  function sheets(list, strips = false) {
    const pages = document.createDocumentFragment();
    let page;
    const measure = strips
      ? document.createElement("canvas").getContext("2d")
      : null;
    if (measure) measure.font = "bold 9.5pt Arial, sans-serif";
    list.forEach((code, i) => {
      if (i % PER_PAGE === 0) {
        page = document.createElement("div");
        page.className = "sheet";
        pages.append(page);
      }
      const bars = svg(code, true);
      if (!strips) {
        page.append(bars);
        return;
      }
      const ticket = document.createElement("div");
      ticket.className = "print-ticket";
      bars.setAttribute("height", STRIP_BAR_HEIGHT + "mm");
      const name = document.createElement("b"),
        loc = document.createElement("span"),
        stub = document.createElement("div");
      stub.className = "print-stub";
      name.textContent = stripText(code);
      const width = measure.measureText(name.textContent).width;
      name.style.fontSize =
        9.5 * Math.min(1, (139 * 96) / 25.4 / Math.max(1, width)) + "pt";
      loc.textContent = position(i).label;
      stub.append(name, loc);
      ticket.append(bars, stub);
      page.append(ticket);
    });
    return pages;
  }
  return {
    encode,
    svg,
    png,
    filename,
    position,
    batchId,
    batchName,
    zip,
    pdf,
    sheets,
    plan,
    stickerSheets,
    PER_PAGE,
  };
})();
