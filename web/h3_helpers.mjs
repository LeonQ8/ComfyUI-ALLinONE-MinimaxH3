// Pure helpers for the One Node MiniMax H3 frontend.
//
// Extracted from web/one_node_minimax_h3.js so they can be unit-tested under
// plain Node (see tests/frontend_helpers.test.mjs) and reused across the
// bundle. These helpers are intentionally DOM-light: they accept plain
// numbers or shape-only objects so they can run without a browser.

export function aspect(width, height) {
  const w = Number(width);
  const h = Number(height);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return null;
  return h > w ? "portrait" : "landscape";
}

export function sizeOf(source) {
  if (!source || typeof source !== "object") return null;
  const w = source.naturalWidth ?? source.videoWidth ?? source.width;
  const h = source.naturalHeight ?? source.videoHeight ?? source.height;
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return null;
  return { width: Math.round(w), height: Math.round(h) };
}

export function sameSize(a, b) {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return a.width === b.width && a.height === b.height;
}

export function lumaToAlpha(data) {
  for (let i = 0; i < data.length; i += 4) {
    const v = Math.max(data[i], data[i + 1], data[i + 2]);
    data[i] = 255;
    data[i + 1] = 255;
    data[i + 2] = 255;
    data[i + 3] = v;
  }
  return data;
}

export function maskDetectionHint(text, threshold) {
  const target = String(text || "").trim();
  const th = Math.max(0, Math.min(1, Number(threshold) || 0.5));
  if (target) {
    const pct = Math.round(th * 100);
    if (th >= 0.9) {
      return `SAM 3 found no '${target}' at Detection ${pct}%. That is a near-impossible bar; lower the Detection slider toward 50% and try again.`;
    }
    return `SAM 3 found no '${target}' at Detection ${pct}%. Try a clearer Mask target (face, jacket, car) or lower the Detection slider, then try again.`;
  }
  return "SAM 3 found nothing to track. Enter a Mask target or paint a first-frame mask, then try again.";
}

export function maskRunErrorHint(message, state) {
  const msg = String(message || "");
  if ((msg.includes("all masks are empty") || msg.includes("nothing to crop")) && state) {
    return maskDetectionHint(state.maskTarget, state.maskThreshold);
  }
  return msg;
}

export function orientRes(res, orientation) {
  if (!res || orientation !== "portrait" || res.width <= res.height) return res;
  const flipped = {
    ...res,
    width: res.height,
    height: res.width,
  };
  if (typeof res.label === "string") {
    const m = res.label.match(/^(\d+)x+(\d+)(.*)$/);
    if (m) flipped.label = `${m[2]}x${m[1]}${m[3]}`;
  }
  return flipped;
}

export function fitResolutionToAspect(sourceWidth, sourceHeight, targetWidth, targetHeight, maxAspect = Infinity) {
  const sw = Number(sourceWidth);
  const sh = Number(sourceHeight);
  const tw = Number(targetWidth);
  const th = Number(targetHeight);
  if (!(sw > 0) || !(sh > 0) || !(tw > 0) || !(th > 0)) {
    return { width: tw, height: th };
  }
  const ratio = sw / sh;
  const targetPixels = tw * th;
  const capShort = 768;
  const capLong = 1344;
  let best = null;
  for (let w = 32; w <= capLong; w += 32) {
    for (let h = 32; h <= capLong; h += 32) {
      const shortEdge = Math.min(w, h);
      const longEdge = Math.max(w, h);
      if (shortEdge > capShort) continue;
      if (longEdge > capLong) continue;
      if (w / h > maxAspect) continue;
      if (w * h > targetPixels) continue;
      const aspectError = Math.abs(Math.log(w / h / ratio));
      const areaError = Math.abs(Math.log((w * h) / targetPixels));
      const score = aspectError * 12 + areaError;
      if (!best || score < best.score) best = { width: w, height: h, score };
    }
  }
  if (!best) return { width: tw, height: th };
  return { width: best.width, height: best.height };
}

export function planMaskCrop(width, height) {
  // The H3 canvas follows the tracked mask instead of a fixed 16:9 frame.
  // MVEx SubjectCrop targets a pixel budget on the 32 grid, preserving the
  // mask's own aspect, so the budget must be H3-safe for ANY shape: a square
  // crop at 0.5 MP is 707x707, inside the 768 short-edge cap. Above that a
  // square or portrait crop breaks the cap, and the aspect is only known at
  // runtime, so 0.5 MP is the ceiling regardless of the preset.
  const w = Number(width) > 0 ? Number(width) : 960;
  const h = Number(height) > 0 ? Number(height) : 544;
  const preset = w * h / (1024 * 1024);
  const megapixels = Math.min(preset, 0.5);
  return {
    width: w,
    height: h,
    aspectRatio: w / h,
    megapixels: megapixels,
    masked: true,
  };
}

export function maskTrackingPlan(hasPaintedMask, textTarget) {
  const hasText = Boolean(String(textTarget || "").trim());
  // A text target makes SAM detect and track that object ("face" means the
  // face). The painted mask only seeds the tracker when there is no text;
  // combining both unions the painted region over the detected object and
  // swallows the text prompt, so the tracked region blows up (measured).
  return { maxObjects: 1, objectIndices: "0", seedPaint: Boolean(hasPaintedMask) && !hasText };
}

// Resolve which source slot drives the canvas fit for a mode.
//
// `cfg` is the per-mode object saved as state.fitCfg[mode]:
//   { key: "first"|"last"|"ref:0"|"video:0"|null,
//     mode: "fit"|"custom"|"normal", custom: {width,height}|null }
// `slots` is the ordered list of available sources for that mode:
//   [{ key, label, size: {width,height} }, ...]
//
// Returns the effective primary { key, label, mode, size } or null when there
// is nothing to fit (no slots) or the mode has no fit source.
export function resolveFitPrimary(cfg, slots) {
  const list = Array.isArray(slots) ? slots.filter((s) => s && s.size && s.size.width > 0 && s.size.height > 0) : [];
  if (!list.length) return null;
  const c = cfg && typeof cfg === "object" ? cfg : {};
  let key = c.key || null;
  if (!key || !list.some((s) => s.key === key)) key = list[0].key;
  const slot = list.find((s) => s.key === key);
  if (c.mode === "custom" && c.custom && c.custom.width > 0 && c.custom.height > 0) {
    return { key, label: slot.label, mode: "custom", size: c.custom };
  }
  if (c.mode === "normal") {
    return { key, label: slot.label, mode: "normal", size: slot.size };
  }
  return { key, label: slot.label, mode: "fit", size: slot.size };
}

// Compact display name for an image sampling profile key so the recipe line
// stays short. "custom" and unknown keys fall back to a plain token.
export function imgProfileShort(key) {
  if (!key || key === "custom") return "Custom";
  const k = String(key);
  if (k.includes("ref2v")) return "REF2V";
  if (k.includes("fl2v_8")) return "FL2VA 8";
  if (k.includes("fl2v_4")) return "FL2VA 4";
  if (k.includes("sa_solver")) return "SA-Solver 4";
  if (k.includes("er_sde")) return "ER-SDE 4";
  if (k.includes("balanced")) return "Base 12";
  return "Base 20";
}

// Friendly name for an image aspect ratio key so dropdowns and the recipe
// line read "Widescreen" instead of "16:9". Unknown keys pass through.
export function imgAspectName(key) {
  const names = {
    "1:1": "Square",
    "16:9": "Widescreen",
    "9:16": "Portrait",
    "4:3": "Standard",
    "3:4": "Standard Portrait",
    "3:2": "Wide",
    "2:3": "Tall",
    "21:9": "Cinematic",
  };
  return names[key] || key || "";
}

// Query string for a /view URL. ComfyUI's save counter collapses when output
// files are deleted, so filenames get reused and /view can serve stale browser
// cached content. The m param is ignored by the server and only busts the
// cache: the item's mtime when known, otherwise the current time.
export function viewQuery(item, type) {  const src = item || {};
  const name = src.filename || src.video || "";
  const t = type || src.type || "output";
  const m = src.mtime || Date.now();
  return `filename=${encodeURIComponent(name)}&type=${encodeURIComponent(t)}&subfolder=${encodeURIComponent(src.subfolder || "")}&m=${m}`;
}

// Query string for the /h3one/thumb route, which serves a downscaled JPEG so
// the gallery and compare never decode a full-size image (an upscaled PNG can
// be over 150 MB). Mirrored in the bundle; the bundle uses it everywhere an
// image is shown as a preview.
export function thumbQuery(item, max = 512, type) {
  const src = item || {};
  const name = src.filename || src.video || "";
  const t = type || src.type || "output";
  return `filename=${encodeURIComponent(name)}&type=${encodeURIComponent(t)}&subfolder=${encodeURIComponent(src.subfolder || "")}&max=${max}`;
}

// Whether a media item is a still image (by kind or extension).
export function isImageItem(item) {
  return !!(item && (item.kind === "image" || /\.(png|jpe?g|webp|bmp)$/i.test(item.filename || "")));
}

// Whether a media file is present in a listing returned by /h3one/input_files.
// Compares basenames so a subfolder prefix on either side does not matter.
export function inputFileExists(files, name) {
  const base = String(name || "").replace(/\\/g, "/").split("/").pop();
  if (!base) return false;
  return (Array.isArray(files) ? files : []).some((f) => String(f).replace(/\\/g, "/").split("/").pop() === base);
}

// Quality preset flag table. Keys mirror config.json quality_presets; each
// entry says which accelerators that preset turns on. Turbo is not matchable
// by flags alone (it needs a speed LoRA), so it is excluded from matching.
// Draft (SLA Draft) pairs SLA with Kitchen and is the only preset with sla on.
export const QUALITY_PRESET_FLAGS = {
  turbo: { sol: false, sage: false, kitchen: false, sla: false },
  speed: { sol: true, sage: false, kitchen: false, sla: false },
  balanced: { sol: true, sage: false, kitchen: false, sla: false },
  high: { sol: false, sage: true, kitchen: false, sla: false },
  native: { sol: false, sage: false, kitchen: false, sla: false },
  draft: { sol: false, sage: false, kitchen: true, sla: true },
};

export const QUALITY_PRESET_ORDER = ["speed", "balanced", "high", "native", "draft"];

// Comfy Kitchen attention replaces the whole attention function, same as
// SageAttention, so the two can never run together. Block sparse Sol-Attn layers on top of
// either of them. H3 SLA attention is itself a sparse-attention engine, so it
// is exclusive with Sol and Sage; turning it on drops both. Kitchen can pair
// with SLA (Kitchen is a general attention backend, SLA sits on top as the
// final model patch). When a request would pair kitchen with sage, sage is
// dropped, so the flag combo always stays valid.
export function resolveQualityFlags(sol, sage, kitchen, sla) {
  let s = !!sol;
  let a = !!sage;
  const k = !!kitchen;
  const sl = !!sla;
  if (sl) {
    s = false;
    a = false;
  }
  if (a && k) a = false;
  return { sol: s, sage: a, kitchen: k, sla: sl };
}

// Match a (sol, sage, kitchen, sla) combo against the quality preset table.
// Returns the preset key, or "custom" for any mix no preset matches.
export function matchQualityPreset(flags, table = QUALITY_PRESET_FLAGS, order = QUALITY_PRESET_ORDER) {
  const f = resolveQualityFlags(flags && flags.sol, flags && flags.sage, flags && flags.kitchen, flags && flags.sla);
  for (const key of order) {
    const p = table[key];
    if (p && f.sol === !!p.sol && f.sage === !!p.sage && f.kitchen === !!p.kitchen && f.sla === !!p.sla) return key;
  }
  return "custom";
}

// H3 Studio image canvas limits. The H3StudioDirector node rejects megapixels
// outside 0.2..8.5 at queue time, so any request must be clamped before the
// workflow is submitted or generation fails validation with no render at all.
export const IMG_MIN_MP = 0.2;
export const IMG_MAX_MP = 8.5;
export const IMG_ASPECT_RATIOS = {
  "1:1": 1,
  "16:9": 16 / 9,
  "9:16": 9 / 16,
  "4:3": 4 / 3,
  "3:4": 3 / 4,
  "3:2": 3 / 2,
  "2:3": 2 / 3,
  "21:9": 21 / 9,
};

// Round a dimension down to a multiple of 32 (H3 Studio canvas grid).
function floor32(v) {
  return Math.max(32, Math.floor(v / 32) * 32);
}

// Clamp a raw megapixel value into the H3 Studio input range. Non-finite or
// missing values fall back to 1.0 so a corrupt saved state can never push the
// workflow outside the accepted range; zero or negative values snap to the
// 0.2 MP floor instead of producing an invalid empty canvas.
export function clampImageMP(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 1.0;
  return Math.min(IMG_MAX_MP, Math.max(IMG_MIN_MP, n));
}

// Compute a valid H3 Studio image canvas from a requested size.
//
// mode: "custom" uses width/height as exact pixel dims; "ratio" derives dims
// from megapixels + an aspect key in IMG_ASPECT_RATIOS.
// Returns { width, height, megapixels, capped } where capped is true when the
// requested size exceeded the 8.5 MP ceiling and had to be scaled down. Both
// dims are aligned to the 32-pixel canvas grid and the returned megapixels is
// the actual (post-clamp) value, never more than IMG_MAX_MP.
export function planImageCanvas({ mode = "custom", width = 1024, height = 1024, megapixels = 1.0, aspect = "1:1" } = {}) {
  const target = mode === "ratio" ? clampImageMP(megapixels) * 1e6 : Math.max(32, Number(width) || 1024) * Math.max(32, Number(height) || 1024);
  const ratio = IMG_ASPECT_RATIOS[aspect] || 1;
  let w;
  let h;
  if (mode === "ratio") {
    w = Math.max(32, Math.round(Math.sqrt(target * ratio) / 32) * 32);
    h = Math.max(32, Math.round(Math.sqrt(target / ratio) / 32) * 32);
  } else {
    w = Math.max(32, Math.round((Number(width) || 1024) / 32) * 32);
    h = Math.max(32, Math.round((Number(height) || 1024) / 32) * 32);
  }
  let capped = w * h > IMG_MAX_MP * 1e6;
  if (capped) {
    const scale = Math.sqrt((IMG_MAX_MP * 1e6) / (w * h));
    w = floor32(w * scale);
    h = floor32(h * scale);
    if (w * h > IMG_MAX_MP * 1e6) {
      const shrink = Math.sqrt((IMG_MAX_MP * 1e6) / (w * h));
      w = floor32(w * shrink);
      h = floor32(h * shrink);
    }
  }
  return { width: w, height: h, megapixels: (w * h) / 1e6, capped };
}

// Derive W/H for a custom (arbitrary) aspect ratio from a megapixel request,
// preserving the given ratio. Used by the Image Edit MP field when the user
// dropped a source image and the aspect is locked to "Custom": changing MP
// scales the canvas up or down instead of silently doing nothing. Same canvas
// grid alignment and 8.5 MP ceiling as planImageCanvas; a non-positive or
// non-finite ratio falls back to square.
export function planImageCanvasForRatio(megapixels, ratio) {
  const mp = clampImageMP(megapixels);
  const r = Number.isFinite(ratio) && ratio > 0 ? ratio : 1;
  let w = Math.max(32, Math.round(Math.sqrt(mp * 1e6 * r) / 32) * 32);
  let h = Math.max(32, Math.round(Math.sqrt(mp * 1e6 / r) / 32) * 32);
  let capped = w * h > IMG_MAX_MP * 1e6;
  if (capped) {
    const scale = Math.sqrt((IMG_MAX_MP * 1e6) / (w * h));
    w = floor32(w * scale);
    h = floor32(h * scale);
    if (w * h > IMG_MAX_MP * 1e6) {
      const shrink = Math.sqrt((IMG_MAX_MP * 1e6) / (w * h));
      w = floor32(w * shrink);
      h = floor32(h * shrink);
    }
  }
  return { width: w, height: h, megapixels: (w * h) / 1e6, capped };
}

// Plan an upscale output canvas so the native upscaler never has to handle an
// absurdly large frame. The RTX node's own engine caps around 16 MP (~4096 on
// the long edge) and aborts natively above that; SeedVR2's official 4K example
// caps max_resolution at 4096. We scale the source by the requested factor, then
// pull the long edge back to `maxLongEdge` (default 4096) preserving aspect.
// Returns { width, height, capped } with both dims rounded to a multiple of 8
// (the RTX node snaps internally anyway); capped is true when the pure factor
// output had to be shrunk. Invalid inputs return null.
export function planUpscaleTarget(srcW, srcH, factor, maxLongEdge = 4096) {
  const w = Number(srcW);
  const h = Number(srcH);
  const f = Number(factor);
  const cap = Number(maxLongEdge) > 0 ? Number(maxLongEdge) : 4096;
  if (!(w > 0) || !(h > 0) || !(f > 0)) return null;
  let tw = w * f;
  let th = h * f;
  const longEdge = Math.max(tw, th);
  const capped = longEdge > cap;
  if (capped) {
    const s = cap / longEdge;
    tw *= s;
    th *= s;
  }
  const snap8 = (v) => Math.max(8, Math.round(v / 8) * 8);
  return { width: snap8(tw), height: snap8(th), capped };
}

// POST body for /prompt when queueing a job behind the running one. Mirrored in
// the bundle (kept in sync). The bundle never imports this module; the mirror
// lives in web/one_node_minimax_h3.js so it stays unit-testable here.
export function queuePromptPayload(wf, clientId) {
  return {
    prompt: wf,
    client_id: clientId,
    extra_data: { enable_previews: true },
  };
}

// Bounded retry for the queued-output history fallback. ComfyUI commits a
// finished prompt to /history slightly after execution_success, so a single
// immediate lookup can miss the output and the queued result is lost from the
// preview. This polls /history a bounded number of times, stops the moment
// media appears or a failure is confirmed, and gives up after the deadline so
// no tracking leaks. Mirrored in the bundle (kept in sync).
//
// fetchHistory(pid) resolves the /history entry for that prompt (or null);
// readItem(entry) extracts the media item (or null). Returns
//   { item, failed, expired }
// where expired is true when the deadline passed with no media and no failure.
export async function settleQueuedOutput(pid, fetchHistory, readItem, { maxAttempts = 8, delayMs = 800, deadlineMs = 8000 } = {}) {
  const start = Date.now();
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    let entry = null;
    try {
      entry = await fetchHistory(pid);
    } catch (e) {
      entry = null;
    }
    const status = (entry && entry.status) || {};
    const statusStr = String(status.status_str || "");
    if (statusStr === "error" || statusStr === "interrupted") {
      return { item: null, failed: true, expired: false };
    }
    const item = readItem ? readItem(entry) : null;
    if (item) return { item, failed: false, expired: false };
    if (Date.now() - start >= deadlineMs) break;
    if (attempt + 1 < maxAttempts) await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  return { item: null, failed: false, expired: true };
}

// Inject a lip-sync directive into a Mask mode prompt that preserves the
// source soundtrack. The masked face region is regenerated from noise each
// frame, so the model has no motion signal for the mouth; pointing it at the
// preserved speech (<Audio 1>) is what gives the replacement talking lips.
// Idempotent: a prompt that already names <Audio 1> is left alone. Mirrored in
// the bundle (kept in sync).
export function maskSpeechSyncPrompt(prompt) {
  const text = String(prompt || "");
  if (!text || text.includes("<Audio 1>")) return text;
  const directive = "The replacement speaks the same words as the source speech heard in <Audio 1>, mouth moving in sync with it.";
  if (/detailed_description:/i.test(text)) {
    return text.replace(/(detailed_description:\s*)/i, `$1<Audio 1>: speech_drive - ${directive}\n`);
  }
  if (/overall_soundscape:/i.test(text)) {
    return text.replace(/(overall_soundscape:\s*)/i, `$1<Audio 1>: speech_drive - ${directive} `);
  }
  return `${text}\n\n<Audio 1>: speech_drive - ${directive}`;
}

export function h3SamCheckpoints(items) {
  return (Array.isArray(items) ? items : []).filter((name) => /sam3\.1.*multiplex.*\.safetensors$/i.test(String(name).replace(/\\/g, "/")));
}

export function mapMaskPoint(clientX, clientY, rect, width, height) {
  const rw = Number(rect && rect.width);
  const rh = Number(rect && rect.height);
  const w = Number(width);
  const h = Number(height);
  if (!(rw > 0) || !(rh > 0) || !(w > 0) || !(h > 0)) return null;
  const x = Math.max(0, Math.min(w - 1, (Number(clientX) - Number(rect.left || 0)) * w / rw));
  const y = Math.max(0, Math.min(h - 1, (Number(clientY) - Number(rect.top || 0)) * h / rh));
  return { x, y };
}

// Map a video playback time to the SAM3 overlay frame index. The overlay video
// is written at `fps` with one frame per tracked input frame, and MVEx Subject
// Crop emits one box per frame, so this index also indexes the crop report's
// boxes array.
export function cropFrameIndex(time, fps, frames) {
  const n = Number(frames);
  if (!Number.isFinite(n) || n <= 0) return 0;
  const f = Number(fps) > 0 ? Number(fps) : 24;
  const idx = Math.round(Number(time) * f);
  return Math.max(0, Math.min(n - 1, idx));
}

// First crop box for the given frame, as a [x, y, width, height] tuple, or
// null when the report has no boxes. Malformed entries are skipped so a stale
// or partial report can never crash the overlay.
export function cropBoxAt(boxes, index) {
  if (!Array.isArray(boxes) || !boxes.length) return null;
  const idx = Math.max(0, Math.min(boxes.length - 1, Math.floor(Number(index) || 0)));
  const b = boxes[idx];
  if (!Array.isArray(b) || b.length !== 4) return null;
  for (const v of b) {
    if (!Number.isFinite(Number(v))) return null;
  }
  return b.map(Number);
}

// Human readout for the crop + confidence report the backend returns. Pure so
// the verdict and wording are unit-testable. Returns
//   { verdict: "ok" | "flagged", label: string, detail: string, tip: string | null }
// `label` is one short plain sentence for the card note (colored green or amber
// by `verdict`), `detail` is the same verdict with the technical numbers for
// the enlarged lightbox, and `tip` is a concrete next step shown only when
// flagged. Truthful by construction: it reports SAM3's own per-object score
// (1.0 for a painted-mask seed means "no detection score", not confidence).
// Frame-edge contact is informational, not a verdict flag: a full-frame
// subject legitimately pins the crop, so it is noted in the detail instead of
// turning the readout amber.
export function cropReportText(report) {
  const r = report || {};
  const frames = Number(r.frames) || 0;
  const hasBoxes = Array.isArray(r.boxes) && r.boxes.length > 0;
  if (frames < 1 || !hasBoxes) {
    return { verdict: "none", label: "No crop was measured for this track.", detail: "No crop boxes were measured.", tip: null };
  }
  const pct = (v) => `${Math.round((Number(v) || 0) * 100)}%`;
  const issues = [];
  const issuesSimple = [];
  const notes = [];
  const scores = Array.isArray(r.scores) ? r.scores : [];
  const allSeeded = scores.length > 0 && scores.every((s) => Number(s) >= 0.999);
  if (r.low_confidence && Number.isFinite(Number(r.min_score))) {
    issues.push(`low confidence ${pct(r.min_score)} (below ${pct(r.confidence_threshold)})`);
    issuesSimple.push(`the track is weak (${pct(r.min_score)} confidence)`);
  }
  const clip = r.crop_clip || {};
  if (Number(clip.frames) > 0) {
    if (clip.max_cut >= 0.05) {
      issues.push(`crop cuts the subject (up to ${pct(clip.max_cut)})`);
      issuesSimple.push(`the box cuts off part of the subject (up to ${pct(clip.max_cut)})`);
    } else {
      issues.push("crop clips the subject slightly");
      issuesSimple.push("the box clips the subject slightly");
    }
  }
  const st = r.stability || {};
  const jitterPct = Math.round((Number(st.jitter) || 0) * 100);
  if (Number(st.jitter) > 0.06) {
    issues.push(`crop jumps ${Math.round(st.max_step || 0)}px (~${jitterPct}% of crop) between frames`);
    issuesSimple.push(`the box jumps around (${Math.round(st.max_step || 0)}px between frames)`);
  }
  const sa = r.subject_area || {};
  const tiny = Number.isFinite(Number(r.subject_share)) && Number(r.subject_share) < 0.04 && Number(sa.min) > 0;
  if (tiny) {
    issues.push(`subject is very small (${Math.round(Number(sa.min))} px)`);
    issuesSimple.push("the subject is very small in the frame");
  }
  if (Number(r.edge_touch) > 0) notes.push("crop is pinned at the frame edge");
  if (Number(r.subject_edge) > 0) notes.push("subject touches the frame edge");

  if (issues.length) {
    let tip = null;
    if (r.low_confidence && Number.isFinite(Number(r.min_score))) {
      tip = "Raise the Detection slider or use a clearer Mask target, then Preview tracking again.";
    } else if (Number(clip.frames) > 0) {
      tip = "Increase Crop padding so the box holds the whole subject, then Preview tracking again.";
    } else if (Number(st.jitter) > 0.06) {
      tip = "Increase Crop padding (a bigger box moves less) or tighten Detection for a steadier mask.";
    } else if (tiny) {
      tip = "Increase Crop padding for more pixels, or use a higher-resolution source video.";
    }
    return {
      verdict: "flagged",
      label: `Crop flagged - ${issuesSimple.join("; ")}.`,
      detail: `Crop flagged: ${issues.join("; ")}.`,
      tip,
    };
  }

  const conf = allSeeded
    ? "seeded track (no detection score)"
    : Number.isFinite(Number(r.min_score))
      ? `min confidence ${pct(r.min_score)}`
      : "no confidence data";
  const subject = Number.isFinite(Number(sa.min)) ? `, min ${Math.round(Number(sa.min))} px subject` : "";
  const note = notes.length ? ` (${notes.join(", ")})` : "";
  const detail = `Crop OK: ${conf}, steady (worst jump ${Math.round(Number(st.max_step) || 0)}px, ~${jitterPct}% of crop), subject inside${subject}${note}.`;
  return { verdict: "ok", label: "Crop looks good - the box holds the subject steadily and nothing is cut off.", detail, tip: null };
}

// -- Compare & Stitch --------------------------------------------------------
// Pure helpers for the Video Compare + Stitch page. Slot state and timecode
// sync math live here so they can run under plain Node without a browser.

// Clamp a playback time into [0, duration]. Non-finite or missing inputs fall
// back to 0 so corrupt slot state can never produce a NaN currentTime.
export function clampTimecode(t, duration) {
  const d = Number(duration);
  if (!Number.isFinite(d) || d <= 0) return 0;
  const v = Number(t);
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(d, v));
}

// Grid columns for a side-by-side layout. `fixed` > 0 overrides the auto
// ceil(sqrt(n)) rule and is clamped to the clip count.
export function compareGridColumns(count, fixed = 0) {
  const n = Math.max(1, Math.floor(Number(count) || 1));
  const f = Math.floor(Number(fixed) || 0);
  if (f > 0) return Math.min(n, f);
  return Math.max(1, Math.ceil(Math.sqrt(n)));
}

export function compareGridRows(count, columns) {
  const n = Math.max(1, Math.floor(Number(count) || 1));
  const cols = Math.max(1, Math.floor(Number(columns) || 1));
  return Math.max(1, Math.ceil(n / cols));
}

// Shared play window for the Compare tab: the shortest clip duration, so every
// slot can play the whole window without hitting its own end.
export function compareWindow(slots) {
  const durations = (Array.isArray(slots) ? slots : [])
    .map((s) => (s && Number.isFinite(Number(s.duration)) && Number(s.duration) > 0 ? Number(s.duration) : null))
    .filter((d) => d !== null);
  if (!durations.length) return 0;
  return Math.min(...durations);
}

// Map a shared window time to each slot's own playback time. Each slot starts
// at its own trimStart, so a shared timecode becomes trimStart + shared, then
// clamps to that slot's duration so a short slot can never seek past its end.
// slots: [{ duration, trimStart }, ...]. Returns an array of target times.
export function syncTargets(masterTime, slots, window) {
  const w = Number(window);
  const shared = Number.isFinite(w) && w > 0 ? clampTimecode(masterTime, w) : 0;
  return (Array.isArray(slots) ? slots : []).map((s) => {
    const trim = Number(s && s.trimStart) || 0;
    const dur = Number(s && s.duration);
    return clampTimecode(shared + trim, dur);
  });
}

// "m:ss.d" clock label for a timecode. Pure so tests can pin the format.
export function formatTimecode(t) {
  const s = Math.max(0, Number(t) || 0);
  const m = Math.floor(s / 60);
  const sec = s - m * 60;
  return `${m}:${sec.toFixed(1).padStart(4, "0")}`;
}

// Fresh slot state for the Compare page: 2-4 slots, each starting empty with
// its own trim window. Used to seed/reset the picker so slot ids stay stable.
export function makeCompareSlots(count) {
  const n = Math.max(2, Math.min(4, Math.floor(Number(count) || 2)));
  return Array.from({ length: n }, (_, i) => ({
    id: `vc-${i}`,
    item: null,
    duration: 0,
    trimStart: 0,
    trimEnd: 0,
  }));
}

// Prompt socket adoption. The optional prompt forceInput socket cannot feed the
// panel in the same queue pass, so the browser adopts text reported by upstream
// nodes after they run. Mirrored in web/one_node_minimax_h3.js (kept in sync).

export function promptTextFromOutput(out) {
  if (!out) return null;
  let t = out.text !== undefined ? out.text : out.string;
  if (Array.isArray(t)) t = t.join("");
  if (typeof t !== "string") return null;
  const s = t.trim();
  return s ? s : null;
}

export function promptLinkAncestors(links, socketLinkId) {
  const ids = new Set();
  if (!links || socketLinkId == null) return ids;
  const intoNode = new Map();
  for (const l of Object.values(links)) {
    if (!l || l.target_id == null) continue;
    const t = String(l.target_id);
    if (!intoNode.has(t)) intoNode.set(t, []);
    intoNode.get(t).push(l);
  }
  let start = null;
  for (const l of Object.values(links)) {
    if (l && String(l.id) === String(socketLinkId)) { start = l; break; }
  }
  if (!start && links[socketLinkId]) start = links[socketLinkId];
  if (!start || start.origin_id == null) return ids;
  const stack = [String(start.origin_id)];
  while (stack.length) {
    const nid = stack.pop();
    if (ids.has(nid)) continue;
    ids.add(nid);
    for (const l of intoNode.get(nid) || []) {
      if (l.origin_id != null) stack.push(String(l.origin_id));
    }
  }
  return ids;
}

// Per-mode sampler/scheduler defaults. Every mode owns its own sampler and
// scheduler: a mode without a stored choice falls back to the documented H3
// pipeline (res_multistep/simple). Mirrored in web/one_node_minimax_h3.js (kept in sync).
export function modeSamplerScheduler(mode, stored) {
  const def = ["res_multistep", "simple"];
  return [
    stored && stored.samplerName !== undefined ? stored.samplerName : def[0],
    stored && stored.schedulerName !== undefined ? stored.schedulerName : def[1],
  ];
}

// H3 Memory Optimization inputs from H3-Optimizations 0.2.44. Keep every
// serialized compatibility slot so API workflows match the public node schema.
export function h3MemoryOptimizationNodeInputs(overrides) {
  return {
    fused_qkv: "auto",
    mlp_memory: "auto",
    chunk_rows: 4096,
    preserve_precision: true,
    precision_mode: "Auto",
    qkv_streaming_mode: "Auto",
    embedding_memory_mode: "Auto",
    kitchen_v_memory_mode: "Standard",
    ...(overrides || {}),
  };
}

// Spectrum Apply MiniMax H3 input values. The node is an approximate
// step-skipping model patch (forecasts the post-transformer hidden state and
// skips H3 transformer blocks), so it stacks with every attention chip and is
// a standalone toggle, not part of the quality-preset flag table. Values are
// the upstream node defaults from ComfyUI-Spectrum-MiniMax-H3; overrides let
// callers tune without duplicating the whole schema.
export function spectrumNodeInputs(overrides) {
  return {
    enabled: true,
    blend_weight: 0.5,
    degree: 1,
    ridge_lambda: 0.1,
    window_size: 2.0,
    flex_window: 0.75,
    warmup_steps: 1,
    tail_actual_steps: 1,
    max_history: 8,
    debug: false,
    history_storage: "system_ram",
    bootstrap_first_forecast: true,
    offline_smoothing_replay: true,
    audio_blend_weight: 0.0,
    offline_archive_storage: "system_ram",
    model_aware_mode: "off",
    ...(overrides || {}),
  };
}

export function resultMedia(list) {
  return Array.isArray(list) ? list.filter((it) => it && it.type !== "input") : [];
}

export function optChipState(on, avail) {
  if (avail === false) return on ? "missing-on" : "missing";
  return on ? "on" : "off";
}

export const SPEC_MEM_CLASH_TIP = "On this ComfyUI version Spectrum and H3 Memory Opt can't run together, so turning one on turns the other off.";

export function specMemClashError(memOn, specOn, conflict) {
  if (!memOn || !specOn || !conflict) return "";
  return "H3 Memory Opt and Spectrum can't run together on this ComfyUI version. Turn one of them off.";
}

export function sageChipTip(reason) {
  if (reason === "node") return "SageAttention is not available - ComfyUI-KJNodes is not installed. Install it and restart ComfyUI.";
  if (reason === "core") return "SageAttention is not available - KJNodes needs the comfy-kitchen package and a ComfyUI version with MiniMax H3 support. Update them and restart ComfyUI.";
  return "SageAttention is not available - ComfyUI-KJNodes is installed but the sageattention 2.x package is missing or too old. Install it and restart ComfyUI.";
}

export function sageRunError(quality, sageOn, sageAvail, reason) {
  if (!sageOn || sageAvail !== false) return "";
  const fix = reason === "node" ? "install ComfyUI-KJNodes and restart ComfyUI." : (reason === "core" ? "update ComfyUI and the comfy-kitchen package, then restart ComfyUI." : "install the sageattention 2.x package and restart ComfyUI.");
  const head = quality === "high" ? "High Quality needs SageAttention, which is not available here. Pick Balanced or Native, or " : "SageAttn is on, but SageAttention is not available here. Turn the SageAttn chip off, or ";
  return head + fix;
}

// --- LoRA picker -----------------------------------------------------------
// LoRA lists get long and deeply nested (e.g. "MiniMax H3\Speed Loras\Kijai\
// Ref2v\..."), so the picker splits each label into a name line + folder line,
// ranks multi-token matches, and lets favorites / recents / folder scopes pin
// entries. A same-stem `.txt` beside a LoRA is its info note (served by
// nodes.py at /h3one/lora_info) and is matched by normalized name here.

export function loraNorm(label) {
  return String(label == null ? "" : label).replace(/\\/g, "/").toLowerCase();
}

export function loraLabelParts(label) {
  const full = String(label == null ? "" : label).replace(/\\/g, "/");
  const i = full.lastIndexOf("/");
  const name = i >= 0 ? full.slice(i + 1) : full;
  const dir = i >= 0 ? full.slice(0, i) : "";
  const stem = name.replace(/\.(safetensors|ckpt|pt|pth|gguf)$/i, "");
  return { name, stem, dir, full };
}

export function loraQueryTokens(query) {
  return String(query || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
}

export function loraMatchScore(label, tokens) {
  if (!tokens || !tokens.length) return 0;
  const parts = loraLabelParts(label);
  const stem = parts.stem.toLowerCase();
  const dir = parts.dir.toLowerCase();
  const full = parts.full.toLowerCase();
  let score = 0;
  for (const t of tokens) {
    if (!full.includes(t)) return -1;
    if (stem.includes(t)) score += 4;
    else if (dir.includes(t)) score += 1;
    if (stem.startsWith(t)) score += 3;
  }
  return score;
}

export function loraInDir(label, dirPath) {
  const path = loraNorm(dirPath).replace(/^\/+|\/+$/g, "");
  if (!path) return true;
  const dir = loraLabelParts(label).dir.toLowerCase();
  return dir === path || dir.startsWith(path + "/");
}

export function loraFolders(items, prefix) {
  const base = loraNorm(prefix).replace(/^\/+|\/+$/g, "");
  const counts = new Map();
  for (const item of Array.isArray(items) ? items : []) {
    const dir = loraLabelParts(item).dir;
    const low = dir.toLowerCase();
    let rel = low;
    if (base) {
      if (low === base) continue;
      if (!low.startsWith(base + "/")) continue;
      rel = low.slice(base.length + 1);
    }
    const childLow = rel.split("/")[0];
    if (!childLow) continue;
    if (!counts.has(childLow)) {
      const segments = dir.split("/");
      const childName = base ? segments[base.split("/").length] : segments[0];
      counts.set(childLow, { name: childName || childLow, count: 0 });
    }
    counts.get(childLow).count += 1;
  }
  return Array.from(counts.values())
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((f) => ({ name: f.name, count: f.count }));
}

export function loraFilterRank(items, query, opts) {
  const list = Array.isArray(items) ? items.slice() : [];
  const favorites = (opts && opts.favorites) || [];
  const recents = (opts && opts.recents) || [];
  const favIdx = new Map(favorites.map((s, i) => [loraNorm(s), i]));
  const recIdx = new Map(recents.map((s, i) => [loraNorm(s), i]));
  const bonus = (item) => {
    const key = loraNorm(item);
    const f = favIdx.has(key) ? 10000 - favIdx.get(key) : 0;
    const r = recIdx.has(key) ? 100 - recIdx.get(key) : 0;
    return f + r;
  };
  const tokens = loraQueryTokens(query);
  const scored = [];
  list.forEach((item, i) => {
    const m = loraMatchScore(item, tokens);
    if (m < 0) return;
    scored.push({ item, i, s: m + bonus(item) });
  });
  scored.sort((a, b) => (b.s - a.s) || (a.i - b.i));
  return scored.map((x) => x.item);
}

export function loraLooksH3(label) {
  const s = String(label == null ? "" : label);
  return /(^|[\\/_.\-\s])(h3|minimax)([\\/_.\-\s]|$)/i.test(s);
}

export function loraScopes(items, opts) {
  const list = Array.isArray(items) ? items : [];
  const favorites = (opts && opts.favorites) || [];
  const recents = (opts && opts.recents) || [];
  const favSet = new Set(favorites.map(loraNorm));
  const recSet = new Set(recents.map(loraNorm));
  const out = [{ id: "all", label: "All", count: list.length }];
  const h3Items = list.filter(loraLooksH3);
  // The H3 chip is redundant when one folder already holds exactly the H3 set
  // (for example everything under "MiniMax H3"), so the folder chip wins.
  const covered = loraFolders(list, "").some((f) => {
    const inFolder = list.filter((x) => loraInDir(x, f.name));
    return inFolder.length === h3Items.length && h3Items.every((x) => loraInDir(x, f.name));
  });
  if (h3Items.length && h3Items.length < list.length && !covered) {
    out.push({ id: "h3", label: "H3 only", count: h3Items.length });
  }
  const favn = list.filter((x) => favSet.has(loraNorm(x))).length;
  if (favn) out.push({ id: "fav", label: "Favorites", count: favn });
  const recn = list.filter((x) => recSet.has(loraNorm(x))).length;
  if (recn) out.push({ id: "recent", label: "Recent", count: recn });
  return out;
}

export function loraScopeMatch(label, scope, opts) {
  const s = String(scope || "all");
  if (s === "all") return true;
  if (s === "h3") return loraLooksH3(label);
  const favorites = (opts && opts.favorites) || [];
  const recents = (opts && opts.recents) || [];
  if (s === "fav") return favorites.some((x) => loraNorm(x) === loraNorm(label));
  if (s === "recent") return recents.some((x) => loraNorm(x) === loraNorm(label));
  if (s.startsWith("dir:")) return loraInDir(label, s.slice(4));
  return true;
}

export function loraStackNames(stacks) {
  if (!stacks || typeof stacks !== "object") return [];
  return Object.keys(stacks).sort((a, b) => a.localeCompare(b));
}

export function loraStackSafeName(name) {
  const clean = String(name || "").trim().slice(0, 60);
  if (!clean || clean.toLowerCase() === "__proto__") return null;
  return clean;
}

export function loraStackFindName(stacks, name) {
  const clean = loraStackSafeName(name);
  if (!clean || !stacks || typeof stacks !== "object") return null;
  const low = clean.toLowerCase();
  return Object.keys(stacks).find((k) => String(k).toLowerCase() === low) || null;
}

export function loraStackRowsWithMissing(rows, items) {
  const list = Array.isArray(items) ? items : [];
  const have = new Set(list.map(loraNorm));
  const kept = [];
  const missing = [];
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!r || typeof r.name !== "string" || !r.name) continue;
    if (!list.length || have.has(loraNorm(r.name))) {
      kept.push({ name: r.name, strength: Number.isFinite(Number(r.strength)) ? Number(r.strength) : 1 });
    } else {
      missing.push(r.name);
    }
  }
  return { rows: kept, missing };
}

export function loraStackSame(a, b) {
  const key = (r) => loraNorm(r.name) + "|" + (Number.isFinite(Number(r.strength)) ? Math.round(Number(r.strength) * 100) : 100);
  const rows = (arr) => (Array.isArray(arr) ? arr : []).filter((r) => r && typeof r.name === "string" && r.name).map(key);
  const x = rows(a);
  const y = rows(b);
  if (x.length !== y.length) return false;
  return x.every((v, i) => v === y[i]);
}

export function loraStackSave(stacks, name, loras) {
  const clean = loraStackSafeName(name);
  const src = stacks && typeof stacks === "object" ? stacks : {};
  if (!clean) return { ...src };
  const rows = (Array.isArray(loras) ? loras : [])
    .filter((l) => l && typeof l.name === "string" && l.name)
    .slice(0, 10)
    .map((l) => ({
      name: l.name,
      strength: Number.isFinite(Number(l.strength)) ? Math.max(-3, Math.min(3, Number(l.strength))) : 1,
    }));
  if (!rows.length) return { ...src };
  const out = { ...src };
  out[clean] = rows;
  return out;
}

export function loraStackLoad(stacks, name) {
  const rows = stacks && typeof stacks === "object" ? stacks[name] : null;
  if (!Array.isArray(rows)) return null;
  return rows
    .filter((r) => r && typeof r.name === "string" && r.name)
    .slice(0, 10)
    .map((r) => ({ name: r.name, strength: Number.isFinite(Number(r.strength)) ? Number(r.strength) : 1 }));
}

export function knownMode(mode, keys) {
  return Array.isArray(keys) && keys.includes(mode) ? mode : "t2v";
}

export const REMOVED_MODES = ["extend", "keyframes", "chain"];

export function fallbackMode(mode) {
  return REMOVED_MODES.includes(mode) ? "t2v" : mode;
}

export const SHEET_RESET_KEYS = ["steps", "quality", "optSol", "optSage", "optKitchen", "optSla", "optH3Memory", "optSpectrum", "samplerName", "schedulerName", "resolution", "duration", "loras"];

export function dropSheetEntries(src) {
  const out = { ...src };
  ["modeSettings", "fitCfg"].forEach((k) => {
    if (!out[k] || typeof out[k] !== "object" || Array.isArray(out[k])) return;
    out[k] = Object.fromEntries(Object.entries(out[k]).filter(([m]) => m !== "charsheet"));
  });
  return out;
}

export function sheetStateToImage(src) {
  const clean = dropSheetEntries(src);
  const image = src.modeSettings && src.modeSettings.image && typeof src.modeSettings.image === "object" ? src.modeSettings.image : {};
  const refs = (Array.isArray(src.refImages) ? src.refImages : []).filter(Boolean).slice(0, 9);
  const sizes = {
    ...(src.refImageSizes && typeof src.refImageSizes === "object" && !Array.isArray(src.refImageSizes) ? src.refImageSizes : {}),
    ...(src.imgRefsSize && typeof src.imgRefsSize === "object" && !Array.isArray(src.imgRefsSize) ? src.imgRefsSize : {}),
  };
  const modeSettings = clean.modeSettings && typeof clean.modeSettings === "object" && !Array.isArray(clean.modeSettings) ? clean.modeSettings : {};
  const prompt = typeof src.prompt === "string" ? src.prompt : "";
  const out = { ...clean, modeSettings: { ...modeSettings, image: { ...image, prompt } }, mode: "image", imgSub: "sheet", sheetRefs: refs, sheetStyle: src.chsStyle === "real" ? "real" : "ref", imgRefsSize: sizes, refImages: [], refImageSizes: {}, refVideos: [], refAudios: [] };
  SHEET_RESET_KEYS.forEach((k) => {
    if (image[k] !== undefined) out[k] = image[k];
    else delete out[k];
  });
  return out;
}

export function migrateSavedState(state) {
  const src = state && typeof state === "object" && !Array.isArray(state) ? state : {};
  if (src.mode === "charsheet") return sheetStateToImage(src);
  if (!REMOVED_MODES.includes(src.mode)) return dropSheetEntries(src);
  let prompt = typeof src.prompt === "string" ? src.prompt : "";
  if (!prompt.trim() && src.mode === "chain" && Array.isArray(src.chainClips)) {
    const first = src.chainClips.find((c) => c && typeof c.prompt === "string" && c.prompt.trim());
    if (first) prompt = first.prompt;
  }
  const out = { ...dropSheetEntries(src), mode: "t2v", prompt };
  ["modeSettings", "fitCfg"].forEach((k) => {
    if (!out[k] || typeof out[k] !== "object" || Array.isArray(out[k])) return;
    out[k] = Object.fromEntries(Object.entries(out[k]).filter(([m]) => !REMOVED_MODES.includes(m)));
  });
  return out;
}

export function outputActState(hasCurrent, galleryCount) {
  return { item: !!hasCurrent, compare: Number(galleryCount) > 0 };
}

export function outputGone(cur, items, keyOf) {
  if (!cur || (cur.type || "output") !== "output" || !Array.isArray(items)) return false;
  const key = keyOf(cur);
  return !items.some((it) => keyOf(it) === key);
}

export const PROMPT_DISCOVER_TIP = "Or click Discover for ready templates.";

export const PROMPT_PLACEHOLDERS = {
  t2v: "Describe the shot, e.g. A fox trots through fresh snow at dawn, slow tracking shot, soft wind and crunching steps.",
  i2v: "Describe how the first frame comes alive, e.g. She turns to the window as rain taps the glass.",
  r2v: "Name references as <Picture 1>, <Video 1>, <Audio 1>, e.g. <Picture 1> dances, copying the moves in <Video 1>.",
  audio_drive: "Describe the speaker and setting, e.g. <Picture 1> talks to the camera in a studio, nodding along to <Audio 1>.",
  mask: "Describe the replacement, e.g. A knight in silver armor from <Picture 1>, making the same moves as the original.",
  image: {
    t2i: "Describe style, subject, setting and light, e.g. Cinematic photo of an old fisherman mending nets at dusk.",
    edit: "Say what changes in @Image1, e.g. Make the jacket red leather and the scene a rainy night, keep the pose.",
    refmix: "Say what each image brings, e.g. The woman from @Image1 in the outfit from @Image2, painted like @Image3.",
  },
  imageH3i: {
    t2i: "Describe the picture as one long English caption, e.g. A cinematic photo of an old fisherman mending nets at dusk, warm light on his hands, wooden boats behind him.",
    edit: "Say what changes in <Picture 1>, e.g. Replace the jacket in <Picture 1> with a red leather one, keep the pose and the face.",
    refmix: "Name each image as <Picture 1>, <Picture 2>, e.g. The woman from <Picture 1> in the outfit from <Picture 2>, painted like <Picture 3>.",
    sheet: "Describe the character and outfit, e.g. Mara, an elf ranger with silver braids and a hooded leather coat.",
  },
};

export function promptPlaceholder(mode, imgSub, engine) {
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const img = engine === "h3i" ? PROMPT_PLACEHOLDERS.imageH3i : PROMPT_PLACEHOLDERS.image;
  const ex = mode === "image"
    ? (own(img, imgSub) ? img[imgSub] : img.t2i)
    : (own(PROMPT_PLACEHOLDERS, mode) ? PROMPT_PLACEHOLDERS[mode] : PROMPT_PLACEHOLDERS.t2v);
  return ex ? `${ex}\n${PROMPT_DISCOVER_TIP}` : "";
}

export const H3I_MPS = [1, 2, 4, 8, 16];
export const H3I_DEFAULT_MP = 4;

export function h3ImageMP(value) {
  const n = Number(value);
  return H3I_MPS.includes(n) ? n : H3I_DEFAULT_MP;
}

export function h3ImageCanvas(ratio, megapixels) {
  const r = Number.isFinite(ratio) && ratio > 0 ? ratio : 1;
  const total = h3ImageMP(megapixels) * 1048576;
  const snap = (v) => Math.min(16384, Math.max(32, Math.round(v / 32) * 32));
  return { width: snap(Math.sqrt(total * r)), height: snap(Math.sqrt(total / r)) };
}

function h3ImageBase(name) {
  return String(name || "").replace(/\\/g, "/").split("/").pop().toLowerCase();
}

export function isH3ImageFile(name) {
  return h3ImageBase(name).includes("minimax_h3_image");
}

export function h3ImageUnetItems(list) {
  return (Array.isArray(list) ? list : []).filter((n) => {
    const b = h3ImageBase(n);
    return b.includes("minimax_h3_image") && !b.includes("vae");
  });
}

export function h3ImageVaeItems(list) {
  return (Array.isArray(list) ? list : []).filter((n) => {
    const b = h3ImageBase(n);
    return b.includes("minimax_h3_image") && b.includes("vae");
  });
}

export function h3VideoModels(list) {
  return (Array.isArray(list) ? list : []).filter((n) => !isH3ImageFile(n));
}

export function h3PickModel(list, needle) {
  const pool = h3VideoModels(list);
  const norm = (s) => (s || "").toLowerCase();
  const exact = pool.find((m) => norm(m).includes(norm(needle)));
  if (exact) return exact;
  const heur = pool.find((m) => norm(m).includes("h3") || norm(m).includes("minimax"));
  return heur || pool[0] || "";
}

export function h3ImageModels(diffusion, vaes, chosenUnet, chosenVae) {
  const pick = (hits, chosen, prefer) => {
    if (hits.includes(chosen)) return chosen;
    for (const key of prefer) {
      const found = hits.find((n) => h3ImageBase(n).includes(key));
      if (found) return found;
    }
    return hits[0] || "";
  };
  return {
    unet: pick(h3ImageUnetItems(diffusion), chosenUnet, ["int8_convrot", "w4a8"]),
    vae: pick(h3ImageVaeItems(vaes), chosenVae, ["fp16"]),
  };
}

export function h3ImageProbe(prev, answer) {
  const was = prev && typeof prev === "object" ? prev : {};
  if (!answer || answer.ok !== true) return { found: was.done === true && was.found === true, done: was.done === true, failed: true };
  const body = answer.body;
  return { found: !!(body && typeof body === "object" && body.MiniMaxH3ImageConditioning), done: true, failed: false };
}

export function h3ImageEngine({ hasNode, probeFailed, diffusion, vaes, unet, vae }) {
  const m = h3ImageModels(diffusion, vaes, unet, vae);
  if (!hasNode) return { available: false, reason: probeFailed ? "probe" : "node", unet: m.unet, vae: m.vae };
  if (!m.unet || !m.vae) return { available: false, reason: "files", unet: m.unet, vae: m.vae };
  return { available: true, reason: "", unet: m.unet, vae: m.vae };
}

export function resolveImageEngine(pref, avail) {
  return pref !== "studio" && avail && avail.available ? "h3i" : "studio";
}

export function h3ImageEnginePref(current, choice, avail) {
  const cur = ["h3i", "studio"].includes(current) ? current : "auto";
  if (!avail || !avail.available) return cur;
  return choice === "h3i" || choice === "studio" ? choice : cur;
}

export function h3ImageNote(avail) {
  if (!avail || avail.available) return "";
  if (avail.reason === "probe") return "Could not ask ComfyUI whether H3-Image is available. It will try again when you open Image mode or press Refresh models in Settings.";
  if (avail.reason === "node") return "H3-Image needs ComfyUI 0.45 or newer. Update ComfyUI to see it here.";
  return "H3-Image files not found. Put minimax_h3_image_pruned_int8_convrot in diffusion_models and minimax_h3_image_vae_fp16 in vae, then press Refresh models in Settings. Links are in the README.";
}

export function h3ImageSizeLabel(width, height) {
  return width > 0 && height > 0 ? width + "x" + height : "source size";
}

export function h3ImageStackKey(mode, engine) {
  return mode === "image" && engine === "h3i" ? "h3i" : "main";
}

export function h3LoraList(list) {
  return (Array.isArray(list) ? list : []).filter((l) => l && typeof l === "object" && l.name).map((l) => ({ ...l }));
}

export function h3LoraRows(list) {
  return h3LoraList(list).concat([{ name: "", strength: 1, enabled: false }]);
}

export function h3ImageLoraStore(key, current, saved) {
  const s = saved || {};
  if (key === "h3i") return { mode: h3LoraList(s.mode), h3i: h3LoraList(current) };
  return { mode: h3LoraList(current), h3i: h3LoraList(s.h3i) };
}

export function h3ImageLoraLoad(key, saved) {
  const s = saved || {};
  return h3LoraRows(key === "h3i" ? s.h3i : s.mode);
}

export function h3ImageSaved(saved, aspectKeys) {
  const s = saved && typeof saved === "object" ? saved : {};
  const keys = Array.isArray(aspectKeys) ? aspectKeys : [];
  return {
    imgEngine: ["h3i", "studio"].includes(s.imgEngine) ? s.imgEngine : "auto",
    imgH3MP: h3ImageMP(s.imgH3MP),
    imgH3Aspect: typeof s.imgH3Aspect === "string" && keys.includes(s.imgH3Aspect) ? s.imgH3Aspect : "1:1",
    imgH3Loras: h3LoraList(s.imgH3Loras),
    sheetStyle: s.sheetStyle === "real" || (s.sheetStyle === undefined && s.chsStyle === "real") ? "real" : "ref",
  };
}

export const H3I_SHEET_RATIO = 1.5;

export function h3ImageSubAvailable(sub, engine) {
  return sub !== "sheet" || engine === "h3i";
}

export function h3ImageSheetNote(avail, pref) {
  if (!avail || !avail.available) return h3ImageNote(avail);
  return pref === "studio" ? "Character sheet needs the H3-Image engine. Pick H3-Image under Engine to use it." : "";
}

export function h3ImageSheetPrompt(text, count, style) {
  const n = Math.min(9, Math.max(1, Math.round(Number(count)) || 1));
  const labels = Array.from({ length: n }, (_, i) => "<Picture " + (i + 1) + ">");
  const who = n === 1 ? labels[0] + " shows" : labels.slice(0, -1).join(", ") + " and " + labels[n - 1] + (n === 2 ? " both show" : " all show");
  const desc = String(text || "").trim().replace(/@Image(\d+)/gi, "<Picture $1>");
  const lead = desc ? ": " + desc + (/[.!?]$/.test(desc) ? "" : ".") : ".";
  const look = style === "real"
    ? "Fully photorealistic studio photographs, unretouched, natural skin texture and natural fabric detail."
    : "Draw every panel in exactly the same visual style as <Picture 1>: the same medium, line work, shading and colours.";
  return "A professional character turnaround reference sheet. " + who + " one and the same character" + lead + " "
    + "Keep the exact face, hairstyle, hair colour, outfit, accessories, colours, materials and proportions from the " + (n === 1 ? "picture" : "pictures") + ". Nothing is redesigned, simplified, added or left out. " + look + "\n\n"
    + "The sheet is one landscape image on a seamless plain light grey background with soft even lighting, no cast shadows, no panel borders, no text, no labels, no logos and no watermarks. "
    + "The character is identical in every panel and keeps the same relaxed A-pose, a calm neutral expression and the same eye line.\n\n"
    + "LAYOUT: the sheet is divided into a wide left block and a narrow right column. "
    + "LEFT BLOCK, three quarters of the sheet width and its full height: four full-body views side by side, equally spaced, at exactly the same scale and the same height, each showing the whole figure from head to boots with plain background above the head and below the boots, centred in its own quarter of the block. "
    + "Only the viewing angle changes. Panel 1 is the FRONT view, facing the camera straight on. Panel 2 is the THREE-QUARTER view, turned 45 degrees. "
    + "Panel 3 is the SIDE view, a strict profile at exactly 90 degrees: the camera sees only one side of the character, the far arm and far leg are hidden behind the near ones and the face is seen edge-on in silhouette. "
    + "This panel must clearly differ from panel 2 and must not be a second three-quarter view. "
    + "Panel 4 is the BACK view, seen from directly behind, showing the back of the hair, the back of the clothes and the back of the accessories.\n\n"
    + "RIGHT COLUMN, one quarter of the sheet width: two head-and-shoulders portraits stacked one above the other, each centred in its own half of the column. "
    + "Each portrait is a smaller, complete head-and-shoulders portrait that fills only about two thirds of the height of its half of the column: plain background above the hair and plain background below the shoulders, the shoulders end well above the bottom of the half, and the lower portrait leaves a clear band of plain background above the bottom edge of the sheet. Nothing is cropped by the edge of the sheet. "
    + "The upper portrait is front-on with the face square to the camera, the lower portrait is a three-quarter view of the head turned 45 degrees. "
    + "The two portraits are different from each other and each appears only once.";
}

export function h3ImagePrompt(text) {
  return String(text || "").replace(/@Image(\d+)/gi, "<Picture $1>");
}

export function h3ImagePatch(tpl, o) {
  const wf = JSON.parse(JSON.stringify(tpl));
  const sheet = o.sub === "sheet";
  const refs = o.sub === "t2i" ? [] : (o.refs || []).filter(Boolean).slice(0, o.sub === "edit" ? 1 : 9);
  wf["1"].inputs.unet_name = o.unet;
  wf["2"].inputs.clip_name = o.clip;
  wf["3"].inputs.vae_name = o.vae;
  wf["6"].inputs.seed = o.seed;
  const cond = wf["4"].inputs;
  cond.prompt = sheet ? h3ImageSheetPrompt(o.prompt, refs.length, o.style) : h3ImagePrompt(o.prompt);
  const canvas = h3ImageCanvas(sheet ? H3I_SHEET_RATIO : o.ratio, o.mp);
  if (o.sub === "edit" && refs.length) {
    wf["200"] = { class_type: "LoadImage", inputs: { image: refs[0] }, _meta: { title: "Source Image" } };
    wf["201"] = { class_type: "ImageScaleToTotalPixels", inputs: { image: ["200", 0], upscale_method: "lanczos", megapixels: h3ImageMP(o.mp), resolution_steps: 32 }, _meta: { title: "Scale Source" } };
    wf["202"] = { class_type: "GetImageSize", inputs: { image: ["201", 0] }, _meta: { title: "Source Size" } };
    cond.width = ["202", 0];
    cond.height = ["202", 1];
    cond["images.image_1"] = ["201", 0];
  } else {
    cond.width = canvas.width;
    cond.height = canvas.height;
    refs.forEach((name, i) => {
      const id = String(200 + i);
      wf[id] = { class_type: "LoadImage", inputs: { image: name }, _meta: { title: "Picture " + (i + 1) } };
      cond["images.image_" + (i + 1)] = [id, 0];
    });
  }
  let model = ["1", 0];
  (o.loras || []).filter((l) => l && l.name && l.enabled !== false).forEach((l, i) => {
    const id = String(100 + i);
    wf[id] = { class_type: "LoraLoaderModelOnly", inputs: { model, lora_name: l.name, strength_model: l.strength }, _meta: { title: "LoRA" } };
    model = [id, 0];
  });
  wf["6"].inputs.model = model;
  return { wf, width: canvas.width, height: canvas.height };
}
