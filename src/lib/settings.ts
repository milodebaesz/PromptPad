import type { Settings } from "./types";

const KEY = "promptpad.settings";

const DEFAULTS: Settings = {
  supabaseUrl: "",
  supabaseKey: "",
  openaiKey: "",
  model: "gpt-4o-mini",
};

// Instellingen staan in chrome.storage.sync zodat ze meereizen met je
// Chrome-profiel naar andere PC's (vereist een vaste extensie-ID; zie de "key"
// in manifest.json). De data is klein (URL + keys + model) en past ruim binnen
// de sync-quota (8KB per item).
export async function loadSettings(): Promise<Settings> {
  const synced = await chrome.storage.sync.get(KEY);
  if (synced[KEY]) return { ...DEFAULTS, ...synced[KEY] };

  // Eenmalige migratie: oude lokaal opgeslagen instellingen overnemen en naar
  // sync schrijven, zodat de huidige PC niets kwijtraakt bij de overstap.
  const local = await chrome.storage.local.get(KEY);
  if (local[KEY]) {
    const merged = { ...DEFAULTS, ...local[KEY] };
    await chrome.storage.sync.set({ [KEY]: merged });
    return merged;
  }

  return { ...DEFAULTS };
}

export async function saveSettings(settings: Settings): Promise<void> {
  await chrome.storage.sync.set({ [KEY]: settings });
}

export function isConfigured(s: Settings): boolean {
  return Boolean(s.supabaseUrl && s.supabaseKey);
}
