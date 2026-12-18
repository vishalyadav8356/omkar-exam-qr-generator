"use strict";
const $ = (id) => document.getElementById(id);
const PAGE = 10;
let placements = [];
const isSticker = () => $("layout").value === "sticker";
const locationOf = (i) => (isSticker() ? placements[i] : Barcode.position(i));
let students = [],
  selected = -1,
  editing = -1,
  page = 0,
  previewCode;
let busy = false,
  toastTimer;

function icon(key) {
  const i = document.createElement("i");
  i.setAttribute("aria-hidden", "true");
  // Only trusted, bundled Lucide paths are inserted as markup.
  i.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">' +
    iconPaths[key] +
    "</svg>";
  return i;
}
document
  .querySelectorAll("i[data-icon]")
  .forEach((i) => i.replaceWith(icon(i.dataset.icon)));

function toast(message) {
  clearTimeout(toastTimer);
  $("toast").textContent = message;
  toastTimer = setTimeout(() => ($("toast").textContent = ""), 3500);
}
function ask(title, detail, action) {
  const box = $("confirm");
  $("question").textContent = title;
  $("detail").textContent = detail;
  $("accept").textContent = action;
  box.returnValue = "no";
  return new Promise((resolve) => {
    box.addEventListener("close", () => resolve(box.returnValue === "yes"), {
      once: true,
    });
    box.showModal();
  });
}
document
  .querySelectorAll("[data-close]")
  .forEach((b) => (b.onclick = () => closePanel(b.closest("dialog"))));
$("help").onclick = () => $("guide").showModal();

// Keep one explicit link for browsers that block an asynchronous download.
let recentFile;
function discardFile() {
  if (recentFile) URL.revokeObjectURL($("retry").href);
  recentFile = null;
  $("retry").removeAttribute("href");
  $("retry").removeAttribute("download");
  $("fileLabel").textContent = "";
  $("fileReady").hidden = true;
}
$("dismiss").onclick = discardFile;
$("share").onclick = async () => {
  if (!recentFile) return;
  try {
    await navigator.share({ files: [recentFile] });
  } catch (err) {
    if (err.name !== "AbortError")
      toast("Sharing unavailable. Use Save again.");
  }
};
function save(blob, name) {
  discardFile();
  recentFile = new File([blob], name, { type: blob.type });
  const link = $("retry");
  link.href = URL.createObjectURL(recentFile);
  link.download = name;
  $("fileLabel").textContent = name + " is ready";
  $("share").hidden = !(
    navigator.share && navigator.canShare?.({ files: [recentFile] })
  );
  $("fileReady").hidden = false;
  link.click();
}

// Run directly in this page, including when opened from a single offline file.
let scanner;
$("openScanner").onclick = () => {
  const dialog = $("scanWindow");
  try {
    if (!scanner) scanner = createStudentScanner($("scannerArea"));
    if (dialog.showModal) dialog.showModal();
    else dialog.setAttribute("open", "");
    dialog.scrollTop = 0;
  } catch {
    toast(
      "The scanner couldn’t load. Refresh this page or reopen the complete app.",
    );
  }
};
$("scanWindow").addEventListener("close", () => scanner?.reset());
const draft = () =>
  editing >= 0 || Boolean($("student").value.trim() || $("seat").value.trim());
function preview() {
  const name = $("student").value.trim(),
    seat = $("seat").value.trim();
  let message = "";
  previewCode = undefined;
  if (draft()) {
    $("source").textContent = "Live scan result";
    if (name && seat) {
      try {
        previewCode = Barcode.encode(name, seat);
      } catch (e) {
        message = "Check the student details";
        $("error").textContent = e.message;
      }
    } else message = name ? "Enter the seat number" : "Enter the student name";
  } else {
    previewCode = students[selected];
    $("source").textContent = previewCode
      ? "Scan result · " + locationOf(selected).label
      : "Scan result";
    message = "Enter a name and seat number to preview a barcode.";
  }
  const picture = $("picture");
  picture.classList.toggle("waiting", !previewCode);
  if (previewCode) picture.replaceChildren(Barcode.svg(previewCode));
  else picture.replaceChildren(icon("scan-line"), message);
  $("payload").textContent = previewCode?.payload || "—";
  $("png").disabled = !previewCode;
  $("png").title = previewCode
    ? "Download this barcode as PNG"
    : "Complete both fields to download";
  $("png").setAttribute("aria-label", $("png").title);
  $("cancel").hidden = !draft();
}
function setMode(bulk) {
  $("manual").setAttribute("aria-pressed", !bulk);
  $("bulk").setAttribute("aria-pressed", bulk);
  $("entry").hidden = bulk;
  $("importer").hidden = !bulk;
  $("error").textContent = "";
}
function cancelDraft() {
  editing = -1;
  $("entry").reset();
  $("error").textContent = "";
  $("cancel").hidden = true;
  $("add").replaceChildren(icon("plus"), "Add student");
  preview();
}
async function leaveDraft() {
  if (!draft()) return true;
  if (
    !(await ask(
      "Discard the unsaved entry?",
      "The saved student list will stay unchanged.",
      "Discard",
    ))
  )
    return false;
  cancelDraft();
  return true;
}
function showEditor() {
  document.querySelector(".editor").scrollIntoView({ block: "nearest" });
}
$("manual").onclick = () => {
  setMode(false);
  $("student").focus();
};
$("bulk").onclick = async () => {
  if (await leaveDraft()) setMode(true);
};
$("emptyUpload").onclick = async () => {
  if (await leaveDraft()) {
    setMode(true);
    showEditor();
    $("zone").focus();
  }
};
$("cancel").onclick = cancelDraft;
$("entry").oninput = () => {
  $("error").textContent = "";
  discardFile();
  preview();
};

// Validate the entire change before replacing any part of the list.
function commit(records) {
  if (!records.length)
    throw Error(
      "No student rows found. Add a name and seat below the headings.",
    );
  if (records.length + students.length - (editing >= 0 ? 1 : 0) > 1000)
    throw Error(
      "Split the list into batches of up to 1,000 students to keep printing and downloads manageable.",
    );
  const seats = new Set(
    students.filter((_, i) => i !== editing).map((r) => r.seat.toUpperCase()),
  );
  const additions = records.map(({ fields, row }) => {
    try {
      if (fields.length !== 2)
        throw Error(
          "Expected two columns in the order Student Name, Seat Number.",
        );
      const code = Barcode.encode(fields[0], fields[1]);
      const key = code.seat.toUpperCase();
      if (seats.has(key))
        throw Error(
          "Duplicate seat number " + code.seat + ". Each seat must be unique.",
        );
      seats.add(key);
      return code;
    } catch (e) {
      throw Error((row ? "Row " + row + " · " : "") + e.message);
    }
  });
  discardFile();
  const edit = editing >= 0;
  selected = edit ? editing : students.length;
  if (edit) students[editing] = additions[0];
  else students = students.concat(additions);
  placements = Barcode.plan(students);
  $("search").value = "";
  page = Math.floor(selected / PAGE);
  cancelDraft();
  refresh();
  toast(
    edit
      ? "Changes saved"
      : additions.length === 1
        ? "Student added"
        : additions.length + " students added",
  );
}
$("entry").onsubmit = (e) => {
  e.preventDefault();
  try {
    const wasEditing = editing >= 0;
    commit([{ fields: [$("student").value, $("seat").value] }]);
    if (wasEditing) $("batch").scrollIntoView({ block: "start" });
    else $("student").focus({ preventScroll: true });
  } catch (err) {
    $("error").textContent = err.message;
  }
};

function parseRows(text, pasted = false) {
  if (text.length > 2000000)
    throw Error("Use up to 2 MB of spreadsheet data at a time.");
  const table = Papa.parse(text, {
    delimiter: pasted ? "\t" : "",
    delimitersToGuess: [",", ";", "\t"],
    skipEmptyLines: true,
    dynamicTyping: false,
  });
  if (table.errors.length)
    throw Error(
      "Could not read the columns. Use the two-column UTF-8 CSV template or paste from Excel.",
    );
  const records = table.data
    .map((fields, index) => ({ fields, row: index + 1 }))
    .filter((r) => r.fields.some((s) => s.trim()));
  const header =
    records[0]?.fields.map((s) => s.toLowerCase().replace(/[\s._-]/g, "")) ||
    [];
  if (
    header.length === 2 &&
    ["studentname", "name", "candidate"].includes(header[0]) &&
    ["seatnumber", "seatno", "seat"].includes(header[1])
  ) {
    records.shift();
  } else if (!pasted)
    throw Error(
      "Use two headings, Student Name and Seat Number. Remove extra columns.",
    );
  commit(records);
}
async function importFile(file) {
  if (!file || busy) return;
  $("error").textContent = "";
  try {
    if (file.size > 2000000) throw Error("Choose a CSV smaller than 2 MB.");
    busy = true;
    $("progressText").textContent = "Reading CSV…";
    $("meter").removeAttribute("value");
    $("progress").showModal();
    const content = new TextDecoder("utf-8", { fatal: true }).decode(
      await file.arrayBuffer(),
    );
    parseRows(content);
  } catch (err) {
    $("error").textContent =
      err instanceof TypeError
        ? "Save the spreadsheet as a CSV in UTF-8 and try again."
        : err.message;
  } finally {
    if ($("progress").open) $("progress").close();
    busy = false;
    $("file").value = "";
  }
}
$("file").onchange = (e) => importFile(e.target.files[0]);
$("zone").onclick = () => $("file").click();
$("zone").ondragover = (e) => {
  e.preventDefault();
  $("zone").classList.add("drag");
};
$("zone").ondragleave = () => $("zone").classList.remove("drag");
$("zone").ondrop = (e) => {
  e.preventDefault();
  $("zone").classList.remove("drag");
  if (e.dataTransfer.files.length !== 1) {
    $("error").textContent = "Drop one CSV file at a time.";
    return;
  }
  importFile(e.dataTransfer.files[0]);
};
$("pasteOpen").onclick = () => {
  $("pasteError").textContent = "";
  $("pasteDialog").showModal();
  $("paste").focus();
};
$("load").onclick = () => {
  try {
    parseRows($("paste").value, true);
    $("paste").value = "";
    $("pasteDialog").close();
  } catch (err) {
    $("pasteError").textContent = err.message;
  }
};
$("template").onclick = () =>
  save(
    new Blob(["\ufeffStudent Name,Seat Number\r\n"], {
      type: "text/csv;charset=utf-8",
    }),
    "students.csv",
  );
function rowButton(title, key, action) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "plain";
  b.title = title;
  b.setAttribute("aria-label", title);
  b.append(icon(key));
  b.onclick = action;
  return b;
}
function makeRow(r, index) {
  const line = document.createElement("div");
  line.className = "row" + (selected === index ? " is-current" : "");
  const n = document.createElement("span");
  n.textContent = index + 1;
  const name = document.createElement("button");
  name.className = "text student-name";
  name.textContent = r.name;
  name.title = "Preview " + r.seat;
  name.onclick = async () => {
    if (!(await leaveDraft())) return;
    selected = index;
    refresh();
    document.querySelector(".preview").scrollIntoView({ block: "nearest" });
  };
  const seat = document.createElement("span");
  seat.className = "seat";
  seat.textContent = r.seat;
  const position = document.createElement("small");
  position.className = "row-position";
  position.textContent = locationOf(index).label;
  seat.append(position);
  const controls = document.createElement("div");
  controls.className = "row-actions";
  const edit = rowButton("Edit " + r.seat, "pencil", async () => {
    if (!(await leaveDraft())) return;
    setMode(false);
    editing = index;
    $("student").value = r.name;
    $("seat").value = r.seat;
    $("cancel").hidden = false;
    $("add").replaceChildren(icon("check"), "Save changes");
    preview();
    showEditor();
    $("student").focus();
  });
  const remove = rowButton("Remove " + r.seat, "trash-2", async () => {
    if (!(await ask("Remove student?", r.name + " · " + r.seat, "Remove")))
      return;
    discardFile();
    students.splice(index, 1);
    if (editing === index) cancelDraft();
    else if (editing > index) editing--;
    if (selected > index) selected--;
    selected = Math.min(selected, students.length - 1);
    if (!students.length) $("search").value = "";
    refresh();
  });
  remove.classList.add("remove");
  controls.append(
    rowButton("Preview " + r.seat, "eye", name.onclick),
    rowButton("Download PNG for " + r.seat, "download", () => single(r)),
    edit,
    remove,
  );
  line.append(n, name, seat, controls);
  return line;
}
function renderRows() {
  const query = $("search").value.trim().toLowerCase();
  const found = students
    .map((r, i) => i)
    .filter((i) => students[i].payload.toLowerCase().includes(query));
  page = Math.min(page, Math.max(0, Math.ceil(found.length / PAGE) - 1));
  const start = page * PAGE;
  const visible = found.slice(start, start + PAGE);
  $("rows").replaceChildren(...visible.map((i) => makeRow(students[i], i)));
  $("filterNote").hidden = !query;
  if (!found.length) {
    const p = document.createElement("p");
    p.textContent = "No students match your search.";
    $("rows").append(p);
  }
  $("range").textContent = found.length
    ? start + 1 + "–" + (start + visible.length) + " of " + found.length
    : "0 results";
  $("prev").disabled = page === 0;
  $("next").disabled = start + PAGE >= found.length;
}
function refresh() {
  const size = students.length;
  $("count").textContent = size;
  $("empty").hidden = !!size;
  $("populated").hidden = !size;
  for (const id of ["zip", "pdf", "print", "index"]) $(id).disabled = !size;
  placements = Barcode.plan(students);
  $("index").hidden = isSticker();
  const sheets = isSticker()
    ? placements.at(-1)?.sheet || 0
    : Math.ceil(size / Barcode.PER_PAGE);
  $("summary").textContent =
    "Batch " +
    Barcode.batchId(students) +
    " · " +
    sheets +
    " A4 " +
    (sheets === 1 ? "sheet" : "sheets");
  $("printPages").replaceChildren();
  preview();
  renderRows();
}
$("search").oninput = () => {
  page = 0;
  renderRows();
};
function go(direction) {
  page += direction;
  renderRows();
  $("batch").scrollIntoView({ block: "start" });
}
$("prev").onclick = () => go(-1);
$("next").onclick = () => go(1);
$("clear").onclick = async () => {
  if (
    !(await ask(
      "Clear the student list?",
      "This removes all " +
        students.length +
        " saved students and any unfinished entry from this tab.",
      "Clear all",
    ))
  )
    return;
  discardFile();
  students = [];
  page = 0;
  selected = -1;
  $("search").value = "";
  $("paste").value = "";
  cancelDraft();
  refresh();
};

async function single(record) {
  if (!record) return;
  try {
    const png = await Barcode.png(record);
    if (record !== previewCode && !students.includes(record)) return;
    save(png, Barcode.filename(record, students.indexOf(record)));
    $("fileReady").scrollIntoView({ block: "nearest" });
  } catch (e) {
    toast(e.message);
  }
}
$("png").onclick = () => single(previewCode);
$("progress").oncancel = (e) => e.preventDefault();

function updateLayout() {
  $("printPages").replaceChildren();
  $("printHint").textContent = isSticker()
    ? "Up to 24 stickers per A4 sheet. Wide barcodes use a full row. Print single-sided at 100% and cut along the grey lines."
    : $("layout").value === "strip"
      ? "Cut along the solid lines to separate students. Remove the name strip along the dashed line. Turn off browser headers and footers."
      : "Use Save PDF for a sheet with only barcodes. Match each label to the sheet and row in the student index. For direct printing, turn off browser headers and footers.";
}
$("layout").onchange = () => {
  discardFile();
  updateLayout();
  refresh();
};
updateLayout();
async function exportBatch(kind) {
  if (busy || !students.length) return;
  if (draft()) {
    showEditor();
    $("error").textContent =
      "Add or save the current student before exporting, or cancel the entry.";
    if (editing < 0) $("cancel").hidden = false;
    return;
  }
  if (kind === "print") {
    preparePrint();
    window.print();
    return;
  }
  busy = true;
  if (kind === "pdf") kind = $("layout").value;
  $("progressText").textContent =
    kind === "zip"
      ? "Preparing PNGs and print files…"
      : kind === "index"
        ? "Preparing student index…"
        : "Preparing A4 labels…";
  $("meter").value = 0;
  $("progress").showModal();
  try {
    const blob = await Barcode[kind === "zip" ? "zip" : "pdf"](
      students,
      (fraction) => ($("meter").value = fraction),
      kind,
    );
    $("progress").close();
    save(blob, Barcode.batchName(students, kind));
    $("fileReady").scrollIntoView({ block: "nearest" });
  } catch (err) {
    console.error(err);
    toast("Export failed. Try a smaller batch.");
  } finally {
    busy = false;
    if ($("progress").open) $("progress").close();
  }
}
for (const kind of ["zip", "pdf", "print", "index"])
  $(kind).onclick = () => exportBatch(kind);
function preparePrint() {
  if (!$("printPages").childElementCount)
    $("printPages").replaceChildren(
      isSticker()
        ? Barcode.stickerSheets(students)
        : Barcode.sheets(students, $("layout").value === "strip"),
    );
}
window.addEventListener("beforeprint", preparePrint);
window.addEventListener("afterprint", () => $("printPages").replaceChildren());
refresh();

function closePanel(dialog) {
  if (dialog.close) dialog.close();
  else {
    dialog.removeAttribute("open");
    dialog.dispatchEvent(new Event("close"));
  }
}
