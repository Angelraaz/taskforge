import React from 'react';
import {
  LayoutGrid,
  LayoutTemplate,
  Users,
  Calendar,
  Clock,
  Plus,
  Star,
  ChevronLeft,
  FolderKanban,
  X,
  Trash2,
  Check,
} from 'lucide-react';
import { Board, ViewMode } from '../types';
import { TRELLO_WORKSPACES } from '../lib/trelloTemplates';
import { getBoardBackgroundStyle } from '../lib/boardBackground';

interface TrelloSidebarProps {
  isOpen: boolean;
  onCloseMobile: () => void;
  onToggleCollapse: () => void;
  boards: Board[];
  activeBoardId: string;
  activeView: ViewMode;
  activeWorkspace: string;
  onSelectWorkspace: (workspaceName: string) => void;
  onSelectBoard: (boardId: string) => void;
  onToggleStarBoard: (boardId: string) => void;
  onSelectView: (view: ViewMode) => void;
  onOpenTemplates: () => void;
  onOpenWorkgroup: () => void;
  onNewBoard: () => void;
  onDeleteBoard?: (boardId: string) => void;
}

export const TrelloSidebar: React.FC<TrelloSidebarProps> = ({
  isOpen,
  onCloseMobile,
  onToggleCollapse,
  boards,
  activeBoardId,
  activeView,
  activeWorkspace,
  onSelectWorkspace,
  onSelectBoard,
  onToggleStarBoard,
  onSelectView,
  onOpenTemplates,
  onOpenWorkgroup,
  onNewBoard,
  onDeleteBoard,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = React.useState<string | null>(null);
  const currentWs =
    TRELLO_WORKSPACES.find((w) => w.name === activeWorkspace) || TRELLO_WORKSPACES[0];

  const workspaceBoards = boards.filter(
    (b) => !b.workspaceName || b.workspaceName === activeWorkspace || activeWorkspace === 'Todos'
  );

  // Sort starred boards first
  const sortedBoards = [...workspaceBoards].sort((a, b) => {
    if (a.isStarred && !b.isStarred) return -1;
    if (!a.isStarred && b.isStarred) return 1;
    return 0;
  });

  const sidebarContent = (
    <div className="flex flex-col h-full bg-slate-900 text-slate-100 border-r border-slate-800 select-none w-64">
      {/* Workspace Header */}
      <div className="p-3 border-b border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-black text-sm shadow-sm flex-shrink-0"
            style={{ backgroundColor: currentWs.color }}
          >
            {currentWs.name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <select
              value={activeWorkspace}
              onChange={(e) => onSelectWorkspace(e.target.value)}
              aria-label="Cambiar Espacio de trabajo"
              className="bg-transparent text-xs font-bold text-white outline-none cursor-pointer w-full truncate"
            >
              {TRELLO_WORKSPACES.map((ws) => (
                <option key={ws.id} value={ws.name} className="bg-slate-900 text-white">
                  {ws.name}
                </option>
              ))}
              <option value="Todos" className="bg-slate-900 text-white">
                Todos los espacios
              </option>
            </select>
            <p className="text-[10px] text-slate-400 truncate">Espacio de trabajo</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleCollapse}
          className="hidden lg:flex p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          title="Ocultar barra lateral"
          aria-label="Ocultar barra lateral"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          aria-label="Cerrar menú"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Workspace Links */}
      <div className="p-2 space-y-0.5 border-b border-slate-800/80">
        <button
          type="button"
          onClick={() => {
            onSelectView('tablero');
            onCloseMobile();
          }}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
            activeView === 'tablero'
              ? 'bg-[#0079bf] text-white'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          }`}
        >
          <LayoutGrid className="w-4 h-4 flex-shrink-0" />
          <span>Tableros</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenTemplates();
            onCloseMobile();
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
        >
          <LayoutTemplate className="w-4 h-4 text-sky-400 flex-shrink-0" />
          <span>Plantillas y Modelos</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenWorkgroup();
            onCloseMobile();
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
        >
          <Users className="w-4 h-4 flex-shrink-0" />
          <span>Miembros del equipo</span>
        </button>
      </div>

      {/* Vistas del Espacio de Trabajo */}
      <div className="p-2 space-y-0.5 border-b border-slate-800/80">
        <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Vistas del espacio
        </div>
        <button
          type="button"
          onClick={() => {
            onSelectView('calendario');
            onCloseMobile();
          }}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
            activeView === 'calendario'
              ? 'bg-[#0079bf] text-white'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          }`}
        >
          <Calendar className="w-4 h-4 flex-shrink-0" />
          <span>Calendario (Google)</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectView('cronograma');
            onCloseMobile();
          }}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
            activeView === 'cronograma'
              ? 'bg-[#0079bf] text-white'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          }`}
        >
          <Clock className="w-4 h-4 flex-shrink-0" />
          <span>Cronograma</span>
        </button>
      </div>

      {/* Tus Tableros */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scroll">
        <div className="px-3 py-1 flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <FolderKanban className="w-3 h-3" />
            Tus tableros ({sortedBoards.length})
          </span>
          <button
            type="button"
            onClick={onNewBoard}
            className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
            title="Crear nuevo tablero"
            aria-label="Crear nuevo tablero"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {sortedBoards.map((board) => {
          const isActive = board.id === activeBoardId;
          return (
            <div
              key={board.id}
              onClick={() => {
                onSelectBoard(board.id);
                onSelectView('tablero');
                onCloseMobile();
              }}
              className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs cursor-pointer transition-colors ${
                isActive
                  ? 'bg-slate-800 text-white font-semibold'
                  : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-6 h-4 rounded-sm flex-shrink-0 border border-white/15 shadow-xs"
                  style={getBoardBackgroundStyle(board.backgroundColor)}
                />
                <span className="truncate">{board.name}</span>
              </div>
              <div className="flex items-center gap-0.5 flex-shrink-0">
                {confirmDeleteId === board.id && onDeleteBoard ? (
                  <div
                    className="flex items-center gap-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteBoard(board.id);
                        setConfirmDeleteId(null);
                      }}
                      className="p-1 rounded bg-rose-600 text-white hover:bg-rose-700 transition-colors"
                      title="Confirmar eliminación"
                      aria-label="Confirmar eliminación"
                    >
                      <Check className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="p-1 rounded bg-slate-700 text-slate-200 hover:bg-slate-600 transition-colors"
                      title="Cancelar"
                      aria-label="Cancelar"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleStarBoard(board.id);
                      }}
                      className={`p-1 rounded transition-opacity ${
                        board.isStarred
                          ? 'text-amber-400 opacity-100'
                          : 'text-slate-500 opacity-0 group-hover:opacity-100 hover:text-amber-400'
                      }`}
                      title={board.isStarred ? 'Quitar de favoritos' : 'Marcar como favorito'}
                    >
                      <Star className={`w-3 h-3 ${board.isStarred ? 'fill-amber-400' : ''}`} />
                    </button>
                    {onDeleteBoard && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmDeleteId(board.id);
                        }}
                        className="p-1 rounded text-slate-500 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 hover:text-rose-400 transition-opacity"
                        title={`Eliminar tablero "${board.name}"`}
                        aria-label={`Eliminar tablero ${board.name}`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Templates CTA */}
      <div className="p-3 border-t border-slate-800">
        <button
          type="button"
          onClick={() => {
            onOpenTemplates();
            onCloseMobile();
          }}
          className="w-full py-2 px-3 rounded-lg bg-[#0079bf] hover:bg-[#026aa7] text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors shadow-sm"
        >
          <LayoutTemplate className="w-3.5 h-3.5" />
          <span>Explorar Plantillas</span>
        </button>
        <div className="mt-2.5 flex items-center justify-center gap-2.5 text-[11px] text-slate-400">
          <a
            href="./privacidad.html"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-slate-200 underline underline-offset-2 transition-colors"
          >
            Privacidad
          </a>
          <span aria-hidden="true">·</span>
          <a
            href="./terminos.html"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-slate-200 underline underline-offset-2 transition-colors"
          >
            Términos
          </a>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent collapsible sidebar */}
      {isOpen && (
        <aside className="hidden lg:block flex-shrink-0 no-print">{sidebarContent}</aside>
      )}

      {/* Mobile & Tablet slide-over drawer */}
      {isOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex no-print">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
