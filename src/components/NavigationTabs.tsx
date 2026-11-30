import React, { useState, useRef, useEffect } from 'react';
import {
  Columns,
  Rows3,
  Settings,
  Printer,
  ChevronDown,
  Calendar,
  LayoutGrid,
  Clock,
  Star,
  LayoutTemplate,
} from 'lucide-react';
import { ViewMode, BoardLayoutMode } from '../types';

interface NavigationTabsProps {
  activeView: ViewMode;
  onSelectView?: (view: ViewMode) => void;
  boardLayout: BoardLayoutMode;
  onToggleBoardLayout: () => void;
  totalCards: number;
  completedCards: number;
  onOpenBoardSettings: () => void;
  onOpenTemplates: () => void;
  activeBoardName: string;
  activeWorkspaceName?: string;
  isStarred?: boolean;
  onToggleStar?: () => void;
  onPrint: (targetView: 'tablero' | 'cronograma') => void;
}

export const NavigationTabs: React.FC<NavigationTabsProps> = ({
  activeView,
  onSelectView,
  boardLayout,
  onToggleBoardLayout,
  totalCards,
  completedCards,
  onOpenBoardSettings,
  onOpenTemplates,
  activeBoardName,
  activeWorkspaceName,
  isStarred,
  onToggleStar,
  onPrint,
}) => {
  const [showPrintMenu, setShowPrintMenu] = useState(false);
  const printMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (printMenuRef.current && !printMenuRef.current.contains(e.target as Node)) {
        setShowPrintMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const completionPercentage =
    totalCards > 0 ? Math.round((completedCards / totalCards) * 100) : 0;

  return (
    <div className="w-full bg-white/90 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 sticky top-0 z-20 px-3 sm:px-5 py-2 transition-colors no-print">
      <div className="max-w-full mx-auto flex items-center justify-between gap-2 sm:gap-3 flex-wrap">
        {/* Left: Board Switcher + Favorite Star + Workspace Context */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onOpenBoardSettings}
            className="group flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-200/80 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-all min-h-[38px]"
            title={`Tablero actual: ${activeBoardName}`}
            aria-label="Cambiar o configurar tableros"
          >
            <Settings className="w-3.5 h-3.5 text-[#0079bf] flex-shrink-0" />
            <span className="max-w-[140px] sm:max-w-[220px] truncate">{activeBoardName}</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>

          {onToggleStar && (
            <button
              type="button"
              onClick={onToggleStar}
              className="w-9 h-9 rounded-lg flex items-center justify-center bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors"
              title={isStarred ? 'Quitar de favoritos' : 'Destacar tablero'}
            >
              <Star
                className={`w-4 h-4 ${
                  isStarred ? 'fill-amber-400 text-amber-500' : 'text-slate-400'
                }`}
              />
            </button>
          )}

          {activeWorkspaceName && (
            <span className="hidden lg:inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-sky-50 dark:bg-sky-950/40 text-[#0079bf] dark:text-sky-300 border border-sky-200/70 dark:border-sky-800/70">
              {activeWorkspaceName}
            </span>
          )}
        </div>

        {/* Center: Tablet Quick View Switcher + Sprint Progress Indicator */}
        <div className="flex items-center gap-2">
          {onSelectView && (
            <div className="hidden sm:flex lg:hidden items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => onSelectView('tablero')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                  activeView === 'tablero'
                    ? 'bg-white dark:bg-slate-700 text-[#0079bf] dark:text-sky-300 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Tablero</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectView('calendario')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                  activeView === 'calendario'
                    ? 'bg-white dark:bg-slate-700 text-[#0079bf] dark:text-sky-300 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Calendario</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectView('cronograma')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                  activeView === 'cronograma'
                    ? 'bg-white dark:bg-slate-700 text-[#0079bf] dark:text-sky-300 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Cronograma</span>
              </button>
            </div>
          )}

          <div className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 min-h-[38px]">
            <div className="flex items-center gap-1.5 tabular-nums">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 hidden sm:inline">
                Progreso:
              </span>
              <span className="text-xs font-black text-[#0079bf] dark:text-sky-400">
                {completionPercentage}%
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                ({completedCards}/{totalCards})
              </span>
            </div>
            <div className="w-12 sm:w-20 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden flex-shrink-0">
              <div
                className="h-full bg-[#0079bf] rounded-full transition-all duration-300"
                style={{ width: `${completionPercentage}%` }}
              />
            </div>
          </div>
        </div>

        {/* Right: Mobile Templates shortcut, Layout Toggle & Prominent Print Dropdown */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onOpenTemplates}
            className="md:hidden flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 min-h-[38px]"
            title="Explorar Plantillas"
          >
            <LayoutTemplate className="w-3.5 h-3.5 text-[#0079bf]" />
            <span className="hidden xs:inline">Plantillas</span>
          </button>

          {activeView === 'tablero' && (
            <button
              type="button"
              onClick={onToggleBoardLayout}
              className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:text-[#0079bf] border border-slate-200 dark:border-slate-700 transition-colors min-h-[38px]"
              title={`Modo actual: ${
                boardLayout === 'horizontal' ? 'Horizontal' : 'Vertical'
              }`}
            >
              {boardLayout === 'horizontal' ? (
                <>
                  <Columns className="w-3.5 h-3.5 text-[#0079bf]" />
                  <span className="hidden sm:inline">Columnas</span>
                </>
              ) : (
                <>
                  <Rows3 className="w-3.5 h-3.5 text-[#0079bf]" />
                  <span className="hidden sm:inline">Vertical</span>
                </>
              )}
            </button>
          )}

          {/* Print Menu (Tablero & Cronograma) */}
          <div className="relative" ref={printMenuRef}>
            <button
              type="button"
              onClick={() => setShowPrintMenu(!showPrintMenu)}
              className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-sky-50 dark:bg-sky-950/60 text-[#0079bf] dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/60 border border-sky-200 dark:border-sky-800 transition-all min-h-[38px]"
              title="Imprimir Tablero o Cronograma"
              aria-haspopup="true"
              aria-expanded={showPrintMenu}
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir</span>
              <ChevronDown className="w-3 h-3" />
            </button>

            {showPrintMenu && (
              <div className="absolute right-0 top-full mt-1.5 w-56 bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 p-1.5 z-40">
                <div className="px-2.5 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Imprimir en PDF / Papel
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShowPrintMenu(false);
                    onPrint('tablero');
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-sky-950/50 text-left"
                >
                  <div className="w-6 h-6 rounded-md bg-sky-100 dark:bg-sky-900/60 flex items-center justify-center text-[#0079bf] flex-shrink-0">
                    <LayoutGrid className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <div className="font-bold">Imprimir Tablero</div>
                    <div className="text-[10px] text-slate-500 font-normal">
                      Listas y tarjetas limpias
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowPrintMenu(false);
                    onPrint('cronograma');
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-sky-950/50 text-left mt-0.5"
                >
                  <div className="w-6 h-6 rounded-md bg-cyan-100 dark:bg-cyan-900/60 flex items-center justify-center text-cyan-600 flex-shrink-0">
                    <Clock className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <div className="font-bold">Imprimir Cronograma</div>
                    <div className="text-[10px] text-slate-500 font-normal">
                      Línea de tiempo y fechas
                    </div>
                  </div>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
