import { useState } from "react";
import { Camera, Crosshair, Globe, Plus, X } from "lucide-react";
import type { Category, CapturedContext, Settings } from "../lib/types";
import { CATEGORY_LABEL } from "../lib/types";
import { createNote } from "../lib/db";
import { captureScreenshot, captureTabInfo, pickElement } from "../lib/capture";

const CATEGORIES: Category[] = ["design", "functionality", "other"];

const empty: CapturedContext = {
  url: null,
  title: null,
  selector: null,
  elementText: null,
  elementContext: null,
  screenshot: null,
};

export function NoteComposer({
  settings,
  projectId,
  onAdded,
  onError,
}: {
  settings: Settings;
  projectId: string;
  onAdded: () => void;
  onError: (msg: string) => void;
}) {
  const [content, setContent] = useState("");
  const [category, setCategory] = useState<Category>("design");
  const [ctx, setCtx] = useState<CapturedContext>(empty);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  async function grabPage() {
    setBusy("page");
    try {
      const info = await captureTabInfo();
      setCtx((c) => ({ ...c, url: info.url, title: info.title }));
    } catch (e) {
      onError(String((e as Error).message ?? e));
    } finally {
      setBusy(null);
    }
  }

  async function grabShot() {
    setBusy("shot");
    try {
      const shot = await captureScreenshot();
      const info = await captureTabInfo();
      setCtx((c) => ({ ...c, screenshot: shot, url: c.url ?? info.url, title: c.title ?? info.title }));
    } catch (e) {
      onError(String((e as Error).message ?? e));
    } finally {
      setBusy(null);
    }
  }

  async function grabElement() {
    setBusy("el");
    try {
      const el = await pickElement();
      if (el) {
        const info = await captureTabInfo();
        setCtx((c) => ({
          ...c,
          selector: el.selector,
          elementText: el.text,
          elementContext: el.context,
          url: c.url ?? info.url,
          title: c.title ?? info.title,
        }));
      }
    } catch (e) {
      onError(String((e as Error).message ?? e));
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    if (!content.trim()) return;
    setSaving(true);
    try {
      await createNote(settings, {
        project_id: projectId,
        category,
        content: content.trim(),
        url: ctx.url,
        page_title: ctx.title,
        element_selector: ctx.selector,
        element_text: ctx.elementText,
        element_context: ctx.elementContext,
        screenshot: ctx.screenshot,
      });
      setContent("");
      setCtx(empty);
      onAdded();
    } catch (e) {
      onError(String((e as Error).message ?? e));
    } finally {
      setSaving(false);
    }
  }

  const hasCtx = ctx.url || ctx.selector || ctx.screenshot;

  return (
    <div className="border-b border-navy-800 p-3">
      <div className="mb-2 flex gap-1">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            onClick={() => setCategory(c)}
            className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
              category === c
                ? "bg-accent text-white"
                : "bg-navy-800 text-navy-300 hover:bg-navy-700"
            }`}
          >
            {CATEGORY_LABEL[c]}
          </button>
        ))}
      </div>

      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) save();
        }}
        placeholder="Wat wil je anders? (⌘/Ctrl+Enter om op te slaan)"
        rows={3}
        className="w-full resize-y rounded-md border border-navy-700 bg-navy-900 px-3 py-2 text-sm text-navy-100 placeholder:text-navy-500 focus:border-accent focus:outline-none"
      />

      <div className="mt-2 flex flex-wrap gap-1.5">
        <CtxBtn onClick={grabPage} busy={busy === "page"} icon={<Globe size={13} />}>
          Pagina
        </CtxBtn>
        <CtxBtn onClick={grabElement} busy={busy === "el"} icon={<Crosshair size={13} />}>
          Element
        </CtxBtn>
        <CtxBtn onClick={grabShot} busy={busy === "shot"} icon={<Camera size={13} />}>
          Screenshot
        </CtxBtn>
      </div>

      {hasCtx && (
        <div className="mt-2 rounded-md bg-navy-900 p-2 text-xs text-navy-300">
          <div className="mb-1 flex items-center justify-between">
            <span className="font-medium text-navy-200">Context</span>
            <button onClick={() => setCtx(empty)} className="text-navy-400 hover:text-navy-100">
              <X size={12} />
            </button>
          </div>
          {ctx.title && <div className="truncate">📄 {ctx.title}</div>}
          {ctx.url && <div className="truncate text-navy-400">{ctx.url}</div>}
          {ctx.selector && <div className="truncate font-mono">🎯 {ctx.selector}</div>}
          {ctx.screenshot && (
            <img
              src={ctx.screenshot}
              alt="screenshot"
              className="mt-1 max-h-24 rounded border border-navy-700"
            />
          )}
        </div>
      )}

      <button
        onClick={save}
        disabled={saving || !content.trim()}
        className="mt-2 flex w-full items-center justify-center gap-2 rounded-md bg-navy-700 px-3 py-2 text-sm font-medium text-navy-50 hover:bg-navy-600 disabled:opacity-40"
      >
        <Plus size={15} />
        {saving ? "Opslaan…" : "Notitie opslaan"}
      </button>
    </div>
  );
}

function CtxBtn({
  onClick,
  busy,
  icon,
  children,
}: {
  onClick: () => void;
  busy: boolean;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      disabled={busy}
      className="flex items-center gap-1 rounded-md border border-navy-700 px-2 py-1 text-xs text-navy-200 hover:bg-navy-800 disabled:opacity-50"
    >
      {icon}
      {busy ? "…" : children}
    </button>
  );
}
