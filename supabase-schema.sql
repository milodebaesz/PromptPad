-- PromptPad — tabellen. Voer dit uit in de Supabase SQL-editor.
-- Prefix pp_ zodat het naast bestaande tabellen (bv. Goalflow) kan staan.

create table if not exists pp_projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists pp_notes (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references pp_projects(id) on delete cascade,
  category text not null check (category in ('design', 'functionality', 'other')),
  content text not null,
  url text,
  page_title text,
  element_selector text,
  element_text text,
  element_context text,
  screenshot text,
  status text not null default 'open' check (status in ('open', 'done')),
  created_at timestamptz not null default now()
);

create table if not exists pp_prompts (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references pp_projects(id) on delete cascade,
  title text not null,
  body text not null,
  note_ids uuid[] not null default '{}',
  created_at timestamptz not null default now()
);

-- Migratie voor bestaande installaties (kolom toevoegen als die nog ontbreekt).
alter table pp_notes add column if not exists screenshot text;
alter table pp_notes add column if not exists element_context text;

create index if not exists pp_notes_project_idx on pp_notes (project_id, created_at desc);
create index if not exists pp_prompts_project_idx on pp_prompts (project_id, created_at desc);

-- LET OP: RLS staat hieronder UIT. Dit is een persoonlijke single-user tool die
-- met de publishable key werkt. De data is daarmee leesbaar voor wie de key heeft.
-- Wil je het afschermen, zet dan RLS aan + voeg Supabase-auth toe aan de extensie.
alter table pp_projects disable row level security;
alter table pp_notes disable row level security;
alter table pp_prompts disable row level security;
