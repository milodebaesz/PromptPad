// Context-vastlegging vanuit het side panel: actief tabblad, screenshot en
// een interactieve element-picker (geïnjecteerd in de pagina).

async function getActiveTab(): Promise<chrome.tabs.Tab | null> {
  const [tab] = await chrome.tabs.query({
    active: true,
    lastFocusedWindow: true,
  });
  return tab ?? null;
}

export async function captureTabInfo(): Promise<{ url: string | null; title: string | null }> {
  const tab = await getActiveTab();
  return { url: tab?.url ?? null, title: tab?.title ?? null };
}

// Schaalt een data-URL terug naar max. `maxWidth` px breed en hercodeert als
// JPEG. Houdt de payload klein genoeg voor opslag in Supabase én voor de
// vision-call (een volledige PNG-schermafbeelding is al snel enkele MB's).
async function compress(dataUrl: string, maxWidth = 1100, quality = 0.72): Promise<string> {
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("kon screenshot niet decoderen"));
    img.src = dataUrl;
  });
  const scale = Math.min(1, maxWidth / img.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  const cx = canvas.getContext("2d");
  if (!cx) return dataUrl;
  cx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", quality);
}

export async function captureScreenshot(): Promise<string | null> {
  const tab = await getActiveTab();
  if (!tab?.windowId) return null;
  try {
    const raw = await chrome.tabs.captureVisibleTab(tab.windowId, { format: "png" });
    return await compress(raw);
  } catch (err) {
    console.error("screenshot faalde", err);
    return null;
  }
}

// Wordt geïnjecteerd in de pagina. Wacht op één klik en geeft selector + tekst
// terug. Highlight het element onder de muis tijdens het kiezen.
function pickElementInPage(): Promise<{ selector: string; text: string; context: string } | null> {
  return new Promise((resolve) => {
    const prev = document.body.style.cursor;
    const overlay = document.createElement("div");
    overlay.style.cssText =
      "position:fixed;z-index:2147483647;pointer-events:none;border:2px solid #5b8def;background:rgba(91,141,239,.15);border-radius:4px;transition:all .05s;";
    const hint = document.createElement("div");
    hint.textContent = "Klik een element — Esc om te annuleren";
    hint.style.cssText =
      "position:fixed;z-index:2147483647;left:50%;bottom:16px;transform:translateX(-50%);background:#11213c;color:#d9e2f1;padding:6px 12px;border-radius:99px;font:600 12px system-ui;pointer-events:none;box-shadow:0 4px 16px rgba(0,0,0,.4);";
    document.body.append(overlay, hint);
    document.body.style.cursor = "crosshair";

    function cssPath(el: Element): string {
      const parts: string[] = [];
      let node: Element | null = el;
      while (node && node.nodeType === 1 && parts.length < 5) {
        let part = node.nodeName.toLowerCase();
        if (node.id) {
          part += `#${node.id}`;
          parts.unshift(part);
          break;
        }
        const cls = (node.getAttribute("class") || "")
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((c) => `.${c}`)
          .join("");
        part += cls;
        parts.unshift(part);
        node = node.parentElement;
      }
      return parts.join(" > ");
    }

    function cleanup() {
      overlay.remove();
      hint.remove();
      document.body.style.cursor = prev;
      document.removeEventListener("mousemove", onMove, true);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("keydown", onKey, true);
    }
    function onMove(e: MouseEvent) {
      const el = e.target as Element;
      const r = el.getBoundingClientRect();
      overlay.style.left = `${r.left}px`;
      overlay.style.top = `${r.top}px`;
      overlay.style.width = `${r.width}px`;
      overlay.style.height = `${r.height}px`;
    }
    // Verzamelt voor het gekozen element de design-relevante computed styles en
    // een kort HTML-fragment, zodat de coding-assistent het element kan
    // terugvinden én de huidige vormgeving kent.
    function describe(el: Element): string {
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const props = [
        "display",
        "color",
        "background-color",
        "font-size",
        "font-weight",
        "font-family",
        "line-height",
        "padding",
        "margin",
        "border",
        "border-radius",
        "box-shadow",
      ];
      const styles = props
        .map((p) => [p, cs.getPropertyValue(p)] as const)
        .filter(([, v]) => v && v !== "none" && v !== "normal" && v !== "0px")
        .map(([p, v]) => `${p}: ${v.trim()}`)
        .join("; ");
      const html = (el as HTMLElement).outerHTML.replace(/\s+/g, " ").trim().slice(0, 400);
      return [
        `<${el.tagName.toLowerCase()}> ${Math.round(r.width)}×${Math.round(r.height)}px`,
        `styles: ${styles}`,
        `html: ${html}`,
      ].join("\n");
    }

    function onClick(e: MouseEvent) {
      e.preventDefault();
      e.stopPropagation();
      const el = e.target as Element;
      const result = {
        selector: cssPath(el),
        text: (el.textContent || "").trim().slice(0, 200),
        context: describe(el),
      };
      cleanup();
      resolve(result);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        cleanup();
        resolve(null);
      }
    }
    document.addEventListener("mousemove", onMove, true);
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKey, true);
  });
}

export async function pickElement(): Promise<{ selector: string; text: string; context: string } | null> {
  const tab = await getActiveTab();
  if (!tab?.id) return null;
  const [res] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: pickElementInPage,
  });
  return (res?.result as { selector: string; text: string; context: string } | null) ?? null;
}
