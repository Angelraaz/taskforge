import React, { useState, useMemo } from 'react';
import {
  X,
  LayoutTemplate,
  Search,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  Columns,
  CheckSquare,
  Loader2,
  Kanban,
  Code2,
  Megaphone,
  Briefcase,
  Palette,
  Globe,
  Target,
} from 'lucide-react';
import {
  TRELLO_TEMPLATES,
  TRELLO_WORKSPACES,
  TrelloTemplate,
  TemplateCategory,
  TemplateIconKey,
} from '../lib/trelloTemplates';

function renderTemplateIcon(iconKey: TemplateIconKey, className = 'w-5 h-5') {
  switch (iconKey) {
    case 'kanban':
      return <Kanban className={className} />;
    case 'code':
      return <Code2 className={className} />;
    case 'megaphone':
      return <Megaphone className={className} />;
    case 'briefcase':
      return <Briefcase className={className} />;
    case 'palette':
      return <Palette className={className} />;
    case 'globe':
      return <Globe className={className} />;
    case 'target':
      return <Target className={className} />;
  }
}

interface TemplatesModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeWorkspace: string;
  onUseTemplate: (
    template: TrelloTemplate,
    customName: string,
    workspaceName: string
  ) => Promise<void> | void;
}

const CATEGORIES: TemplateCategory[] = [
  'Todos',
  'Gestión de proyectos',
  'Negocios',
  'Diseño',
  'Ingeniería',
  'Marketing',
  'Productividad',
  'Trabajo remoto',
];

export const TemplatesModal: React.FC<TemplatesModalProps> = ({
  isOpen,
  onClose,
  activeWorkspace,
  onUseTemplate,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<TemplateCategory>('Todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewTemplate, setPreviewTemplate] = useState<TrelloTemplate | null>(null);
  const [customBoardName, setCustomBoardName] = useState('');
  const [selectedWorkspace, setSelectedWorkspace] = useState(
    activeWorkspace && activeWorkspace !== 'Todos'
      ? activeWorkspace
      : TRELLO_WORKSPACES[0].name
  );
  const [isCreating, setIsCreating] = useState(false);

  const filteredTemplates = useMemo(() => {
    return TRELLO_TEMPLATES.filter((tpl) => {
      const matchCat = selectedCategory === 'Todos' || tpl.category === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchSearch =
        !q ||
        tpl.title.toLowerCase().includes(q) ||
        tpl.description.toLowerCase().includes(q) ||
        tpl.category.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [selectedCategory, searchQuery]);

  if (!isOpen) return null;

  const handleOpenPreview = (tpl: TrelloTemplate) => {
    setPreviewTemplate(tpl);
    setCustomBoardName(tpl.title);
    setSelectedWorkspace(
      activeWorkspace && activeWorkspace !== 'Todos' ? activeWorkspace : tpl.workspaceDefault
    );
  };

  const handleConfirmUse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewTemplate || isCreating) return;
    setIsCreating(true);
    try {
      await onUseTemplate(
        previewTemplate,
        customBoardName.trim() || previewTemplate.title,
        selectedWorkspace
      );
      setPreviewTemplate(null);
      onClose();
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/70 backdrop-blur-sm">
      <div className="w-full max-w-5xl max-h-[92vh] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0079bf] text-white flex items-center justify-center shadow-sm">
              <LayoutTemplate className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                Plantillas y Modelos
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Elige un modelo probado con listas, portadas, etiquetas y checklists listos para usar
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
            aria-label="Cerrar galería de plantillas"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        {previewTemplate ? (
          /* TEMPLATE PREVIEW & INSTANTIATION VIEW */
          <div className="flex-1 overflow-y-auto p-5 space-y-5 custom-scroll">
            <button
              type="button"
              onClick={() => setPreviewTemplate(null)}
              className="text-xs font-semibold text-[#0079bf] hover:underline flex items-center gap-1"
            >
              ← Volver a todas las plantillas
            </button>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Visual Board Mini-Preview (Left 2 cols) */}
              <div className="lg:col-span-2 space-y-4">
                <div
                  className="rounded-xl p-4 text-white shadow-inner overflow-x-auto"
                  style={{ background: previewTemplate.backgroundColor }}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider bg-black/25 px-2 py-0.5 rounded">
                        {previewTemplate.category}
                      </span>
                      <h3 className="text-lg font-extrabold mt-1">{previewTemplate.title}</h3>
                    </div>
                  </div>

                  {/* Preview Columns */}
                  <div className="flex gap-3 overflow-x-auto pb-2">
                    {previewTemplate.columns.map((col, cIdx) => (
                      <div
                        key={cIdx}
                        className="w-52 flex-shrink-0 bg-[#f1f2f4] dark:bg-[#101204] text-slate-800 dark:text-slate-100 rounded-xl p-2.5 shadow-sm"
                      >
                        <div className="text-xs font-bold mb-2 flex items-center justify-between">
                          <span className="truncate">{col.name}</span>
                          <span className="text-[10px] text-slate-500">{col.cards.length}</span>
                        </div>
                        <div className="space-y-2">
                          {col.cards.map((card, kIdx) => (
                            <div
                              key={kIdx}
                              className="bg-white dark:bg-[#22272b] rounded-lg border border-slate-200/80 dark:border-slate-700 overflow-hidden shadow-xs"
                            >
                              {card.coverColor && (
                                <div
                                  className="h-3 w-full"
                                  style={{ backgroundColor: card.coverColor }}
                                />
                              )}
                              <div className="p-2 space-y-1.5">
                                {card.labels && card.labels.length > 0 && (
                                  <div className="flex flex-wrap gap-1">
                                    {card.labels.map((l, li) => (
                                      <span
                                        key={li}
                                        className="h-2 w-8 rounded-sm"
                                        style={{ backgroundColor: l.color }}
                                        title={l.name}
                                      />
                                    ))}
                                  </div>
                                )}
                                <div className="text-[11px] font-semibold leading-snug">
                                  {card.text}
                                </div>
                                {card.checklist && card.checklist.length > 0 && (
                                  <div className="flex items-center gap-1 text-[10px] text-slate-500">
                                    <CheckSquare className="w-3 h-3" />
                                    <span>0/{card.checklist.length}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Acerca de esta plantilla
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {previewTemplate.description}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-2">
                    Creado por: <span className="font-semibold">{previewTemplate.author}</span>
                  </p>
                </div>
              </div>

              {/* Create Board Form (Right 1 col) */}
              <form
                onSubmit={handleConfirmUse}
                className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-4 h-fit"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <Sparkles className="w-4 h-4 text-[#0079bf]" />
                  <span>Crear tablero desde plantilla</span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Título del tablero
                  </label>
                  <input
                    type="text"
                    required
                    value={customBoardName}
                    onChange={(e) => setCustomBoardName(e.target.value)}
                    placeholder="Nombre del proyecto..."
                    className="w-full text-xs font-semibold px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:border-[#0079bf]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Espacio de trabajo
                  </label>
                  <select
                    value={selectedWorkspace}
                    onChange={(e) => setSelectedWorkspace(e.target.value)}
                    className="w-full text-xs font-semibold px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none focus:border-[#0079bf]"
                  >
                    {TRELLO_WORKSPACES.map((ws) => (
                      <option key={ws.id} value={ws.name}>
                        {ws.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-1 pt-1">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Incluye {previewTemplate.columns.length} listas configuradas</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    <span>
                      Incluye{' '}
                      {previewTemplate.columns.reduce((acc, c) => acc + c.cards.length, 0)} tarjetas
                      modelo editables
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isCreating}
                  className="w-full py-2.5 px-4 bg-[#0079bf] hover:bg-[#026aa7] disabled:opacity-60 text-white text-xs font-bold rounded-lg shadow-sm flex items-center justify-center gap-2 transition-colors"
                >
                  {isCreating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Creando tablero...</span>
                    </>
                  ) : (
                    <>
                      <span>Usar esta plantilla</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        ) : (
          /* GALLERY LIST VIEW */
          <div className="flex-1 overflow-y-auto p-5 space-y-5 custom-scroll">
            {/* Search & Categories */}
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar plantillas (ej. Kanban, Sprint, CRM, Marketing)..."
                  className="w-full text-xs pl-9 pr-3 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-[#0079bf]"
                />
              </div>
              <div className="text-xs text-slate-500 font-medium">
                {filteredTemplates.length} modelos disponibles
              </div>
            </div>

            {/* Category Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    selectedCategory === cat
                      ? 'bg-[#0079bf] text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Templates Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredTemplates.map((tpl) => {
                const totalSeedCards = tpl.columns.reduce((sum, c) => sum + c.cards.length, 0);
                return (
                  <div
                    key={tpl.id}
                    onClick={() => handleOpenPreview(tpl)}
                    className="group rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800 hover:border-[#0079bf] dark:hover:border-sky-400 overflow-hidden shadow-xs hover:shadow-lg transition-all cursor-pointer flex flex-col"
                  >
                    {/* Template Cover Illustration + Category Icon Badge */}
                    <div
                      className="h-32 relative overflow-hidden"
                      style={{ background: tpl.backgroundColor }}
                    >
                      <img
                        src={tpl.coverImage}
                        alt={tpl.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/20 to-slate-950/35" />

                      <div className="absolute top-2.5 left-3 right-3 flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wide bg-slate-950/60 backdrop-blur-xs text-white px-2 py-0.5 rounded-md border border-white/15">
                          {tpl.category}
                        </span>
                        {tpl.popular && (
                          <span className="text-[10px] font-bold bg-amber-400 text-slate-900 px-2 py-0.5 rounded-md shadow-xs">
                            Popular
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Overlapping Icon Badge + Template Info */}
                    <div className="px-3.5 pb-3.5 pt-0 flex-1 flex flex-col justify-between space-y-3 relative">
                      <div>
                        <div
                          className="-mt-6 mb-2.5 w-11 h-11 rounded-xl flex items-center justify-center text-white shadow-md border-2 border-white dark:border-slate-800 relative z-10"
                          style={{ background: tpl.backgroundColor }}
                        >
                          {renderTemplateIcon(tpl.iconKey, 'w-5 h-5')}
                        </div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-[#0079bf] dark:group-hover:text-sky-400 transition-colors">
                          {tpl.title}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-300 mt-1 line-clamp-2 leading-relaxed">
                          {tpl.description}
                        </p>
                      </div>

                      <div className="flex items-center justify-between pt-2.5 border-t border-slate-100 dark:border-slate-700/70 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="flex items-center gap-1 font-medium">
                          <Columns className="w-3.5 h-3.5 text-[#0079bf] dark:text-sky-400" />
                          {tpl.columns.length} listas · {totalSeedCards} tarjetas
                        </span>
                        <span className="font-bold text-[#0079bf] dark:text-sky-400 group-hover:translate-x-0.5 transition-transform">
                          Usar →
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
