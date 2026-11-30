import React, { useState } from 'react';
import { AnimatePresence } from 'motion/react';
import {
  Plus,
  MoreHorizontal,
  Pencil,
  Trash2,
  Palette,
  ArrowLeft,
  ArrowRight,
  X,
} from 'lucide-react';
import { BoardColumn, BoardLayoutMode, TaskCard, BoardMember } from '../types';
import { CardItem } from './CardItem';

interface ColumnComponentProps {
  column: BoardColumn;
  allColumns: BoardColumn[];
  columnIndex: number;
  totalColumns: number;
  layoutMode?: BoardLayoutMode;
  members?: BoardMember[];
  onAddCard: (columnId: string, text: string) => void;
  onEditColumn: (columnId: string, name: string) => void;
  onDeleteColumn: (columnId: string) => void;
  onCardClick: (card: TaskCard) => void;
  onToggleComplete: (cardId: string) => void;
  onMoveCard: (cardId: string, targetColumnId: string) => void;
  onCopyCard: (card: TaskCard, targetColumnId: string) => void;
  onDeleteCard: (cardId: string) => void;
  onMoveColumnLeft?: () => void;
  onMoveColumnRight?: () => void;
  onUpdateColumnColor?: (columnId: string, color: string) => void;
  draggedCard: TaskCard | null;
  onCardDragStart: (e: React.DragEvent, card: TaskCard) => void;
  onCardDragEnd: () => void;
  onColumnDrop: (columnId: string) => void;
}

const COLUMN_PALETTES = [
  '#0079bf',
  '#06b6d4',
  '#10b981',
  '#f59e0b',
  '#eb5a46',
  '#8b5cf6',
  '#64748b',
];

export const ColumnComponent: React.FC<ColumnComponentProps> = ({
  column,
  allColumns,
  columnIndex,
  totalColumns,
  layoutMode = 'horizontal',
  members = [],
  onAddCard,
  onEditColumn,
  onDeleteColumn,
  onCardClick,
  onToggleComplete,
  onMoveCard,
  onCopyCard,
  onDeleteCard,
  onMoveColumnLeft,
  onMoveColumnRight,
  onUpdateColumnColor,
  onCardDragStart,
  onCardDragEnd,
  onColumnDrop,
}) => {
  const [isAddingCard, setIsAddingCard] = useState(false);
  const [newCardText, setNewCardText] = useState('');
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [columnTitle, setColumnTitle] = useState(column.name);
  const [showMenu, setShowMenu] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  const columnColor = column.color || '#0079bf';

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCardText.trim()) return;
    onAddCard(column.id, newCardText.trim());
    setNewCardText('');
    setIsAddingCard(false);
  };

  const handleTitleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!columnTitle.trim()) return;
    onEditColumn(column.id, columnTitle.trim());
    setIsEditingTitle(false);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsDragOver(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    onColumnDrop(column.id);
  };

  return (
    <div
      id={`column-${column.id}`}
      data-column-index={columnIndex}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`print-column snap-center flex flex-col flex-shrink-0 ${
        layoutMode === 'horizontal'
          ? 'w-[78vw] max-w-[270px] sm:w-[252px] md:w-[264px]'
          : 'w-full'
      } bg-[#f1f2f4]/95 dark:bg-[#101204]/90 backdrop-blur-md rounded-xl p-2 border transition-all duration-150 relative shadow-md ${
        isDragOver
          ? 'border-[#0079bf] ring-2 ring-sky-400/40 bg-sky-50/90 dark:bg-slate-900/95'
          : 'border-white/40 dark:border-white/10'
      }`}
    >
      {/* List Header */}
      <div className="flex items-center justify-between px-1 py-0.5 mb-1.5 gap-1">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <span
            className="w-2.5 h-2.5 rounded-full flex-shrink-0"
            style={{ backgroundColor: columnColor }}
          />

          {isEditingTitle ? (
            <form onSubmit={handleTitleSubmit} className="flex-1 mr-1">
              <input
                type="text"
                autoFocus
                value={columnTitle}
                onChange={(e) => setColumnTitle(e.target.value)}
                onBlur={handleTitleSubmit}
                className="w-full text-xs font-bold bg-white dark:bg-slate-800 px-2 py-1 rounded-md border border-[#0079bf] outline-none text-slate-900 dark:text-white"
              />
            </form>
          ) : (
            <h3
              onClick={() => setIsEditingTitle(true)}
              className="text-[13px] font-bold text-slate-800 dark:text-slate-100 truncate cursor-pointer hover:text-[#0079bf] dark:hover:text-sky-400 transition-colors"
              title="Haz clic para renombrar lista"
            >
              {column.name}
            </h3>
          )}

          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
            {column.cards.length}
          </span>
        </div>

        {/* List Actions */}
        <div className="relative flex items-center gap-0.5 no-print">
          {columnIndex > 0 && onMoveColumnLeft && (
            <button
              type="button"
              onClick={onMoveColumnLeft}
              className="p-1 rounded-md text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
              title="Mover lista a la izquierda"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          )}
          {columnIndex < totalColumns - 1 && onMoveColumnRight && (
            <button
              type="button"
              onClick={onMoveColumnRight}
              className="p-1 rounded-md text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
              title="Mover lista a la derecha"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setShowMenu(!showMenu);
              setShowColorPicker(false);
            }}
            className="p-1.5 rounded-md text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
            title="Acciones de la lista"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {showMenu && (
            <div className="absolute right-0 top-full mt-1 w-48 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 p-1.5 z-30">
              <button
                type="button"
                onClick={() => {
                  setShowMenu(false);
                  setIsAddingCard(true);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <Plus className="w-3.5 h-3.5" />
                Añadir una tarjeta
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMenu(false);
                  setIsEditingTitle(true);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <Pencil className="w-3.5 h-3.5" />
                Renombrar lista
              </button>

              <button
                type="button"
                onClick={() => setShowColorPicker(!showColorPicker)}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <span className="flex items-center gap-2">
                  <Palette className="w-3.5 h-3.5 text-[#0079bf]" />
                  Color identificador
                </span>
                <span
                  className="w-3 h-3 rounded-full border border-slate-300"
                  style={{ backgroundColor: columnColor }}
                />
              </button>

              {showColorPicker && onUpdateColumnColor && (
                <div className="p-2 border-t border-slate-100 dark:border-slate-700 mt-1 flex items-center gap-1.5 flex-wrap">
                  {COLUMN_PALETTES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        onUpdateColumnColor(column.id, c);
                        setShowColorPicker(false);
                        setShowMenu(false);
                      }}
                      className={`w-5 h-5 rounded-full transition-transform ${
                        columnColor === c ? 'scale-125 ring-2 ring-[#0079bf]' : 'hover:scale-110'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setShowMenu(false);
                  onDeleteColumn(column.id);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border-t border-slate-100 dark:border-slate-700 mt-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Eliminar lista
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Cards Stack */}
      <div className="print-card-list flex-1 overflow-y-auto space-y-1.5 min-h-[44px] max-h-[calc(100vh-250px)] p-0.5 custom-scroll">
        <AnimatePresence mode="popLayout">
          {column.cards.map((card) => (
            <CardItem
              key={card.id}
              card={card}
              column={column}
              allColumns={allColumns}
              members={members}
              onCardClick={() => onCardClick(card)}
              onToggleComplete={() => onToggleComplete(card.id)}
              onMoveToColumn={(targetColId) => onMoveCard(card.id, targetColId)}
              onCopyToColumn={(targetColId) => onCopyCard(card, targetColId)}
              onDelete={() => onDeleteCard(card.id)}
              onDragStart={onCardDragStart}
              onDragEnd={onCardDragEnd}
            />
          ))}
        </AnimatePresence>

        {column.cards.length === 0 && (
          <div
            className={`h-14 rounded-lg border border-dashed flex items-center justify-center text-xs transition-colors p-2 text-center ${
              isDragOver
                ? 'border-[#0079bf] bg-sky-50/70 dark:bg-sky-950/30 text-[#0079bf] font-semibold'
                : 'border-slate-300/80 dark:border-slate-700/60 text-slate-400'
            }`}
          >
            {isDragOver ? 'Suelta la tarjeta aquí' : 'Lista vacía'}
          </div>
        )}
      </div>

      {/* "+ Añade una tarjeta" Composer */}
      {isAddingCard ? (
        <form onSubmit={handleQuickAdd} className="mt-2 space-y-2 no-print">
          <textarea
            autoFocus
            rows={2}
            placeholder="Introduce un título para esta tarjeta..."
            value={newCardText}
            onChange={(e) => setNewCardText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleQuickAdd(e);
              }
            }}
            className="w-full text-xs p-2.5 rounded-xl border border-[#0079bf] bg-white dark:bg-[#22272b] text-slate-900 dark:text-white outline-none shadow-sm resize-none"
          />
          <div className="flex items-center gap-1.5">
            <button
              type="submit"
              className="px-3 py-1.5 bg-[#0079bf] hover:bg-[#026aa7] text-white rounded-lg text-xs font-bold shadow-xs transition-colors"
            >
              Añadir tarjeta
            </button>
            <button
              type="button"
              onClick={() => {
                setIsAddingCard(false);
                setNewCardText('');
              }}
              className="p-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-white rounded-lg"
              aria-label="Cancelar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setIsAddingCard(true)}
          className="no-print mt-2 w-full py-1.5 px-2.5 rounded-lg hover:bg-slate-200/80 dark:hover:bg-slate-800/80 text-slate-600 dark:text-slate-300 text-xs font-semibold flex items-center gap-1.5 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Añade una tarjeta</span>
        </button>
      )}
    </div>
  );
};
