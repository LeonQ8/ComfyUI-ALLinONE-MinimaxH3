// Tests for pure helpers in web/h3_helpers.mjs plus a smoke check that the
// main bundle parses. Phase 4 (Auto Aspect/Resolution) will land more tests
// here.

import { readdirSync, readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { test } from "node:test";
import assert from "node:assert/strict";

import { aspect, sizeOf, sameSize, mapMaskPoint, orientRes, fitResolutionToAspect, planMaskCrop, maskTrackingPlan, resolveFitPrimary, imgProfileShort, imgAspectName, viewQuery, thumbQuery, isImageItem, inputFileExists, h3SamCheckpoints, clampImageMP, planImageCanvas, planImageCanvasForRatio, planUpscaleTarget, IMG_MAX_MP, IMG_MIN_MP, IMG_ASPECT_RATIOS, resolveQualityFlags, matchQualityPreset, QUALITY_PRESET_FLAGS, queuePromptPayload, settleQueuedOutput, maskSpeechSyncPrompt, cropFrameIndex, cropBoxAt, cropReportText, lumaToAlpha, maskDetectionHint, maskRunErrorHint, clampTimecode, compareGridColumns, compareGridRows, compareWindow, syncTargets, formatTimecode, makeCompareSlots, promptTextFromOutput, promptLinkAncestors, modeSamplerScheduler, h3MemoryOptimizationNodeInputs, spectrumNodeInputs, loraNorm, loraLabelParts, loraQueryTokens, loraMatchScore, loraFolders, loraInDir, loraFilterRank, loraLooksH3, loraScopes, loraScopeMatch, loraStackNames, loraStackSafeName, loraStackFindName, loraStackRowsWithMissing, loraStackSame, loraStackSave, loraStackLoad, knownMode, REMOVED_MODES, fallbackMode, migrateSavedState, outputActState, outputGone, optChipState, resultMedia, sageChipTip, sageRunError, specMemClashError, SPEC_MEM_CLASH_TIP, promptPlaceholder, PROMPT_PLACEHOLDERS, PROMPT_DISCOVER_TIP, H3I_MPS, H3I_DEFAULT_MP, h3ImageMP, h3ImageCanvas, h3ImageModels, h3ImageEngine, resolveImageEngine, h3ImageNote, h3ImagePrompt, h3ImagePatch, isH3ImageFile, h3ImageUnetItems, h3ImageVaeItems, h3VideoModels, h3PickModel, h3ImageProbe, h3ImageEnginePref, h3ImageSizeLabel, h3ImageStackKey, h3LoraList, h3LoraRows, h3ImageLoraStore, h3ImageLoraLoad, h3ImageSaved, H3I_SHEET_RATIO, h3ImageSubAvailable, h3ImageSheetNote, h3ImageSheetPrompt, SHEET_RESET_KEYS, dropSheetEntries, sheetStateToImage } from "../web/h3_helpers.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const webDir = resolve(root, "web");
const bundlePath = resolve(webDir, "one_node_minimax_h3.js");
const helpersPath = resolve(webDir, "h3_helpers.mjs");
const loraPickerPath = resolve(webDir, "h3_lora_picker.js");
const loraStacksPath = resolve(webDir, "h3_lora_stacks.js");

test("web directory contains the bundle", () => {
  const files = readdirSync(webDir);
  assert.ok(
    files.includes("one_node_minimax_h3.js"),
    `expected one_node_minimax_h3.js in ${webDir}, found ${JSON.stringify(files)}`,
  );
  assert.ok(
    files.includes("h3_helpers.mjs"),
    "expected h3_helpers.mjs alongside the bundle",
  );
});

test("bundle is non-trivial and registers an extension", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.length > 1000, `bundle is suspiciously small (${bundle.length} bytes)`);
  assert.ok(
    bundle.includes("app.registerExtension") || bundle.includes("registerExtension"),
    "bundle is missing expected ComfyUI extension registration",
  );
});

test("helpers file is non-trivial and exports the core helpers", () => {
  const src = readFileSync(helpersPath, "utf8");
  assert.ok(src.includes("export function aspect"), "helpers must export aspect");
  assert.ok(src.includes("export function sizeOf"), "helpers must export sizeOf");
  assert.ok(src.includes("export function sameSize"), "helpers must export sameSize");
  assert.ok(src.includes("export function mapMaskPoint"), "helpers must export mapMaskPoint");
  assert.ok(src.includes("export function imgProfileShort"), "helpers must export imgProfileShort");
  assert.ok(src.includes("export function imgAspectName"), "helpers must export imgAspectName");
  assert.ok(src.includes("export function viewQuery"), "helpers must export viewQuery");
  assert.ok(src.includes("export function thumbQuery"), "helpers must export thumbQuery");
  assert.ok(src.includes("export function isImageItem"), "helpers must export isImageItem");
  assert.ok(src.includes("export function inputFileExists"), "helpers must export inputFileExists");
  assert.ok(src.includes("export function h3SamCheckpoints"), "helpers must export h3SamCheckpoints");
  assert.ok(src.includes("export function planMaskCrop"), "helpers must export planMaskCrop");
  assert.ok(src.includes("export function maskTrackingPlan"), "helpers must export maskTrackingPlan");
  assert.ok(src.includes("export function clampImageMP"), "helpers must export clampImageMP");
  assert.ok(src.includes("export function planImageCanvas"), "helpers must export planImageCanvas");
  assert.ok(src.includes("export function planImageCanvasForRatio"), "helpers must export planImageCanvasForRatio");
  assert.ok(src.includes("export function planUpscaleTarget"), "helpers must export planUpscaleTarget");
  assert.ok(src.includes("export function queuePromptPayload"), "helpers must export queuePromptPayload");
  assert.ok(src.includes("export function cropFrameIndex"), "helpers must export cropFrameIndex");
  assert.ok(src.includes("export function cropBoxAt"), "helpers must export cropBoxAt");
  assert.ok(src.includes("export function cropReportText"), "helpers must export cropReportText");
});

test("aspect: landscape and portrait", () => {
  assert.equal(aspect(1920, 1080), "landscape");
  assert.equal(aspect(1080, 1920), "portrait");
  assert.equal(aspect(1344, 768), "landscape");
  assert.equal(aspect(768, 1344), "portrait");
});

test("aspect: square is landscape (height is not strictly greater than width)", () => {
  assert.equal(aspect(1024, 1024), "landscape");
});

test("aspect: zero, negative, NaN return null", () => {
  assert.equal(aspect(0, 100), null);
  assert.equal(aspect(100, 0), null);
  assert.equal(aspect(-1, 100), null);
  assert.equal(aspect(100, -1), null);
  assert.equal(aspect(NaN, 100), null);
  assert.equal(aspect("x", 100), null);
});

test("sizeOf: image-like with naturalWidth/Height", () => {
  assert.deepEqual(sizeOf({ naturalWidth: 1920, naturalHeight: 1080 }), { width: 1920, height: 1080 });
});

test("sizeOf: video-like with videoWidth/Height", () => {
  assert.deepEqual(sizeOf({ videoWidth: 1280, videoHeight: 720 }), { width: 1280, height: 720 });
});

test("sizeOf: prefers natural over video when both present", () => {
  assert.deepEqual(
    sizeOf({ naturalWidth: 100, naturalHeight: 200, videoWidth: 999, videoHeight: 999 }),
    { width: 100, height: 200 },
  );
});

test("sizeOf: zero or missing dims return null", () => {
  assert.equal(sizeOf({ naturalWidth: 0, naturalHeight: 0 }), null);
  assert.equal(sizeOf({ naturalWidth: 0, naturalHeight: 100 }), null);
  assert.equal(sizeOf({}), null);
  assert.equal(sizeOf(null), null);
  assert.equal(sizeOf(undefined), null);
});

test("sizeOf: rounds to integer pixels", () => {
  assert.deepEqual(sizeOf({ naturalWidth: 1920.7, naturalHeight: 1080.3 }), { width: 1921, height: 1080 });
});

test("sameSize: equal, null/null, mixed", () => {
  assert.ok(sameSize(null, null));
  assert.ok(sameSize({ width: 1920, height: 1080 }, { width: 1920, height: 1080 }));
  assert.ok(!sameSize(null, { width: 1, height: 1 }));
  assert.ok(!sameSize({ width: 1, height: 1 }, null));
  assert.ok(!sameSize({ width: 1920, height: 1080 }, { width: 1280, height: 720 }));
});

test("orientRes: flips landscape preset when portrait is requested", () => {
  const r = orientRes({ width: 1344, height: 768, label: "1344x768" }, "portrait");
  assert.equal(r.width, 768);
  assert.equal(r.height, 1344);
  assert.equal(r.label, "768x1344");
});

test("orientRes: leaves already-portrait preset alone", () => {
  const r = orientRes({ width: 768, height: 1344, label: "768x1344" }, "portrait");
  assert.equal(r.width, 768);
  assert.equal(r.height, 1344);
});

test("orientRes: landscape orientation never flips", () => {
  const r = orientRes({ width: 1344, height: 768, label: "1344x768" }, "landscape");
  assert.equal(r.width, 1344);
  assert.equal(r.height, 768);
});

test("orientRes: null or missing orientation returns the input unchanged", () => {
  const input = { width: 1344, height: 768, label: "1344x768" };
  assert.strictEqual(orientRes(input, null), input);
  const r = orientRes({ width: 1344, height: 768, label: "1344x768" });
  assert.equal(r.width, 1344);
  assert.equal(r.label, "1344x768");
});

test("orientRes: square preset is unchanged even with portrait request", () => {
  const r = orientRes({ width: 768, height: 768, label: "768x768" }, "portrait");
  assert.equal(r.width, 768);
  assert.equal(r.height, 768);
});

test("fitResolutionToAspect: 16:9 source into 1344x768 budget stays 16:9-ish", () => {
  const r = fitResolutionToAspect(1920, 1080, 1344, 768);
  assert.ok(r.width % 32 === 0);
  assert.ok(r.height % 32 === 0);
  assert.ok(Math.min(r.width, r.height) <= 768);
  assert.ok(Math.max(r.width, r.height) <= 1344);
  assert.ok(r.width * r.height <= 1344 * 768);
  const ratio = r.width / r.height;
  assert.ok(Math.abs(Math.log(ratio / (1920 / 1080))) < 0.05);
});

test("fitResolutionToAspect: 9:16 source flips into portrait fit", () => {
  const r = fitResolutionToAspect(1080, 1920, 1344, 768);
  assert.ok(r.width % 32 === 0);
  assert.ok(r.height % 32 === 0);
  assert.ok(Math.min(r.width, r.height) <= 768);
  assert.ok(Math.max(r.width, r.height) <= 1344);
  assert.ok(r.width * r.height <= 1344 * 768);
  assert.ok(r.height > r.width, "portrait source should produce taller result");
});

test("fitResolutionToAspect: 1:1 source lands on a square-ish fit", () => {
  const r = fitResolutionToAspect(1024, 1024, 1344, 768);
  assert.ok(r.width % 32 === 0 && r.height % 32 === 0);
  assert.ok(Math.abs(Math.log(r.width / r.height)) < 0.05);
  assert.ok(Math.min(r.width, r.height) <= 768);
  assert.ok(Math.max(r.width, r.height) <= 1344);
});

test("fitResolutionToAspect: extreme 5:1 panorama stays within caps", () => {
  const r = fitResolutionToAspect(5000, 1000, 1344, 768);
  assert.ok(r.width % 32 === 0);
  assert.ok(r.height % 32 === 0);
  assert.ok(Math.min(r.width, r.height) <= 768);
  assert.ok(Math.max(r.width, r.height) <= 1344);
  assert.ok(r.width > r.height);
});

test("fitResolutionToAspect: degenerate inputs return target unchanged", () => {
  assert.deepEqual(fitResolutionToAspect(0, 1080, 1344, 768), { width: 1344, height: 768 });
  assert.deepEqual(fitResolutionToAspect(1920, 0, 1344, 768), { width: 1344, height: 768 });
  assert.deepEqual(fitResolutionToAspect(1920, 1080, 0, 768), { width: 0, height: 768 });
  assert.deepEqual(fitResolutionToAspect(NaN, 1080, 1344, 768), { width: 1344, height: 768 });
});

test("fitResolutionToAspect: respects a smaller area budget", () => {
  const r = fitResolutionToAspect(1920, 1080, 800, 450);
  assert.ok(r.width * r.height <= 800 * 450 + 1);
  assert.ok(r.width % 32 === 0 && r.height % 32 === 0);
});

test("planMaskCrop: caps the pixel budget so any mask shape stays H3-safe", () => {
  const crop = planMaskCrop(16384, 1024);
  assert.ok(crop.megapixels <= 0.5, "a mask-shaped crop must stay under the 768 short-edge H3 cap for any aspect");
  assert.equal(crop.masked, true, "mask crops hug the tracked object");
  assert.ok(crop.width > 0 && crop.height > 0);
});

test("planMaskCrop: a low preset keeps its own pixel budget", () => {
  const crop = planMaskCrop(864, 480);
  assert.ok(crop.megapixels <= 0.5);
  assert.equal(crop.aspectRatio, 864 / 480);
});

test("planMaskCrop: invalid input uses a safe H3 canvas", () => {
  const crop = planMaskCrop(0, NaN);
  assert.ok(crop.width > 0 && crop.height > 0);
  assert.ok(crop.megapixels <= 0.5);
});

test("maskTrackingPlan: a text target defines the tracked object; paint only seeds when no text", () => {
  assert.deepEqual(maskTrackingPlan(true, "person"), { maxObjects: 1, objectIndices: "0", seedPaint: false });
  assert.deepEqual(maskTrackingPlan(true, ""), { maxObjects: 1, objectIndices: "0", seedPaint: true });
  assert.deepEqual(maskTrackingPlan(false, "person"), { maxObjects: 1, objectIndices: "0", seedPaint: false });
});

test("maskSpeechSyncPrompt: adds the speech-drive directive under detailed_description", () => {
  const out = maskSpeechSyncPrompt("summary:\n[video editing] replace the face.\n\ndetailed_description:\n[Shot 1] The face changes.\n\noverall_soundscape:\nKeep the source soundtrack unchanged.");
  assert.ok(out.includes("<Audio 1>: speech_drive"), "must label the preserved speech as an audio reference");
  assert.ok(/detailed_description:\n<Audio 1>: speech_drive/i.test(out), "must be injected into detailed_description");
  assert.ok(out.includes("mouth moving in sync"), "must request lip sync");
});

test("maskSpeechSyncPrompt: falls back to overall_soundscape when there is no detailed_description", () => {
  const out = maskSpeechSyncPrompt("summary:\nswap the face.\n\noverall_soundscape:\nKeep the source soundtrack unchanged.");
  assert.ok(/overall_soundscape:\n<Audio 1>: speech_drive/i.test(out), "must inject under overall_soundscape");
});

test("maskSpeechSyncPrompt: appends when neither field exists", () => {
  const out = maskSpeechSyncPrompt("swap the face, keep everything else");
  assert.ok(out.endsWith("<Audio 1>: speech_drive - The replacement speaks the same words as the source speech heard in <Audio 1>, mouth moving in sync with it."));
});

test("maskSpeechSyncPrompt: is idempotent and ignores empty input", () => {
  const once = maskSpeechSyncPrompt("detailed_description:\nface swap");
  assert.equal(maskSpeechSyncPrompt(once), once, "a prompt that already names <Audio 1> must be untouched");
  assert.equal(maskSpeechSyncPrompt(""), "");
  assert.equal(maskSpeechSyncPrompt(null), "");
});

// -- Per-slot fit primary -----------------------------------------------------

const SLOTS = [
  { key: "first", label: "First Frame", size: { width: 1080, height: 1920 } },
  { key: "last", label: "Last Frame", size: { width: 720, height: 1280 } },
];

test("resolveFitPrimary: defaults to the first available slot", () => {
  const p = resolveFitPrimary(null, SLOTS);
  assert.deepEqual(p, { key: "first", label: "First Frame", mode: "fit", size: { width: 1080, height: 1920 } });
});

test("resolveFitPrimary: honors an explicit slot key", () => {
  const p = resolveFitPrimary({ key: "last", mode: "fit", custom: null }, SLOTS);
  assert.deepEqual(p, { key: "last", label: "Last Frame", mode: "fit", size: { width: 720, height: 1280 } });
});

test("resolveFitPrimary: custom mode returns the custom size", () => {
  const p = resolveFitPrimary({ key: "last", mode: "custom", custom: { width: 640, height: 640 } }, SLOTS);
  assert.deepEqual(p, { key: "last", label: "Last Frame", mode: "custom", size: { width: 640, height: 640 } });
});

test("resolveFitPrimary: stale key falls back to first slot", () => {
  const p = resolveFitPrimary({ key: "gone", mode: "fit", custom: null }, SLOTS);
  assert.deepEqual(p, { key: "first", label: "First Frame", mode: "fit", size: { width: 1080, height: 1920 } });
});

test("resolveFitPrimary: empty or all-unfit slots return null", () => {
  assert.equal(resolveFitPrimary({ key: "x", mode: "fit", custom: null }, []), null);
  assert.equal(resolveFitPrimary(null, [{ key: "a", label: "A", size: null }]), null);
  assert.equal(resolveFitPrimary(null, [{ key: "a", label: "A", size: { width: 0, height: 100 } }]), null);
});

test("resolveFitPrimary: custom mode with invalid custom falls back to fit", () => {
  const p = resolveFitPrimary({ key: "last", mode: "custom", custom: null }, SLOTS);
  assert.deepEqual(p, { key: "last", label: "Last Frame", mode: "fit", size: { width: 720, height: 1280 } });
});

test("resolveFitPrimary: normal mode returns the native slot size", () => {
  const p = resolveFitPrimary({ key: "first", mode: "normal", custom: null }, SLOTS);
  assert.deepEqual(p, { key: "first", label: "First Frame", mode: "normal", size: { width: 1080, height: 1920 } });
});

test("resolveFitPrimary: normal mode with no explicit key picks the first slot", () => {
  const p = resolveFitPrimary({ key: null, mode: "normal", custom: null }, SLOTS);
  assert.deepEqual(p, { key: "first", label: "First Frame", mode: "normal", size: { width: 1080, height: 1920 } });
});

test("imgProfileShort: base profiles get short tokens", () => {
  assert.equal(imgProfileShort("base_quality_20"), "Base 20");
  assert.equal(imgProfileShort("base_balanced_12"), "Base 12");
});

test("imgProfileShort: lightx profiles get step-coded tokens", () => {
  assert.equal(imgProfileShort("lightx_v1_fl2v_8"), "FL2VA 8");
  assert.equal(imgProfileShort("lightx_v1_fl2v_4_pruned"), "FL2VA 4");
  assert.equal(imgProfileShort("lightx_sa_solver_4"), "SA-Solver 4");
  assert.equal(imgProfileShort("lightx_er_sde_4"), "ER-SDE 4");
});

test("imgProfileShort: ref2v keys win over the sampler prefix", () => {
  assert.equal(imgProfileShort("lightx_v01_ref2v_er_sde_4_pruned"), "REF2V");
  assert.equal(imgProfileShort("lightx_v01_ref2v_sa_solver_4_pruned"), "REF2V");
});

test("imgProfileShort: custom and unknown keys fall back safely", () => {
  assert.equal(imgProfileShort("custom"), "Custom");
  assert.equal(imgProfileShort(null), "Custom");
  assert.equal(imgProfileShort(""), "Custom");
  assert.equal(imgProfileShort("not_a_real_profile"), "Base 20");
});

test("imgAspectName: every aspect key gets a friendly name", () => {
  assert.equal(imgAspectName("1:1"), "Square");
  assert.equal(imgAspectName("16:9"), "Widescreen");
  assert.equal(imgAspectName("9:16"), "Portrait");
  assert.equal(imgAspectName("4:3"), "Standard");
  assert.equal(imgAspectName("3:4"), "Standard Portrait");
  assert.equal(imgAspectName("3:2"), "Wide");
  assert.equal(imgAspectName("2:3"), "Tall");
  assert.equal(imgAspectName("21:9"), "Cinematic");
});

test("imgAspectName: custom and unknown keys pass through", () => {
  assert.equal(imgAspectName("Custom"), "Custom");
  assert.equal(imgAspectName("17:5"), "17:5");
  assert.equal(imgAspectName(null), "");
  assert.equal(imgAspectName(undefined), "");
});

test("viewQuery: builds a busted query from a gallery item", () => {
  const q = viewQuery({ filename: "img_00001_.png", subfolder: "one-node-minimax-h3", type: "output", mtime: 1234567890 });
  assert.equal(q, "filename=img_00001_.png&type=output&subfolder=one-node-minimax-h3&m=1234567890");
});

test("viewQuery: falls back to Date.now when no mtime is known", () => {
  const before = Date.now();
  const q = viewQuery({ filename: "img_00001_.png", subfolder: "" });
  assert.match(q, /^filename=img_00001_\.png&type=output&subfolder=&m=\d+$/);
  const m = Number(q.split("m=")[1]);
  assert.ok(m >= before && m <= Date.now() + 10, `m=${m} outside the timing window`);
});

test("viewQuery: honors an explicit type override and history-style items", () => {
  const q = viewQuery({ video: "h3_00001_.mp4", subfolder: "one-node-minimax-h3", type: "output" }, "temp");
  assert.match(q, /filename=h3_00001_\.mp4&type=temp&subfolder=one-node-minimax-h3/);
});

test("viewQuery: encodes special characters", () => {
  const q = viewQuery({ filename: "my image (2).png", subfolder: "a b", type: "output", mtime: 7 });
  assert.equal(q, "filename=my%20image%20(2).png&type=output&subfolder=a%20b&m=7");
});

test("viewQuery: empty item produces empty filename", () => {
  const q = viewQuery(null);
  assert.match(q, /^filename=&type=output&subfolder=&m=\d+$/);
});

test("thumbQuery: includes max and drops the cache-busting m param", () => {
  const q = thumbQuery({ filename: "pic.png", subfolder: "one-node-minimax-h3", type: "output" }, 256);
  assert.equal(q, "filename=pic.png&type=output&subfolder=one-node-minimax-h3&max=256");
});

test("thumbQuery: honors a type override and defaults max", () => {
  const q = thumbQuery({ video: "preview.mp4", subfolder: "", type: "temp" }, undefined, "temp");
  assert.match(q, /filename=preview\.mp4&type=temp&subfolder=&max=\d+/);
});

test("thumbQuery: encodes special characters", () => {
  const q = thumbQuery({ filename: "my image (2).png", subfolder: "a b", type: "output" }, 512);
  assert.equal(q, "filename=my%20image%20(2).png&type=output&subfolder=a%20b&max=512");
});

test("isImageItem: detects images by kind and extension", () => {
  assert.equal(isImageItem({ filename: "a.png", kind: "image" }), true);
  assert.equal(isImageItem({ filename: "a.jpeg" }), true);
  assert.equal(isImageItem({ filename: "a.webp" }), true);
  assert.equal(isImageItem({ filename: "a.mp4", kind: "video" }), false);
  assert.equal(isImageItem({ filename: "a.mp4" }), false);
  assert.equal(isImageItem(null), false);
});

test("inputFileExists: matches a file in the listing", () => {
  assert.equal(inputFileExists(["a.mp3", "b.mp3"], "b.mp3"), true);
  assert.equal(inputFileExists(["a.mp3", "b.mp3"], "c.mp3"), false);
});

test("inputFileExists: compares basenames, ignoring subfolder prefixes", () => {
  assert.equal(inputFileExists(["sub/a.mp3"], "a.mp3"), true);
  assert.equal(inputFileExists(["a.mp3"], "sub\\a.mp3"), true);
});

test("inputFileExists: empty or bad input returns false", () => {
  assert.equal(inputFileExists(["a.mp3"], ""), false);
  assert.equal(inputFileExists(["a.mp3"], null), false);
  assert.equal(inputFileExists(null, "a.mp3"), false);
  assert.equal(inputFileExists(undefined, "a.mp3"), false);
});

// -- H3 Studio image canvas clamp (Image mode) --------------------------------

test("clampImageMP: clamps above the 8.5 MP ceiling", () => {
  assert.equal(clampImageMP(24.92), IMG_MAX_MP);
  assert.equal(clampImageMP(100), IMG_MAX_MP);
  assert.equal(clampImageMP(8.51), IMG_MAX_MP);
});

test("clampImageMP: clamps below the 0.2 MP floor", () => {
  assert.equal(clampImageMP(0.1), IMG_MIN_MP);
  assert.equal(clampImageMP(0.0), IMG_MIN_MP);
  assert.equal(clampImageMP(-3), IMG_MIN_MP);
});

test("clampImageMP: keeps in-range values and falls back on garbage", () => {
  assert.equal(clampImageMP(1.5), 1.5);
  assert.equal(clampImageMP(0.2), 0.2);
  assert.equal(clampImageMP(8.5), 8.5);
  assert.equal(clampImageMP(NaN), 1.0);
  assert.equal(clampImageMP(undefined), 1.0);
  assert.equal(clampImageMP("oops"), 1.0);
});

test("planImageCanvas: custom dims over the ceiling are scaled down to 8.5 MP", () => {
  const p = planImageCanvas({ mode: "custom", width: 4992, height: 4992 });
  assert.ok(p.width * p.height <= IMG_MAX_MP * 1e6, "area must fit the ceiling");
  assert.ok(p.width % 32 === 0 && p.height % 32 === 0, "dims stay on the 32 grid");
  assert.equal(p.capped, true);
  assert.ok(p.megapixels > 8.0 && p.megapixels <= IMG_MAX_MP, `megapixels must land near the ceiling, got ${p.megapixels}`);
  assert.ok(Math.abs(Math.log(p.width / p.height)) < 0.001, "aspect ratio preserved");
});

test("planImageCanvas: custom dims under the ceiling pass through aligned", () => {
  const p = planImageCanvas({ mode: "custom", width: 1024, height: 1024 });
  assert.equal(p.width, 1024);
  assert.equal(p.height, 1024);
  assert.equal(p.capped, false);
  assert.equal(p.megapixels, 1024 * 1024 / 1e6);
});

test("planImageCanvas: ratio mode never exceeds the ceiling even at max MP", () => {
  for (const aspect of Object.keys(IMG_ASPECT_RATIOS)) {
    const p = planImageCanvas({ mode: "ratio", aspect, megapixels: 24.92 });
    assert.ok(p.width * p.height <= IMG_MAX_MP * 1e6, `${aspect} must fit the ceiling`);
    assert.ok(p.width % 32 === 0 && p.height % 32 === 0, `${aspect} stays on the 32 grid`);
    const drift = Math.abs(Math.log((p.width / p.height) / IMG_ASPECT_RATIOS[aspect]));
    assert.ok(drift < 0.05, `${aspect} keeps its ratio (drift ${drift})`);
  }
});

test("planImageCanvas: ratio mode honors an in-range megapixel request", () => {
  const p = planImageCanvas({ mode: "ratio", aspect: "1:1", megapixels: 1.0 });
  assert.ok(p.width >= 960 && p.width <= 1024, `1MP square lands near 1024 (got ${p.width})`);
  assert.equal(Math.abs(p.width - p.height) < 2, true);
  assert.equal(p.capped, false);
});

test("planImageCanvas: garbage inputs fall back to a sane 1024 canvas", () => {
  const p = planImageCanvas({ mode: "custom", width: NaN, height: undefined });
  assert.equal(p.width, 1024);
  assert.equal(p.height, 1024);
  assert.ok(p.megapixels <= IMG_MAX_MP);
  const q = planImageCanvas({ mode: "ratio", aspect: "nope", megapixels: "x" });
  assert.ok(q.width >= 32 && q.height >= 32);
  assert.ok(q.width * q.height <= IMG_MAX_MP * 1e6);
});

test("planImageCanvas: tiny custom dims snap up to 32", () => {
  const p = planImageCanvas({ mode: "custom", width: 10, height: 10 });
  assert.equal(p.width, 32);
  assert.equal(p.height, 32);
  assert.equal(p.capped, false);
});

test("planImageCanvas: extreme portrait custom dims keep ratio and cap", () => {
  const p = planImageCanvas({ mode: "custom", width: 1024, height: 12000 });
  assert.ok(p.width * p.height <= IMG_MAX_MP * 1e6);
  assert.ok(p.width < p.height, "stays portrait");
  const ratio = p.height / p.width;
  assert.ok(Math.abs(Math.log(ratio / (12000 / 1024))) < 0.05, "portrait ratio preserved");
});

test("planImageCanvasForRatio: scales a custom aspect up and down with MP", () => {
  const wide = planImageCanvasForRatio(1.0, 16 / 9);
  assert.ok(wide.width > wide.height, "wide stays wide");
  const drift = Math.abs(Math.log((wide.width / wide.height) / (16 / 9)));
  assert.ok(drift < 0.05, `ratio preserved (drift ${drift})`);
  assert.ok(wide.width % 32 === 0 && wide.height % 32 === 0, "stays on the 32 grid");
  const bigger = planImageCanvasForRatio(2.0, 16 / 9);
  assert.ok(bigger.width * bigger.height > wide.width * wide.height, "more MP gives a bigger canvas");
  assert.ok(bigger.width * bigger.height <= IMG_MAX_MP * 1e6, "never exceeds the ceiling");
});

test("planImageCanvasForRatio: clamps above the ceiling and floors invalid ratios", () => {
  const huge = planImageCanvasForRatio(24.92, 1);
  assert.ok(huge.width * huge.height <= IMG_MAX_MP * 1e6, "caps at the ceiling");
  assert.ok(huge.megapixels > 8.0 && huge.megapixels <= IMG_MAX_MP, `lands near ceiling (${huge.megapixels})`);
  const square = planImageCanvasForRatio(1.0, 0);
  assert.ok(Math.abs(square.width - square.height) < 2, "invalid ratio falls back to square");
  const nan = planImageCanvasForRatio(1.0, NaN);
  assert.ok(nan.width >= 32 && nan.height >= 32);
});

test("planImageCanvasForRatio: preserves a source image ratio when MP changes", () => {
  const fit = fitResolutionToAspect(1234, 680, 1344, 768);
  const sourceRatio = fit.width / fit.height;
  const p1 = planImageCanvasForRatio(1.0, sourceRatio);
  const p2 = planImageCanvasForRatio(1.5, sourceRatio);
  for (const p of [p1, p2]) {
    const drift = Math.abs(Math.log((p.width / p.height) / sourceRatio));
    assert.ok(drift < 0.05, `keeps the source ratio (drift ${drift})`);
  }
  assert.ok(p2.width * p2.height > p1.width * p1.height, "higher MP scales up");
});

test("planUpscaleTarget: a normal 2x upscale stays a true 2x", () => {
  const p = planUpscaleTarget(1024, 576, 2);
  assert.equal(p.width, 2048);
  assert.equal(p.height, 1152);
  assert.equal(p.capped, false);
});

test("planUpscaleTarget: 4x on a large source is capped to 4096 long edge", () => {
  const p = planUpscaleTarget(4032, 2520, 4);
  assert.ok(Math.max(p.width, p.height) <= 4096, `long edge must not exceed 4096 (got ${Math.max(p.width, p.height)})`);
  assert.equal(p.capped, true);
  assert.ok(p.width % 8 === 0 && p.height % 8 === 0, "dims stay on the 8 grid");
  const drift = Math.abs(Math.log((p.width / p.height) / (4032 / 2520)));
  assert.ok(drift < 0.05, `aspect preserved (drift ${drift})`);
});

test("planUpscaleTarget: a custom cap is honored", () => {
  const p = planUpscaleTarget(2000, 1000, 2, 2560);
  assert.ok(Math.max(p.width, p.height) <= 2560, "respects a smaller cap");
  assert.equal(p.capped, true);
});

test("planUpscaleTarget: invalid input returns null", () => {
  assert.equal(planUpscaleTarget(0, 100, 2), null);
  assert.equal(planUpscaleTarget(100, -5, 2), null);
  assert.equal(planUpscaleTarget(100, 100, 0), null);
  assert.equal(planUpscaleTarget(NaN, 100, 2), null);
});

// -- Build-order regression guard --------------------------------------------
// The bundle builds its UI inside one _buildUI function. helpers that run
// during that build (persist, _syncFitRowFn, driveFromDD.onChange) must not
// reference consts declared later in the same scope: a `typeof _x === "function"`
// or `_x && _x()` guard on a TDZ const throws ReferenceError instead of
// returning undefined, because TDZ makes even a read of the identifier throw.
// Late-bound helpers must use the `let _x = null` holder pattern: declared
// early (before persist), assigned to the real function later. This invariant
// would have caught the _syncFitRow TDZ crash, the _updateFramesLabel crash
// via driveFromDD.updateItems, and the latent _syncLiveToggle hazard.

function collectLocalDecls(bundle) {
  const decls = new Map(); // name -> first declaration offset
  const re = /\b(?:const|let|function|var)\s+([A-Za-z_$][\w$]*)\b/g;
  let m;
  while ((m = re.exec(bundle))) {
    if (!decls.has(m[1])) decls.set(m[1], m.index);
  }
  return decls;
}

test("resolveQualityFlags: preset flags stay valid for every combo", () => {
  assert.deepEqual(resolveQualityFlags(false, false, false, false), { sol: false, sage: false, kitchen: false, sla: false });
  assert.deepEqual(resolveQualityFlags(true, false, false, false), { sol: true, sage: false, kitchen: false, sla: false });
  assert.deepEqual(resolveQualityFlags(false, true, false, false), { sol: false, sage: true, kitchen: false, sla: false });
  assert.deepEqual(resolveQualityFlags(false, false, true, false), { sol: false, sage: false, kitchen: true, sla: false });
  assert.deepEqual(resolveQualityFlags(true, false, true, false), { sol: true, sage: false, kitchen: true, sla: false });
});

test("resolveQualityFlags: kitchen and sage can never run together", () => {
  assert.deepEqual(resolveQualityFlags(true, true, true, false), { sol: true, sage: false, kitchen: true, sla: false });
  assert.deepEqual(resolveQualityFlags(false, true, true, false), { sol: false, sage: false, kitchen: true, sla: false });
  assert.deepEqual(resolveQualityFlags(true, true, false, false), { sol: true, sage: true, kitchen: false, sla: false });
});

test("resolveQualityFlags: sla is exclusive with sol and sage, kitchen stays", () => {
  assert.deepEqual(resolveQualityFlags(true, true, false, true), { sol: false, sage: false, kitchen: false, sla: true });
  assert.deepEqual(resolveQualityFlags(true, true, true, true), { sol: false, sage: false, kitchen: true, sla: true });
  assert.deepEqual(resolveQualityFlags(false, true, true, true), { sol: false, sage: false, kitchen: true, sla: true });
  assert.deepEqual(resolveQualityFlags(false, false, true, true), { sol: false, sage: false, kitchen: true, sla: true });
  assert.deepEqual(resolveQualityFlags(false, false, false, true), { sol: false, sage: false, kitchen: false, sla: true });
});

test("matchQualityPreset: preset combos resolve to their keys", () => {
  assert.equal(matchQualityPreset({ sol: true, sage: false, kitchen: false }), "speed");
  assert.equal(matchQualityPreset({ sol: true, sage: false, kitchen: false }, QUALITY_PRESET_FLAGS, ["balanced"]), "balanced");
  assert.equal(matchQualityPreset({ sol: false, sage: true, kitchen: false }), "high");
  assert.equal(matchQualityPreset({ sol: false, sage: false, kitchen: false }), "native");
  assert.equal(matchQualityPreset({ sol: false, sage: false, kitchen: true, sla: true }), "draft");
});

test("matchQualityPreset: kitchen mixes resolve to custom", () => {
  assert.equal(matchQualityPreset({ sol: false, sage: false, kitchen: true }), "custom");
  assert.equal(matchQualityPreset({ sol: true, sage: false, kitchen: true }), "custom");
  assert.equal(matchQualityPreset({ sol: true, sage: true, kitchen: false }), "custom");
  assert.equal(matchQualityPreset({ sol: false, sage: false, kitchen: false, sla: true }), "custom");
});

test("matchQualityPreset: mutual exclusion normalizes before matching", () => {
  assert.equal(matchQualityPreset({ sol: false, sage: true, kitchen: true }), "custom");
  assert.equal(matchQualityPreset({ sol: false, sage: true, kitchen: true }, QUALITY_PRESET_FLAGS, ["high", "native"]), "custom");
  assert.equal(matchQualityPreset({ sol: true, sage: true, kitchen: true, sla: true }), "draft", "sla must drop sol and sage, so kitchen+sla still matches draft");
});

test("matchQualityPreset: nullish flags are treated as off", () => {
  assert.equal(matchQualityPreset(null), "native");
  assert.equal(matchQualityPreset({}), "native");
  assert.equal(matchQualityPreset({ sol: null, sage: undefined, kitchen: 0 }), "native");
  assert.equal(matchQualityPreset({ sol: false, sage: false, kitchen: true, sla: 0 }), "custom");
});

test("matchQualityPreset: every preset is matchable from its own flags", () => {
  for (const key of Object.keys(QUALITY_PRESET_FLAGS)) {
    if (key === "turbo") continue;
    const p = QUALITY_PRESET_FLAGS[key];
    const hit = matchQualityPreset({ sol: p.sol, sage: p.sage, kitchen: p.kitchen, sla: p.sla });
    const q = QUALITY_PRESET_FLAGS[hit];
    assert.ok(hit !== "custom", `${key} must match a preset`);
    assert.equal(q.sol, p.sol, key);
    assert.equal(q.sage, p.sage, key);
    assert.equal(q.kitchen, p.kitchen, key);
    assert.equal(q.sla, p.sla, key);
  }
});
test("bundle wires the SLA chip, availability probe, and SLA Draft chain", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes('_mkOptChip("optSla","SLA"'), "the quality row must expose an SLA chip");
  assert.ok(bundle.includes("_checkSlaAvail"), "the SLA chip must probe availability on load");
  assert.ok(bundle.includes("/h3one/sla_status"), "the SLA availability probe must call the backend route");
  assert.ok(bundle.includes("H3 SLA Attention is not available"), "the SLA chip must explain a missing pack");
  assert.ok(bundle.includes('class_type:"H3SLAAttention"'), "the SLA Draft build must insert the SLA node");
  assert.ok(bundle.includes('class_type:"H3AdaLNLoRAFix"'), "the SLA Draft build must port dense LoRA tensors onto the pruned base");
  assert.ok(bundle.includes('mode:"port"'), "the AdaLN fix must run in port mode");
  assert.ok(bundle.includes('block_size:"64"'), "the SLA node must use 64-wide blocks");
  assert.ok(bundle.includes("min_seq_len:8192"), "the SLA node must keep the packed-length threshold");
  assert.ok(bundle.includes('wf["7"].inputs.model=[sla,0]'), "the guider must take SLA's output directly");
  assert.ok(bundle.includes('wf["9"].inputs.model=[sla,0]'), "the scheduler must take SLA's output directly");
  assert.ok(bundle.includes('S.samplerName="er_sde"'), "picking the draft preset must set the reference sampler default");
  assert.ok(bundle.includes('S.schedulerName="beta"'), "picking the draft preset must set the reference scheduler default");
  assert.ok(!/wf\["9"\]\.inputs\.scheduler="simple"/.test(bundle), "the draft preset must never force the scheduler at build time");
  assert.ok(!/sampler_name="euler"/.test(bundle), "the draft preset must never force the sampler at build time");
  assert.ok(bundle.includes('_QL={balanced:"Balanced"'), "the quality label map must carry the draft label");
});

test("bundle builds Sol through core Block Sparse Attention", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes('class_type:"BlockSparseAttention"'), "the Sol chip must use the core block sparse node");
  assert.ok(bundle.includes('selection:"sol-attn"'), "the block sparse node must run the sol-attn method");
  assert.ok(bundle.includes('"selection.tau":1.3'), "the sol-attn method must wire its tau sub-input");
  assert.ok(bundle.includes("min_tokens:12288"), "the block sparse node must use the core token threshold");
  assert.ok(bundle.includes("extra_tokens:256"), "the block sparse node must use the core extra-token default");
  assert.ok(!bundle.includes("SolAttnPatch"), "the deprecated Triton SolAttn node must be gone");
  assert.ok(bundle.includes('_mkOptChip("optSol","Block Sparse"'), "the quality chip must be labelled Block Sparse");
  const sparseAfterMemory = bundle.match(/if\(useH3Memory\) insH3Memory\(\);\s+if\(useSol\) insSol\(\);/g) || [];
  assert.equal(sparseAfterMemory.length, 1, "the builder must stack block sparse after H3 memory and the dense backend");
  assert.ok(bundle.includes('_kitchenAvail=combo.includes("comfy kitchen attention")'), "the Kitchen probe must read the COMBO options list");
});

test("h3MemoryOptimizationNodeInputs ships the local 0.2.44 defaults", () => {
  assert.deepEqual(h3MemoryOptimizationNodeInputs(), {
    fused_qkv: "auto",
    mlp_memory: "auto",
    chunk_rows: 4096,
    preserve_precision: true,
    precision_mode: "Auto",
    qkv_streaming_mode: "Auto",
    embedding_memory_mode: "Auto",
    kitchen_v_memory_mode: "Standard",
  });
});

test("bundle wires independent H3 Memory Opt after Kitchen and before Block Sparse", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes('_mkOptChip("optH3Memory","H3 Memory Opt"'), "the optimization row must expose the independent chip");
  assert.ok(bundle.includes("/h3one/h3_memory_opt_status"), "the chip must probe the optional pack");
  assert.ok(bundle.includes('class_type:"H3MemoryOptimization"'), "the MODEL chain must insert the local node id");
  assert.ok(!bundle.includes('class_type:"H3SparseAttention"'), "H3 Memory Opt must not inject H3 Sparse Attention");
  assert.ok(bundle.includes("saved.optH3Memory===true"), "new and unsaved workflows must default the chip to off");
  assert.ok(bundle.includes("S.optH3Memory&&_h3MemoryAvail===true"), "a missing pack must never produce an invalid workflow node");
  assert.ok(!bundle.includes('_mkOptChip("optH3Memory","H3 Memory Opt",{excl:'), "H3 memory must not force any attention toggle");
  const kitchenMemoryOrder = bundle.match(/insKitchen\(\);\s+\} else if\(useSage\) insSage\(\);\s+if\(useH3Memory\) insH3Memory\(\);/g) || [];
  assert.equal(kitchenMemoryOrder.length, 1, "the builder must place H3 memory after Kitchen");
});

test("spectrumNodeInputs ships the upstream defaults", () => {
  const n = spectrumNodeInputs();
  assert.equal(n.enabled, true);
  assert.equal(n.blend_weight, 0.5);
  assert.equal(n.degree, 1);
  assert.equal(n.ridge_lambda, 0.1);
  assert.equal(n.window_size, 2.0);
  assert.equal(n.flex_window, 0.75);
  assert.equal(n.warmup_steps, 1);
  assert.equal(n.tail_actual_steps, 1);
  assert.equal(n.max_history, 8);
  assert.equal(n.history_storage, "system_ram");
  assert.equal(n.bootstrap_first_forecast, true);
  assert.equal(n.offline_smoothing_replay, true);
  assert.equal(n.audio_blend_weight, 0.0);
  assert.equal(n.offline_archive_storage, "system_ram");
  assert.equal(n.model_aware_mode, "off");
});

test("spectrumNodeInputs merges overrides without losing defaults", () => {
  const n = spectrumNodeInputs({ blend_weight: 0.75, flex_window: 3.0, model_aware_mode: "full" });
  assert.equal(n.blend_weight, 0.75);
  assert.equal(n.flex_window, 3.0);
  assert.equal(n.model_aware_mode, "full");
  assert.equal(n.degree, 1);
  assert.equal(n.offline_smoothing_replay, true);
});

test("bundle wires the Spectrum chip, availability probe, and node insertion", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes('_mkOptChip("optSpectrum","Spectrum"'), "the quality row must expose a Spectrum chip");
  assert.ok(bundle.includes("_checkSpectrumAvail"), "the Spectrum chip must probe availability on load");
  assert.ok(bundle.includes("/h3one/spectrum_status"), "the Spectrum availability probe must call the backend route");
  assert.ok(bundle.includes("Spectrum is not available"), "the Spectrum chip must explain a missing pack");
  assert.ok(bundle.includes('class_type:"SpectrumApplyMiniMaxH3"'), "the video build must insert the Spectrum node");
  assert.ok(bundle.includes("optSpectrum:S.optSpectrum"), "the Spectrum toggle must persist with the mode state");
  assert.ok(bundle.includes("saved.optSpectrum===true"), "the Spectrum toggle must load from saved state");
  assert.ok(bundle.includes("spectrumNodeInputs"), "the Spectrum node must be built from the shared input helper");
  const gated = bundle.match(/if\(S\.optSpectrum&&_spectrumAvail===true/g) || [];
  assert.equal(gated.length, 1, "the builder must skip Spectrum when its pack is missing");
});

test("optChipState covers on, off and both unavailable states", () => {
  assert.equal(optChipState(true, true), "on");
  assert.equal(optChipState(false, true), "off");
  assert.equal(optChipState(true, null), "on");
  assert.equal(optChipState(false, undefined), "off");
  assert.equal(optChipState(false, false), "missing");
  assert.equal(optChipState(true, false), "missing-on");
});

test("resultMedia drops the source video preview that LoadVideo reports", () => {
  const src = { filename: "dog_beach.mp4", subfolder: "", type: "input" };
  const res = { filename: "h3_mask_00001_.mp4", subfolder: "one-node-minimax-h3", type: "output" };
  const tmp = { filename: "ComfyUI_temp_video_00001_.mp4", subfolder: "", type: "temp" };
  assert.deepEqual(resultMedia([res, src]), [res]);
  assert.deepEqual(resultMedia([src]), []);
  assert.deepEqual(resultMedia([tmp]), [tmp], "temp previews still count");
  assert.deepEqual(resultMedia(null), []);
  assert.deepEqual(resultMedia(undefined), []);
});

test("bundle filters source previews in both output paths", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.match(bundle, /function resultMedia\(list\)\{\s*return Array\.isArray\(list\)\?list\.filter\(it=>it&&it\.type!=="input"\):\[\];/);
  assert.equal((bundle.match(/resultMedia\(out\.videos\|\|out\.gifs\)/g) || []).length, 2);
  assert.equal((bundle.match(/resultMedia\(out\.images\)/g) || []).length, 2);
});

test("specMemClashError blocks only when both chips are on and the core clashes", () => {
  assert.equal(specMemClashError(true, true, false), "", "older cores run both");
  assert.equal(specMemClashError(true, false, true), "");
  assert.equal(specMemClashError(false, true, true), "");
  assert.match(specMemClashError(true, true, true), /H3 Memory Opt and Spectrum can't run together.*Turn one of them off/);
  assert.ok(!/[–—]/.test(specMemClashError(true, true, true) + SPEC_MEM_CLASH_TIP), "no long dashes in user text");
});

test("bundle mirrors the Spectrum and Memory Opt clash text", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes(JSON.stringify(SPEC_MEM_CLASH_TIP)), "chip tooltip text drifted");
  assert.ok(bundle.includes(JSON.stringify(specMemClashError(true, true, true))), "run error text drifted");
  assert.match(bundle, /memory_opt_conflict/);
});

test("sageChipTip names the missing piece", () => {
  assert.match(sageChipTip("package"), /sageattention 2\.x package is missing or too old/);
  assert.match(sageChipTip(""), /sageattention 2\.x package/);
  assert.match(sageChipTip("node"), /ComfyUI-KJNodes is not installed/);
  assert.match(sageChipTip("core"), /comfy-kitchen/);
  for (const r of ["node", "core", "package", ""]) assert.ok(!/[\u2013\u2014]/.test(sageChipTip(r) + sageRunError("high", true, false, r)), "no long dashes in user text");
});

test("sageRunError blocks only when Sage is on and known to be unavailable", () => {
  assert.equal(sageRunError("high", true, true, ""), "");
  assert.equal(sageRunError("high", true, null, ""), "", "unknown status (old nodes.py) must not block");
  assert.equal(sageRunError("high", false, false, "package"), "");
  assert.equal(sageRunError("balanced", false, false, "package"), "");
  assert.equal(sageRunError("draft", false, false, "package"), "", "SLA Draft never needs Sage");
  assert.match(sageRunError("high", true, false, "package"), /^High Quality needs SageAttention.*sageattention 2\.x package/);
  assert.match(sageRunError("custom", true, false, "package"), /^SageAttn is on.*Turn the SageAttn chip off/);
  assert.match(sageRunError("high", true, false, "node"), /install ComfyUI-KJNodes/);
  assert.match(sageRunError("high", true, false, "core"), /comfy-kitchen/);
});

test("High Quality preset with Sage missing is blocked, Balanced is not", () => {
  const hq = resolveQualityFlags(QUALITY_PRESET_FLAGS.high.sol, QUALITY_PRESET_FLAGS.high.sage, QUALITY_PRESET_FLAGS.high.kitchen, QUALITY_PRESET_FLAGS.high.sla);
  const bal = resolveQualityFlags(QUALITY_PRESET_FLAGS.balanced.sol, QUALITY_PRESET_FLAGS.balanced.sage, QUALITY_PRESET_FLAGS.balanced.kitchen, QUALITY_PRESET_FLAGS.balanced.sla);
  assert.notEqual(sageRunError("high", hq.sage, false, "package"), "");
  assert.equal(sageRunError("high", hq.sage, true, ""), "");
  assert.equal(sageRunError("balanced", bal.sage, false, "package"), "");
  assert.equal(matchQualityPreset(hq), "high", "a missing Sage must not change the preset match");
});

function fnSource(src, name) {
  const start = src.search(new RegExp(`(^|\\n)(export )?function ${name}\\(`));
  assert.ok(start >= 0, `${name} must exist`);
  const open = src.indexOf("{", start);
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === "{") depth++;
    if (src[i] === "}" && --depth === 0) return src.slice(src.indexOf("function", start), i + 1).replace(/\s+/g, "");
  }
  throw new Error(`${name} is not closed`);
}

test("bundle mirrors the chip and Sage helpers exactly", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  const helpers = readFileSync(helpersPath, "utf8");
  for (const name of ["optChipState", "sageChipTip", "sageRunError"]) {
    assert.equal(fnSource(bundle, name), fnSource(helpers, name), `${name} drifted from h3_helpers.mjs`);
  }
});

test("bundle groups the accelerator chips and wires the Sage check", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes('_optGroup("Attention",['), "attention chips sit in their own group");
  assert.ok(bundle.includes('_optGroup("Extras",['), "extras sit in their own group");
  assert.ok(!/tx\(chip,\(on\?"/.test(bundle), "chip text must not change with state");
  assert.ok(bundle.includes('chip.setAttribute("aria-pressed",String(on))'), "chips expose their state to assistive tech");
  assert.ok(bundle.includes("if(o.disabled&&o.disabled()&&!S[key]) return;"), "an unavailable chip that is on can still be turned off");
  assert.ok(bundle.includes('fetch("/h3one/sage_status")'), "the Sage chip must probe the backend route");
  assert.ok(bundle.includes("_sageAvail=(d&&d.ok)?!!d.ready:null;"), "a missing route must read as unknown, not unavailable");
  assert.ok(bundle.includes("disabled:()=>_sageAvail===false"), "SageAttn greys out only when known unavailable");
  const gates = bundle.match(/const sageErr=sageRunError\(S\.quality,useSage,_sageAvail,_sageReason\);\s+if\(sageErr\) throw new Error\(sageErr\);/g) || [];
  assert.equal(gates.length, 1, "the builder must stop before submit when Sage is missing");
  assert.ok(bundle.includes('_mkOptChip("optSol","Block Sparse",{excl:["optSla"]})'), "Block Sparse exclusivity is unchanged");
  assert.ok(bundle.includes('excl:["optKitchen","optSla"]'), "SageAttn exclusivity is unchanged");
  assert.ok(bundle.includes('excl:["optSage"]'), "Kitchen exclusivity is unchanged");
  assert.ok(bundle.includes('excl:["optSol","optSage"]'), "SLA exclusivity is unchanged");
});

function guardOffenders(bundle) {
  const decls = collectLocalDecls(bundle);
  const offenders = [];
  const pushOff = (name, offset, reason) => {
    const declAt = decls.get(name);
    if (name.startsWith("_") && declAt !== undefined && declAt > offset) {
      offenders.push(`${name} (guarded at ${offset}, declared at ${declAt}: ${reason})`);
    }
  };
  const typeofRe = /typeof\s+([A-Za-z_$][\w$]*)\s*===/g;
  let m;
  while ((m = typeofRe.exec(bundle))) pushOff(m[1], m.index, "typeof guard");
  const andRe = /\b([A-Za-z_$][\w$]*)\s*&&\s*\1\s*\(/g;
  while ((m = andRe.exec(bundle))) pushOff(m[1], m.index, "&& short-circuit");
  return [...new Set(offenders)];
}

test("no guard may reference a helper declared later as const", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  const offenders = guardOffenders(bundle);
  assert.deepEqual(
    offenders,
    [],
    "typeof/&& guards on later-declared consts throw in the temporal dead zone during _buildUI; use the let _x = null holder pattern instead",
  );
});

test("every late-bound _xFn holder is declared before persist", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  const persistIdx = bundle.indexOf("function persist(){");
  assert.notEqual(persistIdx, -1);
  const holders = bundle.match(/\blet\s+(_\w+Fn)\s*=\s*null\s*;/g) || [];
  assert.ok(holders.length >= 1, "expected at least one late-bound holder");
  for (const h of holders) {
    const decl = `let ${h.replace("let ", "").trim()}`;
    const idx = bundle.indexOf(decl);
    assert.ok(idx !== -1 && idx < persistIdx, `${decl} must be declared before persist()`);
  }
  assert.ok(/_syncFitRowFn/.test(bundle), "_syncFitRowFn holder must exist");
});

test("queuePromptPayload builds the expected /prompt body", () => {
  const wf = { "1": { class_type: "KSampler", inputs: {} } };
  const body = queuePromptPayload(wf, "client-abc");
  assert.deepEqual(body, {
    prompt: wf,
    client_id: "client-abc",
    extra_data: { enable_previews: true },
  });
});

test("queuePromptPayload keeps the workflow reference and never mutates it", () => {
  const wf = { "1": { class_type: "KSampler", inputs: {} } };
  const body = queuePromptPayload(wf, "client-abc");
  assert.equal(body.prompt, wf);
  assert.deepEqual(wf, { "1": { class_type: "KSampler", inputs: {} } });
  assert.notEqual(body, wf);
});

test("queuePromptPayload defaults previews on regardless of client id value", () => {
  const a = queuePromptPayload({}, undefined);
  assert.equal(a.client_id, undefined);
  assert.deepEqual(a.extra_data, { enable_previews: true });
});

test("bundle wires the + Queue button and its queued-job tracking", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes("+ Queue"), "bundle must render the + Queue label");
  assert.ok(bundle.includes("queueBtn"), "bundle must create queueBtn");
  assert.ok(bundle.includes("_queuedJobs"), "bundle must track queued prompt ids by mode");
  assert.ok(bundle.includes("_QUEUE_MODE_SHORT"), "bundle must map modes to short labels for the badge");
  assert.ok(bundle.includes("_activeQueueBtn"), "bundle must expose the queue button for error feedback");
  assert.ok(bundle.includes("_activeQueueBadge"), "bundle must expose the queue counter badge");
  assert.ok(
    bundle.includes("!S.generating&&!_queuedJobs.size"),
    "bundle must route + Queue to Generate when the node is idle, and stack quietly when busy",
  );
  assert.ok(bundle.includes("_h3_showQueued"), "bundle must surface queued outputs into the preview and gallery");
  assert.ok(
    bundle.includes("if(!pid||_batchIds.includes(pid)) _finishRun(pid,false)"),
    "bundle must not let queued jobs advance the Generate run state",
  );
  assert.ok(bundle.includes("_mediaItemFromOutput"), "cached node events must not clear queued media tracking early");
  assert.ok(bundle.includes("_mediaItemFromHistory"), "queued output must have a history fallback");
  assert.ok(bundle.includes("_batchIds.push(data.prompt_id)"), "batch prompt ids must be published as each submission succeeds");
  assert.ok(bundle.includes("JSON.stringify({delete:ids})"), "Stop must remove every active batch prompt");
  assert.ok(bundle.includes("_settledBatchIds"), "batch completion events must be deduplicated by prompt id");
  assert.ok(bundle.includes("queuePromptPayload"), "bundle must build the queue payload");
  assert.ok(bundle.includes('api.fetchApi("/queue"'), "bundle must reconcile the queue counter against GET /queue");
  assert.ok(
    bundle.includes("api.fetchApi(\"/prompt\"") || bundle.includes('api.fetchApi("/prompt"'),
    "bundle must POST queued jobs to /prompt",
  );
  assert.ok(
    bundle.includes("pad.append(navRow,mainRow,genRow,queueRow)"),
    "bundle must mount the queue row below the generate row",
  );
});

test("h3SamCheckpoints: keeps only SAM 3.1 multiplex safetensors", () => {
  assert.deepEqual(
    h3SamCheckpoints([
      "SDXL/model.safetensors",
      "SAM/sam3.1_multiplex_fp16.safetensors",
      "sam3_multiplex_fp16.safetensors",
      "sam3.1_other.safetensors",
      "sam3.1_multiplex_fp16.ckpt",
    ]),
    ["SAM/sam3.1_multiplex_fp16.safetensors"],
  );
  assert.deepEqual(h3SamCheckpoints(null), []);
});

test("bundle wires the Mask mode, brush editor, and runtime preflight", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes('{ key:"mask",        label:"Mask" }'), "Mask must appear in the mode tabs");
  assert.ok(bundle.includes('mask:"mask.json"'), "Mask must load its own workflow template");
  assert.ok(bundle.includes("openVideoMaskEditor"), "Mask must provide a first-frame brush editor");
  assert.ok(bundle.includes("mapMaskPoint"), "the editor must map display coordinates to source pixels");
  assert.ok(bundle.includes("Paint first-frame mask"), "the Mask card must expose the editor action");
  assert.ok(bundle.includes("updateMaskStats"), "the editor must show the painted region size live");
  assert.ok(bundle.includes("Mask: empty"), "the size readout must cover the empty state");
  assert.ok(bundle.includes("zoomInBtn"), "the editor must offer zoom controls");
  assert.ok(bundle.includes("stage.style.zoom"), "the editor must zoom the painting stage");
  assert.ok(bundle.includes("scrollBox"), "the editor must wrap the stage in a scrollable viewport for zoomed panning");
  assert.ok(bundle.includes("Math.exp(-e.deltaY"), "the mouse wheel must zoom the stage");
  assert.ok(bundle.includes("e.button===1"), "the middle mouse button must not paint");
  assert.ok(bundle.includes("scrollBox.scrollLeft=panScrollLeft"), "the middle mouse button must drag-pan the zoomed stage");
  assert.ok(bundle.includes("panning"), "the editor must track the pan state");
  assert.ok(bundle.includes("Circle") && bundle.includes("Square"), "the editor must offer filled circle and square shape tools");
  assert.ok(bundle.includes("paintShape"), "shape tools must stamp filled circle/rectangle regions");
  assert.ok(bundle.includes("undoStack"), "the editor must keep an undo history");
  assert.ok(bundle.includes("redoStack"), "the editor must keep a redo history");
  assert.ok(bundle.includes("undoBtn.onclick=undo") && bundle.includes("redoBtn.onclick=redo"), "the editor must wire Undo and Redo buttons");
  assert.ok(bundle.includes("commitStroke"), "a finished stroke must commit to the undo history");
  assert.ok(bundle.includes("What the numbers mean"), "the mask stats readout must explain what the numbers mean");
  assert.ok(bundle.includes("_checkMaskRuntime"), "Mask must preflight its external node pack");
  assert.ok(bundle.includes("h3SamCheckpoints(_M.checkpoints)"), "Mask must reject non-SAM checkpoints");
  assert.ok(bundle.includes("MVEx_MaskToLatentSpace"), "Mask must require H3-aligned latent masking");
  assert.ok(bundle.includes("MVEx_LatentMaskToMask"), "Mask must paste the grown latent region back, not a tight outline");
  assert.ok(bundle.includes("maskAudioMode"), "Mask must expose the three-way audio mode control");
  assert.ok(
    bundle.includes("Preserve (no lip-sync)"),
    "Mask must offer keep-audio-without-lip-sync for music and non-speaking clips",
  );
  assert.ok(
    bundle.includes('S.maskAudioMode==="preserve") final=maskSpeechSyncPrompt(final)'),
    "the lip-sync directive must be applied to the final wrapped prompt, only in preserve-with-lip-sync mode",
  );
  assert.ok(
    bundle.includes('S.maskAudioMode==="regenerate") final=final.replace(/Keep the source soundtrack'),
    "regenerate must rewrite the soundscape line on the final prompt",
  );
  assert.ok(
    bundle.includes("modeArea.append(i2vArea,refArea,adArea,maskArea,imgArea)"),
    "the Mask card must be mounted in the mode area",
  );
  assert.ok(
    bundle.includes("if(_workflowBuildBusy||_uploadsPending>0) return"),
    "mode changes must not mutate an in-flight workflow build",
  );
  assert.ok(bundle.includes("_captureRunMeta"), "completed outputs must keep their submitted metadata");
  assert.ok(bundle.includes("_activeRunMetaByPrompt.set(data.prompt_id,runMeta)"), "batch metadata must be keyed by prompt id");
  assert.ok(bundle.includes("_effectiveMaskCropPlan"), "Mask must reuse one axis-safe crop plan");
  assert.ok(bundle.includes('wf["24"].inputs["mode.aspect_ratio"]=0'), "Mask must let the crop hug the tracked mask instead of forcing a fixed canvas");
  assert.ok(bundle.includes("maskTrackingPlan(S.maskSeed,maskTarget)"), "the SAM tracking plan must be applied from the tested helper");
  assert.ok(bundle.includes("tracking.seedPaint"), "a painted mask must only seed the tracker when no text target is given");
  assert.ok(bundle.includes("Regenerate the soundtrack to match the replacement action"), "regenerated audio must not request source-audio retention");
  assert.ok(bundle.includes("_renderMaskPreview"), "Mask must preview the painted region visually");
  assert.ok(bundle.includes("masked region"), "the mask preview must label the painted area");
  assert.ok(bundle.includes("Locked to 24 fps"), "Mask mode must explain why the FPS field is locked");
  assert.ok(bundle.includes("@ 24 fps (locked)"), "the frame label must communicate the locked rate");
  assert.ok(bundle.includes("ref_audios.ref_audio_0"), "Mask must feed the preserved source speech to H3");
  assert.ok(bundle.includes("maskSpeechSyncPrompt"), "Mask must ask H3 for lip sync with the preserved speech");
  assert.ok(
    bundle.includes('if(S.maskAudioMode==="regenerate") delete wf["6"].inputs["ref_audios.ref_audio_0"]'),
    "regenerated audio must not copy the source speech reference",
  );
});

test("bundle wires a degraded motion reference into Mask without a frame-0 pin", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes('class_type:"H3MotionRefScale"'), "Mask must build the source crop motion reference");
  assert.ok(bundle.includes('["ref_videos.ref_video_0"]'), "Mask must feed the source crop to H3 as a motion reference");
  assert.ok(bundle.includes('degrade:motionDegrade'), "the motion ref must carry its identity-degrade mode");
  assert.ok(bundle.includes('wf[motionRef].inputs.masks=["24",1]'), "degraded motion refs must mask the tracked subject out of the footage");
  assert.ok(bundle.includes("maskMotionType"), "the motion ref must expose a source/silhouette/chroma choice");
  assert.ok(bundle.includes("Chroma noise"), "the Mask card must offer the chroma-noise motion ref");
  assert.ok(!bundle.includes("S.maskMotionRef"), "the old motion-ref resolution setting must be gone");
  assert.ok(!bundle.includes("frame_count:[\"18\",4]"), "Mask must not pin the replacement identity at a keyframe");
});

test("bundle makes uploads stale-safe and part of the workflow build barrier", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes("const token=++_loadToken"), "media slots must invalidate stale upload responses");
  assert.ok(bundle.includes("_uploadsPending++"), "media uploads must participate in the pending counter");
  assert.ok(bundle.includes("if(token!==_loadToken)"), "stale uploads must not replace newer selections");
  assert.ok(bundle.includes("An upload is still in progress"), "workflow build must fail safely after a stalled upload");
  assert.ok(bundle.includes("_uploadMedia"), "video and audio uploads must use the shared pending barrier");
  assert.ok(bundle.includes("_fileMatches"), "drop and paste must enforce supported extensions");
  assert.ok(bundle.includes("e.pointerId!==activePointer"), "the mask brush must isolate one active pointer");
});

test("bundle wires the SAM3 tracking preview button and route call", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes("Preview tracking"), "the Mask card must expose the tracking preview action");
  assert.ok(bundle.includes("maskPreviewBtn"), "the bundle must create the preview button");
  assert.ok(bundle.includes("_previewTracking"), "the bundle must define the preview handler");
  assert.ok(bundle.includes("_showTrackingPreview"), "the bundle must render the returned overlay video");
  assert.ok(bundle.includes('fetch("/h3one/mask_preview"'), "the preview must POST to the tracking-only route");
  assert.ok(bundle.includes("maskTrackingPlan(S.maskSeed,S.maskTarget)"), "the preview must reuse the same tracking plan as the real run");
  assert.ok(bundle.includes("initial_mask:S.maskSeed||\"\""), "the painted mask must be sent to the preview route");
  assert.ok(bundle.includes("_maskPrevToken++"), "a tracking preview must invalidate any stale painted-mask render");
  assert.ok(bundle.includes("SAM3 tracking preview"), "the preview must label the overlay video");
  assert.ok(bundle.includes("no H3 generation"), "the preview note must make clear that no H3 run happens");
  assert.ok(bundle.includes("d.filename"), "the preview must only render when a preview file came back");
  assert.ok(bundle.includes("_openTrackingLightbox"), "the preview must enlarge into a lightbox instead of opening the paint editor");
  assert.ok(bundle.includes("if(_trackingPreviewUrl) _openTrackingLightbox(); else maskPaintBtn.onclick()"), "the mask preview row must only open paint when no tracking preview is showing");
  assert.ok(bundle.includes("_trackingPreviewUrl=null"), "a painted-mask render must clear the tracking preview state");
  assert.ok(bundle.includes("controller.abort()"), "the preview fetch must time out instead of hanging forever");
  assert.ok(bundle.includes("Timed out waiting for the tracking preview"), "a timeout must surface a clear in-box message");
  assert.ok(bundle.includes("Could not load the tracking preview"), "a broken preview file must surface an in-box error");
  assert.ok(bundle.includes("jumps ahead of queued jobs"), "the preview note must explain that the preview runs ahead of the queue");
  assert.ok(bundle.includes('fetch("/queue")'), "the preview must check the queue so it can explain a waiting generation");
  assert.ok(bundle.includes('title:"Run only the SAM 3 tracking'), "the preview button must carry a usage tooltip");
  assert.ok(bundle.includes("Live tracking"), "the button must say the live overlay is already showing when this node is running a mask job");
  assert.ok(bundle.includes("already shows the SAM 3 tracking overlay live"), "a running mask job must not queue a redundant standalone preview");
  assert.ok(bundle.includes("ComfyUI is busy with another job"), "an external busy queue must be worded as another job, not this generation");
  assert.ok(bundle.includes("Showing the last SAM 3 tracking preview"), "clicking preview again must re-show the last preview instead of dead-ending");
  assert.ok(bundle.includes("_trackingPreviewItem"), "the node must remember the last tracking preview to re-show it");
});

test("bundle shows live SAM3 tracking progress in the preview box", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes("crypto.randomUUID"), "the preview must mint a fresh token per run");
  assert.ok(
    bundle.includes("/h3one/mask_preview_progress?token="),
    "the preview must poll the progress route with its token",
  );
  assert.ok(bundle.includes("about ${eta}s left"), "the preview box must show frames done and seconds left");
  assert.ok(bundle.includes("token,"), "the preview POST must carry the token so progress stays scoped to this run");
  assert.ok(
    bundle.includes("_activeNode._h3_S.generating!==true"),
    "standalone preview progress must not flip the main preview chip to Sampling",
  );
});

test("bundle rides the tracking overlay along with the real mask generation", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes('wf["500"]={class_type:"SAM3_TrackPreview"'), "the real mask workflow must carry the SAM3 overlay node");
  assert.ok(bundle.includes('track_data:["21",0]'), "the in-run overlay must reuse the run's own track_data");
  assert.ok(bundle.includes('d.node==="500"'), "the executed handler must recognize the overlay node");
  assert.ok(bundle.includes("_h3_maskTrackingOverlay"), "the node must expose an overlay sink for the executed event");
  assert.ok(bundle.includes("hit Stop to avoid wasting the run"), "the live overlay note must invite Stop when tracking is wrong");
  assert.ok(bundle.includes("_showTrackingPreview(d,false)"), "the standalone button must render the non-live note");
});

test("bundle follows the painted whole-head region with the SAM3 track for replacement", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes("H3PaintedRegion"), "the mask branch must follow the painted region with the SAM3 track");
  assert.ok(
    bundle.includes('painted:[toMask,0],track:["23",0]'),
    "the region must combine the painted mask with the tracked mask",
  );
  assert.ok(bundle.includes('wf["24"].inputs.masks=[regionMask,0]'), "the subject crop must cover the region so the crop includes hair/hat");
  assert.ok(
    bundle.includes('masks:maskRegionId?[maskRegionId,0]:["23",0]'),
    "the crop report must inspect the region when it exists, else the plain track",
  );
});

test("bundle threads the trim start time through the real mask run", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(
    bundle.includes('wf["34"].inputs.start_time=Math.max(0,Number(S.maskStartTime)||0)'),
    "the real mask build must set the Video Slice start_time from the saved trim",
  );
  assert.ok(
    bundle.includes("start_time:Math.max(0,Number(S.maskStartTime)||0)"),
    "the tracking preview request must send the same trim start so preview matches the run",
  );
});

test("bundle passes the trim start to the mask editor so the paint lands on the trimmed first frame", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(
    bundle.includes("startTime:S.maskStartTime||0"),
    "the paint editor must open at the trim start so the mask aligns to the sliced first frame",
  );
  assert.ok(
    bundle.includes("openVideoMaskEditor({videoName,maskName,startTime,onSave,sam3Ckpt})"),
    "the editor must accept a startTime option and the SAM 3 checkpoint",
  );
  assert.ok(
    bundle.includes('video.currentTime=Math.min((Number(startTime)||0)'),
    "the editor must seek the source to the trim start",
  );
});

test("bundle wires the Smart click-to-segment tool in the mask editor", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes("smartBtn=toolBtn(\"Smart\")"), "the paint editor must expose a Smart tool button");
  assert.ok(bundle.includes("Smart on - left-click adds to the mask"), "turning Smart on must explain the gesture");
  assert.ok(bundle.includes("posPts") && bundle.includes("negPts"), "Smart must accumulate positive and negative click points");
  assert.ok(bundle.includes('fetch("/h3one/smart_mask"'), "a Smart click must POST to the segmentation route");
  assert.ok(bundle.includes("positive:posPts.map"), "the route call must send the accumulated positive points");
  assert.ok(bundle.includes("negative:negPts.map"), "the route call must send the accumulated negative points");
  assert.ok(bundle.includes("e.button===2"), "a right-click must be treated as an exclude point");
  assert.ok(bundle.includes('contextmenu') && bundle.includes('e.preventDefault()'), "the right-click exclude must not open the browser menu");
  assert.ok(bundle.includes("smartBusy"), "Smart must guard against overlapping in-flight segments");
  assert.ok(bundle.includes("applySmartMask"), "the returned mask must be merged into the canvas");
  assert.ok(bundle.includes("maskCtx.drawImage(tmp,0,0)"), "the returned mask must be OR-drawn over the existing paint");
  assert.ok(bundle.includes("stencil.data[i+3]=v"), "the opaque black+white PNG must become a white mask on a transparent background before merging");
  assert.ok(bundle.includes("smartEsc"), "Escape must exit Smart mode");
  assert.ok(bundle.includes("exitSmart()"), "the editor must leave Smart mode when another tool is chosen");
  assert.ok(bundle.includes("ckpt_name:sam3Ckpt"), "Smart must send the configured SAM 3 checkpoint passed into the editor");
  assert.ok(bundle.includes("sam3Ckpt:S.models.sam3"), "the mask editor must receive the configured SAM 3 checkpoint from the Mask card");
  assert.ok(bundle.includes("refine_iterations:2"), "Smart must request decoder refinement for crisp edges");
  assert.ok(bundle.includes("Smart segment failed"), "a failed segment must surface an in-box error");
});

test("bundle guards an impossible Detection level before a mask run", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes("Number(S.maskThreshold)>=0.9"), "the run and preview must refuse a near-100% Detection");
  assert.ok(bundle.includes("maskDetectionHint(S.maskTarget,S.maskThreshold)"), "the refusal must explain the Detection bar");
});

test("bundle translates an empty tracked mask on a real run", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes("maskRunErrorHint"), "a real-run empty-mask failure must be translated to guidance");
  assert.ok(bundle.includes('msg.includes("nothing to crop")'), "the raw crop error must be recognized");
});

test("bundle marks smart clicks visibly and explains the gestures", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes("smartBtn.title="), "the Smart button must explain left and right click on hover");
  assert.ok(bundle.includes("drawSmartPoints"), "smart clicks must draw visible markers");
  assert.ok(bundle.includes("mark(negPts,\"#46a6ff\""), "negative clicks must show as a distinct marker");
  assert.ok(bundle.includes("posPts.length=0;negPts.length=0"), "Clear must also reset the accumulated smart clicks");
});

test("bundle lets the user move the painted region into place", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes("moveBtn=toolBtn(\"Move\")"), "the paint editor must expose a Move tool");
  assert.ok(bundle.includes("moveSnapshot"), "Move must grab the mask before dragging");
  assert.ok(bundle.includes("putImageData(moveSnapshot,dx,dy)"), "dragging must translate the grabbed mask");
  assert.ok(bundle.includes('mode!=="move"||moved'), "a Move with no actual movement must not add an undo step");
});

test("bundle seeds a smart positive from the painted mask on right-click", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes("maskCentroid"), "Smart must find the painted mask's center to refine with");
  assert.ok(bundle.includes("Left-click the character first"), "a right-click with no mask must explain that a positive click is needed");
});

test("lumaToAlpha turns an opaque black+white mask into a white mask with alpha", () => {
  const data = new Uint8ClampedArray([
    255, 255, 255, 255,
    0, 0, 0, 255,
    128, 128, 128, 255,
    0, 255, 0, 128,
  ]);
  lumaToAlpha(data);
  assert.deepEqual(Array.from(data), [
    255, 255, 255, 255,
    255, 255, 255, 0,
    255, 255, 255, 128,
    255, 255, 255, 255,
  ]);
});

test("maskDetectionHint explains an impossible Detection level", () => {
  const msg = maskDetectionHint("person", 1.0);
  assert.ok(msg.includes("person"), "the hint must name the Mask target");
  assert.ok(msg.includes("100%"), "the hint must name the Detection level");
  assert.ok(msg.includes("near-impossible"), "a 100% Detection must be flagged as unusable");
  const normal = maskDetectionHint("person", 0.5);
  assert.ok(normal.includes("person"));
  assert.ok(normal.includes("clearer Mask target"), "a normal threshold points at the target instead");
});

test("maskDetectionHint guides an empty target to paint a mask", () => {
  const msg = maskDetectionHint("", 0.5);
  assert.ok(msg.includes("Mask target"));
  assert.ok(msg.includes("paint a first-frame mask"));
});

test("maskRunErrorHint translates an empty-crop failure and passes others through", () => {
  const state = { maskTarget: "person", maskThreshold: 1.0 };
  const msg = maskRunErrorHint("all masks are empty, nothing to crop", state);
  assert.ok(msg.includes("person"));
  assert.ok(msg.includes("100%"));
  const passthrough = maskRunErrorHint("some unrelated error", state);
  assert.equal(passthrough, "some unrelated error");
  const noState = maskRunErrorHint("all masks are empty, nothing to crop", null);
  assert.equal(noState, "all masks are empty, nothing to crop");
});

test("bundle clears a painted mask when the trim start changes", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(
    bundle.includes("if(hadMask&&trimChanged){S.maskSeed=null;}"),
    "moving the trim after painting must clear the now-misaligned mask",
  );
});

test("bundle exposes the trim controls and active-start chip", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes("Trim start"), "the mask action column must offer a trim button");
  assert.ok(bundle.includes("Start here"), "the trim overlay must offer a Start here action");
  assert.ok(bundle.includes("fmtClock"), "the trim chip must format the active start time");
  assert.ok(bundle.includes("Reset to 0"), "the trim must be resettable");
  assert.ok(
    bundle.includes('justifyContent:"center",textAlign:"center"'),
    "the trim chip must center its label text",
  );
  assert.ok(
    bundle.includes("trimSlotBadge"),
    "the source video slot must carry a trim-start badge so the user sees where the clip begins",
  );
  assert.ok(
    bundle.includes('tx(trimSlotBadge,`Start ${fmtClock(S.maskStartTime)}`)'),
    "the source slot badge must mirror the active trim start",
  );
  assert.ok(
    bundle.includes('maskSrcSlot.style.boxShadow=trimOn&&S.maskVideo'),
    "a trim must draw a lime ring on the source slot so the start point is visible",
  );
  assert.ok(
    bundle.includes('"masked region"+(Number(S.maskStartTime)>0'),
    "the big preview caption must state the trim start so it is unmissable",
  );
  assert.ok(
    bundle.includes("startLbl"),
    "the trim overlay must show a live START marker on the video while scrubbing",
  );
  assert.ok(
    bundle.includes("`START ${fmt(t)}`"),
    "the START marker must update live with the scrub position",
  );
});

test("bundle keeps the tracking preview when a replacement reference image changes", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(
    bundle.includes("if(!opts||opts.refreshPreview!==false) _renderMaskPreview()"),
    "mask re-renders must only refresh the painted preview when asked to, so reference edits cannot wipe a live tracking preview",
  );
  assert.ok(
    bundle.includes("_renderMask({refreshPreview:false})"),
    "reference image operations must pass refreshPreview:false",
  );
  const count = bundle.split("_renderMask({refreshPreview:false})").length - 1;
  assert.ok(count >= 4, "the ref upload, ref slot replace, paste, and shared ref upload paths must all skip the preview refresh");
  assert.ok(
    bundle.includes("maskClearBtn.onclick=()=>{S.maskSeed=null;persist();_renderMask();}"),
    "clearing the painted mask must still refresh the preview",
  );
  assert.ok(
    bundle.includes("S.maskSeed=name;persist();_renderMask();"),
    "saving a new painted mask must still refresh the preview",
  );
});

test("cropFrameIndex: maps playback time to the tracked frame, clamped", () => {
  assert.equal(cropFrameIndex(0, 24, 120), 0);
  assert.equal(cropFrameIndex(0.5, 24, 120), 12);
  assert.equal(cropFrameIndex(1.0, 24, 120), 24);
  assert.equal(cropFrameIndex(5.5, 24, 120), 119);
  assert.equal(cropFrameIndex(999, 24, 10), 9);
  assert.equal(cropFrameIndex(-1, 24, 10), 0);
  assert.equal(cropFrameIndex(0.5, 0, 120), 12);
  assert.equal(cropFrameIndex(0.5, 24, 0), 0);
});

test("cropBoxAt: returns the box tuple or null for malformed input", () => {
  const boxes = [[0, 0, 100, 100], [10, 10, 90, 90]];
  assert.deepEqual(cropBoxAt(boxes, 0), [0, 0, 100, 100]);
  assert.deepEqual(cropBoxAt(boxes, 1.9), [10, 10, 90, 90]);
  assert.deepEqual(cropBoxAt(boxes, 99), [10, 10, 90, 90]);
  assert.equal(cropBoxAt([], 0), null);
  assert.equal(cropBoxAt(null, 0), null);
  assert.equal(cropBoxAt([[0, 0, 100]], 0), null);
  assert.equal(cropBoxAt([["a", "b", "c", "d"]], 0), null);
});

test("cropReportText: a clean report reads OK with the min confidence", () => {
  const r = cropReportText({
    frames: 2, boxes: [[0, 0, 100, 100], [0, 0, 100, 100]],
    min_score: 0.93, confidence_threshold: 0.4, low_confidence: false,
    crop_clip: { frames: 0, max_cut: 0 }, stability: { max_step: 2, jitter: 0.004 }, subject_area: { min: 9400 }, subject_share: 0.35,
  });
  assert.equal(r.verdict, "ok");
  assert.match(r.label, /Crop looks good/);
  assert.match(r.detail, /min confidence 93%/);
  assert.match(r.detail, /steady \(worst jump 2px, ~0% of crop\)/);
  assert.match(r.detail, /min 9400 px subject/);
});

test("cropReportText: a seeded painted-mask track reports no detection score", () => {
  const r = cropReportText({ frames: 1, boxes: [[0, 0, 100, 100]], scores: [1, 1], min_score: 1, low_confidence: false, crop_clip: { frames: 0 }, stability: {} });
  assert.equal(r.verdict, "ok");
  assert.match(r.detail, /seeded track/);
});

test("cropReportText: flags low confidence and a clipping crop", () => {
  const r = cropReportText({
    frames: 4, boxes: [[0, 0, 100, 100], [0, 0, 100, 100], [0, 0, 100, 100], [0, 0, 100, 100]],
    min_score: 0.31, confidence_threshold: 0.4, low_confidence: true,
    crop_clip: { frames: 4, max_cut: 0.22 }, stability: { jitter: 0.1, max_step: 30 },
  });
  assert.equal(r.verdict, "flagged");
  assert.match(r.label, /weak \(31% confidence\)/);
  assert.match(r.label, /cuts off part of the subject/);
  assert.match(r.label, /jumps around \(30px between frames\)/);
  assert.match(r.detail, /low confidence 31%/);
  assert.match(r.detail, /crop cuts the subject/);
  assert.match(r.detail, /crop jumps 30px \(~10% of crop\)/);
});

test("cropReportText: a slightly clipping crop is a mild flag", () => {
  const r = cropReportText({ frames: 1, boxes: [[0, 0, 100, 100]], crop_clip: { frames: 1, max_cut: 0.03 }, stability: {} });
  assert.equal(r.verdict, "flagged");
  assert.match(r.label, /clips the subject slightly/);
});
test("cropReportText: a flagged crop comes with an actionable tip", () => {
  const r = cropReportText({
    frames: 1, boxes: [[0, 0, 100, 100]],
    min_score: 0.31, confidence_threshold: 0.4, low_confidence: true,
    crop_clip: { frames: 0, max_cut: 0 }, stability: {},
  });
  assert.equal(r.verdict, "flagged");
  assert.ok(r.tip, "flagged readouts must suggest a next step");
  assert.match(r.tip, /Detection/);
  assert.match(r.tip, /Preview tracking again/);
});

test("cropReportText: a jittery crop suggests crop padding, not detection", () => {
  const r = cropReportText({ frames: 2, boxes: [[0, 0, 100, 100], [0, 0, 100, 100]], stability: { jitter: 0.12, max_step: 33 }, crop_clip: { frames: 0 } });
  assert.equal(r.verdict, "flagged");
  assert.match(r.tip, /Crop padding/);
});

test("cropReportText: a clipping crop suggests holding the subject", () => {
  const r = cropReportText({ frames: 5, boxes: [[0, 0, 100, 100], [0, 0, 100, 100], [0, 0, 100, 100], [0, 0, 100, 100], [0, 0, 100, 100]], crop_clip: { frames: 5, max_cut: 0.22 }, stability: {} });
  assert.equal(r.verdict, "flagged");
  assert.match(r.tip, /Crop padding/);
  assert.match(r.tip, /whole subject/);
});

test("cropReportText: a report with no boxes is neutral, not a good crop", () => {
  const r = cropReportText({ frames: 0, boxes: [], min_score: 1 });
  assert.equal(r.verdict, "none");
  assert.equal(r.tip, null);
  assert.match(r.label, /No crop was measured/);
  const r2 = cropReportText({ frames: 5 });
  assert.equal(r2.verdict, "none");
});

test("cropReportText: a clean crop has no tip", () => {
  const r = cropReportText({ frames: 1, boxes: [[0, 0, 100, 100]], min_score: 0.93, crop_clip: { frames: 0 }, stability: { max_step: 2 } });
  assert.equal(r.verdict, "ok");
  assert.equal(r.tip, null);
});

test("cropReportText: frame-edge contact is informational, not a flag", () => {
  const r = cropReportText({
    frames: 1, boxes: [[0, 0, 100, 100]],
    min_score: 0.95, low_confidence: false, crop_clip: { frames: 0 },
    stability: { max_step: 1 }, edge_touch: 22, subject_edge: 22,
  });
  assert.equal(r.verdict, "ok");
  assert.equal(r.tip, null);
  assert.match(r.label, /Crop looks good/);
  assert.match(r.detail, /frame edge/);
  assert.match(r.detail, /subject touches/);
});

test("bundle draws the crop box and confidence onto the tracking preview", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes("cropReportText"), "the bundle must mirror the crop readout helper");
  assert.ok(bundle.includes("cropFrameIndex"), "the bundle must mirror the frame mapper");
  assert.ok(bundle.includes("cropBoxAt"), "the bundle must mirror the box lookup");
  assert.ok(bundle.includes("_drawCropOverlay"), "the bundle must draw the crop rectangle over the overlay video");
  assert.ok(bundle.includes("_trackingRafStart"), "the bundle must drive the overlay redraw while playing");
  assert.ok(bundle.includes("_h3_cropCheck"), "the node must hold the latest crop report");
  assert.ok(bundle.includes("_h3_cropCheckChanged"), "the node must accept a late-arriving crop report");
  assert.ok(bundle.includes('wf["501"]={class_type:"H3OneSAM3CropCheck"'), "the real mask workflow must add the crop report node");
  assert.ok(bundle.includes('d.node==="501"'), "the executed handler must route the crop report");
  assert.ok(bundle.includes('crop_scale:Math.max(1,Math.min(4,Number(S.maskCropScale)||1.5))'), "the preview POST must send the crop scale");
  assert.ok(bundle.includes("megapixels:_effectiveMaskCropMP()"), "the preview POST must send the crop megapixel budget");
  assert.ok(bundle.includes("SAM3 tracking + crop box"), "the lightbox must label the crop overlay");
  assert.ok(bundle.includes("Crop flagged:"), "the readout must surface flagged crops");
  assert.ok(bundle.includes("Crop OK:"), "the readout must confirm clean crops");
  assert.ok(bundle.includes("Crop looks good"), "the card note must use the plain green wording");
  assert.ok(bundle.includes("maskCropNote"), "the card must render the verdict in its own colored line");
  assert.ok(bundle.includes('"\\n→ "+rtext.tip'), "the readout must suggest a next step for flagged crops");
  assert.ok(bundle.includes("steady (worst jump"), "the lightbox detail must express jitter relative to the crop size");
  assert.ok(bundle.includes("px subject"), "the lightbox detail must label the subject pixel minimum");
  assert.ok(bundle.includes("canvas.isConnected"), "the redraw loop must stop when the preview is torn down");
});

test("mapMaskPoint: maps display coordinates to source pixels", () => {
  const p = mapMaskPoint(250, 150, { left: 50, top: 50, width: 400, height: 200 }, 1920, 1080);
  assert.deepEqual(p, { x: 960, y: 540 });
});

test("mapMaskPoint: clamps outside coordinates and rejects empty geometry", () => {
  assert.deepEqual(mapMaskPoint(-10, 999, { left: 0, top: 0, width: 100, height: 100 }, 1000, 500), { x: 0, y: 499 });
  assert.equal(mapMaskPoint(1, 1, { left: 0, top: 0, width: 0, height: 10 }, 100, 100), null);
});

test("bundle: compare in Image mode prefers the upscale original over the input source", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(
    bundle.includes("isUpscaleCompare=!!(_upResult&&_upOrig&&_curItem&&_upResult.media_key===mediaKey(_curItem))"),
    "bundle must detect an upscale compare by matching the current item to the upscale result",
  );
  assert.ok(
    bundle.includes("const imageMode=!isUpscaleCompare&&S.mode===\"image\""),
    "the source-vs-generated image compare must yield to an active upscale compare",
  );
  assert.ok(bundle.includes('tx(cmpLbl1,"UPSCALED")') || bundle.includes("UPSCALED ${upD.width}"), "the upscale branch must label the result UPSCALED");
  assert.ok(bundle.includes("ORIGINAL ${orD.width}×${orD.height}"), "the upscale branch must show the pre-upscale resolution on the ORIGINAL label");
  assert.ok(bundle.includes("_galItems.find(x=>mediaKey(x)===mediaKey(it))"), "compare dims must fall back to the gallery scan when the item lacks them");
});

// -- Queued-output history fallback retry -------------------------------------

const firstMedia = (entry) => {
  if (!entry) return null;
  const outputs = Object.values(entry.outputs || {});
  for (const out of outputs) {
    const videos = out.videos || out.gifs || null;
    if (Array.isArray(videos) && videos.length) return videos[videos.length - 1];
    const images = out.images || null;
    if (Array.isArray(images) && images.length) return images[images.length - 1];
  }
  return null;
};

test("settleQueuedOutput: returns media immediately on the first lookup", async () => {
  const item = { filename: "out.mp4" };
  let calls = 0;
  const result = await settleQueuedOutput(
    "p1",
    async () => { calls++; return { outputs: { "15": { videos: [item] } }, status: { status_str: "success" } }; },
    firstMedia,
    { maxAttempts: 4, delayMs: 0, deadlineMs: 100 },
  );
  assert.equal(result.item, item);
  assert.equal(result.failed, false);
  assert.equal(result.expired, false);
  assert.equal(calls, 1, "a visible result must stop the retry after one lookup");
});

test("settleQueuedOutput: retries until history commits the media", async () => {
  const item = { filename: "out.mp4" };
  let calls = 0;
  const result = await settleQueuedOutput(
    "p1",
    async () => { calls++; return calls === 1 ? { status: {} } : { outputs: { "15": { videos: [item] } }, status: { status_str: "success" } }; },
    firstMedia,
    { maxAttempts: 5, delayMs: 0, deadlineMs: 100 },
  );
  assert.equal(result.item, item);
  assert.equal(calls, 2, "an empty first lookup must be retried");
});

test("settleQueuedOutput: confirms failure instead of waiting for media", async () => {
  let calls = 0;
  const result = await settleQueuedOutput(
    "p1",
    async () => { calls++; return { status: { status_str: "error" } }; },
    firstMedia,
    { maxAttempts: 6, delayMs: 0, deadlineMs: 1000 },
  );
  assert.equal(result.item, null);
  assert.equal(result.failed, true);
  assert.equal(result.expired, false);
  assert.equal(calls, 1, "an error status must stop the retry immediately");
});

test("settleQueuedOutput: treats interrupted as a confirmed failure", async () => {
  const result = await settleQueuedOutput(
    "p1",
    async () => ({ status: { status_str: "interrupted" } }),
    firstMedia,
    { maxAttempts: 3, delayMs: 0, deadlineMs: 1000 },
  );
  assert.equal(result.failed, true);
  assert.equal(result.item, null);
});

test("settleQueuedOutput: expires when no media commits before the attempt bound", async () => {
  let calls = 0;
  const result = await settleQueuedOutput(
    "p1",
    async () => { calls++; return { status: { status_str: "success" } }; },
    firstMedia,
    { maxAttempts: 4, delayMs: 0, deadlineMs: 1000 },
  );
  assert.equal(result.item, null);
  assert.equal(result.failed, false);
  assert.equal(result.expired, true);
  assert.equal(calls, 4, "the retry must never exceed maxAttempts");
});

test("settleQueuedOutput: a throwing history fetch is treated as a retryable miss", async () => {
  let calls = 0;
  const result = await settleQueuedOutput(
    "p1",
    async () => { calls++; throw new Error("network"); },
    firstMedia,
    { maxAttempts: 3, delayMs: 0, deadlineMs: 1000 },
  );
  assert.equal(result.expired, true);
  assert.equal(result.failed, false);
  assert.equal(calls, 3);
});

test("settleQueuedOutput: honors the deadline even when attempts remain", async () => {
  const item = { filename: "late.mp4" };
  let calls = 0;
  const result = await settleQueuedOutput(
    "p1",
    async () => { calls++; return calls === 3 ? { outputs: { "1": { videos: [item] } } } : { status: {} }; },
    firstMedia,
    { maxAttempts: 8, delayMs: 0, deadlineMs: 0 },
  );
  assert.equal(result.expired, true, "zero deadline must expire before the third lookup");
  assert.ok(calls < 8, `calls=${calls} must be capped by the deadline`);
});

test("bundle retries the queued-output history fallback with a bounded deadline", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes("const _settleQueuedJob=async(pid,qentry)"), "bundle must define the bounded queued-output settlement");
  assert.ok(bundle.includes("qentry._settling"), "concurrent settlement must be deduplicated per job");
  assert.ok(bundle.includes("DEADLINE_MS") && bundle.includes("MAX_ATTEMPTS"), "the retry must be bounded by attempts and a deadline");
  assert.ok(bundle.includes("Date.now()-start>=DEADLINE_MS"), "the retry must stop once its deadline passes");
  assert.ok(bundle.includes("_settleQueuedJob(pid,qentry)"), "execution_success must delegate to the bounded retry");
  assert.ok(
    !bundle.includes("const item=_mediaItemFromHistory(h&&h[pid]);"),
    "the old single-shot history lookup must be gone from execution_success",
  );
});

// -- Video Compare + Stitch helpers ------------------------------------------

test("clampTimecode: clamps to [0, duration]", () => {
  assert.equal(clampTimecode(0.5, 10), 0.5);
  assert.equal(clampTimecode(-2, 10), 0);
  assert.equal(clampTimecode(20, 10), 10);
  assert.equal(clampTimecode(5, 0), 0);
  assert.equal(clampTimecode(NaN, 10), 0);
  assert.equal(clampTimecode(5, NaN), 0);
});

test("compareGridColumns: auto is ceil(sqrt(n)); fixed overrides and clamps", () => {
  assert.equal(compareGridColumns(2), 2);
  assert.equal(compareGridColumns(3), 2);
  assert.equal(compareGridColumns(4), 2);
  assert.equal(compareGridColumns(1), 1);
  assert.equal(compareGridColumns(4, 4), 4);
  assert.equal(compareGridColumns(3, 1), 1);
  assert.equal(compareGridColumns(3, 9), 3, "fixed columns clamp to the clip count");
  assert.equal(compareGridColumns(0), 1);
});

test("compareGridRows: rows wrap per column count", () => {
  assert.equal(compareGridRows(3, 2), 2);
  assert.equal(compareGridRows(4, 2), 2);
  assert.equal(compareGridRows(4, 4), 1);
  assert.equal(compareGridRows(3, 1), 3);
  assert.equal(compareGridRows(0, 2), 1);
});

test("compareWindow: the shortest clip duration wins", () => {
  assert.equal(compareWindow([{ duration: 5 }, { duration: 3 }, { duration: 10 }]), 3);
  assert.equal(compareWindow([{ duration: 0 }, { duration: 6 }]), 6, "zero-duration clips are ignored");
  assert.equal(compareWindow([]), 0);
  assert.equal(compareWindow([{ duration: NaN }]), 0);
});

test("syncTargets: maps a shared timecode onto each clip's trim window", () => {
  const slots = [{ duration: 10, trimStart: 1 }, { duration: 10, trimStart: 4 }, { duration: 5, trimStart: 0 }];
  assert.deepEqual(syncTargets(0, slots, 5), [1, 4, 0]);
  assert.deepEqual(syncTargets(3, slots, 5), [4, 7, 3]);
  assert.deepEqual(syncTargets(5, slots, 5), [6, 9, 5]);
  assert.deepEqual(syncTargets(9, slots, 5), [6, 9, 5], "a shared time past the window clamps to the window first");
});

test("formatTimecode: m:ss.d label", () => {
  assert.equal(formatTimecode(0), "0:00.0");
  assert.equal(formatTimecode(1.5), "0:01.5");
  assert.equal(formatTimecode(61.2), "1:01.2");
  assert.equal(formatTimecode(-5), "0:00.0");
  assert.equal(formatTimecode(undefined), "0:00.0");
});

test("makeCompareSlots: 2-4 slots with stable ids and empty state", () => {
  const s = makeCompareSlots(3);
  assert.equal(s.length, 3);
  assert.deepEqual(s.map((x) => x.id), ["vc-0", "vc-1", "vc-2"]);
  s.forEach((x) => {
    assert.equal(x.item, null);
    assert.equal(x.duration, 0);
    assert.equal(x.trimStart, 0);
    assert.equal(x.trimEnd, 0);
  });
  assert.equal(makeCompareSlots(1).length, 2, "below the floor clamps to 2");
  assert.equal(makeCompareSlots(9).length, 4, "above the ceiling clamps to 4");
});

test("bundle wires the Video Compare + Stitch page", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes("Compare & Stitch"), "the overlay must be titled Compare & Stitch");
  assert.ok(bundle.includes("vcOverlay"), "the bundle must build the compare overlay");
  assert.ok(bundle.includes("vcTabCompare") && bundle.includes("vcTabStitch"), "the overlay must offer Compare and Stitch tabs");
  assert.ok(bundle.includes("makeCompareSlots(2)"), "the overlay must seed 2 slots");
  assert.ok(bundle.includes("_openLibraryPick"), "slots must open the library picker");
  assert.ok(bundle.includes("/h3one/compare_workflow"), "the export must POST to the compare workflow route");
  assert.ok(bundle.includes('"Export stitch"'), "the Stitch tab must expose the export button");
  assert.ok(bundle.includes("compareGridColumns"), "the compare grid must use the auto-column helper");
  assert.ok(bundle.includes("syncTargets"), "the sync loop must use the timecode helper");
  assert.ok(bundle.includes('actBtn("Compare",()=>openCompare()'), "the outputs strip must mount a Compare button");
  assert.ok(bundle.includes("libCompareBtn"), "the library must mount a Compare button");
  assert.ok(bundle.includes('vcOverlay.style.display!=="none"'), "Space must not generate while the compare overlay is open");
  assert.ok(
    bundle.includes("vcOverlay.append(vcHdr,vcSlotBar,vcCompareBody,vcStitchBody)"),
    "the overlay must mount its header, slot bar and both tab bodies",
  );
});

test("bundle stages picked outputs through the compare route before queueing", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(
    bundle.includes("trim_start:Number(s.trimStart)||0"),
    "the export payload must send each slot's trim start",
  );
  assert.ok(
    bundle.includes("frame_match:S.compareFrameMatch||\"trim_to_shortest\""),
    "the export payload must carry the frame-match mode",
  );
  assert.ok(
    bundle.includes("filename_prefix:\"one-node-minimax-h3/compare/h3_compare\""),
    "the export must save into the compare output folder",
  );
  assert.ok(bundle.includes("_batchIds=[data.prompt_id]"), "the export must queue through the node's normal prompt path");
  assert.ok(bundle.includes("_armFinishWatch()"), "the export must arm the finish watch for progress and gallery refresh");
  assert.ok(bundle.includes("tx(genBtnLbl,\"Stitching...\")"), "the export must label the in-flight job Stitching");
});

test("compare overlay helpers are declared before their build-time use", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  const vcStart = bundle.indexOf("const vcOverlay=mk");
  const vcEnd = bundle.indexOf("const _openLibraryPick=");
  assert.ok(vcStart !== -1 && vcEnd !== -1 && vcStart < vcEnd, "the compare overlay block must exist");
  const vcBlock = bundle.slice(vcStart, vcEnd);
  const colsDecl = vcBlock.indexOf("const _vcColsLabel=");
  const colsUse = vcBlock.indexOf("vcColsDD=DD(");
  assert.ok(colsDecl !== -1 && colsUse !== -1 && colsDecl < colsUse, "vcColsDD must not call _vcColsLabel before it is declared");
  const matchDecl = vcBlock.indexOf("const _vcMatchLabel=");
  const matchUse = vcBlock.indexOf("vcMatchDD=DD(");
  assert.ok(matchDecl !== -1 && matchUse !== -1 && matchDecl < matchUse, "vcMatchDD must not call _vcMatchLabel before it is declared");
});

test("compare page auto-opens the library picker when all slots are empty", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(
    bundle.includes("if(!_vcSlots.some(s=>s.item)) _vcPickSlot(_vcSlots[0])"),
    "opening compare with no clips must open the library picker immediately",
  );
  assert.ok(bundle.includes("const _vcPickSlot=(slot)=>"), "slot picking must be a shared helper");
});

test("compare grid rows fill the overlay so the players render big", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(
    bundle.includes("vcGrid.style.gridTemplateRows=`repeat(${rows},minmax(0,1fr))`"),
    "grid rows must be sized to share the overlay height, or a <video> with no loaded height collapses to 0px and only the audio plays",
  );
  assert.ok(
    bundle.includes("vcGrid.style.alignContent=\"stretch\""),
    "grid items must stretch to fill their row",
  );
});

test("compare sync never freezes a follower ahead of its buffered data", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(
    bundle.includes("if(Math.abs(cur-ti)<=0.15) return;"),
    "the sync loop must tolerate small drift instead of seeking every frame",
  );
  assert.ok(
    bundle.includes("if(r.el.paused){"),
    "the sync loop must retry play on a paused follower so both clips actually play",
  );
  assert.ok(
    bundle.includes("if(bufEnd<=0||ti<=bufEnd+0.25)"),
    "a follower must only be seeked once its buffered range covers the target, otherwise it freezes on a frame while it loads",
  );
});

test("compare has auto-replay and restarts from the start after the clip ends", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes("S.compareReplay"), "replay state must be persisted");
  assert.ok(bundle.includes("Replay on"), "the compare controls must expose a replay toggle");
  assert.ok(
    bundle.includes("if(_vcReplayOn()){"),
    "the sync loop must loop back to the start when replay is on",
  );
  assert.ok(
    bundle.includes("if(window>0&&_vcSharedTime>=window){"),
    "clicking play after the clip ended must restart from the start instead of staying at the end",
  );
});

test("stitch export stays in the overlay and shows progress and the result there", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes("_vcExporting"), "the overlay must track an in-flight export");
  assert.ok(bundle.includes("_vcExportSetStage"), "the shared progress bar must mirror into the overlay");
  assert.ok(bundle.includes("_vcShowExportResult"), "a finished export must render the result video in the overlay");
  assert.ok(
    bundle.includes("if(_vcExporting&&_vcShowExportResult) _vcShowExportResult(item)"),
    "showOutput must route the finished file into the overlay when a compare export is running",
  );
  assert.ok(
    bundle.includes("vcExportStatus.style.display=\"flex\";tx(vcExportStatusLbl,\"Preparing...\")"),
    "starting an export must show an in-overlay status bar",
  );
  const exportStart = bundle.indexOf("const _vcExportStitch=async()=>{");
  const exportEnd = bundle.indexOf("const _vcExportSetStage=");
  const exportBody = bundle.slice(exportStart, exportEnd);
  assert.ok(
    !exportBody.includes("closeOverlayFade(vcOverlay)"),
    "the export must keep the Compare & Stitch page open and show the result there, not close it",
  );
  assert.ok(
    exportBody.includes("VHS_KeepIntermediate:false"),
    "the export must ask VHS to drop the video-only intermediate so each run writes one file, not three",
  );
  assert.ok(
    exportBody.includes("VHS_MetadataImage:false"),
    "the export must ask VHS to skip the metadata poster PNG so the Library does not show a stray image per export",
  );
  assert.ok(
    exportBody.includes("_vcExportSay(\"Failed: \"+fmtErr(e),true)"),
    "an export failure must be visible in the stitch page instead of hiding behind the overlay",
  );
  assert.ok(
    exportBody.includes("_vcExportSay(\"Pick at least 2 outputs to stitch.\",true)"),
    "the stitch guards must report into the page, not silently no-op",
  );
});

test("stitch tab renders organized layout and frame-match examples", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes("_vcRenderStitchPreview"), "the stitch tab must render a small example");
  assert.ok(bundle.includes("Layout"), "the layout option must show a mini grid diagram");
  assert.ok(bundle.includes("Frame match"), "the frame-match option must show a mini length diagram");
  assert.ok(bundle.includes("Every clip is cut to the shortest clip's length"), "the example must explain trim-to-shortest");
  assert.ok(bundle.includes("Shorter clips are padded with the chosen filler"), "the example must explain pad-to-longest");
  assert.ok(bundle.includes("Each clip uses its own start/end trim"), "the example must explain per-clip trim");
  assert.ok(bundle.includes("_vcRenderStitchPreview();"), "the preview must refresh when the options change");
});

test("compare library picker filters to videos and offers favorites-only", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes("_libPickVideosOnly"), "pick mode must track the videos-only flag");
  assert.ok(
    bundle.includes("const pickingVideos=!!_libPickCallback&&_libPickVideosOnly"),
    "pick mode must filter images out of the grid so an image can never enter a video slot",
  );
  assert.ok(bundle.includes("libPickFav"), "the pick bar must offer a Favorites only toggle");
  assert.ok(bundle.includes("await _renderLibrary()"), "the picker must populate before the overlay opens");
});

test("library grid declares isImg before its use in the card url", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  const renderStart = bundle.indexOf("const _renderLibrary=async()=>{");
  const renderEnd = bundle.indexOf("const _libOpen=async(item)=>{");
  const body = bundle.slice(renderStart, renderEnd);
  const isImgDecl = body.indexOf("const isImg=item.kind===\"image\"");
  const urlUse = body.indexOf("const url=api.apiURL(isImg?");
  assert.ok(isImgDecl !== -1 && urlUse !== -1 && isImgDecl < urlUse,
    "the library card must declare isImg before building the url, or the first card throws in the temporal dead zone and the grid renders blank");
});

test("outputs strip uses compact icon-only actions on one line", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes('actBtn("",()=>_favCurrent()'), "Favorite must be icon-only");
  assert.ok(bundle.includes('actBtn("",()=>_delCurrent()'), "Delete must be icon-only");
  assert.ok(bundle.includes("iconOnly:true"), "actBtn must support icon-only buttons");
  assert.ok(bundle.includes(".h3-actbtn.ico{padding:0 7px;}"), "icon-only buttons must be compact");
  assert.ok(!bundle.includes('margin-left:5px;">Refresh</span>'), "the refresh button must drop its text label");
  assert.ok(bundle.includes('galleryRefresh.title="Refresh outputs"'), "the refresh icon must carry a tooltip");
});

test("node has a Fit button that refits the node to its content", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes("const fitBtn="), "a Fit button must exist");
  assert.ok(bundle.includes("Fit node to content"), "the Fit button must carry a tooltip");
  assert.ok(bundle.includes("()=>_fitToContent()"), "the Fit button must trigger fit to content");
  assert.ok(bundle.includes('content:"Reset node size"'), "the context menu must keep a reset entry");
  assert.ok(bundle.includes("window.innerHeight"), "fit must cap the node to the screen height");
  assert.ok(bundle.includes("Math.min(full,cap)"), "fit must never make the node taller than the screen");
});

test("input video slots show a live elapsed timer while hovering", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes("durBadge"), "video slots must have a duration badge");
  assert.ok(bundle.includes('addEventListener("timeupdate"'), "the badge must update while the preview plays");
  assert.ok(bundle.includes("b._set="), "the badge must expose a setter for elapsed/total");
  assert.ok(bundle.includes("_set(0,durBadge._total"), "the badge must reset to the total when hover ends");
});

test("node layout is fluid so resizing shrinks the preview instead of clipping it", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes('width:"100%",height:"100%"})'), "pad must fill the node height");
  assert.ok(bundle.includes('flex:"1",minHeight:"0"'), "mainRow must flex to fill");
  assert.ok(bundle.includes('overflowY:"auto",minHeight:"0"'), "the left panel must scroll internally when shrunk");
  assert.ok(bundle.includes('minHeight:"90px"'), "the preview must be allowed to shrink with the node");
  assert.ok(bundle.includes('flexShrink:"0"'), "nav/gen/queue rows must stay visible when shrinking");
});

// -- Prompt socket adoption ---------------------------------------------------

test("promptTextFromOutput: text arrays join and trim", () => {
  assert.equal(promptTextFromOutput({ text: ["hello ", "world"] }), "hello world");
  assert.equal(promptTextFromOutput({ text: ["   "] }), null);
  assert.equal(promptTextFromOutput({ text: [] }), null);
});

test("promptTextFromOutput: string field is used when text is missing", () => {
  assert.equal(promptTextFromOutput({ string: "driven prompt" }), "driven prompt");
  assert.equal(promptTextFromOutput({ string: "  " }), null);
});

test("promptTextFromOutput: output without text returns null", () => {
  assert.equal(promptTextFromOutput(null), null);
  assert.equal(promptTextFromOutput({}), null);
  assert.equal(promptTextFromOutput({ images: [{ filename: "a.png" }] }), null);
  assert.equal(promptTextFromOutput({ text: 42 }), null);
});

test("promptLinkAncestors: collects the direct origin and everything upstream", () => {
  const links = [
    { id: 1, origin_id: 1, target_id: 2 },
    { id: 2, origin_id: 2, target_id: 3 },
  ];
  const ids = promptLinkAncestors(links, 2);
  assert.ok(ids.has("2"), "the direct origin must be an ancestor");
  assert.ok(ids.has("1"), "the origin's own upstream must be an ancestor");
  assert.equal(ids.size, 2);
});

test("promptLinkAncestors: handles pass-through chains and ignores siblings", () => {
  const links = [
    { id: 1, origin_id: 1, target_id: 2 },
    { id: 2, origin_id: 2, target_id: 3 },
    { id: 9, origin_id: 9, target_id: 10 },
  ];
  const ids = promptLinkAncestors(links, 2);
  assert.ok(ids.has("1") && ids.has("2"));
  assert.ok(!ids.has("9") && !ids.has("10"), "nodes outside the socket's upstream must never qualify");
});

test("promptLinkAncestors: a plain return node between source and socket still qualifies", () => {
  const links = [
    { id: 7, origin_id: 7, target_id: 8 },
    { id: 8, origin_id: 8, target_id: 4 },
    { id: 4, origin_id: 4, target_id: 5 },
  ];
  assert.ok(promptLinkAncestors(links, 4).has("7"), "the source two hops back must qualify");
  assert.ok(promptLinkAncestors(links, 4).has("8"));
});

test("promptLinkAncestors: missing or null links yield an empty set", () => {
  assert.equal(promptLinkAncestors(null, 1).size, 0);
  assert.equal(promptLinkAncestors(undefined, 1).size, 0);
  assert.equal(promptLinkAncestors([], 1).size, 0);
  assert.equal(promptLinkAncestors([{ id: 1, origin_id: 1, target_id: 2 }], null).size, 0);
  assert.equal(promptLinkAncestors([{ id: 1, origin_id: 1, target_id: 2 }], 99).size, 0);
});

test("bundle wires the prompt socket adoption listener", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes("__promptLinkHooked"), "the listener must register once per node instance");
  assert.ok(bundle.includes("i&&i.name===\"prompt\""), "the listener must gate on the prompt socket being wired");
  assert.ok(bundle.includes("promptLinkAncestors(links,inp.link)"), "the listener must only adopt text from upstream nodes");
  assert.ok(bundle.includes("promptTextFromOutput(d.output)"), "the listener must extract text from the executed output");
  assert.ok(bundle.includes("_setPrompt(t)"), "adopted text must route through _setPrompt so S.prompt stays in sync");
});

// -- Per-mode sampler / scheduler --------------------------------------------

test("modeSamplerScheduler: untouched modes get the H3-native defaults", () => {
  assert.deepEqual(modeSamplerScheduler("t2v", undefined), ["res_multistep", "simple"]);
  assert.deepEqual(modeSamplerScheduler("image", {}), ["res_multistep", "simple"]);
  assert.deepEqual(modeSamplerScheduler("mask", null), ["res_multistep", "simple"]);
});

test("modeSamplerScheduler: a stored choice wins over the default", () => {
  assert.deepEqual(modeSamplerScheduler("t2v", { samplerName: "dpmpp_2m", schedulerName: "karras" }), ["dpmpp_2m", "karras"]);
  assert.deepEqual(modeSamplerScheduler("image", { samplerName: "euler" }), ["euler", "simple"]);
  assert.deepEqual(modeSamplerScheduler("t2v", { schedulerName: "beta" }), ["res_multistep", "beta"]);
});

test("bundle isolates sampler and scheduler per mode", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes("samplerName:S.samplerName,schedulerName:S.schedulerName"), "persist must snapshot the current mode's sampler and scheduler");
  assert.ok(bundle.includes("samplerName:S.samplerName,schedulerName:S.schedulerName,"), "the mode-switch save must capture sampler and scheduler");
  assert.ok(bundle.includes("modeSamplerScheduler(S.mode,ms)"), "the mode switch must restore the target mode's own sampler and scheduler");
  assert.ok(bundle.includes("samplerDD.set(S.samplerName)"), "the restored sampler must refresh the visible dropdown");
  assert.ok(bundle.includes("schedDD.set(S.schedulerName)"), "the restored scheduler must refresh the visible dropdown");
  assert.ok(bundle.includes('const def=["res_multistep","simple"]'), "untouched modes must default to the H3-native pipeline");
});

// -- LoRA picker helpers -----------------------------------------------------

test("loraLabelParts splits a nested label into name and folder", () => {
  const win = loraLabelParts("MiniMax H3\\Speed Loras\\Kijai\\minimax_h3_ref2v_turbo_4step_v0.1_comfyui_bf16.safetensors");
  assert.equal(win.name, "minimax_h3_ref2v_turbo_4step_v0.1_comfyui_bf16.safetensors");
  assert.equal(win.stem, "minimax_h3_ref2v_turbo_4step_v0.1_comfyui_bf16");
  assert.equal(win.dir, "MiniMax H3/Speed Loras/Kijai");
  const fwd = loraLabelParts("Wan/SpeedBoost/style.ckpt");
  assert.equal(fwd.dir, "Wan/SpeedBoost");
  assert.equal(fwd.stem, "style");
  const bare = loraLabelParts("solo.safetensors");
  assert.equal(bare.dir, "");
  assert.equal(bare.stem, "solo");
});

test("loraNorm normalizes slashes and case for sidecar matching", () => {
  assert.equal(loraNorm("MiniMax H3\\A\\B.safetensors"), "minimax h3/a/b.safetensors");
  assert.equal(loraNorm(null), "");
});

test("loraMatchScore needs every token and ranks filename hits first", () => {
  const tokens = loraQueryTokens("ref2v 4step");
  const fileHit = loraMatchScore("MiniMax H3\\Speed\\minimax_h3_ref2v_turbo_4step_v0.1.safetensors", tokens);
  const dirHit = loraMatchScore("MiniMax H3\\ref2v 4step\\whatever.safetensors", tokens);
  assert.ok(fileHit > dirHit, "filename matches must outrank folder matches");
  assert.equal(loraMatchScore("Wan\\noise.safetensors", tokens), -1, "a missing token rejects the item");
  assert.equal(loraMatchScore("anything", []), 0, "no tokens means no filtering");
});

test("loraFilterRank is order independent and pins favorites then recents", () => {
  const items = [
    "MiniMax H3\\tests\\alpha.safetensors",
    "MiniMax H3\\Speed Loras\\minimax_h3_ref2v_turbo_4step.safetensors",
    "Wan\\ref2v\\4step_wan.safetensors",
  ];
  const ranked = loraFilterRank(items, "4step ref2v", {});
  assert.equal(ranked.length, 2, "only matching items survive (order-independent tokens)");
  assert.equal(ranked[0], "MiniMax H3\\Speed Loras\\minimax_h3_ref2v_turbo_4step.safetensors");
  const fav = loraFilterRank(items, "", { favorites: ["Wan\\ref2v\\4step_wan.safetensors"] });
  assert.equal(fav[0], "Wan\\ref2v\\4step_wan.safetensors", "favorites pin to the top");
  const rec = loraFilterRank(items, "", { recents: ["MiniMax H3\\tests\\alpha.safetensors"] });
  assert.equal(rec[0], "MiniMax H3\\tests\\alpha.safetensors", "recents come before the rest");
});

test("loraLooksH3 detects H3/Minimax paths only", () => {
  assert.equal(loraLooksH3("MiniMax H3\\style.safetensors"), true);
  assert.equal(loraLooksH3("minimax_h3_turbo_4step.safetensors"), true);
  assert.equal(loraLooksH3("MiniMax-H3-Ref2VA-Acc-8Step.safetensors"), true);
  assert.equal(loraLooksH3("Wan\\SpeedBoost\\lightx2v.safetensors"), false);
  assert.equal(loraLooksH3("h3one.safetensors"), false);
});

test("loraFolders lists child folders with counts at any depth", () => {
  const items = [
    "MiniMax H3\\Speed Loras\\a.safetensors",
    "MiniMax H3\\Speed Loras\\Kijai\\b.safetensors",
    "MiniMax H3\\other\\c.safetensors",
    "MiniMax H3\\direct.safetensors",
    "Wan\\d.safetensors",
  ];
  const names = (arr) => arr.map((f) => f.name + "=" + f.count).sort();
  assert.deepEqual(names(loraFolders(items, "")), ["MiniMax H3=4", "Wan=1"].sort());
  assert.deepEqual(names(loraFolders(items, "MiniMax H3")), ["other=1", "Speed Loras=2"].sort());
  assert.deepEqual(names(loraFolders(items, "MiniMax H3/Speed Loras")), ["Kijai=1"]);
  assert.deepEqual(loraFolders(items, "MiniMax H3/Speed Loras/Kijai"), []);
  assert.deepEqual(loraFolders(items, "Wan"), []);
});

test("loraInDir matches a folder and its subfolders only", () => {
  assert.equal(loraInDir("Wan\\sub\\a.safetensors", "Wan"), true);
  assert.equal(loraInDir("Wan\\a.safetensors", "Wan/Sub"), false);
  assert.equal(loraInDir("Wan2\\a.safetensors", "Wan"), false, "folder boundary must be respected");
  assert.equal(loraInDir("Wan\\sub\\a.safetensors", "wan/SUB"), true);
  assert.equal(loraInDir("root.safetensors", ""), true);
});

test("loraScopes keeps base chips and hides a redundant H3 chip", () => {
  const items = [
    "MiniMax H3\\a.safetensors",
    "MiniMax H3\\b.safetensors",
    "Wan\\c.safetensors",
  ];
  const scopes = loraScopes(items, { favorites: ["Wan\\c.safetensors"], recents: ["MiniMax H3\\a.safetensors"] });
  const byId = Object.fromEntries(scopes.map((s) => [s.id, s.count]));
  assert.equal(byId.all, 3);
  assert.equal(byId.fav, 1);
  assert.equal(byId.recent, 1);
  assert.equal(scopes.find((s) => s.id === "h3"), undefined, "the MiniMax H3 folder already holds exactly the H3 set");
  const mixed = loraScopes(["MiniMax H3\\a.safetensors", "h3_turbo.safetensors", "Wan\\c.safetensors"], {});
  assert.equal(mixed.find((s) => s.id === "h3").count, 2, "an H3 file outside the folder keeps the chip");
  const noDirs = loraScopes(["minimax_h3_a.safetensors", "wan_b.safetensors"], {});
  assert.equal(noDirs.find((s) => s.id === "h3").count, 1);
});

test("loraScopeMatch filters by h3, folder, favorite and recent", () => {
  const opts = { favorites: ["Wan\\c.safetensors"], recents: ["MiniMax H3\\a.safetensors"] };
  assert.equal(loraScopeMatch("Wan\\c.safetensors", "all", opts), true);
  assert.equal(loraScopeMatch("Wan\\c.safetensors", "h3", opts), false);
  assert.equal(loraScopeMatch("MiniMax H3\\a.safetensors", "h3", opts), true);
  assert.equal(loraScopeMatch("Wan\\c.safetensors", "dir:Wan", opts), true);
  assert.equal(loraScopeMatch("Wan\\sub\\c.safetensors", "dir:Wan", opts), true);
  assert.equal(loraScopeMatch("MiniMax H3\\a.safetensors", "dir:Wan", opts), false);
  assert.equal(loraScopeMatch("Wan\\sub\\c.safetensors", "dir:Wan/Sub", opts), true);
  assert.equal(loraScopeMatch("Wan\\c.safetensors", "dir:Wan/Sub", opts), false);
  assert.equal(loraScopeMatch("Wan2\\c.safetensors", "dir:Wan", opts), false);
  assert.equal(loraScopeMatch("Wan\\c.safetensors", "fav", opts), true);
  assert.equal(loraScopeMatch("MiniMax H3\\a.safetensors", "recent", opts), true);
  assert.equal(loraScopeMatch("MiniMax H3\\b.safetensors", "recent", opts), false);
});

test("lora stack helpers save, list and load named sets", () => {
  const loras = [
    { name: "MiniMax H3\\Speed Loras\\turbo.safetensors", strength: 0.8 },
    { name: "Wan\\style.safetensors", strength: 1.2 },
    { name: "", strength: 1 },
  ];
  const stacks = loraStackSave({}, "My speed", loras);
  assert.deepEqual(loraStackNames(stacks), ["My speed"]);
  const loaded = loraStackLoad(stacks, "My speed");
  assert.equal(loaded.length, 2, "empty rows are dropped");
  assert.equal(loaded[0].name, "MiniMax H3\\Speed Loras\\turbo.safetensors");
  assert.equal(loaded[0].strength, 0.8);
  assert.equal(loraStackLoad(stacks, "missing"), null);
  assert.equal(Object.keys(loraStackSave(stacks, "", loras)).length, 1, "a blank name is rejected");
  assert.equal(Object.keys(loraStackSave(stacks, "empty", [])).length, 1, "an empty set is rejected");
});

test("loraStackSafeName trims, caps and rejects prototype keys", () => {
  assert.equal(loraStackSafeName("  Space  "), "Space");
  assert.equal(loraStackSafeName(""), null);
  assert.equal(loraStackSafeName("   "), null);
  assert.equal(loraStackSafeName("__proto__"), null);
  assert.equal(loraStackSafeName("x".repeat(80)).length, 60);
  const evil = loraStackSave({}, "__proto__", [{ name: "a.safetensors", strength: 1 }]);
  assert.equal(Object.keys(evil).length, 0, "the prototype key must never become a stack");
  assert.equal({}.polluted, undefined);
});

test("loraStackFindName matches an existing stack case insensitively", () => {
  const stacks = loraStackSave({}, "My Speed", [{ name: "a.safetensors", strength: 1 }]);
  assert.equal(loraStackFindName(stacks, "my speed"), "My Speed");
  assert.equal(loraStackFindName(stacks, " MY SPEED "), "My Speed");
  assert.equal(loraStackFindName(stacks, "other"), null);
  assert.equal(loraStackFindName(null, "x"), null);
});

test("loraStackRowsWithMissing drops absent LoRAs and keeps rows when the list is unknown", () => {
  const rows = [
    { name: "MiniMax H3\\a.safetensors", strength: 0.8 },
    { name: "Wan\\gone.safetensors", strength: 1 },
  ];
  const installed = ["minimax h3/a.safetensors", "MiniMax H3\\b.safetensors"];
  const check = loraStackRowsWithMissing(rows, installed);
  assert.deepEqual(check.rows.map((r) => r.name), ["MiniMax H3\\a.safetensors"]);
  assert.deepEqual(check.missing, ["Wan\\gone.safetensors"]);
  assert.equal(loraStackRowsWithMissing(rows, []).missing.length, 0, "an unknown model list must not hide rows");
  assert.equal(loraStackRowsWithMissing(rows, ["MiniMax H3\\b.safetensors"]).rows.length, 0);
});

test("loraStackSame compares normalized names and strengths in order", () => {
  const a = [
    { name: "A\\x.safetensors", strength: 1 },
    { name: "B\\y.safetensors", strength: 0.5 },
  ];
  assert.equal(loraStackSame(a, [{ name: "a/x.safetensors", strength: 1 }, { name: "B\\y.safetensors", strength: 0.5 }]), true);
  assert.equal(loraStackSame(a, [{ name: "A\\x.safetensors", strength: 0.9 }, { name: "B\\y.safetensors", strength: 0.5 }]), false);
  assert.equal(loraStackSame(a, [{ name: "B\\y.safetensors", strength: 0.5 }, { name: "A\\x.safetensors", strength: 1 }]), false, "row order matters");
  assert.equal(loraStackSame([], []), true);
});

test("lora picker module exists and the bundle wires it", async () => {
  const files = readdirSync(webDir);
  assert.ok(files.includes("h3_lora_picker.js"), "expected the picker module next to the bundle");
  const mod = await import(pathToFileURL(loraPickerPath).href);
  assert.equal(typeof mod.createLoraPicker, "function", "the module must export createLoraPicker");
  assert.equal(typeof mod.showLoraInfo, "function", "the module must export showLoraInfo");
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes('from "./h3_lora_picker.js"'), "the bundle must import the picker module");
  assert.ok(bundle.includes("createLoraPicker({"), "the LoRA rows must use the picker");
  assert.ok(bundle.includes("showLoraInfo({"), "the row info badge must open the note modal");
  assert.ok(bundle.includes("/h3one/lora_info"), "the note text must come from the backend route");
  assert.ok(bundle.includes("loraFav:S.loraFav,loraRecent:S.loraRecent,loraStacks:S.loraStacks"), "favorites, recents and stacks must persist");
  assert.ok(bundle.includes("function loraFilterRank("), "the bundle must mirror loraFilterRank");
  assert.ok(bundle.includes("function loraScopeMatch("), "the bundle must mirror loraScopeMatch");
  assert.ok(bundle.includes("function loraInDir("), "the bundle must mirror loraInDir");
  assert.ok(bundle.includes("loraFolders,loraInDir}"), "the picker must receive the folder helpers");
  const pickerSrc = readFileSync(loraPickerPath, "utf8");
  assert.ok(pickerSrc.includes("loraFolders(items"), "the picker must build folder chips");
  assert.ok(pickerSrc.includes("\\u2039 Up"), "folder drill-down needs an up chip");
  assert.ok(pickerSrc.includes("function _copyText"), "copy needs a fallback for blocked clipboard access");
  assert.ok(pickerSrc.includes("Copy failed"), "a failed copy must say so");
  assert.ok(pickerSrc.includes('tx(copyBtn, "Copy")'), "the note modal must offer Copy");
  assert.ok(bundle.includes("function loraLabelParts("), "the bundle must mirror loraLabelParts");
  assert.ok(bundle.includes("function loraStackSave("), "the bundle must mirror loraStackSave");
  assert.ok(bundle.includes("function _hlLabel("), "the bundle must highlight filter matches");
  assert.ok(bundle.includes('from "./h3_lora_stacks.js"'), "the bundle must import the stack manager");
  assert.ok(bundle.includes("createLoraStacks({"), "the Advanced card must use the stack manager");
  assert.ok(bundle.includes('_applyFold("stacks"'), "the stacks section must fold");
  assert.ok(bundle.includes("function loraStackSafeName("), "the bundle must mirror loraStackSafeName");
  assert.ok(bundle.includes("function loraStackRowsWithMissing("), "the bundle must mirror loraStackRowsWithMissing");
  assert.ok(bundle.includes("_showLoraInfoFor"), "the LoRA row must offer the info note");
  assert.ok(bundle.includes("_loraHasTxt"), "rows must badge only LoRAs with a saved note");
  const helpers = readFileSync(helpersPath, "utf8");
  assert.ok(helpers.includes("export function loraFilterRank"), "h3_helpers must export loraFilterRank");
  assert.ok(helpers.includes("export function loraScopeMatch"), "h3_helpers must export loraScopeMatch");
  assert.ok(helpers.includes("export function loraStackLoad"), "h3_helpers must export loraStackLoad");
});

test("lora stack manager is wired and never touches files or routes", async () => {
  const files = readdirSync(webDir);
  assert.ok(files.includes("h3_lora_stacks.js"), "expected the stack manager next to the bundle");
  const mod = await import(pathToFileURL(loraStacksPath).href);
  assert.equal(typeof mod.createLoraStacks, "function", "the module must export createLoraStacks");
  assert.equal(typeof mod.showStackConfirm, "function", "the module must export showStackConfirm");
  const src = readFileSync(loraStacksPath, "utf8");
  assert.ok(!src.includes("fetch("), "the stack manager must never call a backend route");
  assert.ok(!src.includes("FormData") && !src.includes("XMLHttpRequest"), "stacks are frontend state only");
  assert.ok(src.includes("Delete the saved stack"), "delete must ask for confirmation");
  assert.ok(src.includes("already exists. Replace"), "a duplicate stack name must ask before replacing");
  assert.ok(src.includes("No saved stacks yet"), "the empty state must explain how to create the first stack");
  assert.ok(src.includes("+ Save as new"), "creating a stack must be its own explicit action");
  assert.ok(src.includes("Stack limit reached"), "the saved stack count must be capped with a clear message");
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes("stacksUi=createLoraStacks({"), "the bundle must receive the stack manager element");
  assert.ok(bundle.includes("loraStackRowsWithMissing"), "loading a stack must skip missing LoRAs");
});


test("knownMode falls back to T2V for an unknown mode", () => {
  const keys = ["t2v", "i2v", "mask"];
  assert.equal(knownMode("mask", keys), "mask");
  assert.equal(knownMode("old_mode", keys), "t2v");
  assert.equal(knownMode(undefined, keys), "t2v");
  assert.equal(knownMode("i2v", null), "t2v");
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes("mode:            knownMode(saved.mode,MODES.map(m=>m.key)),"), "restored state must drop unknown modes");
});

test("the mode bar lists only the current modes", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  const block = bundle.match(/const MODES = \[([\s\S]*?)\];/);
  assert.ok(block, "bundle must declare MODES");
  const keys = [...block[1].matchAll(/key:"([a-z0-9_]+)"/g)].map((m) => m[1]);
  assert.deepEqual(keys, ["t2v", "i2v", "r2v", "audio_drive", "mask", "image"]);
  for (const mode of REMOVED_MODES) assert.ok(!keys.includes(mode), mode);
});

test("fallbackMode sends removed modes to T2V and keeps the rest", () => {
  assert.deepEqual(REMOVED_MODES, ["extend", "keyframes", "chain"]);
  for (const mode of REMOVED_MODES) assert.equal(fallbackMode(mode), "t2v", mode);
  for (const mode of ["t2v", "i2v", "r2v", "audio_drive", "mask", "image", "charsheet"]) assert.equal(fallbackMode(mode), mode, mode);
  assert.equal(fallbackMode(undefined), undefined);
});

test("migrateSavedState loads a removed mode as T2V and keeps the prompt", () => {
  for (const mode of REMOVED_MODES) {
    const saved = { mode, prompt: "A fox in the snow", steps: 12, duration: 7 };
    const out = migrateSavedState(saved);
    assert.equal(out.mode, "t2v", mode);
    assert.equal(out.prompt, "A fox in the snow", mode);
    assert.equal(out.steps, 12, mode);
    assert.equal(out.duration, 7, mode);
    assert.equal(saved.mode, mode, "the input object is not mutated");
  }
});

test("migrateSavedState takes a chain clip prompt when the main prompt is empty", () => {
  const out = migrateSavedState({ mode: "chain", prompt: "  ", chainClips: [{ prompt: "" }, { prompt: "Second clip text" }] });
  assert.equal(out.mode, "t2v");
  assert.equal(out.prompt, "Second clip text");
  assert.equal(migrateSavedState({ mode: "chain", chainClips: [] }).prompt, "");
  assert.equal(migrateSavedState({ mode: "extend", prompt: "kept", chainClips: [{ prompt: "other" }] }).prompt, "kept");
});

test("migrateSavedState drops per-mode state of removed modes only", () => {
  const out = migrateSavedState({
    mode: "keyframes",
    prompt: "x",
    modeSettings: { keyframes: { steps: 8 }, extend: {}, chain: {}, i2v: { steps: 20 } },
    fitCfg: { extend: { key: "src" }, mask: { key: "masksrc" } },
  });
  assert.deepEqual(Object.keys(out.modeSettings), ["i2v"]);
  assert.deepEqual(Object.keys(out.fitCfg), ["mask"]);
});

test("migrateSavedState leaves current modes and bad input alone", () => {
  const saved = { mode: "mask", prompt: "p", modeSettings: { extend: {} } };
  assert.deepEqual(migrateSavedState(saved), saved);
  assert.deepEqual(migrateSavedState(null), {});
  assert.deepEqual(migrateSavedState([]), {});
  assert.deepEqual(migrateSavedState("extend"), {});
  assert.equal(knownMode(migrateSavedState({ mode: "extend" }).mode, ["t2v", "i2v"]), "t2v");
});

test("the bundle mirror of the removed-mode helpers matches h3_helpers", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes("const saved=migrateSavedState(loadState());"), "saved state must be migrated on load");
  const start = bundle.indexOf("const REMOVED_MODES=");
  const end = bundle.indexOf("\nfunction outputActState");
  assert.ok(start > 0 && end > start, "bundle must declare the mirror");
  const mirror = new Function(`${bundle.slice(start, end)}\nreturn { REMOVED_MODES, fallbackMode, migrateSavedState, dropSheetEntries, sheetStateToImage, SHEET_RESET_KEYS };`)();
  assert.deepEqual(mirror.REMOVED_MODES, REMOVED_MODES);
  const cases = [
    { mode: "chain", prompt: "", chainClips: [{ prompt: "from clip" }], modeSettings: { chain: {}, t2v: {} } },
    { mode: "keyframes", prompt: "kf prompt", fitCfg: { extend: {}, i2v: {} } },
    { mode: "extend" },
    { mode: "r2v", prompt: "keep" },
    { mode: "charsheet", prompt: "Mara", refImages: ["a.png", "b.png"], chsStyle: "real", modeSettings: { charsheet: { steps: 25 }, image: { steps: 6 } }, steps: 25, loras: [{ name: "x" }] },
    { mode: "t2v", modeSettings: { charsheet: {}, t2v: {} }, fitCfg: { charsheet: {} } },
    null,
  ];
  for (const c of cases) assert.deepEqual(mirror.migrateSavedState(c), migrateSavedState(c));
  for (const m of [...REMOVED_MODES, "t2v", "image", undefined]) assert.equal(mirror.fallbackMode(m), fallbackMode(m));
});

const PLACEHOLDER_MODES = ["t2v", "i2v", "r2v", "audio_drive", "mask"];
const IMAGE_SUBS = ["t2i", "edit", "refmix", "sheet"];

test("promptPlaceholder: every mode gets an example plus the Discover tip", () => {
  for (const mode of PLACEHOLDER_MODES) {
    const text = promptPlaceholder(mode, "t2i");
    const lines = text.split("\n");
    assert.equal(lines.length, 2, `${mode} must be one example line plus the tip`);
    assert.ok(lines[0].startsWith("Describe") || lines[0].startsWith("Name"), `${mode} keeps the lead-in`);
    assert.ok(lines[0].includes(", e.g. "), `${mode} carries an example`);
    assert.equal(lines[1], PROMPT_DISCOVER_TIP, mode);
  }
  for (const sub of IMAGE_SUBS) assert.ok(promptPlaceholder("image", sub).endsWith(`\n${PROMPT_DISCOVER_TIP}`), sub);
});

test("promptPlaceholder: removed modes use the T2V example", () => {
  for (const mode of REMOVED_MODES) assert.equal(promptPlaceholder(mode, "t2i"), promptPlaceholder("t2v", "t2i"), mode);
});

test("promptPlaceholder: image sub-modes differ and fall back to text to image", () => {
  const texts = IMAGE_SUBS.map((s) => promptPlaceholder("image", s));
  assert.equal(new Set(texts).size, 3);
  assert.equal(promptPlaceholder("image", "nope"), texts[0]);
  assert.equal(promptPlaceholder("image", undefined), texts[0]);
  assert.equal(promptPlaceholder("image", "constructor"), texts[0]);
  assert.equal(promptPlaceholder("t2v", "edit"), promptPlaceholder("t2v", "t2i"), "imgSub only matters in image mode");
});

test("promptPlaceholder: unknown modes fall back to T2V", () => {
  const t2v = promptPlaceholder("t2v");
  assert.equal(promptPlaceholder("old_mode"), t2v);
  assert.equal(promptPlaceholder(undefined), t2v);
  assert.equal(promptPlaceholder("__proto__"), t2v);
  assert.equal(promptPlaceholder("toString"), t2v);
});

test("promptPlaceholder: reference labels match each mode's syntax", () => {
  assert.ok(promptPlaceholder("r2v").includes("<Picture 1>"));
  assert.ok(promptPlaceholder("r2v").includes("<Video 1>"));
  assert.ok(promptPlaceholder("audio_drive").includes("<Audio 1>"));
  assert.ok(promptPlaceholder("mask").includes("<Picture 1>"));
  assert.ok(promptPlaceholder("image", "edit").includes("@Image1"));
  assert.ok(promptPlaceholder("image", "refmix").includes("@Image2"));
  assert.ok(!promptPlaceholder("image", "refmix").includes("<Picture"), "image mode uses @ImageN labels");
});

test("promptPlaceholder: examples stay short and plain", () => {
  const all = [...PLACEHOLDER_MODES.map((m) => PROMPT_PLACEHOLDERS[m]), ...["t2i", "edit", "refmix"].map((s) => PROMPT_PLACEHOLDERS.image[s]), PROMPT_PLACEHOLDERS.imageH3i.sheet];
  for (const ex of all) {
    assert.ok(ex.length <= 115, `too long for the box (${ex.length}): ${ex}`);
    assert.ok(!/[\n—–]/.test(ex), `no newline or long dash: ${ex}`);
  }
  assert.ok(!/[—–]/.test(PROMPT_DISCOVER_TIP));
});

test("bundle mirrors promptPlaceholder and covers every mode", () => {
  const bundle = readFileSync(bundlePath, "utf8").replace(/\r\n/g, "\n");
  const start = bundle.indexOf("const PROMPT_DISCOVER_TIP=");
  const fnAt = bundle.indexOf("function promptPlaceholder(", start);
  const end = bundle.indexOf("\n}\n", fnAt);
  assert.ok(start >= 0 && fnAt > start && end > fnAt, "the bundle must define the placeholder block at module scope");
  const bundled = new Function(`${bundle.slice(start, end + 2)}\nreturn promptPlaceholder;`)();
  const modesBlock = bundle.slice(bundle.indexOf("const MODES"), bundle.indexOf("];", bundle.indexOf("const MODES")));
  const keys = [...modesBlock.matchAll(/key:"(\w+)"/g)].map((m) => m[1]);
  assert.equal(keys.length, 6, "the mode list must be readable from the bundle");
  for (const key of [...keys, "unknown"]) {
    for (const sub of [...IMAGE_SUBS, "bad"]) {
      assert.equal(bundled(key, sub), promptPlaceholder(key, sub), `${key}/${sub} drifted from h3_helpers.mjs`);
    }
    if (key !== "unknown") assert.ok(Object.prototype.hasOwnProperty.call(PROMPT_PLACEHOLDERS, key), `${key} needs a placeholder entry`);
  }
});

test("bundle wires the prompt placeholder without touching the prompt value", () => {
  const bundle = readFileSync(bundlePath, "utf8").replace(/\r\n/g, "\n");
  assert.ok(bundle.includes('},{className:"h3-prompt-ta"});'), "the prompt textarea must carry the placeholder class");
  assert.ok(bundle.includes(".h3-prompt-ta::placeholder{color:var(--h3-tx2);opacity:.8;}"), "the placeholder must use the muted color");
  assert.ok(bundle.includes(".h3-prompt-ta:placeholder-shown{overflow:hidden;}"), "the empty box must not show a scrollbar for the hint");
  assert.ok(bundle.includes("promptTA.placeholder=promptPlaceholder(S.mode,S.imgSub,_imgEngine());"), "the placeholder must follow mode, image sub-mode and engine");
  assert.ok(bundle.includes("persist();_syncImgEngine();"), "changing the image sub-mode must refresh the placeholder");
  assert.ok(/_renderImgRefs\(\);[\s\S]{0,400}_updPromptPh\(\);/.test(bundle), "the engine sync must refresh the placeholder");
  assert.ok(bundle.includes('tx(modeDesc, MODE_DESC[S.mode]||"");\n        _updPromptPh();'), "switching modes must refresh the placeholder");
  assert.ok(bundle.includes("tx(pCharsEl, `${promptTA.value.length} chars`)"), "the counter must count typed text only");
  assert.ok(!/=\s*promptTA\.placeholder/.test(bundle), "the placeholder must never be read back as a prompt");
});

test("bundle node menu returns its own items and fits new nodes once shown", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(/getExtraMenuOptions=function\(\)\{\s+return \[\{/.test(bundle), "the menu hook must return a new list, never push into the canvas argument");
  assert.ok(!bundle.includes("canvasOptions"), "the old canvas-as-options signature must be gone");
  assert.ok(bundle.includes("this._h3_configured=true;"), "loading a saved workflow must keep its stored node size");
  assert.ok(bundle.includes("setTimeout(()=>_fitWhenShown(200),0);"), "a new node must fit once its UI is attached");
});

test("outputActState enables item actions only with a current output and Compare with any output", () => {
  assert.deepEqual(outputActState(null, 0), { item: false, compare: false });
  assert.deepEqual(outputActState(null, 3), { item: false, compare: true });
  assert.deepEqual(outputActState({ filename: "a.mp4" }, 0), { item: true, compare: false });
  assert.deepEqual(outputActState({ filename: "a.mp4" }, 2), { item: true, compare: true });
  assert.deepEqual(outputActState(undefined, undefined), { item: false, compare: false });
});

test("outputGone clears a saved output missing from the gallery and keeps temp outputs", () => {
  const key = (it) => `${it.type || "output"}|${String(it.subfolder || "").replace(/\\/g, "/")}|${it.filename}`;
  const gallery = [{ filename: "h3_00001_.mp4", subfolder: "one-node-minimax-h3", type: "output" }];
  assert.equal(outputGone({ filename: "h3_00001_.mp4", subfolder: "one-node-minimax-h3", type: "output" }, gallery, key), false);
  assert.equal(outputGone({ filename: "h3_00001_.mp4", subfolder: "one-node-minimax-h3" }, gallery, key), false);
  assert.equal(outputGone({ filename: "h3_00002_.mp4", subfolder: "one-node-minimax-h3", type: "output" }, gallery, key), true);
  assert.equal(outputGone({ filename: "h3_00002_.mp4", subfolder: "one-node-minimax-h3", type: "output" }, [], key), true);
  assert.equal(outputGone({ filename: "preview_00001_.mp4", subfolder: "one-node-minimax-h3", type: "temp" }, [], key), false);
  assert.equal(outputGone(null, gallery, key), false);
  assert.equal(outputGone({ filename: "h3_00002_.mp4", type: "output" }, undefined, key), false);
});

test("bundle disables output actions with no output", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes("function outputActState(hasCurrent,galleryCount)"), "the bundle must mirror outputActState");
  assert.ok(bundle.includes("function outputGone(cur,items,keyOf)"), "the bundle must mirror outputGone");
  assert.ok(bundle.includes(".h3-actbtn:disabled{opacity:.4;cursor:not-allowed;box-shadow:none;}"), "disabled action buttons must look dimmed");
  assert.ok(bundle.includes(".h3-actbtn:hover:not(:disabled)"), "disabled action buttons must not lift on hover");
  assert.ok(bundle.includes("[outFavBtn,outOpenBtn,upBtn,outDelBtn].forEach"), "Favorite, Open, Upscale and Delete follow the current output");
  assert.ok(bundle.includes("No output selected. Generate or pick one from Outputs first."), "disabled item actions must explain why");
  assert.ok(bundle.includes("No outputs yet. Generate something to compare."), "a disabled Compare must explain why");
  assert.ok(bundle.includes("if(!upBtn.disabled) upBtn.title=upBtn._tip;"), "the upscale tooltip refresh must not overwrite the disabled tooltip");
  assert.ok(bundle.includes("outputGone(_curItem,d.videos,mediaKey)"), "a refreshed gallery must drop a deleted output from the preview");
  const show = bundle.indexOf("const _showVideo=(item,fromFinish)=>{");
  assert.ok(show > 0 && bundle.slice(show, show + 120).includes("_syncOutActs();"), "showing an output must enable the actions");
});

test("library Use in R2V adds the clip to the R2V reference list", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  const start = bundle.indexOf("const _libUseIn=async(target)=>{");
  assert.ok(start > 0, "the bundle must define _libUseIn");
  const body = bundle.slice(start, bundle.indexOf("const _renderLibrary=", start));
  const sw = body.indexOf('_switchMode("r2v");');
  const push = body.indexOf("S.refVideos.push(");
  assert.ok(sw > 0 && push > sw, "switch to R2V before adding the clip, or it lands in the old mode's list");
  assert.ok(body.includes('if(S.mode!=="r2v")'), "a blocked mode switch must stop before adding the clip");
  assert.ok(body.slice(push).includes("_renderRefs();"), "the R2V reference list must redraw with the new clip");
});

test("model refresh keeps the auto-picked models", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  const start = bundle.indexOf("const _loadModels=async()=>{");
  assert.ok(start > 0, "the bundle must define _loadModels");
  const body = bundle.slice(start, bundle.indexOf("const _loadConfig=", start));
  const sync = body.indexOf('["unetT2V","unetR2V","unetImg","clip","vaeVideo","vaeAudio","vaeImg"].forEach(k=>modelDDs[k].set(S.models[k]));');
  const refresh = body.indexOf("modelDDs.unetT2V.updateItems(");
  assert.ok(sync > 0 && refresh > sync, "sync the model dropdowns to the picked models before updateItems, or it resets them to the first file");
  assert.ok(body.includes('_pickModel(vidVaes,"minimax_h3_video_vae")') && body.includes('_pickModel(vidVaes,"minimax_h3_audio_vae")'), "VAE auto-pick must not match other models' video or audio VAEs");
});

const H3I_TEMPLATE = JSON.parse(readFileSync(resolve(root, "workflows", "image_h3i.json"), "utf8"));
const H3I_DIFFUSION = [
  "MiniMaxH3\\F2F\\minimax_h3_fl2va_pruned_int8_convrot.safetensors",
  "MiniMaxH3\\I2V\\minimax_h3_ref2va_pruned_int8_convrot.safetensors",
  "minimax_h3_image_pruned_w4a8.safetensors",
  "minimax_h3_image_pruned_int8_convrot.safetensors",
];
const H3I_VAES = ["MiniMaxH3\\minimax_h3_video_vae_fp16.safetensors", "minimax_h3_image_vae_fp16.safetensors"];
const H3I_OPTS = { prompt: "A fox", unet: "u.safetensors", clip: "c.safetensors", vae: "v.safetensors", seed: 7, ratio: 1, mp: 4, loras: [] };

function assertLinksResolve(wf) {
  for (const [id, node] of Object.entries(wf)) {
    for (const [key, value] of Object.entries(node.inputs)) {
      if (Array.isArray(value)) assert.ok(wf[value[0]], `${id}.${key} points at missing node ${value[0]}`);
    }
  }
}

test("H3-Image megapixel sizing: the five choices land on the model's grid", () => {
  assert.deepEqual(H3I_MPS, [1, 2, 4, 8, 16]);
  assert.equal(H3I_DEFAULT_MP, 4);
  const sides = { 1: 1024, 2: 1448, 4: 2048, 8: 2896, 16: 4096 };
  for (const mp of H3I_MPS) {
    const c = h3ImageCanvas(1, mp);
    assert.equal(c.width % 32, 0);
    assert.equal(c.height % 32, 0);
    assert.ok(Math.abs(c.width - sides[mp]) <= 32, `${mp} MP width ${c.width}`);
    assert.equal(c.width, c.height);
  }
  assert.deepEqual(h3ImageCanvas(1, 4), { width: 2048, height: 2048 });
});

test("H3-Image megapixel sizing: ratios keep the area close to the choice", () => {
  for (const ratio of [16 / 9, 9 / 16, 4 / 3, 3 / 4, 3 / 2, 2 / 3, 21 / 9]) {
    for (const mp of H3I_MPS) {
      const c = h3ImageCanvas(ratio, mp);
      const area = (c.width * c.height) / 1048576;
      assert.ok(Math.abs(area - mp) / mp < 0.06, `${ratio} at ${mp} MP gave ${area}`);
      assert.ok(c.width % 32 === 0 && c.height % 32 === 0);
      assert.ok(Math.abs(c.width / c.height - ratio) / ratio < 0.06);
    }
  }
  assert.deepEqual(h3ImageCanvas(16 / 9, 4), { width: 2720, height: 1536 });
});

test("H3-Image megapixel sizing: bad input falls back to the default", () => {
  assert.equal(h3ImageMP(3), 4);
  assert.equal(h3ImageMP("8"), 8);
  assert.equal(h3ImageMP(undefined), 4);
  assert.equal(h3ImageMP(NaN), 4);
  assert.deepEqual(h3ImageCanvas(NaN, 99), { width: 2048, height: 2048 });
  assert.deepEqual(h3ImageCanvas(-2, 1), { width: 1024, height: 1024 });
  const wide = h3ImageCanvas(1000, 16);
  assert.ok(wide.width <= 16384 && wide.height >= 32);
});

test("H3-Image files are found by exact name, in subfolders too, and never fall back to video files", () => {
  const found = h3ImageModels(H3I_DIFFUSION, H3I_VAES);
  assert.equal(found.unet, "minimax_h3_image_pruned_int8_convrot.safetensors");
  assert.equal(found.vae, "minimax_h3_image_vae_fp16.safetensors");
  const video = h3ImageModels(H3I_DIFFUSION.slice(0, 2), H3I_VAES.slice(0, 1));
  assert.deepEqual(video, { unet: "", vae: "" });
  assert.deepEqual(h3ImageModels([], []), { unet: "", vae: "" });
  assert.deepEqual(h3ImageModels(undefined, null), { unet: "", vae: "" });
  const nested = h3ImageModels(["Image\\minimax_h3_image_pruned_int8_convrot.safetensors"], ["Image/minimax_h3_image_vae_fp16.safetensors"]);
  assert.equal(nested.unet, "Image\\minimax_h3_image_pruned_int8_convrot.safetensors");
  assert.equal(nested.vae, "Image/minimax_h3_image_vae_fp16.safetensors");
});

test("H3-Image files: a valid choice is kept, a video file choice is replaced", () => {
  const keep = h3ImageModels(H3I_DIFFUSION, H3I_VAES, "minimax_h3_image_pruned_w4a8.safetensors", "");
  assert.equal(keep.unet, "minimax_h3_image_pruned_w4a8.safetensors");
  const swap = h3ImageModels(H3I_DIFFUSION, H3I_VAES, H3I_DIFFUSION[0], H3I_VAES[0]);
  assert.equal(swap.unet, "minimax_h3_image_pruned_int8_convrot.safetensors");
  assert.equal(swap.vae, "minimax_h3_image_vae_fp16.safetensors");
  const w4 = h3ImageModels(["minimax_h3_image_pruned_bf16.safetensors", "minimax_h3_image_pruned_w4a8.safetensors"], H3I_VAES);
  assert.equal(w4.unet, "minimax_h3_image_pruned_w4a8.safetensors");
});

test("H3-Image engine: needs the node and both files, otherwise Studio is the only engine", () => {
  const ok = h3ImageEngine({ hasNode: true, diffusion: H3I_DIFFUSION, vaes: H3I_VAES });
  assert.equal(ok.available, true);
  assert.equal(resolveImageEngine("auto", ok), "h3i");
  assert.equal(resolveImageEngine("h3i", ok), "h3i");
  assert.equal(resolveImageEngine("studio", ok), "studio");
  const noNode = h3ImageEngine({ hasNode: false, diffusion: H3I_DIFFUSION, vaes: H3I_VAES });
  assert.deepEqual([noNode.available, noNode.reason], [false, "node"]);
  const noFiles = h3ImageEngine({ hasNode: true, diffusion: H3I_DIFFUSION.slice(0, 2), vaes: H3I_VAES });
  assert.deepEqual([noFiles.available, noFiles.reason], [false, "files"]);
  const noVae = h3ImageEngine({ hasNode: true, diffusion: H3I_DIFFUSION, vaes: H3I_VAES.slice(0, 1) });
  assert.equal(noVae.available, false);
  for (const avail of [noNode, noFiles, noVae, null, undefined]) {
    for (const pref of ["auto", "h3i", "studio"]) assert.equal(resolveImageEngine(pref, avail), "studio");
  }
});

test("H3-Image engine notes explain what is missing", () => {
  assert.equal(h3ImageNote({ available: true }), "");
  assert.equal(h3ImageNote(null), "");
  assert.ok(h3ImageNote({ available: false, reason: "node" }).includes("0.45"));
  const files = h3ImageNote({ available: false, reason: "files" });
  assert.ok(files.includes("minimax_h3_image_pruned_int8_convrot"));
  assert.ok(files.includes("minimax_h3_image_vae_fp16"));
});

test("H3-Image prompts turn @ImageN into <Picture N>", () => {
  assert.equal(h3ImagePrompt("The woman from @Image1 in the outfit from @image2"), "The woman from <Picture 1> in the outfit from <Picture 2>");
  assert.equal(h3ImagePrompt("keep <Picture 3>"), "keep <Picture 3>");
  assert.equal(h3ImagePrompt(undefined), "");
});

test("H3-Image template: text to image patches the graph and adds no pictures", () => {
  const { wf, width, height } = h3ImagePatch(H3I_TEMPLATE, { ...H3I_OPTS, sub: "t2i", refs: ["ignored.png"], ratio: 16 / 9 });
  assertLinksResolve(wf);
  assert.equal(wf["1"].inputs.unet_name, "u.safetensors");
  assert.equal(wf["2"].inputs.clip_name, "c.safetensors");
  assert.equal(wf["2"].inputs.type, "minimax");
  assert.equal(wf["3"].inputs.vae_name, "v.safetensors");
  assert.equal(wf["4"].inputs.prompt, "A fox");
  assert.equal(wf["4"].inputs.width, 2720);
  assert.equal(wf["4"].inputs.height, 1536);
  assert.deepEqual([width, height], [2720, 1536]);
  assert.equal(wf["6"].inputs.seed, 7);
  assert.equal(wf["6"].inputs.steps, 6);
  assert.equal(wf["6"].inputs.cfg, 1);
  assert.deepEqual(wf["6"].inputs.model, ["1", 0]);
  assert.ok(!Object.values(wf).some((n) => n.class_type === "LoadImage"));
  assert.ok(!Object.keys(wf["4"].inputs).some((k) => k.startsWith("images.")));
  assert.notEqual(H3I_TEMPLATE["4"].inputs.prompt, "A fox", "the template must not be changed in place");
});

test("H3-Image template: edit scales image 1 to the megapixels and sizes the canvas from it", () => {
  const { wf } = h3ImagePatch(H3I_TEMPLATE, { ...H3I_OPTS, sub: "edit", refs: ["a.png", "b.png"], mp: 8, prompt: "Make <Picture 1> red" });
  assertLinksResolve(wf);
  const loads = Object.values(wf).filter((n) => n.class_type === "LoadImage");
  assert.equal(loads.length, 1);
  assert.equal(loads[0].inputs.image, "a.png");
  assert.equal(wf["201"].class_type, "ImageScaleToTotalPixels");
  assert.equal(wf["201"].inputs.megapixels, 8);
  assert.equal(wf["201"].inputs.upscale_method, "lanczos");
  assert.equal(wf["201"].inputs.resolution_steps, 32);
  assert.equal(wf["202"].class_type, "GetImageSize");
  assert.deepEqual(wf["4"].inputs.width, ["202", 0]);
  assert.deepEqual(wf["4"].inputs.height, ["202", 1]);
  assert.deepEqual(wf["4"].inputs["images.image_1"], ["201", 0]);
  assert.equal(wf["4"].inputs["images.image_2"], undefined);
});

test("H3-Image template: edit without a source falls back to a plain canvas", () => {
  const { wf } = h3ImagePatch(H3I_TEMPLATE, { ...H3I_OPTS, sub: "edit", refs: [] });
  assert.equal(wf["4"].inputs.width, 2048);
  assert.ok(!Object.values(wf).some((n) => n.class_type === "LoadImage"));
});

test("H3-Image template: reference mix numbers every picture and keeps an explicit canvas", () => {
  const refs = Array.from({ length: 11 }, (_, i) => `r${i}.png`);
  const { wf } = h3ImagePatch(H3I_TEMPLATE, { ...H3I_OPTS, sub: "refmix", refs, ratio: 3 / 2, mp: 2, prompt: "The woman from @Image1" });
  assertLinksResolve(wf);
  const cond = wf["4"].inputs;
  assert.equal(cond.prompt, "The woman from <Picture 1>");
  for (let i = 1; i <= 9; i++) {
    const link = cond[`images.image_${i}`];
    assert.equal(wf[link[0]].inputs.image, `r${i - 1}.png`, `picture ${i}`);
  }
  assert.equal(cond["images.image_10"], undefined);
  assert.deepEqual([cond.width, cond.height], [1760, 1184]);
  assert.ok(!Object.values(wf).some((n) => n.class_type === "ImageScaleToTotalPixels"));
});

test("H3-Image template: LoRAs chain model only and disabled ones are skipped", () => {
  const loras = [
    { name: "a.safetensors", strength: 0.8, enabled: true },
    { name: "off.safetensors", strength: 1, enabled: false },
    { name: "b.safetensors", strength: 1.2 },
    { name: "", strength: 1 },
  ];
  const { wf } = h3ImagePatch(H3I_TEMPLATE, { ...H3I_OPTS, sub: "t2i", refs: [], loras });
  assertLinksResolve(wf);
  assert.deepEqual(wf["100"].inputs.model, ["1", 0]);
  assert.equal(wf["100"].class_type, "LoraLoaderModelOnly");
  assert.equal(wf["100"].inputs.strength_model, 0.8);
  assert.deepEqual(wf["101"].inputs.model, ["100", 0]);
  assert.equal(wf["101"].inputs.lora_name, "b.safetensors");
  assert.equal(wf["102"], undefined);
  assert.deepEqual(wf["6"].inputs.model, ["101", 0]);
});

test("the bundle mirror of the H3-Image helpers matches h3_helpers", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  const start = bundle.indexOf("const H3I_MPS =");
  const end = bundle.indexOf("\nconst MODE_HINTS");
  assert.ok(start > 0 && end > start, "bundle must declare the mirror");
  const mirror = new Function(`${bundle.slice(start, end)}\nreturn { H3I_MPS, H3I_DEFAULT_MP, h3ImageMP, h3ImageCanvas, h3ImageModels, h3ImageEngine, resolveImageEngine, h3ImageNote, h3ImagePrompt, h3ImagePatch, isH3ImageFile, h3ImageUnetItems, h3ImageVaeItems, h3VideoModels, h3PickModel, h3ImageProbe, h3ImageEnginePref, h3ImageSizeLabel, h3ImageStackKey, h3LoraList, h3LoraRows, h3ImageLoraStore, h3ImageLoraLoad, h3ImageSaved, H3I_SHEET_RATIO, h3ImageSubAvailable, h3ImageSheetNote, h3ImageSheetPrompt };`)();
  assert.deepEqual(mirror.H3I_MPS, H3I_MPS);
  assert.equal(mirror.H3I_DEFAULT_MP, H3I_DEFAULT_MP);
  for (const mp of [1, 2, 4, 8, 16, 3, NaN]) for (const r of [1, 16 / 9, 9 / 16, 0, NaN]) assert.deepEqual(mirror.h3ImageCanvas(r, mp), h3ImageCanvas(r, mp));
  assert.deepEqual(mirror.h3ImageModels(H3I_DIFFUSION, H3I_VAES, H3I_DIFFUSION[2]), h3ImageModels(H3I_DIFFUSION, H3I_VAES, H3I_DIFFUSION[2]));
  const eng = { hasNode: true, diffusion: H3I_DIFFUSION, vaes: H3I_VAES };
  assert.deepEqual(mirror.h3ImageEngine(eng), h3ImageEngine(eng));
  assert.deepEqual(mirror.h3ImageEngine({ ...eng, hasNode: false }), h3ImageEngine({ ...eng, hasNode: false }));
  assert.equal(mirror.resolveImageEngine("auto", mirror.h3ImageEngine(eng)), "h3i");
  assert.equal(mirror.h3ImageNote({ available: false, reason: "files" }), h3ImageNote({ available: false, reason: "files" }));
  assert.equal(mirror.h3ImagePrompt("@Image2 and @Image10"), h3ImagePrompt("@Image2 and @Image10"));
  assert.deepEqual(mirror.h3ImageEngine({ ...eng, hasNode: false, probeFailed: true }), h3ImageEngine({ ...eng, hasNode: false, probeFailed: true }));
  assert.equal(mirror.h3ImageNote({ available: false, reason: "probe" }), h3ImageNote({ available: false, reason: "probe" }));
  const mixed = [...H3I_DIFFUSION, "other\\unet.safetensors"];
  assert.deepEqual(mirror.h3VideoModels(mixed), h3VideoModels(mixed));
  assert.deepEqual(mirror.h3ImageUnetItems(mixed), h3ImageUnetItems(mixed));
  assert.deepEqual(mirror.h3ImageVaeItems(H3I_VAES), h3ImageVaeItems(H3I_VAES));
  assert.equal(mirror.h3PickModel(H3I_DIFFUSION, "fl2va"), h3PickModel(H3I_DIFFUSION, "fl2va"));
  assert.equal(mirror.h3PickModel(mixed, "ref2va"), h3PickModel(mixed, "ref2va"));
  for (const answer of [{ ok: true, body: { MiniMaxH3ImageConditioning: {} } }, { ok: true, body: {} }, { ok: false }, null]) {
    for (const prev of [{ found: true, done: true }, { found: false, done: false }]) assert.deepEqual(mirror.h3ImageProbe(prev, answer), h3ImageProbe(prev, answer));
  }
  assert.equal(mirror.h3ImageEnginePref("auto", "studio", { available: false }), h3ImageEnginePref("auto", "studio", { available: false }));
  assert.equal(mirror.h3ImageEnginePref("auto", "studio", { available: true }), h3ImageEnginePref("auto", "studio", { available: true }));
  assert.equal(mirror.h3ImageSizeLabel(0, 0), h3ImageSizeLabel(0, 0));
  assert.equal(mirror.h3ImageStackKey("image", "h3i"), h3ImageStackKey("image", "h3i"));
  const store = { mode: [{ name: "a" }], h3i: [{ name: "b" }] };
  assert.deepEqual(mirror.h3ImageLoraStore("h3i", [{ name: "c" }], store), h3ImageLoraStore("h3i", [{ name: "c" }], store));
  assert.deepEqual(mirror.h3ImageLoraLoad("h3i", store), h3ImageLoraLoad("h3i", store));
  assert.deepEqual(mirror.h3ImageSaved({ imgEngine: "x", imgH3MP: "7", imgH3Aspect: "constructor", imgH3Loras: [{ name: "q" }, null] }, ["1:1"]), h3ImageSaved({ imgEngine: "x", imgH3MP: "7", imgH3Aspect: "constructor", imgH3Loras: [{ name: "q" }, null] }, ["1:1"]));
  for (const sub of ["t2i", "edit", "refmix", "sheet"]) {
    for (const style of ["ref", "real"]) {
      const o = { ...H3I_OPTS, sub, style, refs: ["a.png", "b.png"], loras: [{ name: "l.safetensors", strength: 1 }] };
      assert.deepEqual(mirror.h3ImagePatch(H3I_TEMPLATE, o), h3ImagePatch(H3I_TEMPLATE, o));
    }
  }
  assert.equal(mirror.H3I_SHEET_RATIO, H3I_SHEET_RATIO);
  for (const style of ["ref", "real", undefined]) {
    for (const count of [0, 1, 2, 9, 12, NaN]) assert.equal(mirror.h3ImageSheetPrompt("Mara @Image1", count, style), h3ImageSheetPrompt("Mara @Image1", count, style));
  }
  for (const sub of ["t2i", "sheet"]) for (const e of ["h3i", "studio"]) assert.equal(mirror.h3ImageSubAvailable(sub, e), h3ImageSubAvailable(sub, e));
  for (const avail of [{ available: true }, { available: false, reason: "files" }, null]) {
    for (const pref of ["auto", "studio", "h3i"]) assert.equal(mirror.h3ImageSheetNote(avail, pref), h3ImageSheetNote(avail, pref));
  }
  for (const saved of [{ sheetStyle: "real" }, { chsStyle: "real" }, { sheetStyle: "ref", chsStyle: "real" }, {}]) {
    assert.deepEqual(mirror.h3ImageSaved(saved, ["1:1"]), h3ImageSaved(saved, ["1:1"]));
  }
});

test("promptPlaceholder: H3-Image prompts use <Picture N> and Studio keeps @ImageN", () => {
  for (const sub of IMAGE_SUBS) {
    const h3 = promptPlaceholder("image", sub, "h3i");
    assert.ok(h3.endsWith(`\n${PROMPT_DISCOVER_TIP}`), sub);
    assert.ok(!h3.includes("@Image"), sub);
    assert.equal(promptPlaceholder("image", sub, "studio"), promptPlaceholder("image", sub));
    assert.ok(!promptPlaceholder("image", sub).includes("<Picture"), sub);
  }
  assert.ok(promptPlaceholder("image", "edit", "h3i").includes("<Picture 1>"));
  assert.equal(promptPlaceholder("image", "nope", "h3i"), promptPlaceholder("image", "t2i", "h3i"));
  assert.equal(promptPlaceholder("t2v", "edit", "h3i"), promptPlaceholder("t2v", "t2i"));
});

test("bundle wires the Image engine choice", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes('imageH3i:"image_h3i.json"'), "the H3-Image template must be mapped");
  assert.ok(bundle.includes("const _buildImageH3I=async()=>"), "the H3-Image builder must exist");
  assert.ok(bundle.includes('if(_imgEngine()==="h3i") return _buildImageH3I();'), "the image build must branch on the engine");
  assert.ok(bundle.includes("/object_info/MiniMaxH3ImageConditioning"), "the engine must probe the native node");
  assert.ok(bundle.includes("h3ImageEngine({hasNode:_imgNodeFound"), "availability must need the node and the files");
  assert.ok(bundle.includes('"image_h3i"'), "Discover must use the H3-Image presets");
  assert.ok(bundle.includes("const imgEngDD=DD("), "the Engine dropdown must exist");
  assert.ok(bundle.includes("const imgH3MPDD=DD("), "the megapixel dropdown must exist");
  assert.ok(bundle.includes('"Image (H3-Image)"'), "the card title must follow the engine");
  assert.ok(bundle.includes("...h3ImageSaved(saved,Object.keys(IMG_ASPECT_RATIOS)),"), "the engine choice must be restored from saved state");
  assert.ok(bundle.includes("h3ImageProbe({found:_imgNodeFound,done:_imgDetectDone},answer)"), "the probe result must go through the shared helper");
  assert.ok(bundle.includes("S.imgEngine=h3ImageEnginePref(S.imgEngine,"), "a click must go through the engine preference helper");
  assert.ok(bundle.includes("const _pickModel=h3PickModel;"), "video picks must use the strict picker");
  assert.ok(bundle.includes("h3VideoModels(_M.diffusion)"), "video slots must not list or pick H3-Image files");
  assert.ok(bundle.includes("h3ImageLoraStore(_loraKey,S.loras"), "the H3-Image LoRA stack must be kept apart");
  assert.ok(bundle.includes("h3ImageSizeLabel(run.imgLastW,run.imgLastH)"), "history must not invent a size for an unknown source");
});

test("the Studio image template stays on the Studio nodes", () => {
  const studio = JSON.parse(readFileSync(resolve(root, "workflows", "image.json"), "utf8"));
  const classes = Object.values(studio).map((n) => n.class_type);
  assert.ok(classes.includes("H3StudioDirector"));
  assert.ok(!classes.includes("MiniMaxH3ImageConditioning"));
});

const H3I_IMAGE_ONLY = ["minimax_h3_image_pruned_w4a8.safetensors", "MiniMaxH3\\minimax_h3_image_pruned_int8_convrot.safetensors"];
const H3I_IMAGE_ONLY_VAES = ["minimax_h3_image_vae_fp16.safetensors"];

test("finding 1: a failed object_info probe never settles the node as missing", () => {
  const fresh = { found: false, done: false };
  const failed = h3ImageProbe(fresh, { ok: false });
  assert.deepEqual(failed, { found: false, done: false, failed: true });
  const ok = h3ImageProbe(failed, { ok: true, body: { MiniMaxH3ImageConditioning: { input: {} } } });
  assert.deepEqual(ok, { found: true, done: true, failed: false });
  assert.deepEqual(h3ImageProbe(fresh, { ok: true, body: {} }), { found: false, done: true, failed: false });
  assert.deepEqual(h3ImageProbe(fresh, { ok: true, body: null }), { found: false, done: true, failed: false });
  assert.deepEqual(h3ImageProbe(fresh, null), { found: false, done: false, failed: true });
});

test("finding 1: a later failed probe keeps a settled answer and a retry can settle it", () => {
  const settled = h3ImageProbe({ found: false, done: false }, { ok: true, body: { MiniMaxH3ImageConditioning: {} } });
  assert.deepEqual(h3ImageProbe(settled, { ok: false }), { found: true, done: true, failed: true });
  const missing = h3ImageProbe({ found: false, done: false }, { ok: true, body: {} });
  assert.deepEqual(h3ImageProbe(missing, { ok: false }), { found: false, done: true, failed: true });
  assert.deepEqual(h3ImageProbe(missing, { ok: true, body: { MiniMaxH3ImageConditioning: {} } }), { found: true, done: true, failed: false });
});

test("finding 1: a probe failure does not tell the user to update ComfyUI", () => {
  const base = { diffusion: H3I_DIFFUSION, vaes: H3I_VAES };
  const probe = h3ImageEngine({ ...base, hasNode: false, probeFailed: true });
  assert.equal(probe.available, false);
  assert.equal(probe.reason, "probe");
  const note = h3ImageNote(probe);
  assert.ok(note.length > 0);
  assert.ok(!/update/i.test(note) && !/0\.45/.test(note), note);
  assert.ok(/Refresh models/.test(note));
  const missing = h3ImageNote(h3ImageEngine({ ...base, hasNode: false }));
  assert.ok(/Update ComfyUI/.test(missing));
  assert.equal(resolveImageEngine("auto", probe), "studio");
  assert.equal(h3ImageEngine({ ...base, hasNode: true, probeFailed: true }).available, true);
});

test("finding 2: the Engine click is only remembered while both engines are offered", () => {
  const off = { available: false, reason: "node" };
  const on = { available: true, reason: "" };
  assert.equal(h3ImageEnginePref("auto", "studio", off), "auto");
  assert.equal(h3ImageEnginePref("auto", "h3i", off), "auto");
  assert.equal(h3ImageEnginePref(undefined, "studio", off), "auto");
  assert.equal(h3ImageEnginePref("h3i", "studio", off), "h3i");
  assert.equal(h3ImageEnginePref("auto", "studio", on), "studio");
  assert.equal(h3ImageEnginePref("studio", "h3i", on), "h3i");
  assert.equal(h3ImageEnginePref("auto", "nope", on), "auto");
  assert.equal(h3ImageEnginePref("auto", "studio", null), "auto");
  assert.equal(resolveImageEngine(h3ImageEnginePref("auto", "studio", off), on), "h3i", "the H3-Image default still applies after files appear");
});

test("finding 3: video slots never list or pick H3-Image files", () => {
  assert.ok(isH3ImageFile("minimax_h3_image_pruned_w4a8.safetensors"));
  assert.ok(isH3ImageFile("MiniMaxH3\\Image\\MiniMax_H3_Image_VAE_fp16.safetensors"));
  assert.ok(!isH3ImageFile("MiniMaxH3\\F2F\\minimax_h3_fl2va_pruned_int8_convrot.safetensors"));
  assert.ok(!isH3ImageFile("MiniMaxH3\\minimax_h3_video_vae_fp16.safetensors"));
  assert.deepEqual(h3VideoModels(H3I_DIFFUSION), H3I_DIFFUSION.slice(0, 2));
  assert.deepEqual(h3VideoModels(H3I_VAES), [H3I_VAES[0]]);
  for (const needle of ["fl2va", "ref2va", "minimax_h3_video_vae", "minimax_h3_audio_vae", "anything"]) {
    assert.equal(h3PickModel(H3I_IMAGE_ONLY, needle), "", needle);
    assert.equal(h3PickModel(H3I_IMAGE_ONLY_VAES, needle), "", needle);
  }
  assert.equal(h3PickModel(H3I_DIFFUSION, "fl2va"), H3I_DIFFUSION[0]);
  assert.equal(h3PickModel(H3I_DIFFUSION, "ref2va"), H3I_DIFFUSION[1]);
  assert.equal(h3PickModel([...H3I_IMAGE_ONLY, "other_h3_thing.safetensors"], "fl2va"), "other_h3_thing.safetensors");
  assert.equal(h3PickModel([], "fl2va"), "");
  assert.equal(h3PickModel(undefined, "fl2va"), "");
});

test("finding 3: image files are still found by the same predicate", () => {
  assert.deepEqual(h3ImageUnetItems(H3I_DIFFUSION), H3I_DIFFUSION.slice(2));
  assert.deepEqual(h3ImageVaeItems(H3I_VAES), [H3I_VAES[1]]);
  assert.deepEqual(h3ImageUnetItems(["x\\Minimax_H3_Image_Pruned.safetensors", "x\\minimax_h3_image_vae_fp16.safetensors"]), ["x\\Minimax_H3_Image_Pruned.safetensors"]);
  assert.deepEqual(h3ImageUnetItems(["dir_minimax_h3_image\\other.safetensors"]), [], "only the file name counts, not a folder");
  assert.deepEqual(h3ImageVaeItems(["dir_vae\\minimax_h3_image_x.safetensors"]), [], "a folder named vae does not make a unet a vae");
  const m = h3ImageModels(H3I_DIFFUSION, H3I_VAES);
  assert.ok(h3ImageUnetItems(H3I_DIFFUSION).includes(m.unet));
  assert.ok(h3ImageVaeItems(H3I_VAES).includes(m.vae));
});

test("finding 4: the first landing on H3-Image starts with an empty LoRA stack", () => {
  const studio = [{ name: "old_video.safetensors", strength: 0.8, enabled: true }];
  const saved = h3ImageSaved({}, ["1:1"]);
  assert.deepEqual(saved.imgH3Loras, []);
  const rows = h3ImageLoraLoad("h3i", { mode: studio, h3i: saved.imgH3Loras });
  assert.deepEqual(rows, [{ name: "", strength: 1, enabled: false }]);
  assert.deepEqual(h3ImageLoraLoad("main", { mode: studio, h3i: [] }).map((l) => l.name), ["old_video.safetensors", ""]);
});

test("finding 4: each engine keeps its own LoRA stack when you switch", () => {
  const studio = [{ name: "studio.safetensors", strength: 1, enabled: true }];
  let store = { mode: studio, h3i: [] };
  const h3Loras = [{ name: "h3_image.safetensors", strength: 0.6, enabled: true }];
  store = h3ImageLoraStore("h3i", h3Loras, store);
  assert.deepEqual(store.mode, studio, "editing the H3-Image stack leaves the Studio stack alone");
  assert.deepEqual(store.h3i, h3Loras);
  store = h3ImageLoraStore("main", h3ImageLoraLoad("main", store), store);
  assert.deepEqual(store.mode, studio);
  assert.deepEqual(store.h3i, h3Loras, "switching back keeps the H3-Image stack too");
  assert.deepEqual(h3ImageLoraLoad("h3i", store).map((l) => l.name), ["h3_image.safetensors", ""]);
  const copy = h3ImageLoraStore("h3i", h3Loras, store);
  copy.h3i[0].strength = 9;
  assert.equal(h3Loras[0].strength, 0.6, "stacks are copies");
});

test("finding 4: the stack key follows mode and engine", () => {
  assert.equal(h3ImageStackKey("image", "h3i"), "h3i");
  assert.equal(h3ImageStackKey("image", "studio"), "main");
  assert.equal(h3ImageStackKey("t2v", "h3i"), "main");
  assert.deepEqual(h3LoraList([{ name: "a" }, null, {}, { name: "" }, "x"]), [{ name: "a" }]);
  assert.deepEqual(h3LoraRows(undefined), [{ name: "", strength: 1, enabled: false }]);
});

test("saved Image engine state is normalised", () => {
  const keys = Object.keys(IMG_ASPECT_RATIOS);
  assert.deepEqual(h3ImageSaved(undefined, keys), { imgEngine: "auto", imgH3MP: 4, imgH3Aspect: "1:1", imgH3Loras: [], sheetStyle: "ref" });
  assert.deepEqual(h3ImageSaved({ imgEngine: "bogus", imgH3MP: "7", imgH3Aspect: "constructor" }, keys), { imgEngine: "auto", imgH3MP: 4, imgH3Aspect: "1:1", imgH3Loras: [], sheetStyle: "ref" });
  assert.equal(h3ImageSaved({ imgEngine: "studio" }, keys).imgEngine, "studio");
  assert.equal(h3ImageSaved({ imgEngine: "h3i" }, keys).imgEngine, "h3i");
  assert.equal(h3ImageSaved({ imgH3MP: "8" }, keys).imgH3MP, 8);
  assert.equal(h3ImageSaved({ imgH3Aspect: keys[2] }, keys).imgH3Aspect, keys[2]);
  assert.equal(h3ImageSaved({ imgH3Aspect: "toString" }, keys).imgH3Aspect, "1:1");
  assert.deepEqual(h3ImageSaved({ imgH3Loras: "nope" }, keys).imgH3Loras, []);
});

test("nit: an unknown edit source size is not recorded as a canvas size", () => {
  assert.equal(h3ImageSizeLabel(2368, 1760), "2368x1760");
  assert.equal(h3ImageSizeLabel(0, 0), "source size");
  assert.equal(h3ImageSizeLabel(undefined, undefined), "source size");
  assert.equal(h3ImageSizeLabel(NaN, 1024), "source size");
});

test("the bundle copy of the prompt placeholders matches h3_helpers", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  const start = bundle.indexOf("const PROMPT_DISCOVER_TIP=");
  const end = bundle.indexOf("\nconst TEMPLATES");
  assert.ok(start > 0 && end > start, "bundle must declare the placeholders");
  const copy = new Function(`${bundle.slice(start, end)}\nreturn { PROMPT_DISCOVER_TIP, PROMPT_PLACEHOLDERS, promptPlaceholder };`)();
  assert.equal(copy.PROMPT_DISCOVER_TIP, PROMPT_DISCOVER_TIP);
  assert.deepEqual(copy.PROMPT_PLACEHOLDERS, PROMPT_PLACEHOLDERS);
  const modes = [...Object.keys(PROMPT_PLACEHOLDERS).filter((k) => k !== "image" && k !== "imageH3i"), "image", ...REMOVED_MODES, "old_mode", "__proto__", "toString", undefined];
  for (const mode of modes) {
    for (const sub of ["t2i", "edit", "refmix", "nope", "constructor", undefined]) {
      for (const engine of [undefined, "studio", "h3i"]) {
        assert.equal(copy.promptPlaceholder(mode, sub, engine), promptPlaceholder(mode, sub, engine), `${mode}/${sub}/${engine}`);
      }
    }
  }
});

const SHEET_REFS = ["a.png", "b.png", "c.png"];

test("character sheet: the sub-mode builds a 3:2 sheet and its own prompt from the pictures", () => {
  const { wf, width, height } = h3ImagePatch(H3I_TEMPLATE, { ...H3I_OPTS, sub: "sheet", style: "ref", refs: SHEET_REFS, ratio: 16 / 9, mp: 4, prompt: "Mara, an elf ranger" });
  assert.equal(H3I_SHEET_RATIO, 1.5);
  assert.deepEqual({ width, height }, { width: 2496, height: 1664 });
  assert.equal(wf["4"].inputs.width, 2496);
  assert.equal(wf["4"].inputs.height, 1664);
  assert.deepEqual(["200", "201", "202"].map((id) => wf[id].inputs.image), SHEET_REFS);
  assert.deepEqual(wf["4"].inputs["images.image_3"], ["202", 0]);
  assert.equal(wf["4"].inputs["images.image_4"], undefined);
  const prompt = wf["4"].inputs.prompt;
  assert.ok(prompt.startsWith("A professional character turnaround reference sheet. <Picture 1>, <Picture 2> and <Picture 3> all show one and the same character: Mara, an elf ranger."));
  assert.ok(prompt.includes("LEFT BLOCK") && prompt.includes("RIGHT COLUMN"));
  assert.ok(prompt.includes("Draw every panel in exactly the same visual style as <Picture 1>"));
  assertLinksResolve(wf);
});

test("character sheet: the real style swaps the style sentence and the count shapes the picture labels", () => {
  const real = h3ImageSheetPrompt("A pilot.", 1, "real");
  assert.ok(real.includes("<Picture 1> shows one and the same character: A pilot. Keep the exact face"));
  assert.ok(real.includes("photorealistic studio photographs"));
  assert.ok(!real.includes("same visual style as <Picture 1>"));
  assert.ok(real.includes("from the picture."));
  const many = h3ImageSheetPrompt("", 20, "ref");
  assert.ok(many.includes("<Picture 8> and <Picture 9> all show"));
  assert.ok(!many.includes("<Picture 10>"));
  assert.ok(many.includes("one and the same character. Keep"));
  assert.ok(h3ImageSheetPrompt("x @Image2", 2, "ref").includes("x <Picture 2>."));
  assert.equal(h3ImageSheetPrompt("a", NaN, "ref"), h3ImageSheetPrompt("a", 1, "ref"));
});

test("character sheet: other sub-modes keep their own prompt and ratio", () => {
  const { wf, width, height } = h3ImagePatch(H3I_TEMPLATE, { ...H3I_OPTS, sub: "refmix", style: "real", refs: SHEET_REFS, ratio: 1, mp: 4, prompt: "plain" });
  assert.equal(wf["4"].inputs.prompt, "plain");
  assert.deepEqual({ width, height }, { width: 2048, height: 2048 });
});

test("character sheet: only the H3-Image engine can run it", () => {
  assert.equal(h3ImageSubAvailable("sheet", "h3i"), true);
  assert.equal(h3ImageSubAvailable("sheet", "studio"), false);
  for (const sub of ["t2i", "edit", "refmix"]) for (const e of ["h3i", "studio"]) assert.equal(h3ImageSubAvailable(sub, e), true);
  assert.equal(h3ImageSheetNote({ available: true }, "auto"), "");
  assert.equal(h3ImageSheetNote({ available: true }, "h3i"), "");
  assert.ok(h3ImageSheetNote({ available: true }, "studio").includes("H3-Image"));
  assert.equal(h3ImageSheetNote({ available: false, reason: "files" }, "auto"), h3ImageNote({ available: false, reason: "files" }));
});

test("character sheet: the style choice is restored and the old Sheet style carries over", () => {
  const keys = ["1:1"];
  assert.equal(h3ImageSaved({}, keys).sheetStyle, "ref");
  assert.equal(h3ImageSaved({ sheetStyle: "real" }, keys).sheetStyle, "real");
  assert.equal(h3ImageSaved({ sheetStyle: "junk" }, keys).sheetStyle, "ref");
  assert.equal(h3ImageSaved({ chsStyle: "real" }, keys).sheetStyle, "real");
  assert.equal(h3ImageSaved({ sheetStyle: "ref", chsStyle: "real" }, keys).sheetStyle, "ref");
});

test("character sheet: an old Sheet state opens Image > Character sheet", () => {
  const old = {
    mode: "charsheet",
    prompt: "Mara",
    refImages: ["a.png", "", "b.png"],
    refImageSizes: { "a.png": { w: 100, h: 200 } },
    refVideos: ["v.mp4"],
    refAudios: ["a.wav"],
    chsStyle: "real",
    chsPanels: 4,
    steps: 25,
    quality: "high",
    samplerName: "euler",
    schedulerName: "linear_quadratic",
    resolution: "1024x576",
    duration: 5,
    loras: [{ name: "x" }],
    seed: 11,
    modeSettings: { charsheet: { steps: 25 }, image: { steps: 6, samplerName: "res_multistep" } },
    fitCfg: { charsheet: { a: 1 }, mask: { b: 2 } },
  };
  const out = migrateSavedState(old);
  assert.equal(out.mode, "image");
  assert.equal(out.imgSub, "sheet");
  assert.deepEqual(out.sheetRefs, ["a.png", "b.png"]);
  assert.equal(out.sheetStyle, "real");
  assert.equal(out.prompt, "Mara");
  assert.equal(out.seed, 11);
  assert.deepEqual(out.imgRefsSize, { "a.png": { w: 100, h: 200 } });
  assert.deepEqual([out.refImages, out.refVideos, out.refAudios], [[], [], []]);
  assert.equal(out.steps, 6);
  assert.equal(out.samplerName, "res_multistep");
  for (const k of ["quality", "schedulerName", "resolution", "duration", "loras"]) assert.equal(out[k], undefined, k);
  assert.deepEqual(Object.keys(out.modeSettings), ["image"]);
  assert.deepEqual(Object.keys(out.fitCfg), ["mask"]);
  assert.equal(old.mode, "charsheet");
  assert.equal(old.modeSettings.charsheet.steps, 25);
  assert.equal(migrateSavedState({ mode: "charsheet", chsStyle: "weird" }).sheetStyle, "ref");
  assert.deepEqual(migrateSavedState({ mode: "charsheet", refImages: new Array(12).fill("p.png") }).sheetRefs.length, 9);
  assert.ok(SHEET_RESET_KEYS.includes("steps") && SHEET_RESET_KEYS.includes("loras"));
});

test("character sheet: other saved states only lose their charsheet entries", () => {
  const saved = { mode: "r2v", prompt: "p", modeSettings: { charsheet: {}, r2v: { steps: 8 } }, fitCfg: { charsheet: {} } };
  const out = dropSheetEntries(saved);
  assert.deepEqual(Object.keys(out.modeSettings), ["r2v"]);
  assert.deepEqual(out.fitCfg, {});
  assert.equal(out.mode, "r2v");
  assert.equal(Object.keys(saved.modeSettings).length, 2);
  assert.deepEqual(migrateSavedState({ mode: "image", imgSub: "sheet", sheetRefs: ["a.png"] }).sheetRefs, ["a.png"]);
  assert.deepEqual(sheetStateToImage({ mode: "charsheet" }).sheetRefs, []);
});

test("character sheet: no Sheet tab, old history and Library entries keep their label", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes('charsheet:"Character Sheet"'), "the Library label for old sheet entries must stay");
  assert.ok(bundle.includes("if(src.mode===\"charsheet\") return sheetStateToImage(src);"), "an old Sheet state must migrate");
  assert.ok(!bundle.includes("_buildCharSheet"), "the video Sheet builder is gone");
  assert.ok(!bundle.includes("TEMPLATES.charsheet"), "the video Sheet template is gone");
  assert.ok(bundle.includes('sheet:"Character sheet"'), "the Image sub-mode label must exist");
  assert.ok(bundle.includes("style:S.sheetStyle"), "the style must reach the patch");
});

test("character sheet: the Sheet video templates are gone and the Discover presets moved", () => {
  const config = JSON.parse(readFileSync(resolve(root, "config.json"), "utf8"));
  assert.equal(config.prompt_templates.charsheet, undefined);
  assert.ok(config.prompt_templates.image_h3i.presets.some((p) => p.name === "Character sheet"));
  const r2v = config.prompt_templates.r2v.presets.find((p) => p.name === "360 turnaround");
  assert.ok(r2v, "the R2V Discover list needs the 360 turnaround preset");
  assert.ok(r2v.prompt.startsWith("subject_definitions:"));
  assert.ok(r2v.prompt.includes("full 360 degrees"));
  assert.ok(r2v.note.includes("5 s") && r2v.note.includes("portrait"));
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes("pr.note"), "Discover must show a preset note");
});

test("character sheet: the migrated Sheet prompt survives the per-mode restore", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  const start = bundle.indexOf("const _restoreModeStateBase=()=>{");
  assert.ok(start > 0, "the bundle must define _restoreModeStateBase");
  assert.ok(bundle.slice(start, start + 300).includes("if(ms.prompt!==undefined){ S.prompt=ms.prompt;"), "restore reads the prompt from the mode settings");
  const out = migrateSavedState({ mode: "charsheet", prompt: "Mara elf", modeSettings: { charsheet: { prompt: "old" }, image: { prompt: "a fox", steps: 6 } } });
  assert.equal(out.mode, "image");
  assert.equal(out.prompt, "Mara elf");
  assert.equal(out.modeSettings[out.mode].prompt, "Mara elf", "the restored prompt must be the Sheet prompt, not the old Image prompt");
  assert.equal(out.modeSettings.image.steps, 6);
  assert.equal(out.modeSettings.charsheet, undefined);
  assert.equal(migrateSavedState({ mode: "charsheet", prompt: "Mara" }).modeSettings.image.prompt, "Mara");
  assert.equal(migrateSavedState({ mode: "charsheet", prompt: "Mara", modeSettings: 5 }).modeSettings.image.prompt, "Mara");
  assert.equal(migrateSavedState({ mode: "charsheet", prompt: "Mara", modeSettings: { image: null } }).modeSettings.image.prompt, "Mara");
  assert.equal(migrateSavedState({ mode: "charsheet", prompt: "", modeSettings: { image: { prompt: "a fox" } } }).modeSettings.image.prompt, "");
  assert.equal(migrateSavedState({ mode: "charsheet" }).modeSettings.image.prompt, "");
});

test("character sheet: two pictures read 'both show' and one picture 'shows'", () => {
  assert.ok(h3ImageSheetPrompt("x", 2, "ref").includes("<Picture 1> and <Picture 2> both show one and the same character"));
  assert.ok(h3ImageSheetPrompt("x", 3, "ref").includes("<Picture 1>, <Picture 2> and <Picture 3> all show one and the same character"));
  assert.ok(h3ImageSheetPrompt("x", 1, "ref").includes("<Picture 1> shows one and the same character"));
});

test("character sheet: the engine switch, the disabled row and the separate picture lists are wired", () => {
  const bundle = readFileSync(bundlePath, "utf8");
  assert.ok(bundle.includes('if(S.imgSub==="sheet"&&S.imgEngine==="studio") S.imgSub="refmix";'), "switching the engine to Studio must fall back to Reference Mix");
  assert.ok(bundle.includes("{label:_imgModeKey.sheet,value:_imgModeKey.sheet,hint:ok?_SHEET_TIP:why,disabled:!ok}"), "the sheet row must carry the hint and the disabled flag");
  assert.ok(bundle.includes('const ok=h3ImageSubAvailable("sheet",_imgEngine());'), "the row is enabled only on the H3-Image engine");
  assert.ok(bundle.includes("if(dis){ r.style.opacity=\".45\"; r.style.cursor=\"not-allowed\";"), "a disabled row must look disabled");
  assert.ok(bundle.includes("r.onclick=()=>{if(dis)return;"), "a disabled row must not be clickable");
  assert.ok(bundle.includes("const _imgRefList=()=>S.imgSub===\"sheet\"?S.sheetRefs:S.imgRefs;"), "the sheet owns its own pictures");
  assert.ok(bundle.includes("(_imgRefList()||[]).slice(0,9)"), "the build must read the active list");
  assert.ok(!/S\.sheetRefs\s*=\s*S\.imgRefs|S\.imgRefs\s*=\s*S\.sheetRefs/.test(bundle), "the two lists must never alias each other");
  assert.ok(bundle.includes("sheetRefs:S.sheetRefs,sheetStyle:S.sheetStyle,"), "the sheet pictures are saved apart from the Reference Mix ones");
});

test("character sheet: a blocked sheet shows a hint and the dropdown closing hides the tooltip", () => {
  const bundle = readFileSync(bundlePath, "utf8").replace(/\r\n/g, "\n");
  assert.ok(bundle.includes('const subNote=(S.imgSub==="sheet"&&!h3ImageSubAvailable("sheet",eng))?(avail.available?h3ImageSheetNote(avail,S.imgEngine):_SHEET_TIP):"";'), "a saved sheet on a Studio only stack must still explain itself");
  assert.ok(bundle.includes("function hideInfoTip(){ if(_infoTipEl) _infoTipEl.style.display=\"none\"; }"), "one helper hides the tooltip");
  const dd = bundle.indexOf("function DD(items,selected,onChange){");
  const close = bundle.indexOf("  const close=()=>{\n    hideInfoTip();", dd);
  assert.ok(dd > 0 && close > dd, "closing the dropdown must hide the tooltip, the row is gone before mouseleave fires");
});
