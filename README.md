# PromptPad

Een Chrome **side panel**-extensie die naast je web-app dockt. Tijdens het testen
leg je snel notities vast over **design** en **functionaliteit** (met context: URL,
geselecteerd element, screenshot). Met één klik zet OpenAI je notities om in een
kant-en-klare **prompt** die je in Claude Code / Cursor plakt.

## Stack
Vite · React 19 · TypeScript · Tailwind v4 · Supabase · OpenAI

## Eenmalige setup

1. **Dependencies + build**
   ```bash
   npm install
   npm run build        # bouwt naar dist/ (icons worden automatisch gegenereerd)
   ```

2. **Supabase-tabellen** — open je Supabase-project → SQL Editor → plak en run
   `supabase-schema.sql`. (Mag hetzelfde project als Goalflow zijn; tabellen
   hebben prefix `pp_`.)

3. **Extensie laden in Chrome**
   - Ga naar `chrome://extensions`
   - Zet **Developer mode** aan (rechtsboven)
   - **Load unpacked** → kies de `dist/`-map
   - Klik het PromptPad-icoon → het side panel opent

4. **Instellingen invullen** (bij eerste start automatisch zichtbaar):
   - Supabase URL + **publishable** key (niet de secret key)
   - OpenAI API-key (wordt alleen lokaal in `chrome.storage` bewaard)
   - Model (standaard `gpt-4o-mini`)

## Gebruik
1. Maak een **project** aan (bijv. "Goalflow").
2. Test je app. Typ een notitie, kies **Design / Functionaliteit / Overig**.
3. Voeg context toe: **Pagina** (URL+titel), **Element** (klik element aan op de
   pagina), of **Screenshot**.
4. Tab **Prompts** → *Genereer prompt* → kopiëren en plakken in je AI-tool.

## Ontwikkelen
```bash
npm run dev   # vite build --watch; herlaad de extensie in chrome://extensions na wijzigingen
```

## Beveiliging
Dit is een persoonlijke single-user tool. RLS staat uit en de OpenAI-key zit
lokaal in de extensie. Wil je publiceren of delen: zet Supabase-auth + RLS aan en
verplaats de OpenAI-call naar een Supabase Edge Function als proxy.
