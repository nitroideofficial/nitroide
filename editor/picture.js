/* Save the preview as a picture. A sandboxed page cannot be drawn by code, so the browser photographs this tab, with the visitor's
   permission, and the picture is cut to the preview. Nothing is recorded or sent: one frame, saved as a file. */
const NitroPicture = (() => {
  const TAB = "nitro-" + Math.random().toString(36).slice(2), frame = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
  async function take() {
    navigator.mediaDevices.setCaptureHandleConfig({ handle: TAB, permittedOrigins: [location.origin] });
    let stream; try { stream = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: "browser", cursor: "never" }, audio: false, preferCurrentTab: true, selfBrowserSurface: "include", surfaceSwitching: "exclude" }); }
    catch (e) { return e.name === "NotAllowedError" ? null : Promise.reject(e); }
    const track = stream.getVideoTracks()[0], video = document.createElement("video"), done = () => { stream.getTracks().forEach((t) => t.stop()); video.srcObject = null; document.body.classList.remove("nitro-photo"); };
    try {
      /* Another tab or window would give a picture of something else. */
      const h = track.getCaptureHandle && track.getCaptureHandle(); if (!h || h.handle !== TAB) throw new Error("other");
      document.body.classList.add("nitro-photo"); video.muted = true; video.srcObject = stream; await video.play(); await frame(); await new Promise((r) => setTimeout(r, 350));
      const box = document.getElementById("outPreview").getBoundingClientRect(), f = document.getElementById("liveIframe").getBoundingClientRect(), k = video.videoWidth / innerWidth;
      const l = Math.max(box.left, f.left), t = Math.max(box.top, f.top), w = Math.min(box.right, f.right) - l, hgt = Math.min(box.bottom, f.bottom) - t; if (w < 2 || hgt < 2) throw new Error("empty");
      const c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(hgt * k); c.getContext("2d").drawImage(video, l * k, t * k, w * k, hgt * k, 0, 0, c.width, c.height);
      return { blob: await new Promise((ok) => c.toBlob(ok, "image/png")), width: c.width, height: c.height };
    } finally { done(); }
  }
  return { take };
})();
window.NitroPicture = NitroPicture;
