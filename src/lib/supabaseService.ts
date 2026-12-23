import { supabase } from './supabase';
import { Board, BoardColumn, TaskCard, BoardMember } from '../types';
import { getJoinedBoardIds, saveJoinedBoardId, getInitialBoards } from './storage';
import { TrelloTemplate, buildBoardFromTemplate } from './trelloTemplates';

const LOCAL_CACHE_KEY = 'gtajrc_cloud_cache_v1';

/**
 * Helper to resolve current authenticated user_id for RLS enforcement (auth.uid() = user_id).
 */
async function getAuthenticatedUserId(): Promise<string | null> {
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return user?.id ?? null;
  } catch {
    return null;
  }
}

/**
 * Parses remote timestamp / string safely to avoid HTML5 input errors.
 */
function parseServerDueDate(raw: string | null | undefined): { dueDate: string; dueTime: string } {
  if (!raw) return { dueDate: '', dueTime: '' };
  const normalized = raw.replace(' ', 'T');
  const [datePart, rest] = normalized.split('T');
  const dueDate = datePart ? datePart.substring(0, 10) : '';
  const dueTime = rest ? rest.substring(0, 5) : '';
  return { dueDate, dueTime };
}

/**
 * Saves current boards to localStorage ONLY as a read-cache, never as the authoritative source.
 */
export function cacheBoardsLocally(userId: string, boards: Board[]) {
  try {
    localStorage.setItem(`${LOCAL_CACHE_KEY}_${userId}`, JSON.stringify(boards));
  } catch (err) {
    console.warn('Error al guardar caché local:', err);
  }
}

/**
 * Retrieves cached boards strictly as a placeholder while data is fetching.
 */
export function getLocalCachedBoards(userId: string): Board[] | null {
  try {
    const raw = localStorage.getItem(`${LOCAL_CACHE_KEY}_${userId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

/**
 * 1. SINGLE SOURCE OF TRUTH: Fetch authoritative data directly from the cloud database.
 * Respects RLS policies (auth.uid() = user_id) and loads boards owned or joined.
 */
export async function fetchAuthoritativeBoards(userId: string): Promise<Board[]> {
  try {
    // 1. Fetch user boards (enforcing user_id match)
    const { data: boardsData, error: boardsErr } = await supabase
      .from('boards')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true });

    if (boardsErr) {
      throw new Error(`Error al consultar tableros: ${boardsErr.message}`);
    }

    let allBoardsData = boardsData ? [...boardsData] : [];

    // 2. Fetch boards the user has joined via invite code (if RLS policy permits shared read)
    const joinedIds = getJoinedBoardIds();
    if (joinedIds.length > 0) {
      const missingIds = joinedIds.filter((id) => !allBoardsData.some((b) => b.id === id));
      if (missingIds.length > 0) {
        try {
          const { data: joinedData } = await supabase
            .from('boards')
            .select('*')
            .in('id', missingIds);
          if (joinedData) {
            allBoardsData = [...allBoardsData, ...joinedData];
          }
        } catch (jErr) {
          console.warn('Error al cargar tableros compartidos unidos:', jErr);
        }
      }
    }

    // If user has zero boards remotely, initialize a fresh default board directly
    if (allBoardsData.length === 0) {
      const defaultBoard = await createInitialSupabaseBoard(userId);
      cacheBoardsLocally(userId, [defaultBoard]);
      return [defaultBoard];
    }

    const loadedBoards: Board[] = [];

    for (const b of allBoardsData) {
      // 2. Fetch columns for this board
      const { data: colsData, error: colsErr } = await supabase
        .from('columns')
        .select('*')
        .eq('board_id', b.id)
        .order('position', { ascending: true });

      if (colsErr) {
        throw new Error(`Error al consultar columnas: ${colsErr.message}`);
      }

      const columns: BoardColumn[] = [];

      for (const c of colsData || []) {
        // 3. Fetch cards for this column
        const { data: cardsData, error: cardsErr } = await supabase
          .from('cards')
          .select('*')
          .eq('column_id', c.id)
          .order('position', { ascending: true });

        if (cardsErr) {
          throw new Error(`Error al consultar tareas: ${cardsErr.message}`);
        }

        const cards: TaskCard[] = (cardsData || []).map((k) => {
          const { dueDate, dueTime } = parseServerDueDate(k.due_date);
          const { dueDate: startDate, dueTime: startTime } = parseServerDueDate(k.start_date);
          return {
            id: k.id,
            columnId: c.id,
            text: k.text || '',
            description: k.description || '',
            startDate: startDate || undefined,
            startTime: startTime || undefined,
            dueDate,
            dueTime,
            completed: Boolean(k.completed),
            colorTag: k.color_tag || 'indigo',
            coverColor: k.cover_color || undefined,
            assigneeId: k.assignee_id || undefined,
            labels: Array.isArray(k.labels) ? k.labels : [],
            checklist: Array.isArray(k.checklist) ? k.checklist : [],
            position: k.position ?? 0,
            createdAt: k.created_at,
          };
        });

        columns.push({
          id: c.id,
          boardId: b.id,
          name: c.name,
          position: c.position,
          color: c.color || '#0079bf',
          cards,
        });
      }

      loadedBoards.push({
        id: b.id,
        name: b.name,
        description: b.description || '',
        backgroundColor: b.background_color || 'linear-gradient(135deg, #0079bf 0%, #026aa7 100%)',
        workspaceName: b.workspace_name || 'Espacio de trabajo AJRC',
        isStarred: Boolean(b.is_starred),
        columns,
        members: b.members || [
          {
            id: 'member-owner',
            name: 'Tú (Propietario)',
            email: 'usuario@taskforge.app',
            role: 'owner',
            avatarColor: '#0079bf',
            joinedAt: new Date().toISOString().slice(0, 10),
          },
        ],
        inviteCode: b.invite_code || `TASK-${b.id.slice(-4).toUpperCase()}`,
        createdAt: b.created_at,
      });
    }

    // Save to cache after confirming fresh remote data
    cacheBoardsLocally(userId, loadedBoards);
    return loadedBoards;
  } catch (err: unknown) {
    console.warn('Fallo al consultar datos remotos (modo sin conexión), revisando caché:', err);
    const cached = getLocalCachedBoards(userId);
    if (cached && cached.length > 0) {
      return cached;
    }
    throw err;
  }
}

/**
 * Creates default board structure directly in cloud database for a new user.
 */
async function createInitialSupabaseBoard(userId: string): Promise<Board> {
  const basePayload: Record<string, unknown> = {
    user_id: userId,
    name: 'Tablero Principal',
    description: 'Tablero sincronizado en tiempo real',
    background_color: 'linear-gradient(135deg, #0079bf 0%, #026aa7 100%)',
    workspace_name: 'Espacio de trabajo AJRC',
  };

  let { data: newBoard, error: bErr } = await supabase
    .from('boards')
    .insert(basePayload)
    .select()
    .single();

  if (bErr && bErr.message?.includes('workspace_name')) {
    delete basePayload.workspace_name;
    const retry = await supabase.from('boards').insert(basePayload).select().single();
    newBoard = retry.data;
    bErr = retry.error;
  }

  if (bErr || !newBoard) {
    throw new Error(`Error al inicializar tablero: ${bErr?.message}`);
  }

  const defaultColNames = [
    { name: 'Por hacer', color: '#0079bf' },
    { name: 'En curso', color: '#f59e0b' },
    { name: 'Listo', color: '#10b981' },
  ];

  const columns: BoardColumn[] = [];

  for (let i = 0; i < defaultColNames.length; i++) {
    const colPayload: Record<string, unknown> = {
      board_id: newBoard.id,
      user_id: userId,
      name: defaultColNames[i].name,
      position: i,
      color: defaultColNames[i].color,
    };

    let { data: colData, error: cErr } = await supabase
      .from('columns')
      .insert(colPayload)
      .select()
      .single();

    if (cErr && cErr.message?.includes('user_id')) {
      delete colPayload.user_id;
      const retryCol = await supabase.from('columns').insert(colPayload).select().single();
      colData = retryCol.data;
      cErr = retryCol.error;
    }

    if (!cErr && colData) {
      columns.push({
        id: colData.id,
        boardId: newBoard.id,
        name: colData.name,
        position: colData.position,
        color: colData.color,
        cards: [],
      });
    }
  }

  return {
    id: newBoard.id,
    name: newBoard.name,
    description: newBoard.description || '',
    backgroundColor: newBoard.background_color || 'linear-gradient(135deg, #0079bf 0%, #026aa7 100%)',
    workspaceName: newBoard.workspace_name || 'Espacio de trabajo AJRC',
    isStarred: false,
    columns,
  };
}

// ========================================================
// ROBUST ASYNC MUTATION FUNCTIONS (Cloud-first + RLS safe)
// ========================================================

/**
 * Create a new board remotely first.
 */
export async function createBoardInSupabase(
  userId: string,
  name: string,
  description = '',
  backgroundColor = 'linear-gradient(135deg, #0079bf 0%, #026aa7 100%)',
  workspaceName = 'Espacio de trabajo AJRC'
): Promise<Board> {
  const payload: Record<string, unknown> = {
    user_id: userId,
    name: name.trim(),
    description: description.trim(),
    background_color: backgroundColor,
    workspace_name: workspaceName,
  };

  let { data: boardData, error: bErr } = await supabase
    .from('boards')
    .insert(payload)
    .select()
    .single();

  if (bErr && bErr.message?.includes('workspace_name')) {
    delete payload.workspace_name;
    const retry = await supabase.from('boards').insert(payload).select().single();
    boardData = retry.data;
    bErr = retry.error;
  }

  if (bErr || !boardData) {
    throw new Error(`Error al crear tablero: ${bErr?.message}`);
  }

  const defaultCols = [
    { name: 'Por hacer', color: '#0079bf' },
    { name: 'En curso', color: '#f59e0b' },
    { name: 'Listo', color: '#10b981' },
  ];

  const columns: BoardColumn[] = [];
  for (let i = 0; i < defaultCols.length; i++) {
    const colPayload: Record<string, unknown> = {
      board_id: boardData.id,
      user_id: userId,
      name: defaultCols[i].name,
      position: i,
      color: defaultCols[i].color,
    };

    let { data: colData, error: cErr } = await supabase
      .from('columns')
      .insert(colPayload)
      .select()
      .single();

    if (cErr && cErr.message?.includes('user_id')) {
      delete colPayload.user_id;
      const retryCol = await supabase.from('columns').insert(colPayload).select().single();
      colData = retryCol.data;
      cErr = retryCol.error;
    }

    if (!cErr && colData) {
      columns.push({
        id: colData.id,
        boardId: boardData.id,
        name: colData.name,
        position: colData.position,
        color: colData.color,
        cards: [],
      });
    }
  }

  return {
    id: boardData.id,
    name: boardData.name,
    description: boardData.description || '',
    backgroundColor: boardData.background_color || backgroundColor,
    workspaceName: boardData.workspace_name || workspaceName,
    isStarred: false,
    columns,
    inviteCode: boardData.invite_code || `TASK-${boardData.id.slice(-4).toUpperCase()}`,
  };
}

/**
 * Instantiates a full template board directly in cloud storage.
 */
export async function createBoardFromTemplateInSupabase(
  userId: string,
  template: TrelloTemplate,
  customName?: string,
  workspaceName?: string
): Promise<Board> {
  const seedBoard = buildBoardFromTemplate(template, customName, workspaceName);

  const boardPayload: Record<string, unknown> = {
    user_id: userId,
    name: seedBoard.name,
    description: seedBoard.description,
    background_color: seedBoard.backgroundColor,
    workspace_name: seedBoard.workspaceName,
  };

  let { data: boardData, error: bErr } = await supabase
    .from('boards')
    .insert(boardPayload)
    .select()
    .single();

  if (bErr && bErr.message?.includes('workspace_name')) {
    delete boardPayload.workspace_name;
    const retry = await supabase.from('boards').insert(boardPayload).select().single();
    boardData = retry.data;
    bErr = retry.error;
  }

  if (bErr || !boardData) {
    throw new Error(`Error al crear plantilla: ${bErr?.message}`);
  }

  const persistedColumns: BoardColumn[] = [];

  for (let i = 0; i < seedBoard.columns.length; i++) {
    const colSeed = seedBoard.columns[i];
    const colPayload: Record<string, unknown> = {
      board_id: boardData.id,
      user_id: userId,
      name: colSeed.name,
      position: i,
      color: colSeed.color || '#0079bf',
    };

    let { data: colData, error: cErr } = await supabase
      .from('columns')
      .insert(colPayload)
      .select()
      .single();

    if (cErr && cErr.message?.includes('user_id')) {
      delete colPayload.user_id;
      const retryCol = await supabase.from('columns').insert(colPayload).select().single();
      colData = retryCol.data;
      cErr = retryCol.error;
    }

    if (cErr || !colData) continue;

    const persistedCards: TaskCard[] = [];
    for (let j = 0; j < colSeed.cards.length; j++) {
      const cardSeed = colSeed.cards[j];
      const dueDateFormatted = cardSeed.dueDate
        ? `${cardSeed.dueDate}T${cardSeed.dueTime || '10:00'}:00`
        : null;

      const cardPayload: Record<string, unknown> = {
        column_id: colData.id,
        user_id: userId,
        text: cardSeed.text,
        description: cardSeed.description || '',
        due_date: dueDateFormatted,
        completed: cardSeed.completed,
        color_tag: cardSeed.colorTag || 'indigo',
        cover_color: cardSeed.coverColor || null,
        labels: cardSeed.labels || [],
        checklist: cardSeed.checklist || [],
        position: j,
      };

      let { data: cardData, error: kErr } = await supabase
        .from('cards')
        .insert(cardPayload)
        .select()
        .single();

      if (kErr && (kErr.message?.includes('user_id') || kErr.message?.includes('cover_color'))) {
        delete cardPayload.user_id;
        delete cardPayload.cover_color;
        const retryCard = await supabase.from('cards').insert(cardPayload).select().single();
        cardData = retryCard.data;
        kErr = retryCard.error;
      }

      if (!kErr && cardData) {
        const { dueDate, dueTime } = parseServerDueDate(cardData.due_date);
        persistedCards.push({
          id: cardData.id,
          columnId: colData.id,
          text: cardData.text,
          description: cardData.description || '',
          dueDate,
          dueTime,
          completed: Boolean(cardData.completed),
          colorTag: cardData.color_tag || 'indigo',
          coverColor: cardData.cover_color || cardSeed.coverColor,
          labels: Array.isArray(cardData.labels) ? cardData.labels : [],
          checklist: Array.isArray(cardData.checklist) ? cardData.checklist : [],
          position: cardData.position ?? j,
        });
      }
    }

    persistedColumns.push({
      id: colData.id,
      boardId: boardData.id,
      name: colData.name,
      position: colData.position,
      color: colData.color,
      cards: persistedCards,
    });
  }

  return {
    id: boardData.id,
    name: boardData.name,
    description: boardData.description || '',
    backgroundColor: boardData.background_color || seedBoard.backgroundColor,
    workspaceName: boardData.workspace_name || seedBoard.workspaceName,
    isStarred: false,
    columns: persistedColumns,
    members: seedBoard.members,
    inviteCode: boardData.invite_code || `TASK-${boardData.id.slice(-4).toUpperCase()}`,
  };
}

/**
 * Update an existing board.
 */
export async function updateBoardInSupabase(
  boardId: string,
  updates: {
    name?: string;
    description?: string;
    backgroundColor?: string;
    workspaceName?: string;
    isStarred?: boolean;
  }
): Promise<void> {
  const payload: Record<string, unknown> = {};
  if (updates.name !== undefined) payload.name = updates.name.trim();
  if (updates.description !== undefined) payload.description = updates.description.trim();
  if (updates.backgroundColor !== undefined) payload.background_color = updates.backgroundColor;
  if (updates.workspaceName !== undefined) payload.workspace_name = updates.workspaceName;
  if (updates.isStarred !== undefined) payload.is_starred = updates.isStarred;

  const { error } = await supabase.from('boards').update(payload).eq('id', boardId);
  if (error) {
    if (error.message && (error.message.includes('workspace_name') || error.message.includes('is_starred'))) {
      delete payload.workspace_name;
      delete payload.is_starred;
      if (Object.keys(payload).length === 0) return;
      const { error: retryErr } = await supabase.from('boards').update(payload).eq('id', boardId);
      if (retryErr) throw new Error(`Error al actualizar tablero: ${retryErr.message}`);
      return;
    }
    throw new Error(`Error al actualizar tablero: ${error.message}`);
  }
}

/**
 * Persist updated collaborator list for a board in Supabase.
 */
export async function updateBoardMembersInSupabase(
  boardId: string,
  members: BoardMember[]
): Promise<void> {
  const { error } = await supabase
    .from('boards')
    .update({ members })
    .eq('id', boardId);

  if (error) {
    if (error.message && error.message.includes('members')) {
      console.warn('La columna "members" aún no existe en Supabase:', error.message);
      return;
    }
    throw new Error(`Error al guardar colaboradores: ${error.message}`);
  }
}

/**
 * Delete a board with safe cascading deletion of cards & columns.
 */
export async function deleteBoardInSupabase(boardId: string): Promise<void> {
  try {
    const { data: cols } = await supabase.from('columns').select('id').eq('board_id', boardId);
    if (cols && cols.length > 0) {
      const colIds = cols.map((c) => c.id);
      await supabase.from('cards').delete().in('column_id', colIds);
      await supabase.from('columns').delete().eq('board_id', boardId);
    }
  } catch (cleanErr) {
    console.warn('Error durante limpieza previa al eliminar tablero:', cleanErr);
  }

  const { error } = await supabase.from('boards').delete().eq('id', boardId);
  if (error) {
    throw new Error(`Error al eliminar tablero: ${error.message}`);
  }
}

/**
 * Create a new column first.
 */
export async function createColumnInSupabase(
  boardId: string,
  name: string,
  position: number,
  color = '#0079bf'
): Promise<BoardColumn> {
  const userId = await getAuthenticatedUserId();
  const payload: Record<string, unknown> = {
    board_id: boardId,
    name: name.trim(),
    position,
    color,
  };
  if (userId) payload.user_id = userId;

  let { data, error } = await supabase.from('columns').insert(payload).select().single();

  if (error && error.message?.includes('user_id')) {
    delete payload.user_id;
    const retry = await supabase.from('columns').insert(payload).select().single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) {
    throw new Error(`Error al crear columna: ${error?.message}`);
  }

  return {
    id: data.id,
    boardId: data.board_id,
    name: data.name,
    position: data.position,
    color: data.color,
    cards: [],
  };
}

/**
 * Update a column.
 */
export async function updateColumnInSupabase(
  columnId: string,
  updates: { name?: string; color?: string; position?: number }
): Promise<void> {
  const { error } = await supabase.from('columns').update(updates).eq('id', columnId);
  if (error) {
    throw new Error(`Error al actualizar columna: ${error.message}`);
  }
}

/**
 * Delete a column with safe cascading deletion of its cards.
 */
export async function deleteColumnInSupabase(columnId: string): Promise<void> {
  try {
    await supabase.from('cards').delete().eq('column_id', columnId);
  } catch (cleanErr) {
    console.warn('Error al limpiar tareas de la columna:', cleanErr);
  }

  const { error } = await supabase.from('columns').delete().eq('id', columnId);
  if (error) {
    throw new Error(`Error al eliminar columna: ${error.message}`);
  }
}

/**
 * Create a new card first (enforcing user_id for RLS).
 */
export async function createCardInSupabase(
  columnId: string,
  text: string,
  position: number
): Promise<TaskCard> {
  const userId = await getAuthenticatedUserId();
  const payload: Record<string, unknown> = {
    column_id: columnId,
    text: text.trim(),
    description: '',
    completed: false,
    color_tag: 'indigo',
    position,
    labels: [],
    checklist: [],
  };
  if (userId) payload.user_id = userId;

  let { data, error } = await supabase.from('cards').insert(payload).select().single();

  if (error && error.message?.includes('user_id')) {
    delete payload.user_id;
    const retry = await supabase.from('cards').insert(payload).select().single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) {
    throw new Error(`Error al crear tarea: ${error?.message}`);
  }

  const { dueDate, dueTime } = parseServerDueDate(data.due_date);

  return {
    id: data.id,
    columnId: data.column_id,
    text: data.text,
    description: data.description || '',
    dueDate,
    dueTime,
    completed: Boolean(data.completed),
    colorTag: data.color_tag || 'indigo',
    coverColor: data.cover_color || undefined,
    labels: data.labels || [],
    checklist: data.checklist || [],
    position: data.position ?? position,
  };
}

/**
 * Update a card with full type safety.
 */
export async function updateCardInSupabase(card: TaskCard): Promise<void> {
  const dueDateFormatted = card.dueDate
    ? card.dueDate + (card.dueTime ? `T${card.dueTime}:00` : 'T09:00:00')
    : null;
  const startDateFormatted = card.startDate
    ? card.startDate + (card.startTime ? `T${card.startTime}:00` : 'T09:00:00')
    : null;

  const payload: Record<string, unknown> = {
    column_id: card.columnId,
    text: card.text.trim(),
    description: card.description || '',
    due_date: dueDateFormatted,
    completed: card.completed,
    color_tag: card.colorTag || 'indigo',
    labels: card.labels || [],
    checklist: card.checklist || [],
    position: card.position ?? 0,
  };
  if (startDateFormatted) payload.start_date = startDateFormatted;
  if (card.assigneeId) payload.assignee_id = card.assigneeId;
  if (card.coverColor !== undefined) payload.cover_color = card.coverColor || null;

  const { error } = await supabase.from('cards').update(payload).eq('id', card.id);

  if (error) {
    if (
      error.message &&
      (error.message.includes('start_date') ||
        error.message.includes('assignee_id') ||
        error.message.includes('cover_color'))
    ) {
      delete payload.start_date;
      delete payload.assignee_id;
      delete payload.cover_color;
      const { error: retryErr } = await supabase.from('cards').update(payload).eq('id', card.id);
      if (retryErr) throw new Error(`Error al actualizar tarea: ${retryErr.message}`);
      return;
    }
    throw new Error(`Error al actualizar tarea: ${error.message}`);
  }
}

/**
 * Move a card to another column and optionally update its position.
 */
export async function moveCardColumnInSupabase(
  cardId: string,
  targetColumnId: string,
  newPosition?: number
): Promise<void> {
  const payload: { column_id: string; position?: number } = { column_id: targetColumnId };
  if (typeof newPosition === 'number') {
    payload.position = newPosition;
  }

  const { error } = await supabase.from('cards').update(payload).eq('id', cardId);

  if (error) {
    throw new Error(`Error al mover tarea: ${error.message}`);
  }
}

/**
 * Toggle completed state of a card.
 */
export async function toggleCardCompleteInSupabase(cardId: string, completed: boolean): Promise<void> {
  const { error } = await supabase.from('cards').update({ completed }).eq('id', cardId);

  if (error) {
    throw new Error(`Error al actualizar estado: ${error.message}`);
  }
}

/**
 * Delete a card.
 */
export async function deleteCardInSupabase(cardId: string): Promise<void> {
  const { error } = await supabase.from('cards').delete().eq('id', cardId);
  if (error) {
    throw new Error(`Error al eliminar tarea: ${error.message}`);
  }
}

/**
 * Escucha en tiempo real sobre public:tasks y sobre las tablas cards, columns y boards.
 */
export function subscribeToRealtimeChanges(onUpdate: (payload?: unknown) => void): () => void {
  const channel = supabase
    .channel('public:tasks')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'cards' },
      (payload) => {
        onUpdate(payload);
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'columns' },
      (payload) => {
        onUpdate(payload);
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'boards' },
      (payload) => {
        onUpdate(payload);
      }
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        console.log('[Realtime] Conectado exitosamente al canal public:tasks');
      }
    });

  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * Busca un tablero por código de invitación o ID (o caché local).
 */
export async function fetchBoardByInviteCodeOrId(
  codeOrId: string,
  currentMember?: BoardMember
): Promise<Board | null> {
  const cleanCode = codeOrId.trim();
  if (!cleanCode) return null;

  let b: any = null;
  try {
    const { data: byCode } = await supabase
      .from('boards')
      .select('*')
      .ilike('invite_code', cleanCode)
      .maybeSingle();
    b = byCode;
  } catch (err) {
    console.warn('Error buscando por código:', err);
  }

  if (!b) {
    try {
      const { data: byId } = await supabase
        .from('boards')
        .select('*')
        .eq('id', cleanCode)
        .maybeSingle();
      b = byId;
    } catch {
      // ignore
    }
  }

  if (!b) {
    const suffix = cleanCode.toUpperCase().replace(/^TASK-/, '');
    if (suffix.length >= 3) {
      try {
        const { data: bySuffix } = await supabase
          .from('boards')
          .select('*')
          .ilike('id', `%${suffix}%`)
          .maybeSingle();
        b = bySuffix;
      } catch {
        // ignore
      }
    }
  }

  if (!b) {
    const localBoards = getInitialBoards();
    const localMatch = localBoards.find(
      (lb) =>
        lb.inviteCode?.toUpperCase() === cleanCode.toUpperCase() ||
        lb.id.toUpperCase() === cleanCode.toUpperCase() ||
        `TASK-${lb.id.slice(-4).toUpperCase()}` === cleanCode.toUpperCase()
    );
    if (localMatch) {
      saveJoinedBoardId(localMatch.id);
      return localMatch;
    }
    return null;
  }

  if (currentMember) {
    try {
      const existingMembers: BoardMember[] = Array.isArray(b.members) ? [...b.members] : [];
      const alreadyMember = existingMembers.some(
        (m) =>
          (currentMember.email && m.email?.toLowerCase() === currentMember.email.toLowerCase()) ||
          m.id === currentMember.id
      );
      if (!alreadyMember) {
        const updatedMembers = [...existingMembers, currentMember];
        await supabase.from('boards').update({ members: updatedMembers }).eq('id', b.id);
        b.members = updatedMembers;
      }
    } catch (memErr) {
      console.warn('Error al registrar nuevo miembro:', memErr);
    }
  }

  try {
    const { data: colsData, error: colsErr } = await supabase
      .from('columns')
      .select('*')
      .eq('board_id', b.id)
      .order('position', { ascending: true });

    if (colsErr) throw colsErr;

    const columns: BoardColumn[] = [];
    for (const c of colsData || []) {
      const { data: cardsData, error: cardsErr } = await supabase
        .from('cards')
        .select('*')
        .eq('column_id', c.id)
        .order('position', { ascending: true });

      if (cardsErr) throw cardsErr;

      const cards: TaskCard[] = (cardsData || []).map((k) => {
        const { dueDate, dueTime } = parseServerDueDate(k.due_date);
        const { dueDate: startDate, dueTime: startTime } = parseServerDueDate(k.start_date);
        return {
          id: k.id,
          columnId: c.id,
          text: k.text || '',
          description: k.description || '',
          startDate: startDate || undefined,
          startTime: startTime || undefined,
          dueDate,
          dueTime,
          completed: Boolean(k.completed),
          colorTag: k.color_tag || 'indigo',
          coverColor: k.cover_color || undefined,
          assigneeId: k.assignee_id || undefined,
          labels: Array.isArray(k.labels) ? k.labels : [],
          checklist: Array.isArray(k.checklist) ? k.checklist : [],
          position: k.position ?? 0,
          createdAt: k.created_at,
        };
      });

      columns.push({
        id: c.id,
        boardId: b.id,
        name: c.name,
        position: c.position,
        color: c.color || '#0079bf',
        cards,
      });
    }

    const fullBoard: Board = {
      id: b.id,
      name: b.name,
      description: b.description || '',
      backgroundColor: b.background_color || 'linear-gradient(135deg, #0079bf 0%, #026aa7 100%)',
      workspaceName: b.workspace_name || 'Espacio de trabajo AJRC',
      isStarred: Boolean(b.is_starred),
      columns,
      members: b.members || [],
      inviteCode: b.invite_code || `TASK-${b.id.slice(-4).toUpperCase()}`,
      createdAt: b.created_at,
    };

    saveJoinedBoardId(fullBoard.id);
    return fullBoard;
  } catch (loadErr) {
    console.error('Error al cargar datos del tablero unido:', loadErr);
    return null;
  }
}
