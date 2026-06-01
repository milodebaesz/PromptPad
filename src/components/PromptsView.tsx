import { useEffect, useState } from "react";
import { Check, Copy, Download, ImageIcon, Sparkles, Square, SquareCheck, Terminal, Trash2, Wand2 } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Note, Prompt, Settings } from "../lib/types";
import { CATEGORY_LABEL } from "../lib/types";
import { createPrompt, deletePrompt, updatePrompt } from "../lib/db";
import { generatePrompt, refinePrompt, TEMPLATE_LABEL, type Template } from "../lib/openai";

const TEMPLATES = Object.keys(TEMPLATE_LABEL) as Template[];

export function PromptsView({
  settings,
  projectId,
  notes,
  prompts,
  onChanged,
  onError,
}: {
  settings: Settings;
  projectId: string;
  notes: Note[];
  prompts: Prompt[];
  onChanged: () => void;
  onError: (msg: string) => void;
}) {
  const [extra, setExtra] = useState("");
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [refineId, setRefineId] = useState<string | null>(null);
  const [refineText, setRefineText] = useState("");
  const [refining, setRefining] = useState(false);
  const [template, setTemplate] = useState<Template>("balanced");

  const openNotes = notes.filter((n) => n.status === "open");

  // Selectie synchroon houden met de open notities: nieuwe notities staan
  // standaard aangevinkt, verwijderde/afgevinkte vallen vanzelf weg.
  useEffect(() => {
    setSelected((prev) => {
      const next = new Set<string>();
      for (const n of openNotes) {
        if (prev.size === 0 || prev.has(n.id)) next.add(n.id);
      }
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notes]);

  const chosen = openNotes.filter((n) => selected.has(n.id));
  const allSelected = chosen.length === openNotes.length && openNotes.length > 0;

  function toggleNote(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(openNotes.map((n) => n.id)));
  }

  async function generate() {
    if (chosen.length === 0) return;
    setGenerating(true);
    try {
      const body = await generatePrompt(settings, chosen, extra.trim(), template);
      const title = (body.split("\n").find((l) => l.trim())?.replace(/^#+\s*/, "") ?? "Prompt").slice(0, 80);
      await createPrompt(settings, {
        project_id: projectId,
        title,
        body,
        note_ids: chosen.map((n) => n.id),
      });
      setExtra("");
      onChanged();
    } catch (e) {
      onError(String((e as Error).message ?? e));
    } finally {
      setGenerating(false);
    }
  }

  function flash(id: string) {
    setCopied(id);
    setTimeout(() => setCopied(null), 1500);
  }

  async function copy(p: Prompt) {
    await navigator.clipboard.writeText(p.body);
    flash(p.id);
  }

  // Bash-veilig: alles in enkele quotes, embedded quotes escapen. Newlines
  // blijven binnen enkele quotes letterlijk, dus dit werkt ook multiline.
  async function copyCommand(p: Prompt) {
    const cmd = `claude -p '${p.body.replaceAll("'", `'\\''`)}'`;
    await navigator.clipboard.writeText(cmd);
    flash(p.id + ":cmd");
  }

  function slug(s: string): string {
    return (
      s
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 50) || "prompt"
    );
  }

  function downloadBlob(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  }

  function download(p: Prompt) {
    downloadBlob(new Blob([p.body], { type: "text/markdown" }), `${slug(p.title)}.md`);
  }

  // Screenshots van de bron-notities bij deze prompt (done-notities staan ook
  // nog in de lijst; verwijderde vallen vanzelf weg).
  function shotsFor(p: Prompt): Note[] {
    return notes.filter((n) => p.note_ids.includes(n.id) && n.screenshot);
  }

  // JPEG data-URL → PNG-blob (klembord accepteert betrouwbaar alleen image/png).
  async function toPngBlob(dataUrl: string): Promise<Blob> {
    const img = new Image();
    await new Promise<void>((res, rej) => {
      img.onload = () => res();
      img.onerror = () => rej(new Error("kon afbeelding niet laden"));
      img.src = dataUrl;
    });
    const canvas = document.createElement("canvas");
    canvas.width = img.width;
    canvas.height = img.height;
    canvas.getContext("2d")!.drawImage(img, 0, 0);
    return new Promise((res) => canvas.toBlob((b) => res(b!), "image/png"));
  }

  async function copyImage(dataUrl: string, key: string) {
    try {
      const blob = await toPngBlob(dataUrl);
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      flash(key);
    } catch (e) {
      onError(`Kopiëren mislukt: ${String((e as Error).message ?? e)}`);
    }
  }

  function downloadImage(dataUrl: string, name: string) {
    fetch(dataUrl)
      .then((r) => r.blob())
      .then((b) => downloadBlob(b, name))
      .catch((e) => onError(String((e as Error).message ?? e)));
  }

  async function refine(p: Prompt) {
    if (!refineText.trim()) return;
    setRefining(true);
    try {
      const body = await refinePrompt(settings, p.body, refineText.trim());
      const title = (body.split("\n").find((l) => l.trim())?.replace(/^#+\s*/, "") ?? p.title).slice(0, 80);
      await updatePrompt(settings, p.id, { title, body });
      setRefineId(null);
      setRefineText("");
      onChanged();
    } catch (e) {
      onError(String((e as Error).message ?? e));
    } finally {
      setRefining(false);
    }
  }

  async function remove(p: Prompt) {
    try {
      await deletePrompt(settings, p.id);
      onChanged();
    } catch (e) {
      onError(String((e as Error).message ?? e));
    }
  }

  return (
    <div>
      <div className="border-b border-navy-800 p-3">
        {openNotes.length > 0 && (
          <div className="mb-2">
            <button
              onClick={toggleAll}
              className="mb-1 flex items-center gap-1.5 text-xs font-medium text-navy-300 hover:text-navy-100"
            >
              {allSelected ? <SquareCheck size={14} className="text-accent" /> : <Square size={14} />}
              {allSelected ? "Alles uitvinken" : "Alles aanvinken"}
            </button>
            <ul className="max-h-44 space-y-1 overflow-y-auto rounded-md border border-navy-800 bg-navy-900 p-1">
              {openNotes.map((n) => {
                const on = selected.has(n.id);
                return (
                  <li key={n.id}>
                    <button
                      onClick={() => toggleNote(n.id)}
                      className={`flex w-full items-start gap-2 rounded px-2 py-1.5 text-left text-xs transition-colors ${
                        on ? "bg-navy-800/70" : "hover:bg-navy-800/40"
                      }`}
                    >
                      {on ? (
                        <SquareCheck size={14} className="mt-0.5 shrink-0 text-accent" />
                      ) : (
                        <Square size={14} className="mt-0.5 shrink-0 text-navy-500" />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="mr-1.5 text-[10px] uppercase tracking-wide text-navy-500">
                          {CATEGORY_LABEL[n.category]}
                        </span>
                        <span className={on ? "text-navy-100" : "text-navy-400"}>{n.content}</span>
                      </span>
                      {n.screenshot && <ImageIcon size={12} className="mt-0.5 shrink-0 text-navy-500" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        <div className="mb-2 flex flex-wrap gap-1">
          {TEMPLATES.map((t) => (
            <button
              key={t}
              onClick={() => setTemplate(t)}
              className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                template === t ? "bg-accent text-white" : "bg-navy-800 text-navy-300 hover:bg-navy-700"
              }`}
            >
              {TEMPLATE_LABEL[t]}
            </button>
          ))}
        </div>
        <textarea
          value={extra}
          onChange={(e) => setExtra(e.target.value)}
          placeholder="Extra wens of focus (optioneel)…"
          rows={2}
          className="w-full resize-y rounded-md border border-navy-700 bg-navy-900 px-3 py-2 text-sm placeholder:text-navy-500 focus:border-accent focus:outline-none"
        />
        <button
          onClick={generate}
          disabled={generating || chosen.length === 0}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-md bg-accent px-3 py-2 text-sm font-medium text-white disabled:opacity-40"
        >
          <Sparkles size={15} />
          {generating
            ? "Genereren…"
            : `Genereer prompt uit ${chosen.length} notitie${chosen.length === 1 ? "" : "s"}`}
        </button>
      </div>

      {prompts.length === 0 ? (
        <div className="p-4 text-center text-sm text-navy-400">
          Nog geen prompts. Verzamel notities en genereer er hierboven één.
        </div>
      ) : (
        <ul className="space-y-3 p-3">
          {prompts.map((p) => (
            <li key={p.id} className="rounded-lg border border-navy-800 bg-navy-900">
              <div className="flex items-center gap-2 border-b border-navy-800 px-3 py-2">
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-navy-100">
                  {p.title}
                </span>
                <button
                  onClick={() => {
                    setRefineId(refineId === p.id ? null : p.id);
                    setRefineText("");
                  }}
                  className={refineId === p.id ? "text-accent" : "text-navy-400 hover:text-accent"}
                  title="Verfijnen"
                >
                  <Wand2 size={15} />
                </button>
                <button
                  onClick={() => copy(p)}
                  className="text-navy-400 hover:text-accent"
                  title="Kopiëren (markdown)"
                >
                  {copied === p.id ? <Check size={15} className="text-emerald-400" /> : <Copy size={15} />}
                </button>
                <button
                  onClick={() => copyCommand(p)}
                  className="text-navy-400 hover:text-accent"
                  title="Kopieer als claude -p commando"
                >
                  {copied === p.id + ":cmd" ? (
                    <Check size={15} className="text-emerald-400" />
                  ) : (
                    <Terminal size={15} />
                  )}
                </button>
                <button
                  onClick={() => download(p)}
                  className="text-navy-400 hover:text-accent"
                  title="Download als .md"
                >
                  <Download size={15} />
                </button>
                <button
                  onClick={() => remove(p)}
                  className="text-navy-600 hover:text-red-400"
                  title="Verwijderen"
                >
                  <Trash2 size={15} />
                </button>
              </div>
              {refineId === p.id && (
                <div className="border-b border-navy-800 p-2">
                  <textarea
                    value={refineText}
                    onChange={(e) => setRefineText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) refine(p);
                    }}
                    placeholder="Wat moet er anders aan deze prompt? (⌘/Ctrl+Enter)"
                    rows={2}
                    autoFocus
                    className="w-full resize-y rounded-md border border-navy-700 bg-navy-950 px-2 py-1.5 text-xs text-navy-100 placeholder:text-navy-500 focus:border-accent focus:outline-none"
                  />
                  <button
                    onClick={() => refine(p)}
                    disabled={refining || !refineText.trim()}
                    className="mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-md bg-accent px-2.5 py-1.5 text-xs font-medium text-white disabled:opacity-40"
                  >
                    <Wand2 size={13} />
                    {refining ? "Verfijnen…" : "Prompt bijwerken"}
                  </button>
                </div>
              )}
              <div className="max-h-72 overflow-auto px-3 py-2">
                <PromptBody body={p.body} />
              </div>
              {(() => {
                const shots = shotsFor(p);
                if (shots.length === 0) return null;
                return (
                  <div className="border-t border-navy-800 p-2.5">
                    <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-navy-300">
                      <ImageIcon size={12} />
                      {shots.length} screenshot{shots.length === 1 ? "" : "s"} — kopieer of download om in Claude Code te plakken
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {shots.map((n, i) => {
                        const key = `${p.id}:img:${n.id}`;
                        const name = `${slug(p.title)}-${i + 1}.png`;
                        return (
                          <div key={n.id} className="group relative">
                            <img
                              src={n.screenshot!}
                              alt={`screenshot ${i + 1}`}
                              className="h-16 rounded border border-navy-700"
                            />
                            <div className="absolute inset-x-0 bottom-0 flex justify-center gap-1 rounded-b bg-navy-950/80 py-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                              <button
                                onClick={() => copyImage(n.screenshot!, key)}
                                className="text-navy-200 hover:text-accent"
                                title="Kopieer afbeelding"
                              >
                                {copied === key ? (
                                  <Check size={13} className="text-emerald-400" />
                                ) : (
                                  <Copy size={13} />
                                )}
                              </button>
                              <button
                                onClick={() => downloadImage(n.screenshot!, name)}
                                className="text-navy-200 hover:text-accent"
                                title="Download afbeelding"
                              >
                                <Download size={13} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PromptBody({ body }: { body: string }) {
  return (
    <div className="text-xs leading-relaxed text-navy-200">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className="mb-1.5 text-sm font-semibold text-navy-50">{children}</h1>
          ),
          h2: ({ children }) => (
            <h2 className="mb-1 mt-2 text-[13px] font-semibold text-navy-100">{children}</h2>
          ),
          h3: ({ children }) => (
            <h3 className="mb-1 mt-2 text-xs font-semibold text-navy-100">{children}</h3>
          ),
          p: ({ children }) => <p className="mb-1.5">{children}</p>,
          ul: ({ children }) => <ul className="mb-1.5 ml-4 list-disc space-y-0.5">{children}</ul>,
          ol: ({ children }) => <ol className="mb-1.5 ml-4 list-decimal space-y-0.5">{children}</ol>,
          li: ({ children }) => <li className="pl-0.5">{children}</li>,
          strong: ({ children }) => <strong className="font-semibold text-navy-50">{children}</strong>,
          a: ({ children, href }) => (
            <a href={href} className="text-accent underline" target="_blank" rel="noreferrer">
              {children}
            </a>
          ),
          code: ({ children }) => (
            <code className="rounded bg-navy-950 px-1 py-0.5 font-mono text-[11px] text-navy-100">
              {children}
            </code>
          ),
          pre: ({ children }) => (
            <pre className="mb-1.5 overflow-auto rounded bg-navy-950 p-2 font-mono text-[11px] text-navy-100">
              {children}
            </pre>
          ),
        }}
      >
        {body}
      </ReactMarkdown>
    </div>
  );
}
