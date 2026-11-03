import React, { useState, useRef, useEffect } from 'react';
import {
  Columns,
  Rows3,
  Settings,
  Printer,
  ChevronDown,
  LayoutGrid,
  Clock,
} from 'lucide-react';
import { ViewMode, BoardLayoutMode } from '../types';

interface NavigationTabsProps {
  activeView: ViewMode;
  boardLayout: BoardLayoutMode;
  onToggleBoardLayout: () => void;
  totalCards: number;
  completedCards: number;
  onOpenBoardSettings: () => void;
  activeBoardName: string;
  onPrint: (targetView: 'tablero' | 'cronograma') => void;
}

export const NavigationTabs: React.FC<NavigationTabsProps> = ({
  activeView,
  boardLayout,
  onToggleBoardLayout,
  totalCards,
  completedCards,
  onOpenBoardSettings,
  activeBoardName,
  onPrint,
}) => {
  const [showPrintMenu, setShowPrintMenu] = useState(false);
  const printMenuRef = useRef<HTMLDivElement>(null);

  // Close print menu on outside click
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
    <div className="w-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 sticky top-0 z-20 px-3 sm:px-6 py-2 transition-colors">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 sm:gap-4 flex-wrap">
        {/* Left: Active Board Badge & Switcher Button */}
        <div className="flex items-center gap-2">
          <button
            onClick={onOpenBoardSettings}
            className="group flex items-center gap-2 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold bg-slate-100/90 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-200/80 dark:hover:bg-slate-750 border border-slate-200/80 dark:border-slate-700/80 transition-all min-h-[40px] shadow-sm active:scale-98"
            title={`Tablero actual: ${activeBoardName} (Haz clic para cambiar o configurar tableros)`}
            aria-label="Ajustes y cambio de tableros"
          >
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 shadow-sm group-hover:scale-125 transition-transform" />
            <Settings className="w-3.5 h-3.5 text-indigo-500 flex-shrink-0" />
            <span className="max-w-[150px] sm:max-w-[220px] truncate">{activeBoardName}</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200" />
          </button>
        </div>

        {/* Center: Métricas de Sprint Activo con Indicador de Completitud */}
        <div className="flex items-center gap-2.5 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 bg-slate-100/90 dark:bg-slate-800/80 rounded-xl border border-slate-200/80 dark:border-slate-700/80 min-h-[40px] shadow-2xs">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 hidden xs:inline">
              Sprint Activo:
            </span>
            <span className="text-xs font-black text-indigo-600 dark:text-indigo-400">
              {completionPercentage}%
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              ({completedCards}/{totalCards})
            </span>
          </div>
          <div className="w-16 sm:w-28 h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden flex-shrink-0">
            <div
              className="h-full bg-gradient-to-r from-indigo-500 via-cyan-500 to-emerald-500 rounded-full transition-all duration-300"
              style={{ width: `${completionPercentage}%` }}
            />
          </div>
        </div>

        {/* Right: Layout Toggle (Columnas/Vertical) + Botón de Impresión Destacado */}
        <div className="flex items-center gap-2">
          {/* Column / Vertical Layout Toggle Button */}
          {activeView === 'tablero' && (
            <button
              onClick={onToggleBoardLayout}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100/90 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-200/80 dark:hover:bg-slate-750 border border-slate-200/80 dark:border-slate-700/80 transition-colors min-h-[40px] active:scale-95 shadow-sm"
              title={`Modo actual: ${
                boardLayout === 'horizontal' ? 'Horizontal (Desplazamiento)' : 'Vertical (Apilado móvil)'
              }`}
              aria-label="Cambiar vista horizontal o vertical"
            >
              {boardLayout === 'horizontal' ? (
                <>
                  <Columns className="w-3.5 h-3.5 text-indigo-500 flex-shrink-0" />
                  <span className="hidden sm:inline">Columnas</span>
                </>
              ) : (
                <>
                  <Rows3 className="w-3.5 h-3.5 text-indigo-500 flex-shrink-0" />
                  <span className="hidden sm:inline">Vertical</span>
                </>
              )}
            </button>
          )}

          {/* Botón de Impresión Destacado: Imprimir Tablero y Cronograma */}
          <div className="relative" ref={printMenuRef}>
            <button
              onClick={() => setShowPrintMenu(!showPrintMenu)}
              className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-200/90 dark:border-indigo-800/90 transition-all min-h-[40px] active:scale-95 shadow-sm"
              title="Opciones de impresión (Tablero o Cronograma)"
              aria-haspopup="true"
              aria-expanded={showPrintMenu}
            >
              <Printer className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Imprimir</span>
              <ChevronDown className="w-3 h-3 text-indigo-500 ml-0.5" />
            </button>

            {showPrintMenu && (
              <div className="absolute right-0 top-full mt-1.5 w-56 bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 p-1.5 z-40 animate-in fade-in zoom-in-95 duration-150">
                <div className="px-2.5 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Imprimir en PDF / Papel
                </div>

                {/* Option 1: Imprimir Tablero */}
                <button
                  type="button"
                  onClick={() => {
                    setShowPrintMenu(false);
                    onPrint('tablero');
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors text-left"
                >
                  <div className="w-6 h-6 rounded-md bg-indigo-100 dark:bg-indigo-900/60 flex items-center justify-center text-indigo-600 dark:text-indigo-400 flex-shrink-0">
                    <LayoutGrid className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <div className="font-bold">Imprimir Tablero</div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">
                      Columnas y tarjetas Kanban limpias
                    </div>
                  </div>
                </button>

                {/* Option 2: Imprimir Cronograma */}
                <button
                  type="button"
                  onClick={() => {
                    setShowPrintMenu(false);
                    onPrint('cronograma');
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors text-left mt-0.5"
                >
                  <div className="w-6 h-6 rounded-md bg-cyan-100 dark:bg-cyan-900/60 flex items-center justify-center text-cyan-600 dark:text-cyan-400 flex-shrink-0">
                    <Clock className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <div className="font-bold">Imprimir Cronograma</div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">
                      Línea de tiempo cronológica y fechas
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
