import { useState } from "react";
import { Save, X } from "lucide-react";
import type { Settings } from "../lib/types";
import { saveSettings } from "../lib/settings";

// Curated lijst; multimodale modellen bovenaan want PromptPad stuurt screenshots mee.
const MODELS = [
  { value: "gpt-4o-mini", label: "gpt-4o-mini — snel & goedkoop (vision)" },
  { value: "gpt-4o", label: "gpt-4o — sterker (vision)" },
  { value: "gpt-4.1-mini", label: "gpt-4.1-mini (vision)" },
  { value: "gpt-4.1", label: "gpt-4.1 — meest capabel (vision)" },
];

export function SettingsView({
  settings,
  onSaved,
  onClose,
}: {
  settings: Settings;
  onSaved: (s: Settings) => void;
  onClose?: () => void;
}) {
  const [form, setForm] = useState<Settings>(settings);
  const [saving, setSaving] = useState(false);
  const [customModel, setCustomModel] = useState(
    !MODELS.some((m) => m.value === settings.model)
  );

  function set<K extends keyof Settings>(k: K, v: Settings[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function save() {
    setSaving(true);
    await saveSettings(form);
    setSaving(false);
    onSaved(form);
  }

  return (
    <div className="flex h-full flex-col bg-navy-950">
      <header className="flex items-center gap-2 border-b border-navy-800 px-3 py-2">
        <span className="font-semibold">Instellingen</span>
        {onClose && (
          <button
            onClick={onClose}
            className="ml-auto rounded-md p-1.5 text-navy-300 hover:bg-navy-800"
          >
            <X size={16} />
          </button>
        )}
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto p-3 text-sm">
        <Field
          label="Supabase URL"
          hint="Dashboard → Settings → API"
          value={form.supabaseUrl}
          onChange={(v) => set("supabaseUrl", v)}
          placeholder="https://xxxx.supabase.co"
        />
        <Field
          label="Supabase publishable key"
          hint="De publieke (anon / publishable) key — geen secret key"
          value={form.supabaseKey}
          onChange={(v) => set("supabaseKey", v)}
          placeholder="sb_publishable_…"
          mono
        />
        <Field
          label="OpenAI API-key"
          hint="Wordt alleen lokaal opgeslagen en rechtstreeks naar OpenAI gestuurd"
          value={form.openaiKey}
          onChange={(v) => set("openaiKey", v)}
          placeholder="sk-…"
          mono
          type="password"
        />
        <label className="block">
          <span className="mb-1 block font-medium text-navy-200">Model</span>
          <select
            value={customModel ? "__custom__" : form.model}
            onChange={(e) => {
              if (e.target.value === "__custom__") {
                setCustomModel(true);
              } else {
                setCustomModel(false);
                set("model", e.target.value);
              }
            }}
            className="w-full rounded-md border border-navy-700 bg-navy-900 px-3 py-2 text-navy-100 focus:border-accent focus:outline-none"
          >
            {MODELS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
            <option value="__custom__">Aangepast…</option>
          </select>
          {customModel && (
            <input
              value={form.model}
              onChange={(e) => set("model", e.target.value)}
              placeholder="bijv. o4-mini"
              className="mt-1.5 w-full rounded-md border border-navy-700 bg-navy-900 px-3 py-2 font-mono text-xs text-navy-100 placeholder:text-navy-500 focus:border-accent focus:outline-none"
            />
          )}
        </label>

        <p className="rounded-md bg-navy-900 p-3 text-xs leading-relaxed text-navy-300">
          Eenmalig: voer het SQL-script <code className="text-navy-100">supabase-schema.sql</code>{" "}
          uit in je Supabase SQL-editor om de tabellen aan te maken.
        </p>
      </div>

      <footer className="border-t border-navy-800 p-3">
        <button
          onClick={save}
          disabled={saving || !form.supabaseUrl || !form.supabaseKey}
          className="flex w-full items-center justify-center gap-2 rounded-md bg-accent px-3 py-2 font-medium text-white disabled:opacity-40"
        >
          <Save size={16} />
          {saving ? "Opslaan…" : "Opslaan"}
        </button>
      </footer>
    </div>
  );
}

function Field({
  label,
  hint,
  value,
  onChange,
  placeholder,
  mono,
  type = "text",
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  mono?: boolean;
  type?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block font-medium text-navy-200">{label}</span>
      {hint && <span className="mb-1 block text-xs text-navy-400">{hint}</span>}
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full rounded-md border border-navy-700 bg-navy-900 px-3 py-2 text-navy-100 placeholder:text-navy-500 focus:border-accent focus:outline-none ${
          mono ? "font-mono text-xs" : ""
        }`}
      />
    </label>
  );
}
