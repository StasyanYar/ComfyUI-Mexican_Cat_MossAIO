export const STATE_PROP = "aioStudioState";
export const STATE_SCHEMA_VERSION = 2;

export const DEFAULT_STATE = {
  stateVersion: STATE_SCHEMA_VERSION,
  model: "", isGGUF: false, isDiffusion: true,
  clip: "", isClipGGUF: false, isClipStd: true, vae: "", turboLora: "None", turboLoraWeight: 1.0, turboLoraOn: true,
  loras: [
    { name: "None", weight: 1.0, on: false },
    { name: "None", weight: 1.0, on: false },
    { name: "None", weight: 1.0, on: false },
  ],
  mpx: 1.0, batch: 1, format: "9:16", mult: 16, width: 768, height: 1344,
  sampler: "euler", steps: 8, cfg: 1.0, denoise: 1.0,
  grainOn: false, grainIntensity: 0.05, grainScale: 3, grainTemp: 0, grainVignette: 0.15,
  seedvr2On: false, svrModel: "", svrVae: "", svrScale: 2.0, svrTile: 512, svrColor: "lab",
  slgOn: false, slgDouble: "", slgSingle: "22", slgStart: 0.0, slgEnd: 0.5,
  shiftOn: false, shiftVal: 5.0, shiftSampling: "flow",
  clearVram: true, clearRam: false,
  scheduler: "simple", prompt: "", negPrompt: "", promptStyle: "",
  llmMaxLen: 320, llmTemp: 0.7, llmSystemPrompt: "", refImage: null,
  seed: 1, seedFix: false, seedRandom: true,
  seedHistory: [],
  saveFormat: "PNG", saveMode: "Save", savePrefix: "ComfyUI",
  saveAddDate: false, saveAddModel: false, saveAddSeed: false, saveMeta: true,
  comparePos: 50,
  themeStyle: "obsidian", accentColor: "#f66744", lang: "ru",
  lastFinImg: null, lastBefImg: null, lastAftImg: null,
  batchFinImgs: [], batchBefImgs: [], batchAftImgs: [], batchIdx: 0,
  genHistory: [],
  layoutOn: true, layoutBg: true, layoutDraft: null, viewTab: "save",
  cam3dOn: false, cam3dYaw: 25, cam3dPitch: 15, cam3dDist: 1.0, cam3dRoll: 0,
};

export function migrateState(raw, savedTheme = {}) {
  const st = { ...DEFAULT_STATE, ...savedTheme, ...(raw && typeof raw === "object" ? raw : {}) };
  st.stateVersion = STATE_SCHEMA_VERSION;
  if (!Array.isArray(st.loras) || st.loras.length < 3) {
    st.loras = DEFAULT_STATE.loras.map((x) => ({ ...x }));
  }
  if (!Array.isArray(st.seedHistory)) st.seedHistory = [];
  if (!Array.isArray(st.genHistory)) st.genHistory = [];
  if (!Array.isArray(st.batchFinImgs)) st.batchFinImgs = [];
  if (!Array.isArray(st.batchBefImgs)) st.batchBefImgs = [];
  if (!Array.isArray(st.batchAftImgs)) st.batchAftImgs = [];
  if (typeof st.batchIdx !== "number" || !Number.isFinite(st.batchIdx)) st.batchIdx = 0;
  return st;
}

export function readState(node) {
  const raw = node?.properties?.[STATE_PROP];
  let savedTheme = {};
  try {
    savedTheme = JSON.parse(localStorage.getItem("aio_studio_theme") || "{}");
  } catch {}
  return migrateState(raw, savedTheme);
}

export function writeState(node, patch) {
  if (!node) return;
  node.properties = node.properties || {};
  const next = { ...readState(node), ...patch, stateVersion: STATE_SCHEMA_VERSION };
  node.properties[STATE_PROP] = next;
  if (patch.themeStyle !== undefined || patch.accentColor !== undefined || patch.lang !== undefined) {
    try {
      localStorage.setItem("aio_studio_theme", JSON.stringify({
        themeStyle: next.themeStyle,
        accentColor: next.accentColor,
        lang: next.lang,
      }));
    } catch {}
  }
  if (node._aioSyncOrig) node._aioSyncOrig();
  return next;
}

export class SessionImageStore {
  constructor() {
    this._map = new Map();
  }
  get(nodeId) {
    return this._map.get(nodeId) || null;
  }
  set(nodeId, value) {
    this._map.set(nodeId, value);
  }
  delete(nodeId) {
    this._map.delete(nodeId);
  }
}

export const SESSION_IMGS = new SessionImageStore();
