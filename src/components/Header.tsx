import React, { useState } from 'react';
import {
  Bell,
  Sun,
  Moon,
  Laptop,
  Check,
  User,
  Cloud,
  CloudOff,
  Loader2,
  Printer,
  Users,
  PanelLeft,
  LayoutTemplate,
} from 'lucide-react';
import { ThemeMode, UserSession } from '../types';
import { SplitHammerIcon, TaskForgeWordmark } from './BrandMark';

export type SyncStatus = 'saving' | 'synced' | 'error' | 'offline';

interface HeaderProps {
  onToggleSidebar: () => void;
  onOpenTemplates: () => void;
  onOpenNotifications: () => void;
  onOpenAuth: () => void;
  onOpenWorkgroup?: () => void;
  onPrint?: () => void;
  alertCount: number;
  themeMode: ThemeMode;
  onSelectThemeMode: (mode: ThemeMode) => void;
  currentUser: UserSession | null;
  syncStatus?: SyncStatus;
  memberCount?: number;
}

export const Header: React.FC<HeaderProps> = ({
  onToggleSidebar,
  onOpenTemplates,
  onOpenNotifications,
  onOpenAuth,
  onOpenWorkgroup,
  onPrint,
  alertCount,
  themeMode,
  onSelectThemeMode,
  currentUser,
  syncStatus = 'synced',
  memberCount = 1,
}) => {
  const [showThemeMenu, setShowThemeMenu] = useState(false);

  return (
    <header className="w-full bg-[#026aa7] dark:bg-slate-900 text-white border-b border-white/15 dark:border-slate-800 transition-colors no-print">
      <div className="max-w-full mx-auto px-2 sm:px-4 md:px-5 py-1.5 sm:py-2 flex items-center justify-between gap-1.5 sm:gap-3">
        {/* Left: Workspace Sidebar Toggle + Brand + Plantillas CTA */}
        <div className="flex items-center gap-1.5 sm:gap-3 flex-shrink-0 min-w-0">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center bg-white/15 hover:bg-white/25 text-white transition-colors flex-shrink-0"
            title="Espacios de trabajo y Tableros"
            aria-label="Espacios de trabajo y Tableros"
          >
            <PanelLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg bg-slate-950/75 border border-white/25 backdrop-blur-xs flex items-center justify-center flex-shrink-0 shadow-sm">
              <SplitHammerIcon className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xs sm:text-base font-black tracking-tight leading-tight flex items-center gap-1">
                <TaskForgeWordmark />
                <span className="hidden xs:inline text-[9px] font-bold bg-white/20 text-white px-1 py-0.2 rounded">
                  v2.1
                </span>
              </h1>
              <div className="text-[9px] text-white/80 font-medium tracking-wide hidden sm:block truncate">
                by AJRC SERVICIOS
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenTemplates}
            className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-white text-xs font-bold transition-colors ml-1 whitespace-nowrap shrink-0"
            title="Explorar Plantillas y Modelos"
          >
            <LayoutTemplate className="w-3.5 h-3.5" />
            <span>Plantillas</span>
          </button>
        </div>

        {/* Right Tools: Cloud Sync Status, Team, Print, Notifications, Theme, User */}
        <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
          {/* Cloud Status Badge */}
          {currentUser && (
            <div className="hidden xl:flex items-center">
              {syncStatus === 'saving' && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-amber-500/25 text-amber-100 border border-amber-300/30">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Guardando...
                </span>
              )}
              {syncStatus === 'synced' && (
                <span
                  title="Sincronizado en tiempo real"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-500/25 text-emerald-100 border border-emerald-300/30"
                >
                  <Cloud className="w-3 h-3" />
                  En Línea
                </span>
              )}
              {syncStatus === 'error' && (
                <span
                  title="Hubo un problema al sincronizar"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-rose-500/30 text-rose-100 border border-rose-300/30"
                >
                  <CloudOff className="w-3 h-3" />
                  Error de sincronización
                </span>
              )}
            </div>
          )}

          {/* Grupo de Trabajo / Colaboradores */}
          {onOpenWorkgroup && (
            <button
              type="button"
              onClick={onOpenWorkgroup}
              className="flex items-center gap-1 px-2 sm:px-2.5 h-8 sm:h-9 rounded-lg bg-white/15 hover:bg-white/25 text-white transition-all text-xs font-semibold"
              title="Grupo de Trabajo y Colaboradores"
            >
              <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span className="hidden sm:inline">Equipo</span>
              <span className="w-4.5 h-4.5 sm:w-5 sm:h-5 rounded-full bg-white text-[#026aa7] dark:text-slate-900 text-[9px] sm:text-[10px] font-extrabold flex items-center justify-center tabular-nums">
                {memberCount}
              </span>
            </button>
          )}

          {/* Quick Print Button */}
          {onPrint && (
            <button
              type="button"
              onClick={onPrint}
              className="hidden sm:flex w-8 h-8 sm:w-9 sm:h-9 rounded-lg items-center justify-center bg-white/15 hover:bg-white/25 text-white transition-all"
              title="Imprimir Tablero"
              aria-label="Imprimir"
            >
              <Printer className="w-4 h-4" />
            </button>
          )}

          {/* Centro de Notificaciones */}
          <button
            type="button"
            onClick={onOpenNotifications}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center relative bg-white/15 hover:bg-white/25 text-white transition-all flex-shrink-0"
            title="Centro de notificaciones y alertas"
            aria-label="Notificaciones"
          >
            <Bell className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            {alertCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 sm:w-4.5 sm:h-4.5 rounded-full bg-rose-500 text-white text-[9px] sm:text-[10px] font-black flex items-center justify-center shadow-sm border border-white tabular-nums">
                {alertCount > 9 ? '9+' : alertCount}
              </span>
            )}
          </button>

          {/* Theme Mode Selector */}
          <div className="relative flex-shrink-0">
            <button
              type="button"
              onClick={() => setShowThemeMenu(!showThemeMenu)}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center bg-white/15 hover:bg-white/25 text-white transition-all"
              title={`Tema: ${themeMode}`}
              aria-label="Cambiar tema de color"
            >
              {themeMode === 'light' ? (
                <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300" />
              ) : themeMode === 'dark' ? (
                <Moon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-300" />
              ) : (
                <Laptop className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              )}
            </button>

            {showThemeMenu && (
              <div className="absolute right-0 top-full mt-2 w-36 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 p-1 z-30">
                <button
                  type="button"
                  onClick={() => {
                    onSelectThemeMode('auto');
                    setShowThemeMenu(false);
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium ${
                    themeMode === 'auto'
                      ? 'bg-sky-50 dark:bg-sky-950/40 text-[#0079bf] dark:text-sky-300 font-semibold'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Laptop className="w-3.5 h-3.5" />
                    Automático
                  </span>
                  {themeMode === 'auto' && <Check className="w-3 h-3" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSelectThemeMode('light');
                    setShowThemeMenu(false);
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium ${
                    themeMode === 'light'
                      ? 'bg-sky-50 dark:bg-sky-950/40 text-[#0079bf] dark:text-sky-300 font-semibold'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Sun className="w-3.5 h-3.5 text-amber-500" />
                    Claro
                  </span>
                  {themeMode === 'light' && <Check className="w-3 h-3" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSelectThemeMode('dark');
                    setShowThemeMenu(false);
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium ${
                    themeMode === 'dark'
                      ? 'bg-sky-50 dark:bg-sky-950/40 text-[#0079bf] dark:text-sky-300 font-semibold'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Moon className="w-3.5 h-3.5 text-sky-400" />
                    Oscuro
                  </span>
                  {themeMode === 'dark' && <Check className="w-3 h-3" />}
                </button>
              </div>
            )}
          </div>

          {/* User / Auth Trigger */}
          <button
            type="button"
            onClick={onOpenAuth}
            className={`h-8 sm:h-9 px-2.5 sm:px-3 rounded-lg flex items-center gap-1.5 sm:gap-2 text-xs font-bold transition-all flex-shrink-0 ${
              currentUser
                ? 'bg-emerald-500/25 border border-emerald-300/40 text-white hover:bg-emerald-500/35'
                : 'bg-white/20 hover:bg-white/30 text-white'
            }`}
            title={
              currentUser
                ? `Conectado como ${currentUser.email}`
                : 'Iniciar sesión'
            }
          >
            <User className="w-3.5 h-3.5 flex-shrink-0" />
            <span className="hidden sm:inline max-w-[120px] truncate">
              {currentUser ? currentUser.email.split('@')[0] : 'Acceder'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};
