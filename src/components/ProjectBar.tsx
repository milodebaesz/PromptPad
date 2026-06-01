import { useState } from "react";
import { Plus } from "lucide-react";
import type { Project, Settings } from "../lib/types";
import { createProject } from "../lib/db";

export function ProjectBar({
  settings,
  projects,
  projectId,
  onSelect,
  onCreated,
  onError,
}: {
  settings: Settings;
  projects: Project[];
  projectId: string | null;
  onSelect: (id: string) => void;
  onCreated: (p: Project) => void;
  onError: (msg: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function add() {
    if (!name.trim()) return;
    setBusy(true);
    try {
      const p = await createProject(settings, name.trim());
      onCreated(p);
      setName("");
      setAdding(false);
    } catch (e) {
      onError(String((e as Error).message ?? e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-2 border-b border-navy-800 px-3 py-2">
      {adding ? (
        <>
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") add();
              if (e.key === "Escape") setAdding(false);
            }}
            placeholder="Projectnaam…"
            className="flex-1 rounded-md border border-navy-700 bg-navy-900 px-2 py-1 text-sm focus:border-accent focus:outline-none"
          />
          <button
            onClick={add}
            disabled={busy}
            className="rounded-md bg-accent px-2 py-1 text-sm text-white disabled:opacity-40"
          >
            OK
          </button>
        </>
      ) : (
        <>
          <select
            value={projectId ?? ""}
            onChange={(e) => onSelect(e.target.value)}
            className="flex-1 rounded-md border border-navy-700 bg-navy-900 px-2 py-1 text-sm focus:border-accent focus:outline-none"
          >
            {projects.length === 0 && <option value="">Geen projecten</option>}
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <button
            onClick={() => setAdding(true)}
            className="flex items-center gap-1 rounded-md border border-navy-700 px-2 py-1 text-sm text-navy-200 hover:bg-navy-800"
            title="Nieuw project"
          >
            <Plus size={14} />
          </button>
        </>
      )}
    </div>
  );
}
