import React, { useState, useEffect, useCallback } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  RefreshCw,
  LogOut,
  ExternalLink,
  CalendarPlus,
  CheckCircle2,
  AlertCircle,
  X,
  Clock,
  MapPin,
  Loader2,
  Copy,
  Check,
} from 'lucide-react';
import { Board, TaskCard } from '../types';
import { getLocalDateString } from '../lib/dateUtils';
import {
  initGoogleCalendarAuth,
  signInGoogleCalendar,
  signInGoogleWithRedirect,
  signOutGoogleCalendar,
  listGoogleCalendarEvents,
  createGoogleCalendarEvent,
  getGoogleCalendarToken,
  getGoogleCalendarAccount,
  UnauthorizedDomainError,
  PopupBlockedError,
  IframeAuthRestrictedError,
  isRunningInIframe,
  GoogleCalendarAccount,
  GoogleCalendarEvent,
} from '../lib/googleCalendar';

interface CalendarViewProps {
  board: Board;
  onCardClick: (card: TaskCard) => void;
  pendingTaskToSync?: TaskCard | null;
  onClearPendingTaskToSync?: () => void;
}

const WEEKDAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MONTHS = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

const COLOR_HEX: Record<string, string> = {
  indigo: '#0079bf',
  violet: '#8b5cf6',
  cyan: '#06b6d4',
  emerald: '#10b981',
  amber: '#f59e0b',
  rose: '#eb5a46',
};

export const CalendarView: React.FC<CalendarViewProps> = ({
  board,
  onCardClick,
  pendingTaskToSync,
  onClearPendingTaskToSync,
}) => {
  const [currentDate, setCurrentDate] = useState(new Date());

  // Google Calendar state (strict in-memory token managed by googleCalendar.ts)
  const [googleAccount, setGoogleAccount] = useState<GoogleCalendarAccount | null>(
    () => getGoogleCalendarAccount()
  );
  const [hasCalendarToken, setHasCalendarToken] = useState<boolean>(
    Boolean(getGoogleCalendarToken())
  );
  const [googleEvents, setGoogleEvents] = useState<GoogleCalendarEvent[]>([]);
  const [isLoadingEvents, setIsLoadingEvents] = useState(false);
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);
  const [calendarError, setCalendarError] = useState<string | null>(null);
  const [unauthorizedDomainInfo, setUnauthorizedDomainInfo] = useState<{
    hostname: string;
    projectId: string;
  } | null>(null);
  const [isPopupBlocked, setIsPopupBlocked] = useState(false);
  const [isIframeRestricted, setIsIframeRestricted] = useState(false);
  const [copiedDomain, setCopiedDomain] = useState(false);
  const [calendarSuccess, setCalendarSuccess] = useState<string | null>(null);

  // Selected Google event preview
  const [selectedGoogleEvent, setSelectedGoogleEvent] =
    useState<GoogleCalendarEvent | null>(null);

  // Explicit confirmation dialog state before creating a Google Calendar event
  const [confirmSyncCard, setConfirmSyncCard] = useState<TaskCard | null>(null);
  const [syncDate, setSyncDate] = useState('');
  const [syncTime, setSyncTime] = useState('');
  const [isCreatingEvent, setIsCreatingEvent] = useState(false);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const fetchMonthEvents = useCallback(async () => {
    if (!getGoogleCalendarToken()) return;
    setIsLoadingEvents(true);
    setCalendarError(null);
    try {
      const startOfMonth = new Date(year, month, 1, 0, 0, 0);
      const endOfMonth = new Date(year, month + 1, 0, 23, 59, 59);
      const events = await listGoogleCalendarEvents(
        startOfMonth.toISOString(),
        endOfMonth.toISOString()
      );
      setGoogleEvents(events);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Error al consultar eventos de Google Calendar';
      setCalendarError(msg);
      if (!getGoogleCalendarToken()) {
        setHasCalendarToken(false);
      }
    } finally {
      setIsLoadingEvents(false);
    }
  }, [year, month]);

  useEffect(() => {
    const unsubscribe = initGoogleCalendarAuth((account, hasToken) => {
      setGoogleAccount(account);
      setHasCalendarToken(hasToken);
      if (!hasToken) {
        setGoogleEvents([]);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (hasCalendarToken) {
      fetchMonthEvents();
    }
  }, [hasCalendarToken, fetchMonthEvents]);

  // Trigger confirmation modal if a card was sent from CardDetailModal
  useEffect(() => {
    if (pendingTaskToSync) {
      setConfirmSyncCard(pendingTaskToSync);
      setSyncDate(pendingTaskToSync.dueDate || pendingTaskToSync.startDate || getLocalDateString());
      setSyncTime(pendingTaskToSync.dueTime || '10:00');
      onClearPendingTaskToSync?.();
    }
  }, [pendingTaskToSync, onClearPendingTaskToSync]);

  const handleConnectGoogle = async (useRedirect = false) => {
    setCalendarError(null);
    setUnauthorizedDomainInfo(null);
    setIsPopupBlocked(false);
    setIsIframeRestricted(false);
    setIsConnectingGoogle(true);
    try {
      if (useRedirect) {
        await signInGoogleWithRedirect();
        return;
      }
      const res = await signInGoogleCalendar();
      setGoogleAccount(res.account);
      setHasCalendarToken(true);
      await fetchMonthEvents();
    } catch (err: unknown) {
      if (err instanceof PopupBlockedError) {
        setIsPopupBlocked(true);
        setCalendarError(err.message);
      } else if (err instanceof IframeAuthRestrictedError) {
        setIsIframeRestricted(true);
        setCalendarError(err.message);
      } else if (err instanceof UnauthorizedDomainError) {
        setUnauthorizedDomainInfo({
          hostname: err.hostname,
          projectId: err.projectId,
        });
        setCalendarError(err.message);
      } else {
        const msg =
          err instanceof Error ? err.message : 'No se pudo conectar con Google Calendar.';
        setCalendarError(msg);
      }
    } finally {
      setIsConnectingGoogle(false);
    }
  };

  const handleDisconnectGoogle = async () => {
    await signOutGoogleCalendar();
    setGoogleAccount(null);
    setHasCalendarToken(false);
    setGoogleEvents([]);
    setUnauthorizedDomainInfo(null);
  };

  const handleConfirmCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmSyncCard || !syncDate) return;

    if (!getGoogleCalendarToken()) {
      setCalendarError('Primero conecta tu cuenta de Google Calendar arriba.');
      return;
    }

    setIsCreatingEvent(true);
    setCalendarError(null);
    setCalendarSuccess(null);
    try {
      await createGoogleCalendarEvent({
        summary: confirmSyncCard.text,
        description: confirmSyncCard.description || `Tablero TaskForge: ${board.name}`,
        date: syncDate,
        time: syncTime || undefined,
      });
      setCalendarSuccess(`Evento "${confirmSyncCard.text}" agendado en tu Google Calendar.`);
      setConfirmSyncCard(null);
      await fetchMonthEvents();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Error al crear el evento en Google Calendar.';
      setCalendarError(msg);
    } finally {
      setIsCreatingEvent(false);
    }
  };

  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));
  const goToToday = () => setCurrentDate(new Date());

  // Map board cards by dueDate / startDate
  const cardsByDate: Record<string, TaskCard[]> = {};
  const allBoardCardsWithDates: TaskCard[] = [];
  board.columns.forEach((col) => {
    col.cards.forEach((card) => {
      const targetDate = card.dueDate || card.startDate;
      if (targetDate) {
        if (!cardsByDate[targetDate]) cardsByDate[targetDate] = [];
        cardsByDate[targetDate].push(card);
        allBoardCardsWithDates.push(card);
      }
    });
  });

  // Map Google Calendar events by startDate
  const eventsByDate: Record<string, GoogleCalendarEvent[]> = {};
  googleEvents.forEach((ev) => {
    if (!eventsByDate[ev.startDate]) eventsByDate[ev.startDate] = [];
    eventsByDate[ev.startDate].push(ev);
  });

  const days = [];
  for (let i = 0; i < firstDayOfMonth; i++) {
    days.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    days.push(d);
  }

  const todayStr = getLocalDateString();

  return (
    <div className="w-full max-w-6xl mx-auto p-3 sm:p-6 flex-1 flex flex-col space-y-4">
      {/* Google Calendar Connection & Sync Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 flex items-center justify-center flex-shrink-0">
            <CalendarIcon className="w-5 h-5 text-[#0079bf]" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
              <span>Google Calendar</span>
              {hasCalendarToken && googleAccount && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  <CheckCircle2 className="w-3 h-3" />
                  Conectado: {googleAccount.email}
                </span>
              )}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {hasCalendarToken
                ? 'Tus eventos de Google Calendar aparecen junto a las tarjetas de tu tablero.'
                : 'Cada usuario puede conectar su propio Google Calendar para ver eventos y agendar tareas.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {hasCalendarToken ? (
            <>
              <button
                type="button"
                onClick={fetchMonthEvents}
                disabled={isLoadingEvents}
                className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingEvents ? 'animate-spin' : ''}`} />
                <span>Actualizar eventos</span>
              </button>

              {allBoardCardsWithDates.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const first = allBoardCardsWithDates[0];
                    setConfirmSyncCard(first);
                    setSyncDate(first.dueDate || first.startDate || todayStr);
                    setSyncTime(first.dueTime || '10:00');
                  }}
                  className="px-3 py-2 rounded-xl bg-[#0079bf] hover:bg-[#026aa7] text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  <span>Enviar tarea a Google</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleDisconnectGoogle}
                className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-1.5 border border-rose-200 dark:border-rose-800 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Desconectar</span>
              </button>
            </>
          ) : (
            /* Official Google Sign-In Styled Button */
            <button
              type="button"
              onClick={() => handleConnectGoogle(false)}
              disabled={isConnectingGoogle}
              className="inline-flex items-center gap-2.5 px-4 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-white border border-slate-300 dark:border-slate-700 text-xs font-semibold shadow-xs transition-all active:scale-98 disabled:opacity-60"
            >
              {isConnectingGoogle ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#0079bf]" />
              ) : (
                <svg
                  className="w-4 h-4 flex-shrink-0"
                  viewBox="0 0 48 48"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
              )}
              <span>{isConnectingGoogle ? 'Conectando...' : 'Conectar con Google Calendar'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Feedback Alerts */}
      {calendarError && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{calendarError}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setCalendarError(null);
                setUnauthorizedDomainInfo(null);
                setIsPopupBlocked(false);
                setIsIframeRestricted(false);
              }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {(isPopupBlocked || isIframeRestricted) && (
            <div className="pl-6 space-y-2 text-[11px] text-rose-800 dark:text-rose-200">
              <p>
                {isRunningInIframe()
                  ? 'Para evitar restricciones del marco de vista previa, abre TaskForge en una pestaña nueva y conecta tu calendario allí:'
                  : 'Puedes habilitar ventanas emergentes o continuar mediante redirección segura:'}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={typeof window !== 'undefined' ? window.location.href : '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0079bf] hover:bg-[#026aa7] text-white font-semibold"
                >
                  <span>Abrir en pestaña nueva</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                {!isRunningInIframe() && (
                  <button
                    type="button"
                    onClick={() => handleConnectGoogle(true)}
                    disabled={isConnectingGoogle}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 font-semibold hover:bg-rose-100/60"
                  >
                    <span>Continuar por redirección</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {unauthorizedDomainInfo && (
            <div className="pl-6 space-y-2 text-[11px] text-rose-800 dark:text-rose-200">
              <p>
                Para autorizar este dominio en tu proyecto{' '}
                <strong className="font-mono">{unauthorizedDomainInfo.projectId}</strong>, abre{' '}
                <strong>Authentication → Settings → Authorized domains</strong> en Firebase Console
                y agrega:
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <code className="px-2 py-1 rounded bg-white/80 dark:bg-slate-900 border border-rose-200 dark:border-rose-800 font-mono text-[11px] select-all">
                  {unauthorizedDomainInfo.hostname}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(unauthorizedDomainInfo.hostname);
                    setCopiedDomain(true);
                    setTimeout(() => setCopiedDomain(false), 2000);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold transition-colors"
                >
                  {copiedDomain ? (
                    <>
                      <Check className="w-3 h-3" /> Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" /> Copiar dominio
                    </>
                  )}
                </button>
                <a
                  href={`https://console.firebase.google.com/project/${unauthorizedDomainInfo.projectId}/authentication/settings`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 font-semibold hover:bg-rose-100/60"
                >
                  <span>Abrir Firebase Console</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          )}
        </div>
      )}

      {calendarSuccess && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>{calendarSuccess}</span>
          </div>
          <button type="button" onClick={() => setCalendarSuccess(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Calendar Header Navigation */}
      <div className="flex items-center justify-between bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {MONTHS[month]} {year}
          </h2>
          <button
            type="button"
            onClick={goToToday}
            className="px-2.5 py-1 text-xs font-semibold bg-sky-50 dark:bg-sky-950/50 text-[#0079bf] dark:text-sky-300 rounded-lg border border-sky-200/80 dark:border-sky-800 hover:bg-sky-100 transition-colors"
          >
            Hoy
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-3 mr-3 text-[11px] font-medium text-slate-500">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#0079bf]" /> Tareas
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" /> Google Calendar
            </span>
          </div>

          <button
            type="button"
            onClick={prevMonth}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-[#0079bf] transition-colors"
            title="Mes anterior"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={nextMonth}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-[#0079bf] transition-colors"
            title="Mes siguiente"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden flex-1 flex flex-col">
        <div className="grid grid-cols-7 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="py-2 text-center text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
            >
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 flex-1 auto-rows-fr">
          {days.map((day, idx) => {
            if (!day) {
              return (
                <div
                  key={`empty-${idx}`}
                  className="min-h-[68px] sm:min-h-[96px] md:min-h-[120px] bg-slate-50/40 dark:bg-slate-950/30 border-r border-b border-slate-100 dark:border-slate-800/80"
                />
              );
            }

            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const isToday = dateStr === todayStr;
            const dayCards = cardsByDate[dateStr] || [];
            const dayEvents = eventsByDate[dateStr] || [];

            return (
              <div
                key={day}
                className={`min-h-[68px] sm:min-h-[96px] md:min-h-[120px] p-1 sm:p-2 border-r border-b border-slate-100 dark:border-slate-800/80 transition-colors ${
                  isToday ? 'bg-sky-50/40 dark:bg-sky-950/20' : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/20'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold tabular-nums ${
                      isToday
                        ? 'bg-[#0079bf] text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {day}
                  </span>
                </div>

                <div className="space-y-1 overflow-y-auto max-h-[82px] custom-scroll">
                  {/* Board Task Cards */}
                  {dayCards.map((card) => {
                    const accentHex =
                      card.coverColor ||
                      (card.colorTag?.startsWith('#')
                        ? card.colorTag
                        : COLOR_HEX[card.colorTag || 'indigo'] || '#0079bf');

                    return (
                      <div
                        key={card.id}
                        onClick={() => onCardClick(card)}
                        className={`px-1.5 py-1 rounded-md text-[10px] font-semibold truncate cursor-pointer transition-all flex items-center gap-1 border border-slate-200/80 dark:border-slate-700 ${
                          card.completed
                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 line-through'
                            : 'bg-sky-50/80 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:border-[#0079bf]'
                        }`}
                        title={card.text}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                          style={{ background: accentHex }}
                        />
                        <span className="truncate">{card.text}</span>
                      </div>
                    );
                  })}

                  {/* Google Calendar Events */}
                  {dayEvents.map((ev) => (
                    <div
                      key={ev.id}
                      onClick={() => setSelectedGoogleEvent(ev)}
                      className="px-1.5 py-1 rounded-md text-[10px] font-semibold truncate cursor-pointer transition-all flex items-center gap-1 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border border-emerald-200/80 dark:border-emerald-800/80 hover:border-emerald-500"
                      title={`Google Calendar: ${ev.summary}`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 flex-shrink-0" />
                      <span className="truncate">
                        {ev.startTime ? `${ev.startTime} ` : ''}
                        {ev.summary}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Google Calendar Event Detail Modal */}
      {selectedGoogleEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                  Evento de Google Calendar
                </span>
                <h3 className="text-base font-bold text-slate-900 dark:text-white mt-1.5">
                  {selectedGoogleEvent.summary}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedGoogleEvent(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-emerald-500" />
                <span className="tabular-nums">
                  {selectedGoogleEvent.startDate}
                  {selectedGoogleEvent.startTime
                    ? ` · ${selectedGoogleEvent.startTime}`
                    : ' · Todo el día'}
                </span>
              </div>
              {selectedGoogleEvent.location && (
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-emerald-500" />
                  <span>{selectedGoogleEvent.location}</span>
                </div>
              )}
              {selectedGoogleEvent.description && (
                <p className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs leading-relaxed">
                  {selectedGoogleEvent.description}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              {selectedGoogleEvent.htmlLink && (
                <a
                  href={selectedGoogleEvent.htmlLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <span>Ver en Google Calendar</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              <button
                type="button"
                onClick={() => setSelectedGoogleEvent(null)}
                className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MANDATORY Explicit Confirmation Dialog Before Creating Event in Google Calendar */}
      {confirmSyncCard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-xs">
          <form
            onSubmit={handleConfirmCreateEvent}
            className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <CalendarPlus className="w-4 h-4 text-[#0079bf]" />
                  <span>Confirmar envío a Google Calendar</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Revisa los datos del evento antes de crearlo en tu calendario principal.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmSyncCard(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!hasCalendarToken ? (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-2.5">
                <p className="text-xs text-amber-800 dark:text-amber-200 font-medium">
                  Para agendar esta tarea en Google Calendar, primero inicia sesión con tu cuenta de Google.
                </p>
                <button
                  type="button"
                  onClick={() => handleConnectGoogle(false)}
                  disabled={isConnectingGoogle}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0079bf] text-white text-xs font-bold disabled:opacity-60"
                >
                  {isConnectingGoogle && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isConnectingGoogle ? 'Conectando...' : 'Conectar Google Calendar ahora'}</span>
                </button>
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Tarea a agendar
                    </label>
                    <select
                      value={confirmSyncCard.id}
                      onChange={(e) => {
                        const found = allBoardCardsWithDates.find((c) => c.id === e.target.value);
                        if (found) {
                          setConfirmSyncCard(found);
                          setSyncDate(found.dueDate || found.startDate || todayStr);
                          setSyncTime(found.dueTime || '10:00');
                        }
                      }}
                      className="w-full text-xs font-semibold px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    >
                      {allBoardCardsWithDates.some((c) => c.id === confirmSyncCard.id) ? null : (
                        <option value={confirmSyncCard.id}>{confirmSyncCard.text}</option>
                      )}
                      {allBoardCardsWithDates.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.text}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                        Fecha
                      </label>
                      <input
                        type="date"
                        required
                        value={syncDate}
                        onChange={(e) => setSyncDate(e.target.value)}
                        className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                        Hora (1h duración)
                      </label>
                      <input
                        type="time"
                        value={syncTime}
                        onChange={(e) => setSyncTime(e.target.value)}
                        className="w-full text-xs px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setConfirmSyncCard(null)}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isCreatingEvent}
                    className="px-4 py-2 bg-[#0079bf] hover:bg-[#026aa7] disabled:opacity-60 text-white text-xs font-bold rounded-xl flex items-center gap-1.5"
                  >
                    {isCreatingEvent && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Confirmar y Crear Evento</span>
                  </button>
                </div>
              </>
            )}
          </form>
        </div>
      )}
    </div>
  );
};
