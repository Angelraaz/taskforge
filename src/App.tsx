import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Board,
  ViewMode,
  BoardLayoutMode,
  TaskCard,
  BoardColumn,
  UserSession,
  NotificationSettings,
  BoardMember,
} from './types';
import {
  getInitialBoards,
  saveBoards,
  getUserScopedBoards,
  saveUserScopedBoards,
  getStoredGoogleSession,
  getNotificationSettings,
  saveNotificationSettings,
  saveJoinedBoardId,
} from './lib/storage';
import { useTheme } from './hooks/useTheme';
import { playAlertChime } from './lib/sound';
import { getLocalDateString, getLocalTimeString } from './lib/dateUtils';
import { supabase } from './lib/supabase';
import {
  getCurrentFirebaseGoogleUser,
  subscribeFirebaseGoogleUser,
  resolveGoogleRedirectResult,
} from './lib/googleCalendar';
import {
  fetchAuthoritativeBoards,
  cacheBoardsLocally,
  createBoardInSupabase,
  createBoardFromTemplateInSupabase,
  updateBoardInSupabase,
  updateBoardMembersInSupabase,
  deleteBoardInSupabase,
  createColumnInSupabase,
  updateColumnInSupabase,
  deleteColumnInSupabase,
  createCardInSupabase,
  updateCardInSupabase,
  toggleCardCompleteInSupabase,
  moveCardColumnInSupabase,
  deleteCardInSupabase,
  subscribeToRealtimeChanges,
  fetchBoardByInviteCodeOrId,
} from './lib/supabaseService';
import {
  TRELLO_WORKSPACES,
  TrelloTemplate,
  buildBoardFromTemplate,
} from './lib/trelloTemplates';

// Components
import { Header, SyncStatus } from './components/Header';
import { NavigationTabs } from './components/NavigationTabs';
import { TrelloSidebar } from './components/TrelloSidebar';
import { BoardView } from './components/BoardView';
import { CalendarView } from './components/CalendarView';
import { TimelineView } from './components/TimelineView';
import { MobileBottomNav } from './components/MobileBottomNav';

// Modals
import { CardDetailModal } from './components/CardDetailModal';
import { SearchModal } from './components/SearchModal';
import { NotificationsModal } from './components/NotificationsModal';
import { BoardSettingsModal } from './components/BoardSettingsModal';
import { AuthModal } from './components/AuthModal';
import { WorkgroupModal } from './components/WorkgroupModal';
import { QuickAddModal } from './components/QuickAddModal';
import { TemplatesModal } from './components/TemplatesModal';
import { SplitHammerIcon, TaskForgeWordmark } from './components/BrandMark';
import { AlertCircle, RefreshCw, X } from 'lucide-react';

export default function App() {
  const { themeMode, setThemeMode } = useTheme();

  // Loading and authoritative sync states
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [currentUser, setCurrentUser] = useState<UserSession | null>(null);
  const currentUserRef = useRef<UserSession | null>(null);
  currentUserRef.current = currentUser;
  const isSupabaseUser = currentUser?.authProvider === 'supabase';
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('synced');
  const [syncError, setSyncError] = useState<string | null>(null);

  // App State
  const [boards, setBoards] = useState<Board[]>([]);
  const [activeBoardId, setActiveBoardId] = useState<string>('');
  const [activeView, setActiveView] = useState<ViewMode>('tablero');
  const [boardLayout, setBoardLayout] = useState<BoardLayoutMode>('horizontal');
  const [activeWorkspace, setActiveWorkspace] = useState<string>(TRELLO_WORKSPACES[0].name);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  // Modals state
  const [selectedCard, setSelectedCard] = useState<TaskCard | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isBoardSettingsOpen, setIsBoardSettingsOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isWorkgroupOpen, setIsWorkgroupOpen] = useState(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [isTemplatesOpen, setIsTemplatesOpen] = useState(false);
  const [pendingCalendarCard, setPendingCalendarCard] = useState<TaskCard | null>(null);

  // New board inline modal state (replaces window.prompt)
  const [isNewBoardPromptOpen, setIsNewBoardPromptOpen] = useState(false);
  const [newBoardNameInput, setNewBoardNameInput] = useState('');

  // Notifications
  const [notificationConfig, setNotificationConfig] = useState<NotificationSettings>(() =>
    getNotificationSettings()
  );

  useEffect(() => {
    saveNotificationSettings(notificationConfig);
  }, [notificationConfig]);

  const persistLocalBoards = useCallback((user: UserSession | null, updated: Board[]) => {
    if (user?.authProvider === 'supabase') {
      cacheBoardsLocally(user.id, updated);
    } else if (user?.authProvider === 'google') {
      saveUserScopedBoards(user.id, updated);
    } else {
      saveBoards(updated);
    }
  }, []);

  /**
   * 1. SINGLE SOURCE OF TRUTH: Fetch fresh authoritative data.
   */
  const loadAuthoritativeData = useCallback(async (userId: string) => {
    setSyncStatus('saving');
    setSyncError(null);
    try {
      const freshBoards = await fetchAuthoritativeBoards(userId);
      setBoards(freshBoards);
      if (freshBoards.length > 0) {
        setActiveBoardId((prev) => {
          const exists = freshBoards.some((b) => b.id === prev);
          return exists ? prev : freshBoards[0].id;
        });
      }
      setSyncStatus('synced');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al conectar y cargar datos';
      console.error('Error al cargar tableros:', err);
      setSyncStatus('error');
      setSyncError(msg);
    }
  }, []);

  /**
   * Initialize Session & Auth Listener on Mount
   */
  useEffect(() => {
    let mounted = true;
    let initComplete = false;
    let hadFirebaseUser = Boolean(getCurrentFirebaseGoogleUser());

    async function initSession() {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!mounted) return;

        if (session?.user) {
          const user: UserSession = {
            id: session.user.id,
            email: session.user.email || 'usuario@taskforge.app',
            authProvider: 'supabase',
          };
          setCurrentUser(user);
          await loadAuthoritativeData(user.id);
        } else {
          const redirectSession = await resolveGoogleRedirectResult();
          if (!mounted) return;

          const fbUser = getCurrentFirebaseGoogleUser();
          const storedGoogle = redirectSession || (fbUser ? null : getStoredGoogleSession());
          if (redirectSession) {
            hadFirebaseUser = Boolean(fbUser);
            const googleBoards = getUserScopedBoards(redirectSession.id);
            setCurrentUser(redirectSession);
            setBoards(googleBoards);
            setActiveBoardId(googleBoards[0]?.id || '');
            setSyncStatus('synced');
          } else if (fbUser) {
            hadFirebaseUser = true;
            const googleUser: UserSession = {
              id: fbUser.uid,
              email: fbUser.email || 'usuario@google.com',
              authProvider: 'google',
            };
            const googleBoards = getUserScopedBoards(fbUser.uid);
            setCurrentUser(googleUser);
            setBoards(googleBoards);
            setActiveBoardId(googleBoards[0]?.id || '');
            setSyncStatus('synced');
          } else if (storedGoogle) {
            const googleBoards = getUserScopedBoards(storedGoogle.id);
            setCurrentUser(storedGoogle);
            setBoards(googleBoards);
            setActiveBoardId(googleBoards[0]?.id || '');
            setSyncStatus('synced');
          } else {
            setCurrentUser(null);
            const localInitial = getInitialBoards();
            setBoards(localInitial);
            setActiveBoardId(localInitial[0]?.id || '');
            setSyncStatus('offline');
          }
        }
      } catch (err: unknown) {
        console.error('Error inicializando sesión:', err);
        if (mounted) {
          const localInitial = getInitialBoards();
          setBoards(localInitial);
          setActiveBoardId(localInitial[0]?.id || '');
          setSyncStatus('offline');
        }
      } finally {
        initComplete = true;
        if (mounted) setIsLoadingAuth(false);
      }
    }

    initSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!mounted) return;

      if (event === 'SIGNED_IN' && session?.user) {
        const user: UserSession = {
          id: session.user.id,
          email: session.user.email || 'usuario@taskforge.app',
          authProvider: 'supabase',
        };
        setCurrentUser(user);
        setIsLoadingAuth(true);
        await loadAuthoritativeData(user.id);
        setIsLoadingAuth(false);
      } else if (event === 'SIGNED_OUT') {
        if (currentUserRef.current?.authProvider === 'supabase') {
          setCurrentUser(null);
          const guestBoards = getInitialBoards();
          setBoards(guestBoards);
          setActiveBoardId(guestBoards[0]?.id || '');
          setSyncStatus('offline');
        }
      }
    });

    const unsubscribeFirebase = subscribeFirebaseGoogleUser((fbUser) => {
      if (!mounted || !initComplete) return;
      if (currentUserRef.current?.authProvider === 'supabase') return;

      if (fbUser) {
        hadFirebaseUser = true;
        if (currentUserRef.current?.id !== fbUser.uid) {
          const googleUser: UserSession = {
            id: fbUser.uid,
            email: fbUser.email || 'usuario@google.com',
            authProvider: 'google',
          };
          const googleBoards = getUserScopedBoards(fbUser.uid);
          setCurrentUser(googleUser);
          setBoards(googleBoards);
          setActiveBoardId((prev) =>
            googleBoards.some((b) => b.id === prev) ? prev : googleBoards[0]?.id || ''
          );
          setSyncStatus('synced');
          setSyncError(null);
        }
      } else if (hadFirebaseUser && currentUserRef.current?.authProvider === 'google') {
        hadFirebaseUser = false;
        setCurrentUser(null);
        const guestBoards = getInitialBoards();
        setBoards(guestBoards);
        setActiveBoardId(guestBoards[0]?.id || '');
        setSyncStatus('offline');
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
      unsubscribeFirebase();
    };
  }, [loadAuthoritativeData]);

  /**
   * ESCUCHA EN TIEMPO REAL
   */
  useEffect(() => {
    if (!currentUser || currentUser.authProvider !== 'supabase') return;

    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const unsubscribe = subscribeToRealtimeChanges(() => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        loadAuthoritativeData(currentUser.id);
      }, 300);
    });

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      unsubscribe();
    };
  }, [currentUser, loadAuthoritativeData]);

  // Keyboard shortcut: Ctrl+K or Cmd+K to open Search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Check for ?board=TASK-XXXX in URL parameters
  useEffect(() => {
    if (isLoadingAuth) return;
    const urlParams = new URLSearchParams(window.location.search);
    const boardParam = urlParams.get('board');
    if (boardParam) {
      handleJoinBoardWithCode(boardParam);
    }
  }, [isLoadingAuth]);

  const activeBoard = useMemo(() => {
    return boards.find((b) => b.id === activeBoardId) || boards[0] || null;
  }, [boards, activeBoardId]);

  const { totalCards, completedCards, alertCount } = useMemo(() => {
    let total = 0;
    let completed = 0;
    let alerts = 0;
    const todayStr = getLocalDateString();

    boards.forEach((b) => {
      b.columns.forEach((col) => {
        col.cards.forEach((card) => {
          total++;
          if (card.completed) completed++;
          if (card.dueDate && !card.completed) {
            if (card.dueDate <= todayStr) {
              alerts++;
            }
          }
        });
      });
    });

    return { totalCards: total, completedCards: completed, alertCount: alerts };
  }, [boards]);

  // Periodic deadline alarm checker
  useEffect(() => {
    const checkDeadlines = () => {
      if (!notificationConfig.enabled) return;

      const now = new Date();
      const todayStr = getLocalDateString(now);
      const currentTime = getLocalTimeString(now);

      boards.forEach((b) => {
        b.columns.forEach((col) => {
          col.cards.forEach((card) => {
            if (card.dueDate && !card.completed) {
              const key = `${card.id}-${card.dueDate}`;
              const alreadyNotified = notificationConfig.notifiedIds?.[key];

              if (!alreadyNotified) {
                if (
                  card.dueDate < todayStr ||
                  (card.dueDate === todayStr && (!card.dueTime || card.dueTime <= currentTime))
                ) {
                  if (notificationConfig.sound) playAlertChime();
                  if ('Notification' in window && Notification.permission === 'granted') {
                    try {
                      new Notification('Alerta de Tarea - TaskForge', {
                        body: `"${card.text}" vence hoy (${card.dueTime || 'Hoy'})`,
                        icon: '/icon.svg',
                      });
                    } catch {
                      // ignore
                    }
                  }

                  setNotificationConfig((prev) => ({
                    ...prev,
                    notifiedIds: { ...prev.notifiedIds, [key]: true },
                  }));
                }
              }
            }
          });
        });
      });
    };

    checkDeadlines();
    const interval = setInterval(checkDeadlines, 60000);
    return () => clearInterval(interval);
  }, [boards, notificationConfig]);

  // =====================================================================
  // MUTATION FUNCTIONS (Remote First -> Confirm -> Local)
  // =====================================================================

  const handleAddColumn = async (name: string) => {
    if (!activeBoard) return;
    setSyncStatus('saving');
    setSyncError(null);

    try {
      if (isSupabaseUser && currentUser) {
        const newCol = await createColumnInSupabase(
          activeBoard.id,
          name,
          activeBoard.columns.length
        );
        setBoards((prev) => {
          const updated = prev.map((b) =>
            b.id === activeBoard.id ? { ...b, columns: [...b.columns, newCol] } : b
          );
          persistLocalBoards(currentUser, updated);
          return updated;
        });
      } else {
        const guestCol: BoardColumn = {
          id: 'col-' + Date.now(),
          boardId: activeBoard.id,
          name: name.trim(),
          position: activeBoard.columns.length,
          color: '#0079bf',
          cards: [],
        };
        setBoards((prev) => {
          const updated = prev.map((b) =>
            b.id === activeBoard.id ? { ...b, columns: [...b.columns, guestCol] } : b
          );
          persistLocalBoards(currentUser, updated);
          return updated;
        });
      }
      setSyncStatus(currentUser ? 'synced' : 'offline');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al crear lista';
      setSyncStatus('error');
      setSyncError(msg);
    }
  };

  const handleEditColumn = async (columnId: string, name: string) => {
    if (!activeBoard) return;
    setSyncStatus('saving');
    setSyncError(null);

    try {
      if (isSupabaseUser && currentUser) {
        await updateColumnInSupabase(columnId, { name });
        setBoards((prev) => {
          const updated = prev.map((b) =>
            b.id === activeBoard.id
              ? {
                  ...b,
                  columns: b.columns.map((col) =>
                    col.id === columnId ? { ...col, name } : col
                  ),
                }
              : b
          );
          persistLocalBoards(currentUser, updated);
          return updated;
        });
      } else {
        setBoards((prev) => {
          const updated = prev.map((b) =>
            b.id === activeBoard.id
              ? {
                  ...b,
                  columns: b.columns.map((col) =>
                    col.id === columnId ? { ...col, name } : col
                  ),
                }
              : b
          );
          persistLocalBoards(currentUser, updated);
          return updated;
        });
      }
      setSyncStatus(currentUser ? 'synced' : 'offline');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al actualizar lista';
      setSyncStatus('error');
      setSyncError(msg);
    }
  };

  const handleDeleteColumn = async (columnId: string) => {
    if (!activeBoard) return;

    setSyncStatus('saving');
    setSyncError(null);

    try {
      if (isSupabaseUser && currentUser) {
        await deleteColumnInSupabase(columnId);
        setBoards((prev) => {
          const updated = prev.map((b) =>
            b.id === activeBoard.id
              ? { ...b, columns: b.columns.filter((c) => c.id !== columnId) }
              : b
          );
          persistLocalBoards(currentUser, updated);
          return updated;
        });
      } else {
        setBoards((prev) => {
          const updated = prev.map((b) =>
            b.id === activeBoard.id
              ? { ...b, columns: b.columns.filter((c) => c.id !== columnId) }
              : b
          );
          persistLocalBoards(currentUser, updated);
          return updated;
        });
      }
      setSyncStatus(currentUser ? 'synced' : 'offline');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al eliminar lista';
      setSyncStatus('error');
      setSyncError(msg);
    }
  };

  const handleMoveColumn = async (columnId: string, direction: 'left' | 'right') => {
    if (!activeBoard) return;
    const cols = [...activeBoard.columns];
    const currentIndex = cols.findIndex((c) => c.id === columnId);
    if (currentIndex === -1) return;

    const targetIndex = direction === 'left' ? currentIndex - 1 : currentIndex + 1;
    if (targetIndex < 0 || targetIndex >= cols.length) return;

    const temp = cols[currentIndex];
    cols[currentIndex] = cols[targetIndex];
    cols[targetIndex] = temp;

    const reorderedCols = cols.map((col, idx) => ({ ...col, position: idx }));

    setBoards((prev) => {
      const updated = prev.map((b) =>
        b.id === activeBoard.id ? { ...b, columns: reorderedCols } : b
      );
      persistLocalBoards(currentUser, updated);
      return updated;
    });

    if (isSupabaseUser) {
      try {
        for (const col of reorderedCols) {
          await updateColumnInSupabase(col.id, { name: col.name, position: col.position });
        }
      } catch (err) {
        console.warn('Error al reordenar listas:', err);
      }
    }
  };

  const handleUpdateColumnColor = async (columnId: string, color: string) => {
    if (!activeBoard) return;
    setBoards((prev) => {
      const updated = prev.map((b) =>
        b.id === activeBoard.id
          ? {
              ...b,
              columns: b.columns.map((c) => (c.id === columnId ? { ...c, color } : c)),
            }
          : b
      );
      persistLocalBoards(currentUser, updated);
      return updated;
    });

    if (isSupabaseUser) {
      try {
        await updateColumnInSupabase(columnId, { color });
      } catch (err) {
        console.warn('Error al actualizar color de lista:', err);
      }
    }
  };

  const handleAddCard = async (
    columnId: string,
    text: string,
    details?: {
      description?: string;
      dueDate?: string;
      dueTime?: string;
      labels?: any[];
      colorTag?: string;
      assigneeId?: string;
    }
  ) => {
    if (!activeBoard) return;
    setSyncStatus('saving');
    setSyncError(null);

    try {
      if (isSupabaseUser && currentUser) {
        const targetCol = activeBoard.columns.find((c) => c.id === columnId);
        const position = targetCol ? targetCol.cards.length : 0;

        let createdCard = await createCardInSupabase(columnId, text, position);

        if (details) {
          createdCard = {
            ...createdCard,
            description: details.description ?? createdCard.description,
            dueDate: details.dueDate ?? createdCard.dueDate,
            dueTime: details.dueTime ?? createdCard.dueTime,
            labels: details.labels ?? createdCard.labels,
            colorTag: details.colorTag ?? createdCard.colorTag,
            assigneeId: details.assigneeId ?? createdCard.assigneeId,
          };
          await updateCardInSupabase(createdCard);
        }

        setBoards((prev) => {
          const updated = prev.map((b) =>
            b.id === activeBoard.id
              ? {
                  ...b,
                  columns: b.columns.map((col) =>
                    col.id === columnId
                      ? { ...col, cards: [...col.cards, createdCard] }
                      : col
                  ),
                }
              : b
          );
          persistLocalBoards(currentUser, updated);
          return updated;
        });
      } else {
        const guestCard: TaskCard = {
          id: 'card-' + Date.now(),
          columnId,
          text,
          description: details?.description || '',
          dueDate: details?.dueDate || '',
          dueTime: details?.dueTime || '',
          completed: false,
          colorTag: details?.colorTag || 'indigo',
          labels: details?.labels || [],
          checklist: [],
          position: 0,
          assigneeId: details?.assigneeId,
        };
        setBoards((prev) => {
          const updated = prev.map((b) =>
            b.id === activeBoard.id
              ? {
                  ...b,
                  columns: b.columns.map((col) =>
                    col.id === columnId
                      ? { ...col, cards: [...col.cards, guestCard] }
                      : col
                  ),
                }
              : b
          );
          persistLocalBoards(currentUser, updated);
          return updated;
        });
      }
      setSyncStatus(currentUser ? 'synced' : 'offline');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al crear tarea';
      setSyncStatus('error');
      setSyncError(msg);
    }
  };

  const handleSaveCard = async (updatedCard: TaskCard) => {
    if (!activeBoard) return;
    setSyncStatus('saving');
    setSyncError(null);

    try {
      if (isSupabaseUser) {
        await updateCardInSupabase(updatedCard);
      }

      setBoards((prev) => {
        const updated = prev.map((b) => {
          let found = false;
          const newCols = b.columns.map((col) => {
            const cardExists = col.cards.some((c) => c.id === updatedCard.id);
            if (cardExists) {
              found = true;
              if (col.id === updatedCard.columnId) {
                return {
                  ...col,
                  cards: col.cards.map((c) => (c.id === updatedCard.id ? updatedCard : c)),
                };
              } else {
                return {
                  ...col,
                  cards: col.cards.filter((c) => c.id !== updatedCard.id),
                };
              }
            } else if (col.id === updatedCard.columnId && !found) {
              return {
                ...col,
                cards: [...col.cards, updatedCard],
              };
            }
            return col;
          });

          if (newCols.some((col) => col.id === updatedCard.columnId)) {
            const targetCol = newCols.find((col) => col.id === updatedCard.columnId);
            if (targetCol && !targetCol.cards.some((c) => c.id === updatedCard.id)) {
              targetCol.cards.push(updatedCard);
            }
          }

          return { ...b, columns: newCols };
        });

        persistLocalBoards(currentUser, updated);
        return updated;
      });
      setSyncStatus(currentUser ? 'synced' : 'offline');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al actualizar tarea';
      setSyncStatus('error');
      setSyncError(msg);
    }
  };

  const handleDeleteCard = async (cardId: string) => {
    setSyncStatus('saving');
    setSyncError(null);

    try {
      if (isSupabaseUser) {
        await deleteCardInSupabase(cardId);
      }
      setBoards((prev) => {
        const updated = prev.map((b) => ({
          ...b,
          columns: b.columns.map((col) => ({
            ...col,
            cards: col.cards.filter((c) => c.id !== cardId),
          })),
        }));
        persistLocalBoards(currentUser, updated);
        return updated;
      });
      setSyncStatus(currentUser ? 'synced' : 'offline');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al eliminar tarea';
      setSyncStatus('error');
      setSyncError(msg);
    }
  };

  const handleToggleComplete = async (cardId: string) => {
    if (!activeBoard) return;

    let targetCard: TaskCard | null = null;
    for (const col of activeBoard.columns) {
      const found = col.cards.find((c) => c.id === cardId);
      if (found) {
        targetCard = found;
        break;
      }
    }
    if (!targetCard) return;

    const nextState = !targetCard.completed;
    setSyncStatus('saving');
    setSyncError(null);

    try {
      if (isSupabaseUser) {
        await toggleCardCompleteInSupabase(cardId, nextState);
      }
      setBoards((prev) => {
        const updated = prev.map((b) => ({
          ...b,
          columns: b.columns.map((col) => ({
            ...col,
            cards: col.cards.map((card) =>
              card.id === cardId ? { ...card, completed: nextState } : card
            ),
          })),
        }));
        persistLocalBoards(currentUser, updated);
        return updated;
      });
      setSyncStatus(currentUser ? 'synced' : 'offline');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al actualizar estado';
      setSyncStatus('error');
      setSyncError(msg);
    }
  };

  const handleMoveCard = async (cardId: string, targetColId: string) => {
    setSyncStatus('saving');
    setSyncError(null);

    try {
      const targetCol = activeBoard?.columns.find((c) => c.id === targetColId);
      const newPosition = targetCol ? targetCol.cards.length : 0;

      if (isSupabaseUser) {
        await moveCardColumnInSupabase(cardId, targetColId, newPosition);
      }

      setBoards((prev) => {
        const updated = prev.map((b) => {
          let cardToMove: TaskCard | null = null;

          const columnsWithoutCard = b.columns.map((col) => {
            const match = col.cards.find((c) => c.id === cardId);
            if (match) cardToMove = { ...match, columnId: targetColId };
            return {
              ...col,
              cards: col.cards.filter((c) => c.id !== cardId),
            };
          });

          if (!cardToMove) return b;

          return {
            ...b,
            columns: columnsWithoutCard.map((col) => {
              if (col.id === targetColId) {
                return {
                  ...col,
                  cards: [...col.cards, cardToMove!],
                };
              }
              return col;
            }),
          };
        });
        persistLocalBoards(currentUser, updated);
        return updated;
      });
      setSyncStatus(currentUser ? 'synced' : 'offline');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al mover tarea';
      setSyncStatus('error');
      setSyncError(msg);
    }
  };

  const handleCopyCard = async (cardToCopy: TaskCard, targetColId: string) => {
    if (!activeBoard) return;
    setSyncStatus('saving');
    setSyncError(null);

    const targetCol = activeBoard.columns.find((c) => c.id === targetColId);
    const position = targetCol ? targetCol.cards.length : 0;
    const copiedText = cardToCopy.text.includes('(Copia)')
      ? cardToCopy.text
      : `${cardToCopy.text} (Copia)`;

    try {
      if (isSupabaseUser && currentUser) {
        const createdCard = await createCardInSupabase(targetColId, copiedText, position);
        const fullCopiedCard: TaskCard = {
          ...cardToCopy,
          id: createdCard.id,
          columnId: targetColId,
          text: copiedText,
          position,
        };
        await updateCardInSupabase(fullCopiedCard);

        setBoards((prev) => {
          const updated = prev.map((b) =>
            b.id === activeBoard.id
              ? {
                  ...b,
                  columns: b.columns.map((col) =>
                    col.id === targetColId
                      ? { ...col, cards: [...col.cards, fullCopiedCard] }
                      : col
                  ),
                }
              : b
          );
          persistLocalBoards(currentUser, updated);
          return updated;
        });
      } else {
        const guestCopiedCard: TaskCard = {
          ...cardToCopy,
          id: 'card-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
          columnId: targetColId,
          text: copiedText,
          position,
        };
        setBoards((prev) => {
          const updated = prev.map((b) =>
            b.id === activeBoard.id
              ? {
                  ...b,
                  columns: b.columns.map((col) =>
                    col.id === targetColId
                      ? { ...col, cards: [...col.cards, guestCopiedCard] }
                      : col
                  ),
                }
              : b
          );
          persistLocalBoards(currentUser, updated);
          return updated;
        });
      }
      setSyncStatus(currentUser ? 'synced' : 'offline');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al copiar tarjeta';
      setSyncStatus('error');
      setSyncError(msg);
    }
  };

  // --- Board & Template Operations ---

  const handleCreateBoardConfirmed = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newBoardNameInput.trim();
    if (!name) return;

    setIsNewBoardPromptOpen(false);
    setNewBoardNameInput('');
    setSyncStatus('saving');
    setSyncError(null);

    const targetWorkspace =
      activeWorkspace !== 'Todos' ? activeWorkspace : TRELLO_WORKSPACES[0].name;

    try {
      if (isSupabaseUser && currentUser) {
        const newBoard = await createBoardInSupabase(
          currentUser.id,
          name,
          '',
          'linear-gradient(135deg, #0079bf 0%, #026aa7 100%)',
          targetWorkspace
        );
        setBoards((prev) => {
          const updated = [...prev, newBoard];
          persistLocalBoards(currentUser, updated);
          return updated;
        });
        setActiveBoardId(newBoard.id);
      } else {
        const newBoardId = 'board-' + Date.now();
        const guestBoard: Board = {
          id: newBoardId,
          name,
          description: '',
          backgroundColor: 'linear-gradient(135deg, #0079bf 0%, #026aa7 100%)',
          workspaceName: targetWorkspace,
          isStarred: false,
          columns: [
            {
              id: 'col-' + Date.now() + '-1',
              boardId: newBoardId,
              name: 'Por hacer',
              position: 0,
              color: '#0079bf',
              cards: [],
            },
            {
              id: 'col-' + Date.now() + '-2',
              boardId: newBoardId,
              name: 'En curso',
              position: 1,
              color: '#f59e0b',
              cards: [],
            },
            {
              id: 'col-' + Date.now() + '-3',
              boardId: newBoardId,
              name: 'Listo',
              position: 2,
              color: '#10b981',
              cards: [],
            },
          ],
        };
        setBoards((prev) => {
          const updated = [...prev, guestBoard];
          persistLocalBoards(currentUser, updated);
          return updated;
        });
        setActiveBoardId(newBoardId);
      }
      setActiveView('tablero');
      setSyncStatus(currentUser ? 'synced' : 'offline');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al crear tablero';
      setSyncStatus('error');
      setSyncError(msg);
    }
  };

  const handleUseTemplate = async (
    template: TrelloTemplate,
    customName: string,
    workspaceName: string
  ) => {
    setSyncStatus('saving');
    setSyncError(null);

    try {
      if (isSupabaseUser && currentUser) {
        const created = await createBoardFromTemplateInSupabase(
          currentUser.id,
          template,
          customName,
          workspaceName
        );
        setBoards((prev) => {
          const updated = [...prev, created];
          persistLocalBoards(currentUser, updated);
          return updated;
        });
        setActiveBoardId(created.id);
      } else {
        const localCreated = buildBoardFromTemplate(template, customName, workspaceName);
        setBoards((prev) => {
          const updated = [...prev, localCreated];
          persistLocalBoards(currentUser, updated);
          return updated;
        });
        setActiveBoardId(localCreated.id);
      }
      setActiveWorkspace(workspaceName);
      setActiveView('tablero');
      setSyncStatus(currentUser ? 'synced' : 'offline');
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Error al crear tablero desde plantilla';
      setSyncStatus('error');
      setSyncError(msg);
    }
  };

  const handleSaveBoard = async (
    boardId: string,
    name: string,
    description: string,
    color: string,
    workspaceName?: string,
    isStarred?: boolean
  ) => {
    setSyncStatus('saving');
    setSyncError(null);

    try {
      if (isSupabaseUser) {
        await updateBoardInSupabase(boardId, {
          name,
          description,
          backgroundColor: color,
          workspaceName,
          isStarred,
        });
      }
      setBoards((prev) => {
        const updated = prev.map((b) =>
          b.id === boardId
            ? {
                ...b,
                name,
                description,
                backgroundColor: color,
                workspaceName: workspaceName ?? b.workspaceName,
                isStarred: isStarred ?? b.isStarred,
              }
            : b
        );
        persistLocalBoards(currentUser, updated);
        return updated;
      });
      setSyncStatus(currentUser ? 'synced' : 'offline');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al actualizar tablero';
      setSyncStatus('error');
      setSyncError(msg);
    }
  };

  const handleToggleStarBoard = async (boardId: string) => {
    const target = boards.find((b) => b.id === boardId);
    if (!target) return;
    const nextStar = !target.isStarred;

    setBoards((prev) => {
      const updated = prev.map((b) =>
        b.id === boardId ? { ...b, isStarred: nextStar } : b
      );
      persistLocalBoards(currentUser, updated);
      return updated;
    });

    if (isSupabaseUser) {
      try {
        await updateBoardInSupabase(boardId, { isStarred: nextStar });
      } catch (err) {
        console.warn('Error al destacar tablero:', err);
      }
    }
  };

  const handleDeleteBoard = async (boardId: string) => {
    const remaining = boards.filter((b) => b.id !== boardId);

    setSyncStatus('saving');
    setSyncError(null);

    try {
      if (isSupabaseUser && currentUser) {
        await deleteBoardInSupabase(boardId);
        setBoards(remaining);
        setActiveBoardId(remaining[0]?.id || '');
        persistLocalBoards(currentUser, remaining);
      } else {
        setBoards(remaining);
        setActiveBoardId(remaining[0]?.id || '');
        persistLocalBoards(currentUser, remaining);
      }
      setSyncStatus(currentUser ? 'synced' : 'offline');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al eliminar tablero';
      setSyncStatus('error');
      setSyncError(msg);
    }
  };

  const handleAddMember = (memberData: Omit<BoardMember, 'id' | 'joinedAt'>) => {
    if (!activeBoard) return;
    const newMember: BoardMember = {
      ...memberData,
      id: 'member-' + Date.now(),
      joinedAt: getLocalDateString(),
    };

    const nextMembers = [...(activeBoard.members || []), newMember];

    setBoards((prev) => {
      const updated = prev.map((b) =>
        b.id === activeBoard.id ? { ...b, members: nextMembers } : b
      );
      persistLocalBoards(currentUser, updated);
      return updated;
    });

    if (isSupabaseUser) {
      updateBoardMembersInSupabase(activeBoard.id, nextMembers).catch((err) => {
        console.warn('Error al sincronizar miembro agregado:', err);
      });
    }
  };

  const handleImportMembers = (
    membersToAdd: Array<Omit<BoardMember, 'id' | 'joinedAt'>>
  ): number => {
    if (!activeBoard || membersToAdd.length === 0) return 0;

    const existing = activeBoard.members || [];
    const seen = new Set(
      existing.map((m) =>
        m.email?.trim()
          ? `email:${m.email.trim().toLowerCase()}`
          : `name:${m.name.trim().toLowerCase()}`
      )
    );

    const today = getLocalDateString();
    const added: BoardMember[] = [];
    for (const candidate of membersToAdd) {
      const key = candidate.email?.trim()
        ? `email:${candidate.email.trim().toLowerCase()}`
        : `name:${candidate.name.trim().toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      added.push({
        ...candidate,
        id: `member-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        joinedAt: today,
      });
    }

    if (added.length === 0) return 0;

    const nextMembers = [...existing, ...added];

    setBoards((prev) => {
      const updated = prev.map((b) =>
        b.id === activeBoard.id ? { ...b, members: nextMembers } : b
      );
      persistLocalBoards(currentUser, updated);
      return updated;
    });

    if (isSupabaseUser) {
      updateBoardMembersInSupabase(activeBoard.id, nextMembers).catch((err) => {
        console.warn('Error al sincronizar miembros importados:', err);
      });
    }

    return added.length;
  };

  const handleRemoveMember = (memberId: string) => {
    if (!activeBoard) return;
    const nextMembers = (activeBoard.members || []).filter((m) => m.id !== memberId);

    setBoards((prev) => {
      const updated = prev.map((b) =>
        b.id === activeBoard.id ? { ...b, members: nextMembers } : b
      );
      persistLocalBoards(currentUser, updated);
      return updated;
    });

    if (isSupabaseUser) {
      updateBoardMembersInSupabase(activeBoard.id, nextMembers).catch((err) => {
        console.warn('Error al sincronizar miembro eliminado:', err);
      });
    }
  };

  const handleUpdateMemberRole = (memberId: string, newRole: BoardMember['role']) => {
    if (!activeBoard) return;
    const nextMembers = (activeBoard.members || []).map((m) =>
      m.id === memberId ? { ...m, role: newRole } : m
    );

    setBoards((prev) => {
      const updated = prev.map((b) =>
        b.id === activeBoard.id ? { ...b, members: nextMembers } : b
      );
      persistLocalBoards(currentUser, updated);
      return updated;
    });

    if (isSupabaseUser) {
      updateBoardMembersInSupabase(activeBoard.id, nextMembers).catch((err) => {
        console.warn('Error al sincronizar rol de miembro:', err);
      });
    }
  };

  const handleJoinBoardWithCode = async (
    code: string
  ): Promise<{ success: boolean; message: string }> => {
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) {
      return { success: false, message: 'Ingresa un código de invitación válido.' };
    }

    const matchedBoard = boards.find(
      (b) =>
        b.inviteCode?.toUpperCase() === cleanCode ||
        b.id.toUpperCase() === cleanCode ||
        `TASK-${b.id.slice(-4).toUpperCase()}` === cleanCode
    );

    if (matchedBoard) {
      setActiveBoardId(matchedBoard.id);
      saveJoinedBoardId(matchedBoard.id);
      return {
        success: true,
        message: `Te has conectado al tablero "${matchedBoard.name}".`,
      };
    }

    setSyncStatus('saving');
    try {
      const currentMember: BoardMember = {
        id: currentUser?.id || `member-${Date.now()}`,
        name: currentUser?.email ? currentUser.email.split('@')[0] : 'Colaborador Invitado',
        email: currentUser?.email || 'colaborador@taskforge.app',
        role: 'member',
        avatarColor: '#10b981',
        joinedAt: getLocalDateString(),
      };

      const resolvedBoard = await fetchBoardByInviteCodeOrId(cleanCode, currentMember);
      if (resolvedBoard) {
        saveJoinedBoardId(resolvedBoard.id);
        setBoards((prev) => {
          const filtered = prev.filter((b) => b.id !== resolvedBoard.id);
          const updated = [...filtered, resolvedBoard];
          persistLocalBoards(currentUser, updated);
          return updated;
        });
        setActiveBoardId(resolvedBoard.id);
        setSyncStatus(currentUser ? 'synced' : 'offline');
        return {
          success: true,
          message: `¡Te has unido exitosamente al tablero "${resolvedBoard.name}"!`,
        };
      } else {
        setSyncStatus(currentUser ? 'synced' : 'offline');
        return {
          success: false,
          message: `No se encontró ningún tablero con el código "${code}".`,
        };
      }
    } catch (err: unknown) {
      setSyncStatus('error');
      const msg = err instanceof Error ? err.message : 'Error al buscar el tablero';
      return { success: false, message: msg };
    }
  };

  const handlePrintBoard = (targetView: 'tablero' | 'cronograma' = 'tablero') => {
    setActiveView(targetView);
    setTimeout(() => {
      window.print();
    }, 280);
  };

  const handleCardClick = (card: TaskCard) => {
    setSelectedCard(card);
    setIsDetailOpen(true);
  };

  const handleSearchResultClick = (boardId: string, card: TaskCard) => {
    setActiveBoardId(boardId);
    setSelectedCard(card);
    setIsDetailOpen(true);
  };

  if (isLoadingAuth) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#026aa7] dark:bg-slate-950 text-white p-6">
        <div className="w-14 h-14 rounded-2xl bg-slate-950/75 border border-white/25 backdrop-blur-md flex items-center justify-center shadow-xl mb-4">
          <SplitHammerIcon className="w-7 h-7" />
        </div>
        <TaskForgeWordmark className="text-lg" />
        <p className="text-xs text-white/80 mt-1.5 text-center">
          Cargando tus tableros y espacios de trabajo...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Workspace Bar */}
      <Header
        onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
        onOpenTemplates={() => setIsTemplatesOpen(true)}
        onOpenNotifications={() => setIsNotificationsOpen(true)}
        onOpenAuth={() => setIsAuthOpen(true)}
        onOpenWorkgroup={() => setIsWorkgroupOpen(true)}
        onPrint={() => handlePrintBoard(activeView === 'cronograma' ? 'cronograma' : 'tablero')}
        memberCount={activeBoard?.members?.length || 1}
        alertCount={alertCount}
        themeMode={themeMode}
        onSelectThemeMode={setThemeMode}
        currentUser={currentUser}
        syncStatus={syncStatus}
      />

      {/* Sync Error Banner */}
      {syncError && (
        <div className="bg-rose-50 dark:bg-rose-950/60 border-b border-rose-200 dark:border-rose-900 px-4 py-2 flex items-center justify-between text-xs text-rose-700 dark:text-rose-300 no-print">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>
              <strong>Aviso de sincronización:</strong> {syncError}
            </span>
          </div>
          <div className="flex items-center gap-3">
            {isSupabaseUser && currentUser && (
              <button
                type="button"
                onClick={() => loadAuthoritativeData(currentUser.id)}
                className="flex items-center gap-1 font-bold underline hover:no-underline"
              >
                <RefreshCw className="w-3 h-3" /> Reintentar
              </button>
            )}
            <button type="button" onClick={() => setSyncError(null)}>
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Workspace Shell: Left Sidebar + Main Viewport */}
      <div className="flex-1 flex overflow-hidden">
        <TrelloSidebar
          isOpen={isSidebarOpen}
          onCloseMobile={() => setIsSidebarOpen(false)}
          onToggleCollapse={() => setIsSidebarOpen(false)}
          boards={boards}
          activeBoardId={activeBoardId}
          activeView={activeView}
          activeWorkspace={activeWorkspace}
          onSelectWorkspace={(ws) => setActiveWorkspace(ws)}
          onSelectBoard={(id) => setActiveBoardId(id)}
          onToggleStarBoard={handleToggleStarBoard}
          onSelectView={(v) => setActiveView(v)}
          onOpenTemplates={() => setIsTemplatesOpen(true)}
          onOpenWorkgroup={() => setIsWorkgroupOpen(true)}
          onNewBoard={() => setIsNewBoardPromptOpen(true)}
          onDeleteBoard={handleDeleteBoard}
        />

        {/* Right Main Area */}
        <div className="flex-1 flex flex-col overflow-hidden min-w-0">
          <NavigationTabs
            activeView={activeView}
            onSelectView={(v) => setActiveView(v)}
            boardLayout={boardLayout}
            onToggleBoardLayout={() =>
              setBoardLayout((prev) => (prev === 'horizontal' ? 'vertical' : 'horizontal'))
            }
            totalCards={totalCards}
            completedCards={completedCards}
            onOpenBoardSettings={() => setIsBoardSettingsOpen(true)}
            onOpenTemplates={() => setIsTemplatesOpen(true)}
            activeBoardName={activeBoard?.name || 'Tableros'}
            activeWorkspaceName={activeBoard?.workspaceName || activeWorkspace}
            isStarred={Boolean(activeBoard?.isStarred)}
            onToggleStar={
              activeBoard ? () => handleToggleStarBoard(activeBoard.id) : undefined
            }
            onPrint={handlePrintBoard}
          />

          <main className="flex-1 flex flex-col overflow-hidden pb-18 sm:pb-0">
            {activeBoard ? (
              <>
                {activeView === 'tablero' && (
                  <BoardView
                    board={activeBoard}
                    layoutMode={boardLayout}
                    onAddColumn={handleAddColumn}
                    onEditColumn={handleEditColumn}
                    onDeleteColumn={handleDeleteColumn}
                    onMoveColumn={handleMoveColumn}
                    onUpdateColumnColor={handleUpdateColumnColor}
                    onAddCard={handleAddCard}
                    onCardClick={handleCardClick}
                    onToggleComplete={handleToggleComplete}
                    onMoveCard={handleMoveCard}
                    onCopyCard={handleCopyCard}
                    onDeleteCard={handleDeleteCard}
                  />
                )}

                {activeView === 'calendario' && (
                  <CalendarView
                    board={activeBoard}
                    onCardClick={handleCardClick}
                    pendingTaskToSync={pendingCalendarCard}
                    onClearPendingTaskToSync={() => setPendingCalendarCard(null)}
                  />
                )}

                {activeView === 'cronograma' && (
                  <TimelineView
                    board={activeBoard}
                    onCardClick={handleCardClick}
                    onToggleComplete={handleToggleComplete}
                    onMoveCard={handleMoveCard}
                  />
                )}
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-4">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No hay tableros activos en este momento.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsNewBoardPromptOpen(true)}
                    className="px-4 py-2 rounded-xl bg-[#0079bf] hover:bg-[#026aa7] text-white text-xs font-bold shadow-sm transition-colors"
                  >
                    + Crear nuevo tablero
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsTemplatesOpen(true)}
                    className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold transition-colors"
                  >
                    Explorar Plantillas
                  </button>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <MobileBottomNav
        activeView={activeView}
        onViewChange={(v) => setActiveView(v)}
        onQuickAdd={() => setIsQuickAddOpen(true)}
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenNotifications={() => setIsNotificationsOpen(true)}
        alertCount={alertCount}
      />

      {/* Quick Add Task Modal */}
      {activeBoard && (
        <QuickAddModal
          isOpen={isQuickAddOpen}
          onClose={() => setIsQuickAddOpen(false)}
          columns={activeBoard.columns}
          onAddCard={handleAddCard}
        />
      )}

      {/* Templates & Models Modal */}
      <TemplatesModal
        isOpen={isTemplatesOpen}
        onClose={() => setIsTemplatesOpen(false)}
        activeWorkspace={activeWorkspace}
        onUseTemplate={handleUseTemplate}
      />

      {/* Inline New Board Creation Modal (avoids window.prompt) */}
      {isNewBoardPromptOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <form
            onSubmit={handleCreateBoardConfirmed}
            className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Crear nuevo tablero
              </h3>
              <button
                type="button"
                onClick={() => setIsNewBoardPromptOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              autoFocus
              required
              value={newBoardNameInput}
              onChange={(e) => setNewBoardNameInput(e.target.value)}
              placeholder="Nombre del tablero (ej. Lanzamiento Q4)..."
              className="w-full text-xs font-semibold px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-[#0079bf]"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsNewBoardPromptOpen(false)}
                className="px-3 py-1.5 text-xs font-semibold text-slate-500"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#0079bf] hover:bg-[#026aa7] text-white text-xs font-bold"
              >
                Crear tablero
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Card Detail Modal */}
      <CardDetailModal
        card={selectedCard}
        columns={activeBoard?.columns || []}
        members={activeBoard?.members || []}
        isOpen={isDetailOpen}
        onClose={() => {
          setIsDetailOpen(false);
          setSelectedCard(null);
        }}
        onSave={handleSaveCard}
        onDelete={handleDeleteCard}
        onCopy={handleCopyCard}
        onOpenCalendarSync={(cardToSync) => {
          setIsDetailOpen(false);
          setSelectedCard(null);
          setPendingCalendarCard(cardToSync);
          setActiveView('calendario');
        }}
      />

      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        boards={boards}
        onSelectResult={handleSearchResultClick}
      />

      <NotificationsModal
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        settings={notificationConfig}
        onSaveSettings={setNotificationConfig}
        boards={boards}
        onCardClick={(boardId, card) => {
          setActiveBoardId(boardId);
          setSelectedCard(card);
          setIsDetailOpen(true);
        }}
      />

      {activeBoard && (
        <BoardSettingsModal
          isOpen={isBoardSettingsOpen}
          onClose={() => setIsBoardSettingsOpen(false)}
          boards={boards}
          activeBoardId={activeBoardId}
          onSelectBoard={(id) => setActiveBoardId(id)}
          onNewBoard={() => setIsNewBoardPromptOpen(true)}
          board={activeBoard}
          onSaveBoard={handleSaveBoard}
          onDeleteBoard={handleDeleteBoard}
          canDelete={boards.length > 1}
        />
      )}

      {activeBoard && (
        <WorkgroupModal
          isOpen={isWorkgroupOpen}
          onClose={() => setIsWorkgroupOpen(false)}
          board={activeBoard}
          allBoards={boards}
          onAddMember={handleAddMember}
          onImportMembers={handleImportMembers}
          onRemoveMember={handleRemoveMember}
          onUpdateMemberRole={handleUpdateMemberRole}
          onJoinBoardWithCode={handleJoinBoardWithCode}
        />
      )}

      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        currentUser={currentUser}
        onUserChange={(user) => {
          setCurrentUser(user);
          if (user?.authProvider === 'supabase') {
            loadAuthoritativeData(user.id);
          } else if (user?.authProvider === 'google') {
            const googleBoards = getUserScopedBoards(user.id);
            setBoards(googleBoards);
            setActiveBoardId((prev) =>
              googleBoards.some((b) => b.id === prev) ? prev : googleBoards[0]?.id || ''
            );
            setSyncStatus('synced');
            setSyncError(null);
          } else {
            const guestBoards = getInitialBoards();
            setBoards(guestBoards);
            setActiveBoardId(guestBoards[0]?.id || '');
            setSyncStatus('offline');
            setSyncError(null);
          }
        }}
      />
    </div>
  );
}
