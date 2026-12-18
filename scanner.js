"use strict";
// Both entry points mount the same controls in the current document.
// The shadow root keeps scanner labels and styles separate from the roster.
function createStudentScanner(host) {
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `<style>
      * {
        box-sizing: border-box;
      }
      
      p {
        color: #53647e;
        margin: 6px 0 16px;
      }
      .panel {
        border: 1px solid #dfe6f0;
        border-radius: 18px;
        background: white;
        padding: 15px;
        box-shadow: 0 4px 12px #17274606;
      }
      #stage {
        border-radius: 12px;
        background: #142857;
        position: relative;
        overflow: hidden;
        display: grid;
        place-items: center;
        color: white;
        aspect-ratio: 2/1;
      }
      #stage.active {
        aspect-ratio: 1.65/1;
      }
      #stage.active:after {
        position: absolute;
        content: "";
        width: 94%;
        height: 2px;
        background: #57f5c7;
        box-shadow: 0 0 6px #005339;
        top: 50%;
        left: 3%;
      }
      #stage.active:before {
        position: absolute;
        content: "";
        inset: 0;
        background: linear-gradient(
          #0a15365c 30%,
          transparent 31% 69%,
          #0a15365c 70%
        );
        z-index: 1;
      }
      #stage video {
        width: 100%;
        height: 100%;
        position: absolute;
        inset: 0;
        object-fit: cover;
      }
      #guide {
        background: radial-gradient(#a8c7ff33 0.8px, transparent 1px) 0 0/14px
          14px;
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      #guide svg {
        width: 75%;
        max-height: 74%;
        color: #a6c7ff;
      }
      [hidden] {
        display: none !important;
      }
      button {
        width: 100%;
        border: 1px solid #ced9ea;
        background: white;
        min-height: 48px;
        padding: 9px;
        border-radius: 10px;
        color: #193764;
        cursor: pointer;
        font: 600 15px system-ui;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
      }
      button:active {
        transform: translateY(1px);
      }
      button:disabled {
        opacity: 0.6;
      }
      button svg {
        width: 19px;
        fill: none;
        stroke: currentColor;
        stroke-width: 1.8;
        stroke-linejoin: round;
      }
      #start, #nextScan {
        background: #2358dc;
        color: white;
        border: none;
      }
      #nextScan {margin-bottom:9px;background:#087457}
      #nextScan:not([hidden]) + #start {background:white;color:#193764;border:1px solid #ced9ea}
      #batchSetting { display:flex; align-items:center; gap:8px; font-size:14px; color:#334866; margin:0 0 12px; cursor:pointer }
      #continuous { width:19px; height:19px; accent-color:#2358dc; margin:0; flex-shrink:0 }
      #stage.active + #result {margin-top:10px; padding:10px 12px}
      #stage.active + #result dl { display:grid; grid-template-columns:auto minmax(0,1fr); column-gap:12px; align-items:baseline }
      #stage.active + #result dt {padding:0}
      #stage.active + #result dd {font-size:18px}
      #stage.active + #result #tag {margin-bottom:4px}
      #status {
        font-size: 14px;
        text-align: center;
        margin: 14px 0;
        min-height: 21px;
      }
      #options {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 9px;
        margin-top: 10px;
      }
      #result {
        background: #edfcf6;
        padding: 16px;
        border-radius: 13px;
        border: 1px solid #bce7d5;
      }
      #tag {
        color: #127353;
        font-size: 13px;
        font-weight: 700;
        margin: 0 0 10px;
      }
      dl {
        margin: 0;
      }
      dt {
        font-size: 13px;
        color: #395567;
      }
      dd {
        font-size: 23px;
        font-weight: 700;
        margin: 0;
        overflow-wrap: anywhere;
        white-space: pre-wrap;
      }
      dd + dt {
        padding-top: 9px;
      }
      #clear {
        margin-top: 9px;
      }
      small {
        display: block;
        color: #586a81;
        line-height: 1.6;
        text-align: center;
        margin: 18px 4px;
      }
      @media (max-width: 360px) {
        #options {
          grid-template-columns: 1fr;
        }
      }
      :host{display:block;text-align:left;color:#132341;font:16px/1.45 system-ui,sans-serif;}
 p{margin-top:0;font-size:15px}
 .panel{padding:12px}
 #guide{max-height:250px}
 button{touch-action:manipulation}
 #stage.active{aspect-ratio:1.7/1}
 video{background:#050f20}
 .wrap{padding:14px}
 #status{min-height:42px;display:grid;align-items:center;margin:10px 0}
 small{margin:11px 0 0}
 @media(max-height:520px){
 #stage.active{aspect-ratio:3/1}
 .wrap>p,small{display:none}
 .wrap,.panel{padding:8px}
 #status{margin:2px 0;min-height:30px}
 }
</style><div class="wrap"><p>
        Point the camera at one Code 128 label. Keep both ends and the white margins in view.
      </p>
      <div class="panel">
        <div id="stage">
          <div id="guide">
            <svg
              aria-hidden="true"
              viewBox="0 0 260 92"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
            >
              <path d="M2 21V3h22M236 3h22v18M2 71v18h22M236 89h22V71" />
              <path
                stroke="#fff"
                stroke-width="4"
                d="M27 19v54m7-54v54m14-54v54m9-54v54m6-54v54m17-54v54m14-54v54m9-54v54m16-54v54m15-54v54m6-54v54m7-54v54m14-54v54m9-54v54m11-54v54m7-54v54m6-54v54m17-54v54m13-54v54m7-54v54"
              />
              <path
                stroke="#fff"
                stroke-width="7"
                d="M41 19v54M72 19v54M111 19v54M155 19v54M203 19v54"
              />
              <path stroke="#57f5c7" d="M10 46h240" />
            </svg>
          </div>
          <video
            id="video"
            playsinline
            webkit-playsinline
            muted
            autoplay
            hidden
          ></video>
        </div>
        <div id="result" hidden aria-live="polite">
          <p id="tag">Barcode read</p>
          <dl>
            <dt>Seat number</dt>
            <dd id="seat"></dd>
            <dt>Student name</dt>
            <dd id="student"></dd>
          </dl>
        </div>
        <p id="status" role="status">Start the camera or choose an image of one barcode.</p>
        <label id="batchSetting"><input id="continuous" type="checkbox"/>Keep camera on between scans</label>
        <button id="nextScan" hidden>Scan next</button>
        <button id="start">
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path
              d="M3 6h4l2-3h6l2 3h4q1 0 1 1v12q0 1-1 1H3q-1 0-1-1V7q0-1 1-1Z"
            />
            <circle cx="12" cy="13" r="4" /></svg
          ><span id="action">Start camera</span>
        </button>
        <button id="clear" hidden>Clear result</button>
        <div id="options">
          <button id="capture">Take photo</button>
          <button id="choose">Choose image</button>
        </div>
        <input
          type="file"
          accept="image/*"
          capture="environment"
          id="snap"
          hidden
        />
        <input type="file" accept="image/*" id="photo" hidden />
      </div>
      <small
        >Code 128 • Scans stay on this device.<br />Camera stops after one minute of inactivity.</small
      >
    </div>`;
  const find = (id) => root.getElementById(id);
  const video = find("video");
  let decoder,
    stream,
    timer,
    watchdog,
    requestTimeout,
    session = 0,
    active = false;
  const say = (message) => {
    if (find("status").textContent !== message)
      find("status").textContent = message;
  };
  const normalHelp = "Start the camera or choose an image of one barcode.";
  function clearResult() {
    find("result").hidden = find("clear").hidden = true;
    find("seat").textContent = find("student").textContent = "";
    find("stage").hidden = false;
    find("action").textContent = "Start camera";
  }
  function stop() {
    session++;
    active = false;
    clearTimeout(timer);
    clearTimeout(watchdog);
    clearTimeout(requestTimeout);
    find("nextScan").hidden = true;
    find("nextScan").onclick = null;
    find("batchSetting").hidden = false;
    if (stream) stream.getTracks().forEach((track) => track.stop());
    stream = null;
    video.pause();
    video.srcObject = null;
    video.hidden = true;
    find("guide").hidden = false;
    find("stage").classList.remove("active");
    find("action").textContent = "Start camera";
    if (!find("result").hidden) {
      find("stage").hidden = true;
      find("clear").hidden = false;
      find("action").textContent = "Scan again";
    }
    decoder?.release();
  }
  function reset() {
    stop();
    clearResult();
    say(normalHelp);
  }
  function fail(text) {
    stop();
    say(text);
  }
  function show(value, resume = null) {
    const parts = value.split("|").map((v) => v.trim());
    if (parts.length !== 2 || parts.some((part) => !part)) {
      fail(
        "This Code 128 label is missing the expected seat number and name. Scan an OM-KAR label.",
      );
      return;
    }
    if (!resume) stop();
    find("seat").textContent = parts[0];
    find("student").textContent = parts[1];
    find("result").hidden = false;
    find("clear").hidden = Boolean(resume);
    find("stage").hidden = !resume;
    if (resume) {
      say("Camera on. Aim at the next label, then tap Scan next.");
      find("nextScan").hidden = false;
      watchdog = setTimeout(
        () => fail("Camera stopped after one minute of inactivity."),
        60000,
      );
      find("nextScan").onclick = () => {
        clearTimeout(watchdog);
        find("nextScan").hidden = true;
        find("nextScan").onclick = null;
        clearResult();
        find("action").textContent = "Stop camera";
        say("Centre the next barcode on the green line.");
        resume();
      };
      return;
    }
    say("Check the name against your student list.");
    find("action").textContent = "Scan again";
  }
  function cameraError(error) {
    switch (error.name) {
      case "NotAllowedError":
      case "SecurityError":
        return "Camera access is blocked. Open the page in Chrome or Safari, allow Camera in site settings and retry. You can also use Take photo.";
      case "NotFoundError":
      case "DevicesNotFoundError":
        return "No camera was found. Connect a camera or choose a saved image.";
      case "NotReadableError":
      case "AbortError":
      case "TrackStartError":
        return "The camera could not start. Close any other camera app or video call, then try again or use Take photo.";
      default:
        return "Camera unavailable. Open this page directly in Chrome or Safari, or use Take photo.";
    }
  }
  function getDecoder() {
    if (!decoder) decoder = makeDecoder();
    return decoder;
  }
  function decodeError(err, photo = false) {
    if (
      /^The barcode reader|^No Code 128 reader|^Multiple barcodes/.test(
        err.message,
      )
    )
      return err.message;
    return photo
      ? "Couldn’t read that image. Choose a clear PNG or JPEG."
      : "Camera frames are unavailable. Try Take photo or Choose image.";
  }
  async function start() {
    reset();
    const token = session,
      valid = () => session === token;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      say(
        "Live scanning needs a secure browser page. Open the HTTPS site in Safari or Chrome, or use Take photo below.",
      );
      return;
    }
    const policy = document.permissionsPolicy || document.featurePolicy;
    if (
      policy?.allowsFeature &&
      policy.features?.().includes("camera") &&
      !policy.allowsFeature("camera")
    ) {
      say(
        "This window blocks camera access. Open the site directly in Safari or Chrome, or use Take photo.",
      );
      return;
    }
    active = true;
    const continuous = find("continuous").checked;
    find("batchSetting").hidden = true;
    find("action").textContent = "Stop camera";
    say("Allow camera access when prompted.");
    requestTimeout = setTimeout(() => {
      if (valid())
        say(
          "Waiting for camera access. If no prompt appears, check site permissions or use Take photo.",
        );
    }, 8000);
    try {
      let camera;
      try {
        camera = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
        });
      } catch (error) {
        if (
          !valid() ||
          !["OverconstrainedError", "NotFoundError", "TypeError"].includes(
            error.name,
          )
        )
          throw error;
        camera = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: true,
        });
      }
      if (!valid()) {
        camera.getTracks().forEach((track) => track.stop());
        return;
      }
      stream = camera;
      clearTimeout(requestTimeout);
      const track = camera.getVideoTracks()[0];
      if (!track) throw new DOMException("No video track", "NotFoundError");
      track.addEventListener(
        "ended",
        () => {
          if (valid())
            fail("Camera disconnected. Tap Start camera to reconnect.");
        },
        { once: true },
      );
      try {
        if (track.getCapabilities?.().focusMode?.includes("continuous")) {
          track
            .applyConstraints({ advanced: [{ focusMode: "continuous" }] })
            .catch(() => {});
        }
      } catch {
        /* Some mobile browsers do not implement focus control. */
      }
      video.muted = true;
      video.playsInline = true;
      video.hidden = false;
      find("guide").hidden = true;
      find("stage").classList.add("active");
      video.srcObject = stream;
      say("Starting camera…");
      watchdog = setTimeout(() => {
        if (valid())
          fail(
            "No live picture received. Close other camera apps and retry, or use Take photo.",
          );
      }, 9000);
      await video.play();
      if (!valid()) return;
      let began = Date.now(),
        previous = "",
        pass = 0,
        lastVideoTime = -1,
        lastFrame = began;
      async function frame() {
        if (!valid()) return;
        const now = Date.now();
        if (now - began > 60000) {
          fail("Camera paused after one minute. Tap Start camera to resume.");
          return;
        }
        if (
          video.readyState >= 2 &&
          video.videoWidth &&
          video.currentTime !== lastVideoTime
        ) {
          lastFrame = now;
          lastVideoTime = video.currentTime;
          if (pass === 0) {
            clearTimeout(watchdog);
            say("Centre one barcode on the green line. Hold steady.");
          }
          try {
            const code = await getDecoder().read(video, true, pass++, valid);
            if (!valid()) return;
            if (code && code !== previous) {
              previous = code;
              show(
                code,
                continuous
                  ? () => {
                      if (!valid()) return;
                      began = lastFrame = Date.now();
                      lastVideoTime = video.currentTime;
                      timer = setTimeout(frame, 20);
                    }
                  : null,
              );
              return;
            }
            if (code && code === previous)
              say(
                "Same label. Move to a different student or stop the camera to rescan.",
              );
          } catch (error) {
            if (valid()) fail(decodeError(error));
            return;
          }
        } else if (now - lastFrame > 8500) {
          fail(
            "The camera stopped sending frames. Tap Start camera to retry or use Take photo.",
          );
          return;
        }
        if (now - began > 6500 && !previous)
          say(
            "Fill the frame with one label. Keep both ends visible and avoid glare. Try a photo for higher resolution.",
          );
        timer = setTimeout(frame, Math.max(20, 85 - (Date.now() - now)));
      }
      frame();
    } catch (error) {
      if (valid()) fail(cameraError(error));
    }
  }
  async function usePhoto(file) {
    reset();
    const token = session,
      valid = () => session === token;
    let url;
    say("Reading image…");
    try {
      const image = new Image();
      url = URL.createObjectURL(file);
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(Error("Image error"));
        image.src = url;
      });
      if (!valid()) return;
      const code = await getDecoder().read(image, false, 0, valid);
      if (!valid()) return;
      if (code) show(code);
      else
        say(
          "No Code 128 found. Crop to one sharp barcode, leaving white space at both ends. Use the original PNG if you have it.",
        );
    } catch (error) {
      if (valid()) say(decodeError(error, true));
    } finally {
      if (url) URL.revokeObjectURL(url);
      if (valid()) decoder?.release();
    }
  }
  find("start").onclick = () => {
    if (active) {
      stop();
      say("Camera stopped.");
    } else start();
  };
  find("clear").onclick = reset;
  for (const [button, input] of [
    ["capture", "snap"],
    ["choose", "photo"],
  ]) {
    find(button).onclick = () => {
      reset();
      find(input).click();
    };
    find(input).onchange = (e) => {
      const file = e.target.files[0];
      e.target.value = "";
      if (file) usePhoto(file);
    };
  }
  function pause() {
    if (active) fail("Camera stopped. Tap Start camera to resume.");
  }
  window.addEventListener("pagehide", reset);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
  });
  return { reset };
}
if (document.getElementById("standaloneReader"))
  createStudentScanner(document.getElementById("standaloneReader"));
