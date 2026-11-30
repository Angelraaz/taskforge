-- ============================================================================
-- TaskForge · Configuración de Seguridad Row Level Security (RLS) en Servidor
-- Ejecuta este script en el Editor SQL de tu panel de base de datos para:
-- 1. Asegurar columnas user_id y metadatos estilo Trello en boards, columns y cards.
-- 2. Activar Row Level Security (RLS) en todas las tablas de tareas.
-- 3. Aplicar políticas estrictas donde cada usuario autenticado solo puede
--    leer, crear, editar o eliminar sus propias tareas (auth.uid() = user_id).
-- ============================================================================

-- 1. Asegurar columnas necesarias en boards, columns y cards
ALTER TABLE public.boards
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) DEFAULT auth.uid(),
  ADD COLUMN IF NOT EXISTS workspace_name TEXT DEFAULT 'Espacio de trabajo AJRC',
  ADD COLUMN IF NOT EXISTS is_starred BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS members JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS invite_code TEXT;

ALTER TABLE public.columns
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) DEFAULT auth.uid(),
  ADD COLUMN IF NOT EXISTS color TEXT DEFAULT '#0079bf';

ALTER TABLE public.cards
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) DEFAULT auth.uid(),
  ADD COLUMN IF NOT EXISTS start_date TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS assignee_id TEXT,
  ADD COLUMN IF NOT EXISTS cover_color TEXT;

-- 2. Activar Row Level Security (RLS) en las tablas de tableros, columnas y tarjetas
ALTER TABLE public.boards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.columns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cards ENABLE ROW LEVEL SECURITY;

-- 3. Eliminar políticas previas si existen para evitar conflictos
DROP POLICY IF EXISTS "rls_boards_select_own" ON public.boards;
DROP POLICY IF EXISTS "rls_boards_insert_own" ON public.boards;
DROP POLICY IF EXISTS "rls_boards_update_own" ON public.boards;
DROP POLICY IF EXISTS "rls_boards_delete_own" ON public.boards;

DROP POLICY IF EXISTS "rls_columns_select_own" ON public.columns;
DROP POLICY IF EXISTS "rls_columns_insert_own" ON public.columns;
DROP POLICY IF EXISTS "rls_columns_update_own" ON public.columns;
DROP POLICY IF EXISTS "rls_columns_delete_own" ON public.columns;

DROP POLICY IF EXISTS "rls_cards_select_own" ON public.cards;
DROP POLICY IF EXISTS "rls_cards_insert_own" ON public.cards;
DROP POLICY IF EXISTS "rls_cards_update_own" ON public.cards;
DROP POLICY IF EXISTS "rls_cards_delete_own" ON public.cards;

-- 4. Políticas RLS estrictas por usuario autenticado (auth.uid() = user_id)

-- Tabla: boards
CREATE POLICY "rls_boards_select_own"
  ON public.boards FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "rls_boards_insert_own"
  ON public.boards FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "rls_boards_update_own"
  ON public.boards FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "rls_boards_delete_own"
  ON public.boards FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Tabla: columns (valida propiedad directa o por tablero padre)
CREATE POLICY "rls_columns_select_own"
  ON public.columns FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.boards b
      WHERE b.id = columns.board_id AND b.user_id = auth.uid()
    )
  );

CREATE POLICY "rls_columns_insert_own"
  ON public.columns FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.boards b
      WHERE b.id = columns.board_id AND b.user_id = auth.uid()
    )
  );

CREATE POLICY "rls_columns_update_own"
  ON public.columns FOR UPDATE
  TO authenticated
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.boards b
      WHERE b.id = columns.board_id AND b.user_id = auth.uid()
    )
  )
  WITH CHECK (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.boards b
      WHERE b.id = columns.board_id AND b.user_id = auth.uid()
    )
  );

CREATE POLICY "rls_columns_delete_own"
  ON public.columns FOR DELETE
  TO authenticated
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.boards b
      WHERE b.id = columns.board_id AND b.user_id = auth.uid()
    )
  );

-- Tabla: cards (tareas: auth.uid() = user_id)
CREATE POLICY "rls_cards_select_own"
  ON public.cards FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.columns c
      JOIN public.boards b ON b.id = c.board_id
      WHERE c.id = cards.column_id AND b.user_id = auth.uid()
    )
  );

CREATE POLICY "rls_cards_insert_own"
  ON public.cards FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.columns c
      JOIN public.boards b ON b.id = c.board_id
      WHERE c.id = cards.column_id AND b.user_id = auth.uid()
    )
  );

CREATE POLICY "rls_cards_update_own"
  ON public.cards FOR UPDATE
  TO authenticated
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.columns c
      JOIN public.boards b ON b.id = c.board_id
      WHERE c.id = cards.column_id AND b.user_id = auth.uid()
    )
  )
  WITH CHECK (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.columns c
      JOIN public.boards b ON b.id = c.board_id
      WHERE c.id = cards.column_id AND b.user_id = auth.uid()
    )
  );

CREATE POLICY "rls_cards_delete_own"
  ON public.cards FOR DELETE
  TO authenticated
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM public.columns c
      JOIN public.boards b ON b.id = c.board_id
      WHERE c.id = cards.column_id AND b.user_id = auth.uid()
    )
  );
