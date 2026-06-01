import { useEffect, useState } from "react";
import { Settings as SettingsIcon, StickyNote, Sparkles } from "lucide-react";
import type { Category, Note, Project, Prompt, Settings } from "./lib/types";
import { CATEGORY_LABEL } from "./lib/types";
import { isConfigured, loadSettings } from "./lib/settings";
import { listNotes, listProjects, listPrompts } from "./lib/db";
import { SettingsView } from "./components/SettingsView";
import { ProjectBar } from "./components/ProjectBar";
import { NoteComposer } from "./components/NoteComposer";
import { NoteList } from "./components/NoteList";
import { PromptsView } from "./components/PromptsView";

type Tab = "notes" | "prompts";

export function App() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [prompts, setPrompts] = useState<Prompt[]>([]);
  const [tab, setTab] = useState<Tab>("notes");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadSettings().then((s) => {
      setSettings(s);
      if (!isConfigured(s)) setShowSettings(true);
    });
  }, []);

  // Projecten laden zodra config klaar is
  useEffect(() => {
    if (!settings || !isConfigured(settings)) return;
    listProjects(settings)
      .then((ps) => {
        setProjects(ps);
        setProjectId((cur) => cur ?? ps[0]?.id ?? null);
      })
      .catch((e) => setError(String(e.message ?? e)));
  }, [settings]);

  async function refreshNotes() {
    if (!settings || !projectId) return;
    try {
      setNotes(await listNotes(settings, projectId));
    } catch (e) {
      setError(String((e as Error).message ?? e));
    }
  }
  async function refreshPrompts() {
    if (!settings || !projectId) return;
    try {
      setPrompts(await listPrompts(settings, projectId));
    } catch (e) {
      setError(String((e as Error).message ?? e));
    }
  }

  useEffect(() => {
    refreshNotes();
    refreshPrompts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, settings]);

  if (!settings) {
    return <div className="p-4 text-sm text-navy-300">Laden…</div>;
  }

  if (showSettings || !isConfigured(settings)) {
    return (
      <SettingsView
        settings={settings}
        onSaved={(s) => {
          setSettings(s);
          setShowSettings(false);
        }}
        onClose={isConfigured(settings) ? () => setShowSettings(false) : undefined}
      />
    );
  }

  return (
    <div className="flex h-full flex-col bg-navy-950">
      <header className="flex items-center gap-2 border-b border-navy-800 px-3 py-2">
        <Sparkles size={18} className="text-accent" />
        <span className="font-semibold tracking-tight">PromptPad</span>
        <div className="ml-auto">
          <button
            onClick={() => setShowSettings(true)}
            className="rounded-md p-1.5 text-navy-300 hover:bg-navy-800 hover:text-navy-100"
            title="Instellingen"
          >
            <SettingsIcon size={16} />
          </button>
        </div>
      </header>

      <ProjectBar
        settings={settings}
        projects={projects}
        projectId={projectId}
        onSelect={setProjectId}
        onCreated={(p) => {
          setProjects((ps) => [p, ...ps]);
          setProjectId(p.id);
        }}
        onError={setError}
      />

      <nav className="flex gap-1 border-b border-navy-800 px-3">
        <TabButton active={tab === "notes"} onClick={() => setTab("notes")} icon={<StickyNote size={14} />}>
          Notities
        </TabButton>
        <TabButton active={tab === "prompts"} onClick={() => setTab("prompts")} icon={<Sparkles size={14} />}>
          Prompts
        </TabButton>
      </nav>

      {error && (
        <div className="mx-3 mt-2 rounded-md bg-red-950/60 px-3 py-2 text-xs text-red-300">
          {error}
          <button onClick={() => setError(null)} className="ml-2 underline">
            sluiten
          </button>
        </div>
      )}

      <main className="flex-1 overflow-y-auto">
        {!projectId ? (
          <div className="p-4 text-sm text-navy-300">
            Maak eerst een project aan om notities op te slaan.
          </div>
        ) : tab === "notes" ? (
          <>
            <NoteComposer
              settings={settings}
              projectId={projectId}
              onAdded={refreshNotes}
              onError={setError}
            />
            <CategoryCounts notes={notes} />
            <NoteList
              settings={settings}
              notes={notes}
              onChanged={refreshNotes}
              onError={setError}
            />
          </>
        ) : (
          <PromptsView
            settings={settings}
            projectId={projectId}
            notes={notes}
            prompts={prompts}
            onChanged={() => {
              refreshPrompts();
              refreshNotes();
            }}
            onError={setError}
          />
        )}
      </main>
    </div>
  );
}

const COUNT_DOT: Record<Category, string> = {
  design: "bg-purple-400",
  functionality: "bg-emerald-400",
  other: "bg-navy-400",
};

function CategoryCounts({ notes }: { notes: Note[] }) {
  const open = notes.filter((n) => n.status === "open");
  if (open.length === 0) return null;
  const cats: Category[] = ["design", "functionality", "other"];
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-navy-800 px-3 py-2 text-[11px] text-navy-400">
      <span className="font-medium text-navy-300">{open.length} open</span>
      {cats.map((c) => {
        const n = open.filter((x) => x.category === c).length;
        if (n === 0) return null;
        return (
          <span key={c} className="flex items-center gap-1">
            <span className={`h-1.5 w-1.5 rounded-full ${COUNT_DOT[c]}`} />
            {n} {CATEGORY_LABEL[c].toLowerCase()}
          </span>
        );
      })}
    </div>
  );
}

function TabButton({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm transition-colors ${
        active
          ? "border-accent text-navy-50"
          : "border-transparent text-navy-400 hover:text-navy-200"
      }`}
    >
      {icon}
      {children}
    </button>
  );
}
