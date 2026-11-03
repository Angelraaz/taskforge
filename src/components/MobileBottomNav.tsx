import React from 'react';
import { LayoutGrid, Calendar, Clock, Plus, Search, Bell } from 'lucide-react';
import { ViewMode } from '../types';

interface MobileBottomNavProps {
  activeView: ViewMode;
  onViewChange: (view: ViewMode) => void;
  onQuickAdd: () => void;
  onOpenSearch: () => void;
  onOpenNotifications: () => void;
  alertCount: number;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeView,
  onViewChange,
  onQuickAdd,
  onOpenSearch,
  onOpenNotifications,
  alertCount,
}) => {
  return (
    <nav
      aria-label="Barra de navegación inferior móvil"
      className="sm:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-slate-200/90 dark:border-slate-800/90 px-3 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-2xl no-print"
    >
      <div className="flex items-center justify-around max-w-md mx-auto relative">
        {/* 1. Tablero */}
        <button
          onClick={() => onViewChange('tablero')}
          className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all duration-200 active:scale-95 ${
            activeView === 'tablero'
              ? 'text-indigo-600 dark:text-indigo-400 font-bold'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
          title="Vista Tablero"
        >
          <div className="relative">
            <LayoutGrid className="w-5 h-5 stroke-[2.2]" />
            {activeView === 'tablero' && (
              <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-indigo-600 dark:bg-indigo-400" />
            )}
          </div>
          <span className="text-[10px] mt-1 tracking-tight">Tablero</span>
        </button>

        {/* 2. Calendario */}
        <button
          onClick={() => onViewChange('calendario')}
          className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all duration-200 active:scale-95 ${
            activeView === 'calendario'
              ? 'text-indigo-600 dark:text-indigo-400 font-bold'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
          title="Vista Calendario"
        >
          <div className="relative">
            <Calendar className="w-5 h-5 stroke-[2.2]" />
            {activeView === 'calendario' && (
              <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-indigo-600 dark:bg-indigo-400" />
            )}
          </div>
          <span className="text-[10px] mt-1 tracking-tight">Calendario</span>
        </button>

        {/* 3. Floating Action Button (FAB) Centered for Thumb Access */}
        <div className="relative flex flex-col items-center">
          <button
            onClick={onQuickAdd}
            type="button"
            className="w-13 h-13 -mt-6 rounded-full bg-gradient-to-tr from-indigo-600 via-purple-600 to-cyan-500 text-white flex items-center justify-center shadow-lg shadow-indigo-500/35 border-4 border-slate-50 dark:border-slate-950 active:scale-90 transition-all duration-200 hover:shadow-indigo-500/50"
            title="Añadir nueva tarea rápidamente"
            aria-label="Añadir tarea con el pulgar"
          >
            <Plus className="w-6 h-6 stroke-[2.5]" />
          </button>
          <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 mt-1">
            Añadir
          </span>
        </div>

        {/* 4. Cronograma */}
        <button
          onClick={() => onViewChange('cronograma')}
          className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all duration-200 active:scale-95 ${
            activeView === 'cronograma'
              ? 'text-indigo-600 dark:text-indigo-400 font-bold'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
          title="Vista Cronograma"
        >
          <div className="relative">
            <Clock className="w-5 h-5 stroke-[2.2]" />
            {activeView === 'cronograma' && (
              <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-indigo-600 dark:bg-indigo-400" />
            )}
          </div>
          <span className="text-[10px] mt-1 tracking-tight">Cronograma</span>
        </button>

        {/* 5. Buscar */}
        <button
          onClick={onOpenSearch}
          className="flex flex-col items-center justify-center py-1 px-2.5 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-all duration-200 active:scale-95"
          title="Buscar tareas"
        >
          <Search className="w-5 h-5 stroke-[2.2]" />
          <span className="text-[10px] mt-1 tracking-tight">Buscar</span>
        </button>
      </div>
    </nav>
  );
};
