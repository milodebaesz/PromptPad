export type Category = "design" | "functionality" | "other";

export interface Settings {
  supabaseUrl: string;
  supabaseKey: string;
  openaiKey: string;
  model: string;
}

export interface Project {
  id: string;
  name: string;
  created_at: string;
}

export interface Note {
  id: string;
  project_id: string;
  category: Category;
  content: string;
  url: string | null;
  page_title: string | null;
  element_selector: string | null;
  element_text: string | null;
  element_context: string | null; // computed styles + HTML-fragment van het gekozen element
  screenshot: string | null; // gecomprimeerde JPEG data-URL, meegestuurd naar het vision-model
  status: "open" | "done";
  created_at: string;
}

export interface Prompt {
  id: string;
  project_id: string;
  title: string;
  body: string;
  note_ids: string[];
  created_at: string;
}

export interface CapturedContext {
  url: string | null;
  title: string | null;
  selector: string | null;
  elementText: string | null;
  elementContext: string | null;
  screenshot: string | null; // data-URL, alleen in geheugen (niet opgeslagen)
}

export const CATEGORY_LABEL: Record<Category, string> = {
  design: "Design",
  functionality: "Functionaliteit",
  other: "Overig",
};
