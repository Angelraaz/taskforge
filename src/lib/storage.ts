import { Board, NotificationSettings, UserSession } from '../types';

const STORAGE_KEY = 'taskforge_app_state_v2';
const NOTIF_STORAGE_KEY = 'taskforge_notifications_config';

export const VIBRANT_COLORS = {
  indigo: { bg: 'bg-indigo-500', text: 'text-indigo-600 dark:text-indigo-400', border: 'border-indigo-400' },
  violet: { bg: 'bg-purple-500', text: 'text-purple-600 dark:text-purple-400', border: 'border-purple-400' },
  cyan: { bg: 'bg-cyan-500', text: 'text-cyan-600 dark:text-cyan-400', border: 'border-cyan-400' },
  emerald: { bg: 'bg-emerald-500', text: 'text-emerald-600 dark:text-emerald-400', border: 'border-emerald-400' },
  amber: { bg: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400', border: 'border-amber-400' },
  rose: { bg: 'bg-rose-500', text: 'text-rose-600 dark:text-rose-400', border: 'border-rose-400' },
};

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: false,
  sound: true,
  advanceDays: 1,
  notifiedIds: {},
};

export function getInitialBoards(): Board[] {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    } catch {
      // fallback to defaults
    }
  }

  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  const todayStr = `${yyyy}-${mm}-${dd}`;

  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;

  const defaultBoard: Board = {
    id: 'board-default-1',
    name: 'Proyecto Principal',
    description: 'Gestor de sprint, entregables y objetivos clave.',
    backgroundColor: 'linear-gradient(135deg, #0079bf 0%, #026aa7 100%)',
    accentColor: '#0079bf',
    workspaceName: 'Espacio de trabajo AJRC',
    isStarred: true,
    inviteCode: 'TASK-2100',
    members: [
      {
        id: 'member-ar',
        name: 'Ángel R. (AR)',
        email: 'angel@taskforge.app',
        role: 'owner',
        avatarColor: '#0079bf',
        joinedAt: todayStr,
      },
      {
        id: 'member-jc',
        name: 'Juan C. (JC)',
        email: 'juan@empresa.com',
        role: 'member',
        avatarColor: '#06b6d4',
        joinedAt: todayStr,
      },
    ],
    columns: [
      {
        id: 'col-1',
        boardId: 'board-default-1',
        name: 'Por Hacer',
        position: 0,
        color: '#0079bf',
        cards: [
          {
            id: 'card-1',
            columnId: 'col-1',
            text: 'Diseñar interfaz minimalista con portadas de color',
            description: 'Aplicar micro-animaciones fluidas, etiquetas de colores y excelente legibilidad.',
            startDate: todayStr,
            startTime: '09:00',
            dueDate: todayStr,
            dueTime: '18:00',
            completed: false,
            colorTag: 'indigo',
            coverColor: '#0079bf',
            assigneeId: 'member-ar',
            labels: [
              { id: 'lbl-1', name: 'UI / UX', color: '#c377e0' },
              { id: 'lbl-2', name: 'Prioridad Alta', color: '#eb5a46' },
            ],
            checklist: [
              { id: 'chk-1', text: 'Selector de vistas fluido', completed: true },
              { id: 'chk-2', text: 'Botón de mover columna accesible', completed: false },
              { id: 'chk-3', text: 'Soporte PWA Android e iOS', completed: false },
            ],
            position: 0,
          },
          {
            id: 'card-2',
            columnId: 'col-1',
            text: 'Conectar eventos con Google Calendar',
            description: 'Permitir que cada usuario conecte su calendario de Google y agende tareas.',
            dueDate: tomorrowStr,
            dueTime: '12:00',
            completed: false,
            colorTag: 'cyan',
            assigneeId: 'member-jc',
            labels: [
              { id: 'lbl-3', name: 'Google Calendar', color: '#00c2e0' },
              { id: 'lbl-4', name: 'Integración', color: '#61bd4f' },
            ],
            checklist: [
              { id: 'chk-4', text: 'Manifest.json con iconos optimizados', completed: true },
              { id: 'chk-5', text: 'Caché estático de assets', completed: true },
              { id: 'chk-6', text: 'Sincronización en segundo plano', completed: false },
            ],
            position: 1,
          },
        ],
      },
      {
        id: 'col-2',
        boardId: 'board-default-1',
        name: 'En Progreso',
        position: 1,
        color: '#f59e0b',
        cards: [
          {
            id: 'card-3',
            columnId: 'col-2',
            text: 'Mover tarjetas con selector accesible y Drag & Drop',
            description: 'Permitir arrastrar intuitivamente o elegir la columna destino con botón de transferencia ⇄.',
            dueDate: todayStr,
            dueTime: '20:30',
            completed: false,
            colorTag: 'amber',
            coverColor: '#ff9f1a',
            assigneeId: 'member-ar',
            labels: [
              { id: 'lbl-5', name: 'UI / UX', color: '#c377e0' },
              { id: 'lbl-6', name: 'Prioridad Alta', color: '#eb5a46' },
            ],
            checklist: [
              { id: 'chk-7', text: 'Soporte táctil móvil con snap horizontal', completed: true },
              { id: 'chk-8', text: 'Animación de transición entre listas', completed: false },
            ],
            position: 0,
          },
        ],
      },
      {
        id: 'col-3',
        boardId: 'board-default-1',
        name: 'Hecho',
        position: 2,
        color: '#10b981',
        cards: [
          {
            id: 'card-4',
            columnId: 'col-3',
            text: 'Seguridad por usuario (RLS) y modo oscuro automático',
            description: 'Políticas de acceso privado por usuario y detección de tema del sistema.',
            dueDate: todayStr,
            dueTime: '10:00',
            completed: true,
            colorTag: 'emerald',
            coverColor: '#61bd4f',
            assigneeId: 'member-jc',
            labels: [
              { id: 'lbl-7', name: 'Seguridad RLS', color: '#61bd4f' },
              { id: 'lbl-8', name: 'Sincronización', color: '#0079bf' },
            ],
            checklist: [
              { id: 'chk-9', text: 'Política auth.uid() = user_id', completed: true },
              { id: 'chk-10', text: 'Verificar manifest e iconos', completed: true },
            ],
            position: 0,
          },
        ],
      },
    ],
  };

  return [defaultBoard];
}

export function saveBoards(boards: Board[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(boards));
  } catch (e) {
    console.error('Error saving boards:', e);
  }
}

export function getNotificationSettings(): NotificationSettings {
  try {
    const saved = localStorage.getItem(NOTIF_STORAGE_KEY);
    if (saved) return { ...DEFAULT_NOTIFICATION_SETTINGS, ...JSON.parse(saved) };
  } catch {
    // fallback
  }
  return DEFAULT_NOTIFICATION_SETTINGS;
}

export function saveNotificationSettings(settings: NotificationSettings): void {
  try {
    localStorage.setItem(NOTIF_STORAGE_KEY, JSON.stringify(settings));
  } catch (e) {
    console.error('Error saving notifications:', e);
  }
}

const JOINED_BOARDS_STORAGE_KEY = 'taskforge_joined_board_ids_v1';

export function getJoinedBoardIds(): string[] {
  try {
    const raw = localStorage.getItem(JOINED_BOARDS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // fallback
  }
  return [];
}

export function saveJoinedBoardId(boardId: string): void {
  try {
    const current = getJoinedBoardIds();
    if (!current.includes(boardId)) {
      localStorage.setItem(JOINED_BOARDS_STORAGE_KEY, JSON.stringify([...current, boardId]));
    }
  } catch (e) {
    console.error('Error saving joined board id:', e);
  }
}

const GOOGLE_USER_BOARDS_PREFIX = 'taskforge_google_boards_v1_';

export function getUserScopedBoards(uid: string): Board[] {
  try {
    const saved = localStorage.getItem(`${GOOGLE_USER_BOARDS_PREFIX}${uid}`);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // fallback
  }
  const initial = getInitialBoards();
  saveUserScopedBoards(uid, initial);
  return initial;
}

export function saveUserScopedBoards(uid: string, boards: Board[]): void {
  try {
    localStorage.setItem(`${GOOGLE_USER_BOARDS_PREFIX}${uid}`, JSON.stringify(boards));
  } catch (e) {
    console.error('Error saving user scoped boards:', e);
  }
}

const GOOGLE_USER_PROFILE_KEY = 'taskforge_google_profile_v1';

export function getStoredGoogleSession(): UserSession | null {
  try {
    const raw = localStorage.getItem(GOOGLE_USER_PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.id === 'string' && typeof parsed.email === 'string') {
      return { id: parsed.id, email: parsed.email, authProvider: 'google' };
    }
  } catch {
    // ignore
  }
  return null;
}

export function saveStoredGoogleSession(session: UserSession): void {
  try {
    localStorage.setItem(
      GOOGLE_USER_PROFILE_KEY,
      JSON.stringify({
        id: session.id,
        email: session.email,
        authProvider: 'google',
      })
    );
  } catch (e) {
    console.error('Error saving Google profile:', e);
  }
}

export function clearStoredGoogleSession(): void {
  try {
    localStorage.removeItem(GOOGLE_USER_PROFILE_KEY);
  } catch {
    // ignore
  }
}
