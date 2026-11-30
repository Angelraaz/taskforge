import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Board, BoardLayoutMode, TaskCard } from '../types';
import { ColumnComponent } from './ColumnComponent';
import { getLocalDateString } from '../lib/dateUtils';
import { getBoardBackgroundStyle, isImageBackground } from '../lib/boardBackground';

interface BoardViewProps {
  board: Board;
  layoutMode: BoardLayoutMode;
  onAddColumn: (name: string) => void;
  onEditColumn: (columnId: string, name: string) => void;
  onDeleteColumn: (columnId: string) => void;
  onMoveColumn?: (columnId: string, direction: 'left' | 'right') => void;
  onUpdateColumnColor?: (columnId: string, color: string) => void;
  onAddCard: (columnId: string, text: string) => void;
  onCardClick: (card: TaskCard) => void;
  onToggleComplete: (cardId: string) => void;
  onMoveCard: (cardId: string, targetColumnId: string) => void;
  onCopyCard: (card: TaskCard, targetColumnId: string) => void;
  onDeleteCard: (cardId: string) => void;
}

export const BoardView: React.FC<BoardViewProps> = ({
  board,
  layoutMode,
  onAddColumn,
  onEditColumn,
  onDeleteColumn,
  onMoveColumn,
  onUpdateColumnColor,
  onAddCard,
  onCardClick,
  onToggleComplete,
  onMoveCard,
  onCopyCard,
  onDeleteCard,
}) => {
  const [isAddingCol, setIsAddingCol] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [draggedCard, setDraggedCard] = useState<TaskCard | null>(null);
  const [activeColIndex, setActiveColIndex] = useState(0);
  const scrollContainerRef = React.useRef<HTMLDivElement>(null);

  const handleContainerScroll = () => {
    const el = scrollContainerRef.current;
    if (!el || board.columns.length === 0) return;
    const scrollLeft = el.scrollLeft;
    const firstCol = el.querySelector('[data-column-index="0"]') as HTMLElement | null;
    const colWidth = firstCol ? firstCol.offsetWidth + 16 : el.clientWidth * 0.85;
    const currentIndex = Math.min(
      board.columns.length - 1,
      Math.max(0, Math.round(scrollLeft / colWidth))
    );
    if (currentIndex !== activeColIndex) {
      setActiveColIndex(currentIndex);
    }
  };

  const scrollToColumn = (index: number) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const target = el.querySelector(`[data-column-index="${index}"]`);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
    setActiveColIndex(index);
  };

  const handleCreateColumn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColName.trim()) return;
    onAddColumn(newColName.trim());
    setNewColName('');
    setIsAddingCol(false);
  };

  const handleCardDragStart = (e: React.DragEvent, card: TaskCard) => {
    setDraggedCard(card);
    e.dataTransfer.setData('text/plain', card.id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleCardDragEnd = () => {
    setDraggedCard(null);
  };

  const handleColumnDrop = (targetColumnId: string) => {
    if (!draggedCard) return;
    if (draggedCard.columnId !== targetColumnId) {
      onMoveCard(draggedCard.id, targetColumnId);
    }
    setDraggedCard(null);
  };

  let totalTasks = 0;
  let completedTasks = 0;
  board.columns.forEach((c) => {
    totalTasks += c.cards.length;
    completedTasks += c.cards.filter((card) => card.completed).length;
  });

  // Board background canvas (supports presets or custom uploaded device images)
  const hasImageBg = isImageBackground(board.backgroundColor);

  return (
    <div
      style={getBoardBackgroundStyle(board.backgroundColor)}
      className="board-container relative w-full flex-1 p-2.5 sm:p-4 md:p-5 overflow-hidden flex flex-col transition-all duration-300"
    >
      {hasImageBg && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-slate-950/20 no-print"
        />
      )}
      {/* PRINT-ONLY HEADER */}
      <div className="print-only-header hidden">
        <div className="flex items-center justify-between pb-2 border-b border-slate-300">
          <div>
            <h1 className="text-2xl font-black text-slate-900">{board.name}</h1>
            {board.description && (
              <p className="text-sm text-slate-600 mt-1">{board.description}</p>
            )}
          </div>
          <div className="text-right text-xs text-slate-500">
            <div>Fecha de Impresión: {getLocalDateString()}</div>
            <div className="font-semibold text-slate-700 mt-0.5 tabular-nums">
              {completedTasks} de {totalTasks} tareas completadas (
              {totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0}%)
            </div>
            {board.members && board.members.length > 0 && (
              <div className="text-[11px] text-slate-600 mt-0.5">
                Equipo: {board.members.map((m) => m.name).join(', ')}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Board Columns Container */}
      <div
        ref={scrollContainerRef}
        onScroll={handleContainerScroll}
        className={`board-columns-container relative z-10 w-full flex-1 ${
          layoutMode === 'horizontal'
            ? 'flex gap-2.5 sm:gap-3.5 overflow-x-auto pb-4 items-start custom-scroll scroll-smooth snap-x snap-mandatory sm:snap-none'
            : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 overflow-y-auto w-full max-w-6xl mx-auto pb-8 items-start'
        }`}
      >
        {board.columns.map((column, idx) => (
          <ColumnComponent
            key={column.id}
            column={column}
            allColumns={board.columns}
            columnIndex={idx}
            totalColumns={board.columns.length}
            layoutMode={layoutMode}
            members={board.members || []}
            onAddCard={onAddCard}
            onEditColumn={onEditColumn}
            onDeleteColumn={onDeleteColumn}
            onMoveColumnLeft={
              onMoveColumn ? () => onMoveColumn(column.id, 'left') : undefined
            }
            onMoveColumnRight={
              onMoveColumn ? () => onMoveColumn(column.id, 'right') : undefined
            }
            onUpdateColumnColor={onUpdateColumnColor}
            onCardClick={onCardClick}
            onToggleComplete={onToggleComplete}
            onMoveCard={onMoveCard}
            onCopyCard={onCopyCard}
            onDeleteCard={onDeleteCard}
            draggedCard={draggedCard}
            onCardDragStart={handleCardDragStart}
            onCardDragEnd={handleCardDragEnd}
            onColumnDrop={handleColumnDrop}
          />
        ))}

        {/* "+ Añade otra lista" Button / Composer */}
        <div
          className={`flex-shrink-0 no-print ${
            layoutMode === 'horizontal'
              ? 'w-[78vw] max-w-[270px] sm:w-[252px] md:w-[264px]'
              : 'w-full'
          }`}
        >
          {isAddingCol ? (
            <div className="bg-[#f1f2f4] dark:bg-[#101204] rounded-xl p-2.5 border border-white/30 shadow-md">
              <form onSubmit={handleCreateColumn} className="space-y-2">
                <input
                  type="text"
                  autoFocus
                  placeholder="Introduce el título de la lista..."
                  value={newColName}
                  onChange={(e) => setNewColName(e.target.value)}
                  className="w-full text-xs font-semibold px-3 py-2 rounded-lg border border-[#0079bf] bg-white dark:bg-[#22272b] text-slate-900 dark:text-white outline-none"
                />
                <div className="flex items-center gap-1.5">
                  <button
                    type="submit"
                    className="px-3 py-1.5 bg-[#0079bf] hover:bg-[#026aa7] text-white rounded-lg text-xs font-bold transition-colors shadow-xs"
                  >
                    Añadir lista
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingCol(false);
                      setNewColName('');
                    }}
                    className="p-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-white rounded-lg"
                    aria-label="Cancelar"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setIsAddingCol(true)}
              className="w-full h-11 rounded-2xl bg-white/25 hover:bg-white/35 backdrop-blur-md text-white font-bold text-xs flex items-center gap-2 px-4 transition-all shadow-xs border border-white/20"
            >
              <Plus className="w-4 h-4" />
              <span>Añade otra lista</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile Scroll Indicator Dots */}
      {layoutMode === 'horizontal' && board.columns.length > 1 && (
        <div className="flex sm:hidden items-center justify-center gap-2 pt-2 pb-1 no-print">
          {board.columns.map((col, idx) => (
            <button
              key={col.id}
              type="button"
              onClick={() => scrollToColumn(idx)}
              className={`transition-all duration-300 rounded-full ${
                activeColIndex === idx
                  ? 'w-7 h-2 bg-white shadow-xs'
                  : 'w-2 h-2 bg-white/45 hover:bg-white/75'
              }`}
              title={`Lista: ${col.name}`}
              aria-label={`Ir a lista ${col.name}`}
            />
          ))}
        </div>
      )}
    </div>
  );
};
