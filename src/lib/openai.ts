import type { Note, Settings } from "./types";
import { CATEGORY_LABEL } from "./types";

const SYSTEM = `Je bent een assistent die ruwe test-notities van een ontwikkelaar omzet in één heldere, uitvoerbare prompt voor een AI-coding-assistent (zoals Claude Code of Cursor).

Regels:
- Schrijf in het Nederlands.
- Bundel de notities tot een logisch geheel, gegroepeerd per thema (design / functionaliteit).
- Wees concreet en imperatief: beschrijf wát er moet veranderen en waaróm, niet hoe je het zelf zou bouwen.
- Gebruik de meegegeven context (URL, paginatitel, geselecteerd element) om verwijzingen scherp te maken.
- Verzin geen functionaliteit die niet in de notities staat.
- Bij sommige notities is een schermafbeelding meegestuurd; gebruik die om design-feedback ("scheef", "te druk", "verkeerde kleur") concreet te maken, maar beschrijf alleen wat zichtbaar relevant is.
- Geef de output als markdown met een korte titelregel (# ...) gevolgd door duidelijke, genummerde wijzigingen.`;

export type Template = "balanced" | "bug" | "refactor" | "feature" | "design";

export const TEMPLATE_LABEL: Record<Template, string> = {
  balanced: "Algemeen",
  bug: "Bugfix",
  refactor: "Refactor",
  feature: "Feature",
  design: "Design",
};

const TEMPLATE_GUIDANCE: Record<Template, string> = {
  balanced: "",
  bug: "Focus: dit is een bugfix. Beschrijf per punt het verwachte vs. werkelijke gedrag en, waar mogelijk, reproductiestappen. Vraag de assistent de oorzaak te vinden, niet alleen het symptoom te plakken.",
  refactor: "Focus: dit is een refactor. Het zichtbare gedrag mag NIET veranderen. Beschrijf welke code schoner/leesbaarder/herbruikbaarder moet, en benoem expliciet dat functionaliteit identiek blijft.",
  feature: "Focus: dit is nieuwe functionaliteit. Beschrijf het gewenste eindgedrag en acceptatiecriteria, niet de implementatie. Benoem randgevallen die uit de notities blijken.",
  design: "Focus: dit is een UI/design-aanpassing. Wees concreet over visuele eigenschappen (spacing, kleur, typografie, uitlijning, states) en leun zwaar op de meegestuurde schermafbeeldingen.",
};

type ContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

const REFINE_SYSTEM = `Je herschrijft een bestaande prompt voor een AI-coding-assistent op basis van een aanvullende instructie van de ontwikkelaar.

Regels:
- Schrijf in het Nederlands.
- Behoud wat goed is; pas alleen aan wat de instructie vraagt.
- Lever de volledige, bijgewerkte prompt terug als markdown met een korte titelregel (# ...), niet alleen de wijziging.`;

async function chat(settings: Settings, messages: unknown[]): Promise<string> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${settings.openaiKey}`,
    },
    body: JSON.stringify({
      model: settings.model || "gpt-4o-mini",
      temperature: 0.4,
      messages,
    }),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`OpenAI-fout (${res.status}): ${txt.slice(0, 300)}`);
  }
  const json = await res.json();
  const content = json.choices?.[0]?.message?.content;
  if (!content) throw new Error("Leeg antwoord van OpenAI.");
  return content as string;
}

function notesToText(notes: Note[]): string {
  return notes
    .map((n, i) => {
      const parts = [`${i + 1}. [${CATEGORY_LABEL[n.category]}] ${n.content}`];
      if (n.page_title || n.url) parts.push(`   Pagina: ${n.page_title ?? ""} (${n.url ?? ""})`);
      if (n.element_selector) parts.push(`   Element: ${n.element_selector}`);
      if (n.element_text) parts.push(`   Elementtekst: "${n.element_text}"`);
      if (n.element_context) {
        parts.push(`   Elementdetails:\n${n.element_context.split("\n").map((l) => `     ${l}`).join("\n")}`);
      }
      return parts.join("\n");
    })
    .join("\n\n");
}

export async function generatePrompt(
  settings: Settings,
  notes: Note[],
  extraInstruction: string,
  template: Template = "balanced"
): Promise<string> {
  if (!settings.openaiKey) {
    throw new Error("Geen OpenAI API-key ingesteld (zie instellingen).");
  }

  const system = TEMPLATE_GUIDANCE[template]
    ? `${SYSTEM}\n\n${TEMPLATE_GUIDANCE[template]}`
    : SYSTEM;

  const intro =
    `Hier zijn mijn test-notities. Zet ze om in één prompt.\n\n${notesToText(notes)}` +
    (extraInstruction ? `\n\nExtra wens: ${extraInstruction}` : "");

  // Multimodaal: de tekst voorop, daarna per notitie met screenshot het beeld
  // (gelabeld met het notitienummer zodat het model de koppeling kan leggen).
  const userContent: ContentPart[] = [{ type: "text", text: intro }];
  notes.forEach((n, i) => {
    if (n.screenshot) {
      userContent.push({ type: "text", text: `Schermafbeelding bij notitie ${i + 1}:` });
      userContent.push({ type: "image_url", image_url: { url: n.screenshot } });
    }
  });

  return chat(settings, [
    { role: "system", content: system },
    { role: "user", content: userContent },
  ]);
}

export async function refinePrompt(
  settings: Settings,
  currentBody: string,
  instruction: string
): Promise<string> {
  if (!settings.openaiKey) {
    throw new Error("Geen OpenAI API-key ingesteld (zie instellingen).");
  }
  return chat(settings, [
    { role: "system", content: REFINE_SYSTEM },
    {
      role: "user",
      content: `Huidige prompt:\n\n${currentBody}\n\nPas hem aan: ${instruction}`,
    },
  ]);
}
