-- Fay Live: registro dei PC centrali visibile da remoto (6 dic 2026)
-- Da incollare UNA volta in Supabase: SQL Editor -> New query -> incolla -> Run.
-- Si può rieseguire senza danni.
--
-- centrali           = una riga per PC centrale: ultimo segnale di vita e come sta (ogni minuto)
-- centrali_registro  = i fatti (avvio, blocco, FERMO, errori...) e le righe della finestra nera
-- I PC centrali possono solo AGGIUNGERE righe (e aggiornare la propria riga in "centrali"):
-- non possono cancellare né cambiare il registro.

create table if not exists public.centrali (
  pc        text primary key,          -- identificativo fisso del PC centrale
  nome_pc   text,                      -- nome di Windows del PC
  sede      text,                      -- sede della giornata in corso
  versione  text,                      -- versione del programma e della pagina
  acceso_il timestamptz,               -- quando è stato acceso il programma
  ultimo    timestamptz not null default now(),   -- ultimo segnale di vita
  stato     jsonb                      -- postazioni, disco, code, richieste lente...
);

create table if not exists public.centrali_registro (
  id    bigint generated always as identity primary key,
  pc    text not null,
  n     bigint not null,               -- numero progressivo sul PC (evita doppioni se un invio si ripete)
  t     timestamptz not null,
  tipo  text not null,                 -- avvio | chiuso | spento | blocco | pagina | errore | riga
  testo text,
  dati  jsonb,
  unique (pc, n)
);
create index if not exists centrali_registro_pc_t on public.centrali_registro (pc, t desc);

alter table public.centrali enable row level security;
alter table public.centrali_registro enable row level security;

drop policy if exists "centrali leggi" on public.centrali;
drop policy if exists "centrali scrivi" on public.centrali;
drop policy if exists "centrali aggiorna" on public.centrali;
drop policy if exists "registro leggi" on public.centrali_registro;
drop policy if exists "registro scrivi" on public.centrali_registro;

create policy "centrali leggi"    on public.centrali          for select to anon, authenticated using (true);
create policy "centrali scrivi"   on public.centrali          for insert to anon, authenticated with check (true);
create policy "centrali aggiorna" on public.centrali          for update to anon, authenticated using (true) with check (true);
create policy "registro leggi"    on public.centrali_registro for select to anon, authenticated using (true);
create policy "registro scrivi"   on public.centrali_registro for insert to anon, authenticated with check (true);

grant select, insert, update on public.centrali to anon, authenticated;
grant select, insert on public.centrali_registro to anon, authenticated;

-- Pulizia (facoltativa, quando serve spazio): togliere le righe della finestra nera più vecchie di 60 giorni
-- delete from public.centrali_registro where tipo = 'riga' and t < now() - interval '60 days';
