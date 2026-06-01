import { useState } from "react";
import { Check, Circle, Pencil, Trash2, X } from "lucide-react";
import type { Category, Note, Settings } from "../lib/types";
import { CATEGORY_LABEL } from "../lib/types";
import { deleteNote, setNoteStatus, updateNote } from "../lib/db";

const BADGE: Record<string, string> = {
  design: "bg-purple-500/20 text-purple-300",
  functionality: "bg-emerald-500/20 text-emerald-300",
  other: "bg-navy-700 text-navy-300",
};

const CATEGORIES: Category[] = ["design", "functionality", "other"];

export function NoteList({
  settings,
  notes,
  onChanged,
  onError,
}: {
  settings: Settings;
  notes: Note[];
  onChanged: () => void;
  onError: (msg: string) => void;
}) {
  const [editId, setEditId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [draftCat, setDraftCat] = useState<Category>("other");
  const [saving, setSaving] = useState(false);

  function startEdit(n: Note) {
    setEditId(n.id);
    setDraft(n.content);
    setDraftCat(n.category);
  }
  function cancelEdit() {
    setEditId(null);
    setDraft("");
  }
  async function saveEdit(n: Note) {
    if (!draft.trim()) return;
    setSaving(true);
    try {
      await updateNote(settings, n.id, { content: draft.trim(), category: draftCat });
      cancelEdit();
      onChanged();
    } catch (e) {
      onError(String((e as Error).message ?? e));
    } finally {
      setSaving(false);
    }
  }

  async function toggle(n: Note) {
    try {
      await setNoteStatus(settings, n.id, n.status === "done" ? "open" : "done");
      onChanged();
    } catch (e) {
      onError(String((e as Error).message ?? e));
    }
  }
  async function remove(n: Note) {
    try {
      await deleteNote(settings, n.id);
      onChanged();
    } catch (e) {
      onError(String((e as Error).message ?? e));
    }
  }

  if (notes.length === 0) {
    return (
      <div className="p-4 text-center text-sm text-navy-400">
        Nog geen notities. Test je app en leg hierboven je eerste observatie vast.
      </div>
    );
  }

  return (
    <ul className="divide-y divide-navy-800">
      {notes.map((n) => (
        <li key={n.id} className={`flex gap-2 px-3 py-2.5 ${n.status === "done" ? "opacity-50" : ""}`}>
          <button
            onClick={() => toggle(n)}
            className="mt-0.5 text-navy-400 hover:text-accent"
            title={n.status === "done" ? "Heropenen" : "Afvinken"}
          >
            {n.status === "done" ? <Check size={16} className="text-emerald-400" /> : <Circle size={16} />}
          </button>
          <div className="min-w-0 flex-1">
            {editId === n.id ? (
              <div>
                <div className="mb-1.5 flex gap-1">
                  {CATEGORIES.map((c) => (
                    <button
                      key={c}
                      onClick={() => setDraftCat(c)}
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors ${
                        draftCat === c ? "bg-accent text-white" : "bg-navy-800 text-navy-300 hover:bg-navy-700"
                      }`}
                    >
                      {CATEGORY_LABEL[c]}
                    </button>
                  ))}
                </div>
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) saveEdit(n);
                    if (e.key === "Escape") cancelEdit();
                  }}
                  rows={3}
                  autoFocus
                  className="w-full resize-y rounded-md border border-navy-700 bg-navy-900 px-2 py-1.5 text-sm text-navy-100 focus:border-accent focus:outline-none"
                />
                <div className="mt-1.5 flex gap-2">
                  <button
                    onClick={() => saveEdit(n)}
                    disabled={saving || !draft.trim()}
                    className="rounded-md bg-accent px-2.5 py-1 text-xs font-medium text-white disabled:opacity-40"
                  >
                    {saving ? "Opslaan…" : "Opslaan"}
                  </button>
                  <button
                    onClick={cancelEdit}
                    className="rounded-md px-2.5 py-1 text-xs text-navy-300 hover:bg-navy-800"
                  >
                    Annuleren
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="mb-1 flex items-center gap-2">
                  <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${BADGE[n.category]}`}>
                    {CATEGORY_LABEL[n.category]}
                  </span>
                  <span className="text-[10px] text-navy-500">
                    {new Date(n.created_at).toLocaleString("nl-NL", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <p className={`text-sm text-navy-100 ${n.status === "done" ? "line-through" : ""}`}>
                  {n.content}
                </p>
                {(n.page_title || n.element_selector) && (
                  <div className="mt-1 space-y-0.5 text-[11px] text-navy-400">
                    {n.page_title && <div className="truncate">📄 {n.page_title}</div>}
                    {n.element_selector && <div className="truncate font-mono">🎯 {n.element_selector}</div>}
                  </div>
                )}
                {n.screenshot && (
                  <img
                    src={n.screenshot}
                    alt="screenshot"
                    className="mt-1.5 max-h-20 rounded border border-navy-700"
                  />
                )}
              </>
            )}
          </div>
          {editId === n.id ? (
            <button
              onClick={cancelEdit}
              className="mt-0.5 text-navy-500 hover:text-navy-200"
              title="Sluiten"
            >
              <X size={15} />
            </button>
          ) : (
            <div className="flex flex-col gap-1.5">
              <button
                onClick={() => startEdit(n)}
                className="mt-0.5 text-navy-600 hover:text-accent"
                title="Bewerken"
              >
                <Pencil size={14} />
              </button>
              <button
                onClick={() => remove(n)}
                className="text-navy-600 hover:text-red-400"
                title="Verwijderen"
              >
                <Trash2 size={15} />
              </button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
