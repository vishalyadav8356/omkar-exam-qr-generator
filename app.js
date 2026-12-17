"use strict";
const $ = (id) => document.getElementById(id);
const icons = {
  person:
    "M16 21v-2a6 5 0 0 0-12 0v2 M14 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M20 8v6m-3-3h6",
  upload: "M3 16v5h18v-5M12 16V3m-5 5 5-5 5 5",
  download: "M3 16v5h18v-5M12 3v13m-5-5 5 5 5-5",
  qr: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h4m0 4h-7",
};
document
  .querySelectorAll("i")
  .forEach(
    (el) =>
      (el.innerHTML =
        '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.8"><path d="' +
        icons[el.dataset.icon] +
        '"/></svg>'),
  );
const fields = ["student", "course", "seat"].map($),
  sample = ["Sandhya Sharma", "FYBCOM", "HSC04"];
const draft = () => fields.map((f) => f.value.trim()),
  exam = () => $("exam").value.trim();
let list = [],
  selected = 0,
  editing = -1;
function qr([name, course, seat]) {
  const code = qrcode(0, "M");
  code.addData(
    [
      "OM-KAR TUTORIALS",
      "Student Name: " + name,
      "Class: " + course,
      "Seat Number: " + seat,
      "Examination: " + exam(),
    ].join("\n"),
  );
  code.make();
  const canvas = document.createElement("canvas"),
    n = code.getModuleCount(),
    ctx = canvas.getContext("2d");
  canvas.width = canvas.height = (n + 8) * 7;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "black";
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      if (code.isDark(y, x)) ctx.fillRect((x + 4) * 7, (y + 4) * 7, 7, 7);
  return canvas;
}
function preview() {
  const typing = draft().some(Boolean),
    record = typing ? draft() : list[selected] || sample;
  $("badge").textContent = typing
    ? "Draft"
    : list.length
      ? "Student " + (selected + 1)
      : "Sample";
  $("who").textContent = record[0] || "Student name";
  $("info").textContent = record.slice(1).filter(Boolean).join("  ·  ");
  $("event").textContent = exam();
  const valid = record.every(Boolean) && exam();
  $("picture").replaceChildren(
    valid ? qr(record) : "Complete the fields to preview",
  );
  $("single").disabled = !valid || typing || !list.length;
}
function reset() {
  $("cards").replaceChildren();
  $("exportActions").hidden = true;
  $("status").textContent = "";
  $("error").textContent = "";
  $("generate").disabled =
    !list.length || !exam() || draft().some(Boolean) || editing >= 0;
  preview();
}
function finish() {
  editing = -1;
  $("entry").reset();
  $("cancel").hidden = true;
  $("add").textContent = "＋ Add student";
  render();
}
function render() {
  $("notice").textContent = "";
  reset();
  $("count").textContent = list.length;
  $("clear").disabled = !list.length;
  $("students").replaceChildren();
  list.forEach((r, i) => {
    const row = document.createElement("div");
    row.className = "row";
    function action(text, fn) {
      let b = document.createElement("button");
      b.textContent = text;
      b.onclick = () => {
        if (
          (editing >= 0 || draft().some(Boolean)) &&
          !confirm("Discard the unsaved entry?")
        )
          return;
        if (editing >= 0 || draft().some(Boolean)) finish();
        fn();
      };
      row.append(b);
    }
    action(r.join("  ·  "), () => {
      selected = i;
      preview();
      $("picture").scrollIntoView({ block: "center" });
    });
    action("Edit", () => {
      mode(false);
      editing = i;
      fields.forEach((f, j) => (f.value = r[j]));
      $("cancel").hidden = false;
      $("add").textContent = "Save changes";
      reset();
      fields[0].focus();
    });
    action("Remove", () => {
      if (confirm("Remove " + r[0] + "?")) {
        list.splice(i, 1);
        selected = 0;
        render();
      }
    });
    $("students").append(row);
  });
}
function commit(rows) {
  const candidate = list.slice(),
    seen = new Set(
      list.filter((_, i) => i !== editing).map((r) => r[2].toUpperCase()),
    );
  if (!rows.length) throw Error("No student rows found.");
  if (rows.length + list.length - (editing >= 0 ? 1 : 0) > 500)
    throw Error("Split the list into batches of 500 or fewer.");
  rows.forEach((row, i) => {
    const r = row.map((v) => v.trim());
    if (
      r.length !== 3 ||
      r.some(
        (v, j) => !v || v.length > fields[j].maxLength || /[\x00-\x1f]/.test(v),
      )
    )
      throw Error(
        "Check student row " +
          (i + 1) +
          ". Enter a name, class and seat within 90, 40 and 32 characters respectively.",
      );
    const key = r[2].toUpperCase();
    if (seen.has(key))
      throw Error(
        "Duplicate seat " +
          r[2] +
          " at student row " +
          (i + 1) +
          ". No changes made.",
      );
    seen.add(key);
    if (editing >= 0) candidate[editing] = r;
    else candidate.push(r);
  });
  selected = editing >= 0 ? editing : list.length;
  list = candidate;
  finish();
  $("error").textContent = "";
  $("status").textContent = list.length + " in list";
  $("notice").textContent =
    "Saved " + rows.length + " · " + list.length + " in list";
}
function report(e) {
  $("notice").textContent = "";
  $("error").textContent = e.message || String(e);
}
function mode(bulk) {
  $("entry").hidden = bulk;
  $("importer").hidden = !bulk;
  $("manual").setAttribute("aria-pressed", !bulk);
  $("bulk").setAttribute("aria-pressed", bulk);
  $("error").textContent = "";
}
$("manual").onclick = () => mode(false);
$("bulk").onclick = () => {
  if (editing >= 0 || draft().some(Boolean)) {
    if (!confirm("Discard the unsaved entry?")) return;
    finish();
  }
  mode(true);
};
$("entry").onsubmit = (e) => {
  e.preventDefault();
  try {
    commit([draft()]);
    fields[0].focus();
  } catch (e) {
    report(e);
  }
};
$("cancel").onclick = finish;
fields.concat($("exam")).forEach(
  (f) =>
    (f.oninput = () => {
      $("notice").textContent = "";
      reset();
    }),
);
$("clear").onclick = () => {
  if (confirm("Clear all students and drafts?")) {
    list = [];
    selected = 0;
    $("notice").textContent = "";
    $("paste").value = "";
    finish();
  }
};
$("help").onclick = () => $("guide").showModal();
function parse(text, delimiter) {
  const result = Papa.parse(text, {
    delimiter,
    skipEmptyLines: "greedy",
    delimitersToGuess: [",", ";", "\t"],
  });
  if (result.errors.length)
    throw Error("Check the file format. Use the UTF-8 CSV template.");
  const rows = result.data;
  if (
    rows[0]?.map((s) => s.trim().toLowerCase()).join("|") ===
    "student name|class|seat number"
  )
    rows.shift();
  else if (!delimiter)
    throw Error(
      "Use the template headings in order: Student Name, Class, Seat Number.",
    );
  commit(rows);
}
async function upload(file) {
  if (!file) return;
  document.querySelector("main").inert = true;
  try {
    if (file.size > 1000000) throw Error("Choose a CSV under 1 MB.");
    parse(
      new TextDecoder("utf-8", { fatal: true }).decode(
        await file.arrayBuffer(),
      ),
      "",
    );
  } catch (e) {
    report(e);
  } finally {
    document.querySelector("main").inert = false;
    $("file").value = "";
  }
}
$("file").onchange = (e) => upload(e.target.files[0]);
$("zone").ondragover = (e) => e.preventDefault();
$("zone").ondrop = (e) => {
  e.preventDefault();
  upload(e.dataTransfer.files[0]);
};
$("load").onclick = () => {
  try {
    parse($("paste").value, "\t");
    $("paste").value = "";
  } catch (e) {
    report(e);
  }
};
function save(url, name) {
  const a = document.createElement("a");
  a.download = name;
  a.href = url;
  a.click();
}
$("template").onclick = () => save("Students.csv", "Students.csv");
const filename = (i) =>
  String(i + 1).padStart(3, "0") +
  "_" +
  list[i][2].replace(/[^a-z0-9_-]/gi, "_") +
  ".png";
$("single").onclick = () =>
  save($("picture").firstChild.toDataURL(), filename(selected));
async function run(task) {
  document.querySelector("main").inert = true;
  try {
    await task();
  } catch (e) {
    $("status").textContent = "Export failed. Try a smaller batch. " + e;
  } finally {
    document.querySelector("main").inert = false;
  }
}
$("generate").onclick = () =>
  run(async () => {
    reset();
    const fragment = document.createDocumentFragment();
    for (const [i, r] of list.entries()) {
      if (i % 10 === 0) {
        $("status").textContent =
          "Generating " + (i + 1) + " of " + list.length;
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
      let card = document.createElement("article");
      if (r.join("").length > 65) card.style.fontSize = "7pt";
      card.append(qr(r), r[2] + " · " + r[1] + "\n" + r[0]);
      fragment.append(card);
    }
    $("cards").append(fragment);
    $("exportActions").hidden = false;
    $("status").textContent = list.length + " ready · 12 per A4 sheet";
    $("exportActions").scrollIntoView({ block: "nearest" });
  });
$("print").onclick = () => window.print();
$("zip").onclick = () =>
  run(async () => {
    const zip = new JSZip();
    $("status").textContent = "Preparing ZIP…";
    for (const [i, c] of [...$("cards").querySelectorAll("canvas")].entries()) {
      if (i % 20 === 0) await new Promise(resolve => setTimeout(resolve, 10));
      zip.file(filename(i), c.toDataURL().split(",")[1], { base64: true });
    }
    const url = URL.createObjectURL(await zip.generateAsync({ type: "blob" }));
    save(url, "OM-KAR-QR.zip");
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    $("status").textContent = "ZIP prepared · " + list.length + " PNG files";
  });
render();
