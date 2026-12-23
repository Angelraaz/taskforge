-- TaskForge: Tableros compartidos entre cuentas (incluyendo Google) con RLS en Supabase
-- Ejecuta este SQL en Supabase -> SQL Editor para que:
-- 1) Exista la columna "members" (jsonb) e "invite_code" (text) en "boards"
-- 2) Un usuario autenticado pueda leer y editar sus tableros Y los tableros donde su correo fue invitado

alter table public.boards
  add column if not exists members jsonb default '[]'::jsonb,
  add column if not exists invite_code text;

alter table public.boards enable row level security;
alter table public.columns enable row level security;
alter table public.cards enable row level security;

-- Helper: verifica si el correo del usuario autenticado aparece en boards.members
create or replace function public.is_board_member(target_members jsonb)
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from jsonb_array_elements(coalesce(target_members, '[]'::jsonb)) as m
    where lower(coalesce(m->>'email', '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- Políticas para boards (propietario o colaborador invitado por correo)
drop policy if exists "boards_owner_or_member_select" on public.boards;
create policy "boards_owner_or_member_select" on public.boards
  for select
  using (auth.uid() = user_id or public.is_board_member(members));

drop policy if exists "boards_owner_insert" on public.boards;
create policy "boards_owner_insert" on public.boards
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "boards_owner_or_member_update" on public.boards;
create policy "boards_owner_or_member_update" on public.boards
  for update
  using (auth.uid() = user_id or public.is_board_member(members))
  with check (auth.uid() = user_id or public.is_board_member(members));

drop policy if exists "boards_owner_delete" on public.boards;
create policy "boards_owner_delete" on public.boards
  for delete
  using (auth.uid() = user_id);

-- Políticas para columns (según acceso al tablero padre)
drop policy if exists "columns_board_access" on public.columns;
create policy "columns_board_access" on public.columns
  for all
  using (
    exists (
      select 1 from public.boards b
      where b.id = columns.board_id
        and (auth.uid() = b.user_id or public.is_board_member(b.members))
    )
  )
  with check (
    exists (
      select 1 from public.boards b
      where b.id = columns.board_id
        and (auth.uid() = b.user_id or public.is_board_member(b.members))
    )
  );

-- Políticas para cards (según acceso al tablero padre)
drop policy if exists "cards_board_access" on public.cards;
create policy "cards_board_access" on public.cards
  for all
  using (
    exists (
      select 1
      from public.columns c
      join public.boards b on b.id = c.board_id
      where c.id = cards.column_id
        and (auth.uid() = b.user_id or public.is_board_member(b.members))
    )
  )
  with check (
    exists (
      select 1
      from public.columns c
      join public.boards b on b.id = c.board_id
      where c.id = cards.column_id
        and (auth.uid() = b.user_id or public.is_board_member(b.members))
    )
  );
