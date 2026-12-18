"use strict";
if (window.top !== window.self)
  document.documentElement.classList.add("framed");
const $ = (id) => document.getElementById(id);
const video = $("video");
const canvas = document.createElement("canvas");
const ctx = canvas.getContext("2d", { willReadFrequently: true });
const reader = new ZXing.Code128Reader();
let stream,
  timer,
  session = 0,
  active = false;
function say(text) {
  $("status").textContent = text;
}
function clearResult() {
  $("result").hidden = $("clear").hidden = true;
  $("seat").textContent = $("student").textContent = "";
  $("stage").hidden = false;
  $("action").textContent = "Start camera";
}
function stop() {
  session++;
  active = false;
  clearTimeout(timer);
  if (stream) stream.getTracks().forEach((track) => track.stop());
  stream = null;
  video.srcObject = null;
  video.hidden = true;
  $("guide").hidden = false;
  $("stage").classList.remove("active");
  $("action").textContent = "Start camera";
  canvas.width = canvas.height = 1;
}
function show(value) {
  stop();
  const parts = value.split(" | ");
  if (parts.length !== 2 || parts.some((v) => !v.trim())) {
    say(
      "Code 128 found, but this label does not contain a seat and name in the expected format.",
    );
    return;
  }
  $("tag").textContent = "Barcode read";
  $("seat").textContent = parts[0];
  $("student").textContent = parts[1];
  $("result").hidden = $("clear").hidden = false;
  $("stage").hidden = true;
  say("Check the name against your student list.");
  $("action").textContent = "Scan again";
}
function read(source, angle = 0, live = false) {
  const w = source.videoWidth || source.naturalWidth;
  const h = source.videoHeight || source.naturalHeight;
  if (!w || !h) return;
  // Live scans examine the middle strip to avoid neighbouring labels on an A4 sheet.
  const sideways = angle === 90;
  const width = sideways ? h : w;
  const height = sideways ? w : h;
  const scale = Math.min(1, 3000 / width, 3400 / height);
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(
    1,
    Math.round((live ? Math.min(height, width * 0.09) : height) * scale),
  );
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((angle * Math.PI) / 180);
  ctx.drawImage(
    source,
    (-w * scale) / 2,
    (-h * scale) / 2,
    w * scale,
    h * scale,
  );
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
async function start() {
  stop();
  clearResult();
  if (!navigator.mediaDevices?.getUserMedia) {
    say(
      "Live camera unavailable. Use Take photo or open this page in Chrome or Safari over HTTPS.",
    );
    return;
  }
  const token = session;
  active = true;
  $("action").textContent = "Stop camera";
  say("Allow camera access when asked.");
  try {
    const camera = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: { ideal: "environment" },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      },
    });
    if (token !== session) {
      camera.getTracks().forEach((track) => track.stop());
      return;
    }
    stream = camera;
    video.srcObject = stream;
    video.hidden = false;
    $("guide").hidden = true;
    $("stage").classList.add("active");
    await video.play();
    if (session !== token) return;
    say("Line up the green line across one barcode. Hold steady.");
    const began = Date.now();
    function frame() {
      if (session !== token) return;
      const code = video.readyState >= 2 && read(video, 0, true);
      if (code) {
        show(code);
        return;
      }
      if (Date.now() - began > 60000) {
        stop();
        say("Camera paused. Try a close-up photo in good light.");
        return;
      }
      if (Date.now() - began > 7000)
        say(
          "Move closer to fill the frame, or try Take photo. Keep both ends visible.",
        );
      timer = setTimeout(frame, 145);
    }
    frame();
  } catch (e) {
    if (token !== session) return;
    stop();
    say(
      "Couldn’t open the live camera. Use Take photo, or allow camera access in Chrome or Safari.",
    );
  }
}
async function usePhoto(src) {
  stop();
  clearResult();
  const token = session;
  say("Reading image…");
  const image = new Image();
  try {
    image.src = src;
    await image.decode();
    for (const angle of [0, 90, -8, 8, -16, 16]) {
      if (session !== token) return;
      const code = read(image, angle);
      if (code) {
        show(code);
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 1));
    }
    if (session === token)
      say(
        "No readable Code 128 found. Crop to one sharp barcode with white space on both sides.",
      );
  } catch {
    if (session === token) say("Couldn’t open this photo. Try a JPEG or PNG.");
  } finally {
    URL.revokeObjectURL(src);
    if (session === token) canvas.width = canvas.height = 1;
  }
}
$("start").onclick = () => {
  if (active) {
    stop();
    say("Camera stopped.");
  } else start();
};
$("clear").onclick = () => {
  clearResult();
  say("Ready to scan.");
};
for (const [button, input] of [
  ["capture", "snap"],
  ["choose", "photo"],
]) {
  $(button).onclick = () => {
    stop();
    clearResult();
    say("Choose one barcode image.");
    $(input).click();
  };
  $(input).onchange = (e) => {
    const f = e.target.files[0];
    if (f) usePhoto(URL.createObjectURL(f));
    e.target.value = "";
  };
}
function pause() {
  if (active) {
    stop();
    say("Camera stopped. Tap Start camera to resume.");
  }
}
window.addEventListener("pagehide", pause);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});
