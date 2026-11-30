import React, { useState, useEffect } from 'react';
import {
  X,
  Check,
  Calendar,
  Clock,
  CheckSquare,
  Trash2,
  Tag,
  Palette,
  ArrowRightLeft,
  Copy,
  Users,
  CreditCard,
  Image as ImageIcon,
  CalendarPlus,
} from 'lucide-react';
import { TaskCard, BoardColumn, LabelItem, ChecklistItem, BoardMember } from '../types';
import confetti from 'canvas-confetti';
import { playSuccessChime } from '../lib/sound';

interface CardDetailModalProps {
  card: TaskCard | null;
  columns: BoardColumn[];
  members?: BoardMember[];
  isOpen: boolean;
  onClose: () => void;
  onSave: (updatedCard: TaskCard) => void;
  onDelete: (cardId: string) => void;
  onCopy?: (card: TaskCard, targetColumnId: string) => void;
  onOpenCalendarSync?: (card: TaskCard) => void;
}

const COVER_PRESETS = [
  { id: 'none', name: 'Sin portada', value: '' },
  { id: 'green', name: 'Verde Bosque', value: '#61bd4f' },
  { id: 'yellow', name: 'Amarillo', value: '#f2d600' },
  { id: 'orange', name: 'Naranja', value: '#ff9f1a' },
  { id: 'red', name: 'Rojo Coral', value: '#eb5a46' },
  { id: 'purple', name: 'Púrpura', value: '#c377e0' },
  { id: 'blue', name: 'Azul Océano', value: '#0079bf' },
  { id: 'sky', name: 'Cian', value: '#00c2e0' },
  { id: 'pink', name: 'Rosa', value: '#ff78cb' },
  { id: 'grad-blue', name: 'Degradado Océano', value: 'linear-gradient(135deg, #0079bf 0%, #06b6d4 100%)' },
  { id: 'grad-purple', name: 'Degradado Amatista', value: 'linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)' },
];

const QUICK_LABEL_PRESETS = [
  { name: 'Prioridad Alta', color: '#eb5a46' },
  { name: 'UI / UX', color: '#c377e0' },
  { name: 'En Revisión', color: '#f2d600' },
  { name: 'Listo', color: '#61bd4f' },
  { name: 'Backend', color: '#0079bf' },
];

export const CardDetailModal: React.FC<CardDetailModalProps> = ({
  card,
  columns,
  members = [],
  isOpen,
  onClose,
  onSave,
  onDelete,
  onCopy,
  onOpenCalendarSync,
}) => {
  const [text, setText] = useState(card?.text || '');
  const [description, setDescription] = useState(card?.description || '');
  const [completed, setCompleted] = useState(card?.completed || false);
  const [startDate, setStartDate] = useState(card?.startDate || '');
  const [startTime, setStartTime] = useState(card?.startTime || '');
  const [dueDate, setDueDate] = useState(card?.dueDate || '');
  const [dueTime, setDueTime] = useState(card?.dueTime || '');
  const [columnId, setColumnId] = useState(card?.columnId || '');
  const [colorTag, setColorTag] = useState(card?.colorTag || 'indigo');
  const [coverColor, setCoverColor] = useState(card?.coverColor || '');
  const [assigneeId, setAssigneeId] = useState(card?.assigneeId || '');
  const [checklist, setChecklist] = useState<ChecklistItem[]>(card?.checklist || []);
  const [labels, setLabels] = useState<LabelItem[]>(card?.labels || []);

  const [newCheckText, setNewCheckText] = useState('');
  const [newLabelName, setNewLabelName] = useState('');
  const [selectedLabelColor, setSelectedLabelColor] = useState('#0079bf');
  const [showCoverPicker, setShowCoverPicker] = useState(false);

  useEffect(() => {
    if (!card) return;
    setText(card.text);
    setDescription(card.description || '');
    setCompleted(card.completed);
    setStartDate(card.startDate || '');
    setStartTime(card.startTime || '');
    setDueDate(card.dueDate || '');
    setDueTime(card.dueTime || '');
    setColumnId(card.columnId);
    setColorTag(card.colorTag || 'indigo');
    setCoverColor(card.coverColor || '');
    setAssigneeId(card.assigneeId || '');
    setChecklist(card.checklist || []);
    setLabels(card.labels || []);
  }, [card]);

  if (!isOpen || !card) return null;

  const currentColName = columns.find((c) => c.id === columnId)?.name || 'Lista';

  const handleToggleComplete = () => {
    const nextVal = !completed;
    setCompleted(nextVal);
    if (nextVal) {
      playSuccessChime();
      confetti({
        particleCount: 30,
        spread: 60,
        origin: { y: 0.6 },
      });
    }
  };

  const handleAddChecklist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCheckText.trim()) return;
    const newItem: ChecklistItem = {
      id: 'chk-' + Date.now(),
      text: newCheckText.trim(),
      completed: false,
    };
    setChecklist([...checklist, newItem]);
    setNewCheckText('');
  };

  const handleToggleCheckItem = (id: string) => {
    const updated = checklist.map((item) => {
      if (item.id === id) {
        const next = !item.completed;
        if (next) playSuccessChime();
        return { ...item, completed: next };
      }
      return item;
    });
    setChecklist(updated);
  };

  const handleDeleteCheckItem = (id: string) => {
    setChecklist(checklist.filter((item) => item.id !== id));
  };

  const handleAddLabel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabelName.trim()) return;
    const newLbl: LabelItem = {
      id: 'lbl-' + Date.now(),
      name: newLabelName.trim(),
      color: selectedLabelColor,
    };
    setLabels([...labels, newLbl]);
    setNewLabelName('');
  };

  const handleTogglePresetLabel = (preset: { name: string; color: string }) => {
    const exists = labels.some((l) => l.name.toLowerCase() === preset.name.toLowerCase());
    if (exists) {
      setLabels(labels.filter((l) => l.name.toLowerCase() !== preset.name.toLowerCase()));
    } else {
      setLabels([
        ...labels,
        { id: 'lbl-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5), ...preset },
      ]);
    }
  };

  const handleDeleteLabel = (id: string) => {
    setLabels(labels.filter((lbl) => lbl.id !== id));
  };

  const buildUpdatedSnapshot = (): TaskCard => ({
    ...card,
    text: text.trim() || card.text,
    description: description.trim(),
    completed,
    startDate,
    startTime,
    dueDate,
    dueTime,
    columnId,
    colorTag,
    coverColor: coverColor || undefined,
    assigneeId: assigneeId || undefined,
    checklist,
    labels,
  });

  const handleSaveAndClose = () => {
    onSave(buildUpdatedSnapshot());
    onClose();
  };

  const handleQuickCopy = (targetColId: string) => {
    if (onCopy) {
      onCopy(buildUpdatedSnapshot(), targetColId);
      onClose();
    }
  };

  const totalCheck = checklist.length;
  const completedCheck = checklist.filter((i) => i.completed).length;
  const progressPercent = totalCheck > 0 ? Math.round((completedCheck / totalCheck) * 100) : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-3xl max-h-[92vh] bg-[#f1f2f4] dark:bg-[#282e33] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col">
        {/* Card Cover Banner */}
        {coverColor ? (
          <div
            className="h-24 w-full relative flex items-end justify-between p-3"
            style={{ background: coverColor }}
          >
            <button
              type="button"
              onClick={() => setShowCoverPicker(!showCoverPicker)}
              className="px-2.5 py-1 rounded-lg bg-black/35 hover:bg-black/50 text-white text-xs font-semibold flex items-center gap-1.5 backdrop-blur-xs transition-colors"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Portada
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full bg-black/35 hover:bg-black/50 text-white transition-colors"
              aria-label="Cerrar tarjeta"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="px-5 pt-4 pb-2 flex items-center justify-between border-b border-slate-200/70 dark:border-slate-700/70">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <CreditCard className="w-4 h-4 text-[#0079bf]" />
              <span>
                en la lista <strong className="text-slate-800 dark:text-white underline">{currentColName}</strong>
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowCoverPicker(!showCoverPicker)}
                className="px-2.5 py-1 rounded-lg bg-slate-200/70 dark:bg-slate-700/70 hover:bg-slate-300/70 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                Portada
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-white rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-700 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Cover Picker Popover */}
        {showCoverPicker && (
          <div className="px-5 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700">
            <div className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-2 flex items-center justify-between">
              <span>Elige un color o degradado para la portada</span>
              <button
                type="button"
                onClick={() => setShowCoverPicker(false)}
                className="text-[11px] text-[#0079bf] font-semibold"
              >
                Cerrar
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {COVER_PRESETS.map((cov) => (
                <button
                  key={cov.id}
                  type="button"
                  onClick={() => setCoverColor(cov.value)}
                  className={`h-8 w-12 rounded-md border text-[10px] font-bold transition-transform ${
                    coverColor === cov.value
                      ? 'ring-2 ring-[#0079bf] scale-105'
                      : 'hover:scale-105 border-slate-300 dark:border-slate-600'
                  }`}
                  style={{
                    background: cov.value || '#e2e8f0',
                  }}
                  title={cov.name}
                >
                  {!cov.value && <span className="text-slate-600">No</span>}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Main Two-Column Card Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 custom-scroll">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* LEFT 2 COLS: Title, Labels, Description, Dates, Checklist */}
            <div className="lg:col-span-2 space-y-5">
              {/* Title with completion toggle */}
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={handleToggleComplete}
                  className={`mt-1.5 w-6 h-6 rounded-full border flex items-center justify-center flex-shrink-0 transition-all ${
                    completed
                      ? 'bg-emerald-500 border-emerald-500 text-white shadow-sm'
                      : 'border-slate-400 dark:border-slate-500 hover:border-emerald-500 text-transparent'
                  }`}
                  title={completed ? 'Marcar como pendiente' : 'Marcar como completada'}
                >
                  <Check className="w-4 h-4 stroke-[3]" />
                </button>
                <div className="flex-1">
                  <input
                    type="text"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    className="w-full text-lg font-bold px-2.5 py-1 rounded-lg bg-transparent hover:bg-white/60 dark:hover:bg-slate-800/60 focus:bg-white dark:focus:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-[#0079bf] transition-colors"
                    placeholder="Título de la tarjeta..."
                  />
                  {coverColor && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 px-2.5 mt-0.5">
                      en la lista <span className="font-semibold underline">{currentColName}</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Labels */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-[#0079bf]" />
                  Etiquetas
                </label>

                {/* Active labels */}
                {labels.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {labels.map((lbl) => (
                      <span
                        key={lbl.id}
                        style={{ backgroundColor: lbl.color || '#0079bf' }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold text-white shadow-2xs"
                      >
                        <span>{lbl.name}</span>
                        <button
                          type="button"
                          onClick={() => handleDeleteLabel(lbl.id)}
                          className="ml-0.5 hover:bg-black/20 rounded px-1"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {/* Quick preset toggles */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {QUICK_LABEL_PRESETS.map((preset) => {
                    const active = labels.some(
                      (l) => l.name.toLowerCase() === preset.name.toLowerCase()
                    );
                    return (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() => handleTogglePresetLabel(preset)}
                        className={`px-2 py-1 rounded-md text-[11px] font-semibold border transition-all flex items-center gap-1.5 ${
                          active
                            ? 'border-slate-900 dark:border-white bg-white dark:bg-slate-800 text-slate-900 dark:text-white'
                            : 'border-slate-300/80 dark:border-slate-700 bg-white/70 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300 hover:bg-white'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-xs"
                          style={{ backgroundColor: preset.color }}
                        />
                        {preset.name}
                      </button>
                    );
                  })}
                </div>

                {/* Custom label input */}
                <form onSubmit={handleAddLabel} className="flex flex-wrap sm:flex-nowrap gap-2 items-center pt-1">
                  <input
                    type="text"
                    placeholder="Nueva etiqueta personalizada..."
                    value={newLabelName}
                    onChange={(e) => setNewLabelName(e.target.value)}
                    className="flex-1 text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-[#0079bf]"
                  />
                  <div className="flex items-center gap-1">
                    {['#61bd4f', '#f2d600', '#ff9f1a', '#eb5a46', '#c377e0', '#0079bf'].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setSelectedLabelColor(c)}
                        className={`w-5 h-5 rounded-md transition-transform ${
                          selectedLabelColor === c ? 'scale-120 ring-2 ring-slate-900 dark:ring-white' : 'hover:scale-110'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                  <button
                    type="submit"
                    className="px-3 py-2 bg-slate-200 dark:bg-slate-700 hover:bg-[#0079bf] hover:text-white text-slate-800 dark:text-slate-200 text-xs font-semibold rounded-lg transition-colors"
                  >
                    + Añadir
                  </button>
                </form>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  Descripción
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Añade una descripción más detallada..."
                  rows={3}
                  className="w-full text-xs p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-[#0079bf] resize-y"
                />
              </div>

              {/* Dates */}
              <div className="p-3.5 rounded-xl bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-3">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider block">
                  Fechas y Plazos
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1 flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-emerald-500" />
                      Fecha de Inicio
                    </label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1 flex items-center gap-1">
                      <Clock className="w-3 h-3 text-emerald-500" />
                      Hora de Inicio
                    </label>
                    <input
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1 flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-rose-500" />
                      Fecha de Vencimiento
                    </label>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1 flex items-center gap-1">
                      <Clock className="w-3 h-3 text-rose-500" />
                      Hora Límite / Alarma
                    </label>
                    <input
                      type="time"
                      value={dueTime}
                      onChange={(e) => setDueTime(e.target.value)}
                      className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Checklist */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                    <CheckSquare className="w-3.5 h-3.5 text-[#0079bf]" />
                    Checklist ({completedCheck}/{totalCheck})
                  </label>
                  <span className="text-xs font-bold text-[#0079bf] tabular-nums">
                    {progressPercent}%
                  </span>
                </div>

                {totalCheck > 0 && (
                  <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0079bf] rounded-full transition-all duration-300"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  {checklist.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-2.5 p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 group"
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleCheckItem(item.id)}
                        className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                          item.completed
                            ? 'bg-emerald-500 border-emerald-500 text-white'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {item.completed && <Check className="w-3 h-3 stroke-[3]" />}
                      </button>
                      <span
                        className={`flex-1 text-xs text-slate-800 dark:text-slate-200 ${
                          item.completed ? 'line-through text-slate-400' : ''
                        }`}
                      >
                        {item.text}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteCheckItem(item.id)}
                        className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-500 transition-opacity"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleAddChecklist} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Añadir un elemento al checklist..."
                    value={newCheckText}
                    onChange={(e) => setNewCheckText(e.target.value)}
                    className="flex-1 text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-[#0079bf]"
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 bg-slate-200 dark:bg-slate-700 hover:bg-[#0079bf] hover:text-white text-slate-800 dark:text-slate-200 text-xs font-semibold rounded-lg transition-colors"
                  >
                    + Añadir
                  </button>
                </form>
              </div>
            </div>

            {/* RIGHT 1 COL: Action Sidebar */}
            <div className="space-y-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Añadir a la tarjeta
              </div>

              {/* Member / Assignee */}
              {members.length > 0 && (
                <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#0079bf]" />
                    Miembro asignado
                  </label>
                  <select
                    value={assigneeId}
                    onChange={(e) => setAssigneeId(e.target.value)}
                    className="w-full text-xs font-medium px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white outline-none"
                  >
                    <option value="">(Sin asignar)</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Move List */}
              <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <ArrowRightLeft className="w-3.5 h-3.5 text-[#0079bf]" />
                  Mover a lista
                </label>
                <select
                  value={columnId}
                  onChange={(e) => setColumnId(e.target.value)}
                  className="w-full text-xs font-semibold px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white outline-none"
                >
                  {columns.map((col) => (
                    <option key={col.id} value={col.id}>
                      {col.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Card Accent Color */}
              <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-[#0079bf]" />
                  Banda de color
                </label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[
                    { id: 'indigo', hex: '#0079bf' },
                    { id: 'violet', hex: '#8b5cf6' },
                    { id: 'cyan', hex: '#06b6d4' },
                    { id: 'emerald', hex: '#10b981' },
                    { id: 'amber', hex: '#f59e0b' },
                    { id: 'rose', hex: '#eb5a46' },
                  ].map((pal) => (
                    <button
                      key={pal.id}
                      type="button"
                      onClick={() => setColorTag(pal.id)}
                      className={`w-6 h-6 rounded-full transition-transform ${
                        colorTag === pal.id
                          ? 'scale-120 ring-2 ring-offset-2 ring-[#0079bf]'
                          : 'hover:scale-110 opacity-80'
                      }`}
                      style={{ backgroundColor: pal.hex }}
                    />
                  ))}
                </div>
              </div>

              {/* Google Calendar Sync Action */}
              {onOpenCalendarSync && (
                <button
                  type="button"
                  onClick={() => onOpenCalendarSync(buildUpdatedSnapshot())}
                  className="w-full py-2 px-3 rounded-xl bg-sky-50 dark:bg-sky-950/50 hover:bg-sky-100 dark:hover:bg-sky-900/60 border border-sky-200 dark:border-sky-800 text-[#0079bf] dark:text-sky-300 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                >
                  <CalendarPlus className="w-4 h-4" />
                  <span>Agendar en Google Calendar</span>
                </button>
              )}

              {/* Copy Card */}
              {onCopy && (
                <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <Copy className="w-3.5 h-3.5 text-emerald-500" />
                    Copiar tarjeta en
                  </span>
                  <div className="flex items-center gap-1.5">
                    <select
                      id="copy-col-select"
                      defaultValue={columnId}
                      className="flex-1 text-xs px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                    >
                      {columns.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        const sel = document.getElementById('copy-col-select') as HTMLSelectElement;
                        if (sel) handleQuickCopy(sel.value);
                      }}
                      className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg"
                    >
                      Copiar
                    </button>
                  </div>
                </div>
              )}

              {/* Delete Card */}
              <button
                type="button"
                onClick={() => {
                  onDelete(card.id);
                  onClose();
                }}
                className="w-full py-2 px-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Eliminar tarjeta</span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSaveAndClose}
            className="px-5 py-2 bg-[#0079bf] hover:bg-[#026aa7] text-white text-xs font-bold rounded-lg shadow-sm transition-colors"
          >
            Guardar cambios
          </button>
        </div>
      </div>
    </div>
  );
};
