import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Category, Note, Project, Prompt, Settings } from "./types";

let client: SupabaseClient | null = null;
let cacheKey = "";

export function getClient(settings: Settings): SupabaseClient {
  const url = settings.supabaseUrl.trim().replace(/\/+$/, "");
  const key = url + settings.supabaseKey;
  if (!client || cacheKey !== key) {
    client = createClient(url, settings.supabaseKey.trim(), {
      auth: { persistSession: false },
    });
    cacheKey = key;
  }
  return client;
}

export async function listProjects(s: Settings): Promise<Project[]> {
  const { data, error } = await getClient(s)
    .from("pp_projects")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data as Project[];
}

export async function createProject(s: Settings, name: string): Promise<Project> {
  const { data, error } = await getClient(s)
    .from("pp_projects")
    .insert({ name })
    .select()
    .single();
  if (error) throw error;
  return data as Project;
}

export async function listNotes(s: Settings, projectId: string): Promise<Note[]> {
  const { data, error } = await getClient(s)
    .from("pp_notes")
    .select("*")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data as Note[];
}

export async function createNote(
  s: Settings,
  note: Omit<Note, "id" | "created_at" | "status">
): Promise<Note> {
  const { data, error } = await getClient(s)
    .from("pp_notes")
    .insert({ ...note, status: "open" })
    .select()
    .single();
  if (error) throw error;
  return data as Note;
}

export async function setNoteStatus(
  s: Settings,
  id: string,
  status: "open" | "done"
): Promise<void> {
  const { error } = await getClient(s).from("pp_notes").update({ status }).eq("id", id);
  if (error) throw error;
}

export async function updateNote(
  s: Settings,
  id: string,
  patch: Partial<Pick<Note, "content" | "category">>
): Promise<void> {
  const { error } = await getClient(s).from("pp_notes").update(patch).eq("id", id);
  if (error) throw error;
}

export async function deleteNote(s: Settings, id: string): Promise<void> {
  const { error } = await getClient(s).from("pp_notes").delete().eq("id", id);
  if (error) throw error;
}

export async function listPrompts(s: Settings, projectId: string): Promise<Prompt[]> {
  const { data, error } = await getClient(s)
    .from("pp_prompts")
    .select("*")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data as Prompt[];
}

export async function createPrompt(
  s: Settings,
  prompt: Omit<Prompt, "id" | "created_at">
): Promise<Prompt> {
  const { data, error } = await getClient(s)
    .from("pp_prompts")
    .insert(prompt)
    .select()
    .single();
  if (error) throw error;
  return data as Prompt;
}

export async function updatePrompt(
  s: Settings,
  id: string,
  patch: Partial<Pick<Prompt, "title" | "body">>
): Promise<void> {
  const { error } = await getClient(s).from("pp_prompts").update(patch).eq("id", id);
  if (error) throw error;
}

export async function deletePrompt(s: Settings, id: string): Promise<void> {
  const { error } = await getClient(s).from("pp_prompts").delete().eq("id", id);
  if (error) throw error;
}

export type { Category };
