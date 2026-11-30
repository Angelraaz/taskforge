import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Check,
  Calendar,
  Clock,
  ArrowRightLeft,
  Copy,
  MoreVertical,
  CheckSquare,
  Trash2,
  AlignLeft,
  Pencil,
} from 'lucide-react';
import { TaskCard, BoardColumn, BoardMember } from '../types';
import confetti from 'canvas-confetti';
import { playSuccessChime } from '../lib/sound';
import { getLocalDateString } from '../lib/dateUtils';

interface CardItemProps {
  card: TaskCard;
  column: BoardColumn;
  allColumns: BoardColumn[];
  members?: BoardMember[];
  onCardClick: () => void;
  onToggleComplete: () => void;
  onMoveToColumn: (targetColumnId: string) => void;
  onCopyToColumn: (targetColumnId: string) => void;
  onDelete: () => void;
  onDragStart: (e: React.DragEvent, card: TaskCard) => void;
  onDragEnd: () => void;
}

const COLOR_HEX: Record<string, string> = {
  indigo: '#0079bf',
  violet: '#8b5cf6',
  cyan: '#06b6d4',
  emerald: '#10b981',
  amber: '#f59e0b',
  rose: '#eb5a46',
};

export const CardItem: React.FC<CardItemProps> = ({
  card,
  column,
  allColumns,
  members = [],
  onCardClick,
  onToggleComplete,
  onMoveToColumn,
  onCopyToColumn,
  onDelete,
  onDragStart,
  onDragEnd,
}) => {
  const [showMoveMenu, setShowMoveMenu] = useState(false);
  const [showCopyMenu, setShowCopyMenu] = useState(false);
  const [showOptionsMenu, setShowOptionsMenu] = useState(false);
  const moveMenuRef = useRef<HTMLDivElement>(null);
  const copyMenuRef = useRef<HTMLDivElement>(null);
  const optionsMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (moveMenuRef.current && !moveMenuRef.current.contains(e.target as Node)) {
        setShowMoveMenu(false);
      }
      if (copyMenuRef.current && !copyMenuRef.current.contains(e.target as Node)) {
        setShowCopyMenu(false);
      }
      if (optionsMenuRef.current && !optionsMenuRef.current.contains(e.target as Node)) {
        setShowOptionsMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const totalChecklist = card.checklist?.length || 0;
  const completedChecklist = card.checklist?.filter((c) => c.completed).length || 0;

  const todayStr = getLocalDateString();
  const isOverdue = !!card.dueDate && card.dueDate < todayStr && !card.completed;
  const isDueToday = !!card.dueDate && card.dueDate === todayStr && !card.completed;

  const colorKey = card.colorTag || 'indigo';
  const accentHex = colorKey.startsWith('#')
    ? colorKey
    : COLOR_HEX[colorKey] || '#0079bf';

  const handleCompleteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!card.completed) {
      playSuccessChime();
      confetti({
        particleCount: 25,
        spread: 45,
        origin: { y: 0.7 },
        colors: ['#0079bf', '#61bd4f', '#f2d600', '#ff9f1a', '#eb5a46'],
      });
    }
    onToggleComplete();
  };

  const otherColumns = allColumns.filter((c) => c.id !== column.id);
  const assignedMember = members.find((m) => m.id === card.assigneeId);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      draggable
      onDragStart={(e) => onDragStart(e as unknown as React.DragEvent, card)}
      onDragEnd={onDragEnd}
      onClick={onCardClick}
      className={`print-card group relative bg-white dark:bg-[#22272b] rounded-lg shadow-xs hover:shadow-md border border-slate-200/90 dark:border-slate-700/70 hover:border-[#0079bf]/70 dark:hover:border-sky-500/70 transition-all duration-150 cursor-grab active:cursor-grabbing select-none overflow-hidden ${
        card.completed ? 'opacity-65 bg-slate-50 dark:bg-[#1d2125]' : ''
      }`}
    >
      {/* Card Cover Banner (Top banner if coverColor is set, else clean 2px accent bar) */}
      {card.coverColor ? (
        <div
          className="h-5 w-full relative transition-all"
          style={{ background: card.coverColor }}
        />
      ) : (
        <div
          className="h-0.5 w-full opacity-85 group-hover:opacity-100 transition-opacity"
          style={{ backgroundColor: accentHex }}
        />
      )}

      {/* Hover Quick-Edit Pencil */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onCardClick();
        }}
        className="no-print absolute top-1.5 right-1.5 w-5.5 h-5.5 rounded-md bg-white/90 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 shadow-xs border border-slate-200/80 dark:border-slate-700 flex items-center justify-center opacity-0 group-hover:opacity-100 hover:text-[#0079bf] transition-opacity z-10"
        title="Editar tarjeta"
        aria-label="Editar tarjeta"
      >
        <Pencil className="w-2.5 h-2.5" />
      </button>

      {/* Card Inner Body */}
      <div className="p-2 sm:p-2.5 space-y-1.5">
        {/* Colored Labels Bar */}
        {card.labels && card.labels.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 pr-5">
            {card.labels.map((lbl) => (
              <span
                key={lbl.id}
                style={{ backgroundColor: lbl.color || '#0079bf' }}
                className="inline-flex items-center px-1.5 py-0.5 rounded-sm text-[9px] font-bold text-white tracking-tight shadow-2xs"
                title={lbl.name}
              >
                {lbl.name}
              </span>
            ))}
          </div>
        )}

        {/* Title Row with Completion Circle */}
        <div className="flex items-start gap-1.5">
          <button
            type="button"
            onClick={handleCompleteClick}
            aria-label={card.completed ? 'Marcar como pendiente' : 'Marcar como completada'}
            className={`flex-shrink-0 mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center transition-all duration-150 ${
              card.completed
                ? 'bg-emerald-500 border-emerald-500 text-white shadow-2xs'
                : 'border-slate-300 dark:border-slate-500 hover:border-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-transparent'
            }`}
          >
            <Check className="w-2.5 h-2.5 stroke-[3]" />
          </button>

          <div className="flex-1 min-w-0 pr-2">
            <h4
              className={`text-xs font-semibold leading-snug text-slate-800 dark:text-slate-100 line-clamp-2 ${
                card.completed ? 'line-through text-slate-400 dark:text-slate-500' : ''
              }`}
            >
              {card.text}
            </h4>
          </div>
        </div>

        {/* Dynamic Checklist Progress Bar */}
        {totalChecklist > 0 && (() => {
          const percent = Math.round((completedChecklist / totalChecklist) * 100);
          const isComplete = percent === 100;
          return (
            <div className="pt-0.5">
              <div className="flex items-center justify-between text-[9.5px] mb-0.5 font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                <span className="flex items-center gap-1">
                  <CheckSquare
                    className={`w-2.5 h-2.5 ${isComplete ? 'text-emerald-500' : 'text-[#0079bf]'}`}
                  />
                  <span>
                    {completedChecklist}/{totalChecklist}
                  </span>
                </span>
                <span className={isComplete ? 'text-emerald-600 dark:text-emerald-400' : ''}>
                  {percent}%
                </span>
              </div>
              <div className="w-full bg-slate-200 dark:bg-slate-700 h-1 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    isComplete ? 'bg-emerald-500' : 'bg-[#0079bf]'
                  }`}
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>
          );
        })()}

        {/* Metadata Footer: Badges (Due Date, Description icon, Assignee, Quick Actions) */}
        <div className="pt-0.5 flex items-center justify-between gap-1.5 flex-wrap text-[10px] text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-1 flex-wrap">
            {/* Due Date Chip */}
            {(card.startDate || card.dueDate) && (
              <span
                className={`inline-flex items-center gap-1 text-[9.5px] font-semibold px-1.5 py-0.5 rounded-sm tabular-nums ${
                  card.completed
                    ? 'bg-emerald-600 text-white'
                    : isOverdue
                    ? 'bg-rose-600 text-white'
                    : isDueToday
                    ? 'bg-amber-500 text-white'
                    : 'bg-slate-100 dark:bg-slate-700/80 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Clock className="w-2.5 h-2.5" />
                {card.dueDate ? card.dueDate.slice(5) : card.startDate?.slice(5)}
                {card.dueTime && ` · ${card.dueTime}`}
              </span>
            )}

            {/* Description Indicator Icon */}
            {card.description && (
              <span
                className="inline-flex items-center text-slate-400 dark:text-slate-400 p-0.5"
                title="Esta tarjeta tiene una descripción"
              >
                <AlignLeft className="w-3 h-3" />
              </span>
            )}

            {/* Assigned Member Avatar */}
            {assignedMember && (() => {
              const parenMatch = assignedMember.name.match(/\(([A-Za-z0-9]+)\)/);
              const initials = parenMatch
                ? parenMatch[1].toUpperCase()
                : assignedMember.name
                    .split(' ')
                    .map((w) => w[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase();

              return (
                <span
                  className="w-5 h-5 rounded-full text-white text-[8px] flex items-center justify-center font-extrabold shadow-xs"
                  style={{ backgroundColor: assignedMember.avatarColor || '#0079bf' }}
                  title={`Responsable: ${assignedMember.name}`}
                >
                  {initials}
                </span>
              );
            })()}
          </div>

          {/* Quick Transfer (⇄), Copy & Options */}
          <div
            className="flex items-center gap-1 relative ml-auto no-print"
            onClick={(e) => e.stopPropagation()}
          >
            {otherColumns.length > 0 && (() => {
              const currentIndex = allColumns.findIndex((c) => c.id === column.id);
              const nextCol = allColumns[(currentIndex + 1) % allColumns.length];
              return (
                <button
                  type="button"
                  onClick={() => onMoveToColumn(nextCol.id)}
                  className="flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-sky-50 dark:bg-sky-950/60 text-[#0079bf] dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900 border border-sky-200/80 dark:border-sky-800 transition-all active:scale-95"
                  title={`Transferir a: ${nextCol.name}`}
                >
                  <span>⇄</span>
                  <span className="hidden sm:inline truncate max-w-[60px]">{nextCol.name}</span>
                </button>
              );
            })()}

            {otherColumns.length > 1 && (
              <div className="relative" ref={moveMenuRef}>
                <button
                  type="button"
                  onClick={() => {
                    setShowMoveMenu(!showMoveMenu);
                    setShowCopyMenu(false);
                  }}
                  className="p-1 rounded-md text-slate-400 hover:text-[#0079bf] hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                  title="Mover a otra lista"
                >
                  <ArrowRightLeft className="w-3 h-3" />
                </button>
                <AnimatePresence>
                  {showMoveMenu && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95, y: -4 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95, y: -4 }}
                      className="absolute right-0 bottom-full mb-1 w-44 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 p-1.5 z-30"
                    >
                      <div className="px-2 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        Mover a lista:
                      </div>
                      {otherColumns.map((targetCol) => (
                        <button
                          key={targetCol.id}
                          type="button"
                          onClick={() => {
                            onMoveToColumn(targetCol.id);
                            setShowMoveMenu(false);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-sky-900/40 text-left"
                        >
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: targetCol.color || '#0079bf' }}
                          />
                          <span className="truncate">{targetCol.name}</span>
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            <div className="relative" ref={copyMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setShowCopyMenu(!showCopyMenu);
                  setShowMoveMenu(false);
                }}
                className="p-1 rounded-md text-slate-400 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                title="Copiar tarjeta"
              >
                <Copy className="w-3 h-3" />
              </button>
              <AnimatePresence>
                {showCopyMenu && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: -4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -4 }}
                    className="absolute right-0 bottom-full mb-1 w-48 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 p-1.5 z-30"
                  >
                    <div className="px-2 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Copiar tarjeta en:
                    </div>
                    {allColumns.map((targetCol) => (
                      <button
                        key={targetCol.id}
                        type="button"
                        onClick={() => {
                          onCopyToColumn(targetCol.id);
                          setShowCopyMenu(false);
                        }}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-900/40 text-left"
                      >
                        <span className="truncate">{targetCol.name}</span>
                        {targetCol.id === column.id && (
                          <span className="text-[10px] text-slate-400 ml-1">(esta)</span>
                        )}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="relative" ref={optionsMenuRef}>
              <button
                type="button"
                onClick={() => setShowOptionsMenu(!showOptionsMenu)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                title="Más opciones"
              >
                <MoreVertical className="w-3 h-3" />
              </button>
              <AnimatePresence>
                {showOptionsMenu && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: -4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -4 }}
                    className="absolute right-0 bottom-full mb-1 w-36 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 p-1 z-30"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setShowOptionsMenu(false);
                        onCardClick();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                    >
                      Abrir tarjeta
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowOptionsMenu(false);
                        onDelete();
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Eliminar
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
