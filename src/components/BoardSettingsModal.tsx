import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Trash2,
  Palette,
  LayoutGrid,
  Plus,
  Check,
  ShieldCheck,
  Star,
  Briefcase,
  Upload,
  Image as ImageIcon,
  Loader2,
} from 'lucide-react';
import { Board } from '../types';
import { TRELLO_BACKGROUNDS, TRELLO_WORKSPACES } from '../lib/trelloTemplates';
import {
  compressDeviceImageToCssUrl,
  getBoardBackgroundStyle,
  isImageBackground,
} from '../lib/boardBackground';

interface BoardSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  boards: Board[];
  activeBoardId: string;
  onSelectBoard: (id: string) => void;
  onNewBoard: () => void;
  board: Board;
  onSaveBoard: (
    boardId: string,
    name: string,
    description: string,
    color: string,
    workspaceName?: string,
    isStarred?: boolean
  ) => void;
  onDeleteBoard: (boardId: string) => void;
  canDelete: boolean;
}

export const BoardSettingsModal: React.FC<BoardSettingsModalProps> = ({
  isOpen,
  onClose,
  boards,
  activeBoardId,
  onSelectBoard,
  onNewBoard,
  board,
  onSaveBoard,
  onDeleteBoard,
  canDelete,
}) => {
  const [name, setName] = useState(board.name);
  const [description, setDescription] = useState(board.description);
  const [bgColor, setBgColor] = useState(
    board.backgroundColor || TRELLO_BACKGROUNDS[0].value
  );
  const [workspaceName, setWorkspaceName] = useState(
    board.workspaceName || TRELLO_WORKSPACES[0].name
  );
  const [isStarred, setIsStarred] = useState(Boolean(board.isStarred));
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setName(board.name);
    setDescription(board.description);
    setBgColor(board.backgroundColor || TRELLO_BACKGROUNDS[0].value);
    setWorkspaceName(board.workspaceName || TRELLO_WORKSPACES[0].name);
    setIsStarred(Boolean(board.isStarred));
    setImageError(null);
    setConfirmDeleteId(null);
  }, [board]);

  if (!isOpen) return null;

  const handleDeviceImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageError(null);
    setIsUploadingImage(true);
    try {
      const cssUrl = await compressDeviceImageToCssUrl(file);
      setBgColor(cssUrl);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudo cargar la imagen.';
      setImageError(msg);
    } finally {
      setIsUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSaveBoard(
      board.id,
      name.trim(),
      description.trim(),
      bgColor,
      workspaceName,
      isStarred
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#0079bf] text-white flex items-center justify-center font-bold shadow-sm">
              <LayoutGrid className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white text-base">
                Tableros y Ajustes del Espacio
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cambia de tablero, personaliza el fondo o edita el proyecto
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 space-y-5 overflow-y-auto custom-scroll flex-1">
          {/* Board Switcher Section */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Tus Tableros ({boards.length})
              </label>
              <button
                type="button"
                onClick={() => {
                  onNewBoard();
                  onClose();
                }}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0079bf] hover:bg-[#026aa7] text-white text-xs font-semibold shadow-sm transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Nuevo Tablero
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto custom-scroll p-1">
              {boards.map((b) => {
                const isActive = b.id === activeBoardId;
                const isConfirming = confirmDeleteId === b.id;
                return (
                  <div
                    key={b.id}
                    className={`flex items-center justify-between gap-1.5 p-2 rounded-xl border transition-all ${
                      isActive
                        ? 'bg-sky-50 dark:bg-sky-950/40 border-[#0079bf] text-[#0079bf] dark:text-sky-300 font-bold shadow-xs'
                        : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200/80 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectBoard(b.id);
                        onClose();
                      }}
                      className="flex items-center gap-2 min-w-0 flex-1 text-left"
                    >
                      <span
                        className="w-5 h-3.5 rounded-xs flex-shrink-0 border border-black/10"
                        style={getBoardBackgroundStyle(b.backgroundColor)}
                      />
                      <span className="text-xs truncate">{b.name}</span>
                    </button>

                    <div className="flex items-center gap-1 flex-shrink-0">
                      {isActive && !isConfirming && (
                        <Check className="w-3.5 h-3.5 text-[#0079bf]" />
                      )}
                      {isConfirming ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteBoard(b.id);
                              setConfirmDeleteId(null);
                              if (b.id === board.id) onClose();
                            }}
                            className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold hover:bg-rose-700"
                          >
                            Sí
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-semibold"
                          >
                            No
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(b.id)}
                          className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                          title={`Eliminar tablero "${b.name}"`}
                          aria-label={`Eliminar tablero ${b.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <hr className="border-slate-100 dark:border-slate-800" />

          {/* Current Board Details Form */}
          <form onSubmit={handleSave} className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Configuración de: {board.name}
              </h4>
              <button
                type="button"
                onClick={() => setIsStarred(!isStarred)}
                className={`flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg border transition-colors ${
                  isStarred
                    ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-600 dark:text-amber-400'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500'
                }`}
              >
                <Star className={`w-3.5 h-3.5 ${isStarred ? 'fill-amber-400 text-amber-500' : ''}`} />
                <span>{isStarred ? 'Destacado' : 'Destacar'}</span>
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                Nombre del Tablero
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full text-sm font-semibold px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-[#0079bf]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-[#0079bf]" />
                Espacio de trabajo
              </label>
              <select
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                className="w-full text-xs font-semibold px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-[#0079bf]"
              >
                {TRELLO_WORKSPACES.map((ws) => (
                  <option key={ws.id} value={ws.name}>
                    {ws.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                Descripción
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Propósito u objetivos de este proyecto..."
                className="w-full text-xs p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-[#0079bf] resize-none"
              />
            </div>

            {/* Board Background Picker */}
            <div className="space-y-3">
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-[#0079bf]" />
                Fondo del Tablero
              </label>

              <div className="grid grid-cols-4 gap-2">
                {TRELLO_BACKGROUNDS.map((c) => {
                  const isSelected = bgColor === c.value || bgColor === c.previewColor;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setImageError(null);
                        setBgColor(c.value);
                      }}
                      className={`h-11 rounded-xl border-2 transition-all relative overflow-hidden ${
                        isSelected
                          ? 'border-[#0079bf] ring-2 ring-sky-400/50 scale-105'
                          : 'border-transparent hover:scale-102 opacity-90 hover:opacity-100'
                      }`}
                      style={{ background: c.value }}
                      title={c.name}
                    >
                      {isSelected && (
                        <span className="absolute inset-0 flex items-center justify-center bg-black/20">
                          <Check className="w-4 h-4 text-white stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Device Image Background Uploader */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-[#0079bf]" />
                    Imagen de fondo desde tu dispositivo
                  </span>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleDeviceImageUpload}
                    className="hidden"
                  />

                  <button
                    type="button"
                    disabled={isUploadingImage}
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg bg-[#0079bf] hover:bg-[#026aa7] disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors"
                  >
                    {isUploadingImage ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Procesando...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-3.5 h-3.5" />
                        <span>Subir imagen</span>
                      </>
                    )}
                  </button>
                </div>

                {isImageBackground(bgColor) && (
                  <div className="flex items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-16 h-10 rounded-lg border border-slate-300 dark:border-slate-600 flex-shrink-0 shadow-xs"
                        style={getBoardBackgroundStyle(bgColor)}
                      />
                      <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 truncate">
                        Imagen personalizada seleccionada
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setBgColor(TRELLO_BACKGROUNDS[0].value)}
                      className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline flex-shrink-0"
                    >
                      Quitar imagen
                    </button>
                  </div>
                )}

                {imageError && (
                  <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                    {imageError}
                  </p>
                )}
              </div>
            </div>

            {/* Delete Section */}
            {(canDelete || boards.length >= 1) && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-slate-500">
                  <span className="font-semibold text-rose-500 block">Eliminar Tablero</span>
                  <span>Esta acción eliminará todas sus listas y tarjetas</span>
                </div>
                {confirmDeleteId === board.id ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteBoard(board.id);
                        setConfirmDeleteId(null);
                        onClose();
                      }}
                      className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-colors"
                    >
                      Confirmar eliminación
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold rounded-xl"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(board.id)}
                    className="px-3 py-1.5 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 text-xs font-semibold rounded-xl border border-rose-200 dark:border-rose-800 flex items-center gap-1.5 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Eliminar tablero
                  </button>
                )}
              </div>
            )}

            {/* Auto-Save Note */}
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/60 flex items-center gap-2.5 text-xs">
              <ShieldCheck className="w-4 h-4 text-[#0079bf] flex-shrink-0" />
              <div className="text-slate-600 dark:text-slate-300">
                <span className="font-bold">Guardado Automático:</span>{' '}
                <span className="text-slate-500 dark:text-slate-400">
                  Cada cambio se guarda automáticamente bajo tu cuenta.
                </span>
              </div>
            </div>

            {/* Footer */}
            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-[#0079bf] hover:bg-[#026aa7] text-white text-xs font-semibold rounded-xl shadow-sm"
              >
                Guardar Cambios
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
