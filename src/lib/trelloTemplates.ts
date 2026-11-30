import { Board, BoardColumn, TaskCard, LabelItem, ChecklistItem } from '../types';
import { getLocalDateString } from './dateUtils';
import coverKanban from '../assets/images/tpl_cover_kanban_1796080448512.jpg';
import coverEngineering from '../assets/images/tpl_cover_engineering_1796080448896.jpg';
import coverMarketing from '../assets/images/tpl_cover_marketing_1796080448616.jpg';
import coverBusiness from '../assets/images/tpl_cover_business_1796080448867.jpg';
import coverDesign from '../assets/images/tpl_cover_design_1796080483216.jpg';
import coverProductivity from '../assets/images/tpl_cover_productivity_1796080482790.jpg';

export type TemplateCategory =
  | 'Todos'
  | 'Gestión de proyectos'
  | 'Negocios'
  | 'Diseño'
  | 'Ingeniería'
  | 'Marketing'
  | 'Productividad'
  | 'Trabajo remoto';

export interface TrelloBackgroundPreset {
  id: string;
  name: string;
  value: string; // CSS hex or linear-gradient
  previewColor: string;
}

export const TRELLO_BACKGROUNDS: TrelloBackgroundPreset[] = [
  {
    id: 'trello-blue',
    name: 'Azul Clásico',
    value: 'linear-gradient(135deg, #0079bf 0%, #026aa7 100%)',
    previewColor: '#0079bf',
  },
  {
    id: 'ocean-sky',
    name: 'Océano Profundo',
    value: 'linear-gradient(135deg, #0c4a6e 0%, #0284c7 55%, #06b6d4 100%)',
    previewColor: '#0284c7',
  },
  {
    id: 'emerald-valley',
    name: 'Bosque Esmeralda',
    value: 'linear-gradient(135deg, #065f46 0%, #059669 50%, #10b981 100%)',
    previewColor: '#059669',
  },
  {
    id: 'sunset-amber',
    name: 'Atardecer Cálido',
    value: 'linear-gradient(135deg, #9a3412 0%, #ea580c 55%, #f59e0b 100%)',
    previewColor: '#ea580c',
  },
  {
    id: 'royal-violet',
    name: 'Amatista Real',
    value: 'linear-gradient(135deg, #4c1d95 0%, #7c3aed 60%, #a855f7 100%)',
    previewColor: '#7c3aed',
  },
  {
    id: 'rose-velvet',
    name: 'Rubí Coral',
    value: 'linear-gradient(135deg, #881337 0%, #e11d48 60%, #fb7185 100%)',
    previewColor: '#e11d48',
  },
  {
    id: 'midnight-slate',
    name: 'Pizarra Nocturna',
    value: '#0f172a',
    previewColor: '#0f172a',
  },
  {
    id: 'graphite-pro',
    name: 'Grafito Ejecutivo',
    value: 'linear-gradient(135deg, #1e293b 0%, #334155 100%)',
    previewColor: '#334155',
  },
];

export const TRELLO_WORKSPACES = [
  {
    id: 'ws-ajrc',
    name: 'Espacio de trabajo AJRC',
    description: 'Proyectos operativos, desarrollo y clientes',
    color: '#0079bf',
  },
  {
    id: 'ws-marketing',
    name: 'Marketing y Contenidos',
    description: 'Campañas, lanzamientos y calendario editorial',
    color: '#7c3aed',
  },
  {
    id: 'ws-personal',
    name: 'Productividad Personal',
    description: 'Objetivos semanales, agenda y metas',
    color: '#059669',
  },
];

export interface TemplateCardSeed {
  text: string;
  description?: string;
  colorTag: string;
  coverColor?: string;
  daysOffset?: number;
  labels?: Omit<LabelItem, 'id'>[];
  checklist?: string[];
}

export interface TemplateColumnSeed {
  name: string;
  color: string;
  cards: TemplateCardSeed[];
}

export type TemplateIconKey =
  | 'kanban'
  | 'code'
  | 'megaphone'
  | 'briefcase'
  | 'palette'
  | 'globe'
  | 'target';

export interface TrelloTemplate {
  id: string;
  title: string;
  category: Exclude<TemplateCategory, 'Todos'>;
  description: string;
  author: string;
  popular?: boolean;
  backgroundColor: string;
  previewColor: string;
  coverImage: string;
  iconKey: TemplateIconKey;
  workspaceDefault: string;
  columns: TemplateColumnSeed[];
}

export const TRELLO_TEMPLATES: TrelloTemplate[] = [
  {
    id: 'tpl-kanban-basico',
    title: 'Tablero Kanban Clásico',
    category: 'Gestión de proyectos',
    description:
      'Visualiza el flujo de trabajo de principio a fin con listas limpias, etiquetas por prioridad y checklists accionables.',
    author: 'Equipo TaskForge · Plantilla Base',
    popular: true,
    backgroundColor: 'linear-gradient(135deg, #0079bf 0%, #026aa7 100%)',
    previewColor: '#0079bf',
    coverImage: coverKanban,
    iconKey: 'kanban',
    workspaceDefault: 'Espacio de trabajo AJRC',
    columns: [
      {
        name: 'Pendientes (Backlog)',
        color: '#6366f1',
        cards: [
          {
            text: 'Definir alcance y objetivos del trimestre',
            description: 'Reunir requerimientos clave con los responsables de cada área.',
            colorTag: 'indigo',
            coverColor: '#0079bf',
            daysOffset: 3,
            labels: [
              { name: 'Estrategia', color: '#0079bf' },
              { name: 'Prioridad Alta', color: '#eb5a46' },
            ],
            checklist: ['Listar entregables', 'Validar presupuesto', 'Aprobar cronograma'],
          },
          {
            text: 'Preparar documentación técnica para clientes',
            description: 'Manual de usuario y guía rápida de incorporación.',
            colorTag: 'cyan',
            daysOffset: 6,
            labels: [{ name: 'Documentación', color: '#00c2e0' }],
            checklist: ['Capturas de pantalla', 'Revisar redacción'],
          },
        ],
      },
      {
        name: 'En Curso',
        color: '#f59e0b',
        cards: [
          {
            text: 'Rediseño del flujo de onboarding en app',
            description: 'Simplificar el registro inicial en 2 pasos claros.',
            colorTag: 'amber',
            coverColor: '#ff9f1a',
            daysOffset: 1,
            labels: [
              { name: 'UI / UX', color: '#c377e0' },
              { name: 'En revisión', color: '#f2d600' },
            ],
            checklist: ['Prototipo móvil', 'Pruebas de usabilidad', 'Ajustes de contraste'],
          },
        ],
      },
      {
        name: 'Revisión',
        color: '#8b5cf6',
        cards: [
          {
            text: 'Auditoría de seguridad y permisos por usuario',
            description: 'Verificar políticas de acceso privado por usuario.',
            colorTag: 'violet',
            daysOffset: 0,
            labels: [{ name: 'Seguridad', color: '#eb5a46' }],
          },
        ],
      },
      {
        name: 'Hecho',
        color: '#10b981',
        cards: [
          {
            text: 'Configuración inicial del espacio de trabajo',
            description: 'Roles, invitaciones y sincronización en tiempo real activos.',
            colorTag: 'emerald',
            coverColor: '#61bd4f',
            daysOffset: -1,
            labels: [{ name: 'Completado', color: '#61bd4f' }],
            checklist: ['Crear tablero', 'Invitar miembros'],
          },
        ],
      },
    ],
  },
  {
    id: 'tpl-sprint-agil',
    title: 'Planificación de Sprint Ágil',
    category: 'Ingeniería',
    description:
      'Organiza historias de usuario, tareas técnicas, control de QA y despliegues semanales con claridad total.',
    author: 'Ingeniería · Modelo Ágil',
    popular: true,
    backgroundColor: 'linear-gradient(135deg, #1e293b 0%, #334155 100%)',
    previewColor: '#334155',
    coverImage: coverEngineering,
    iconKey: 'code',
    workspaceDefault: 'Espacio de trabajo AJRC',
    columns: [
      {
        name: 'Sprint Backlog',
        color: '#6366f1',
        cards: [
          {
            text: 'Integrar calendario de Google con eventos en vivo',
            description: 'Sincronización bidireccional con autorización individual de cada usuario.',
            colorTag: 'indigo',
            coverColor: '#519839',
            daysOffset: 2,
            labels: [
              { name: 'Integración', color: '#0079bf' },
              { name: 'Prioridad Alta', color: '#eb5a46' },
            ],
            checklist: ['Conexión con Google', 'Vista mensual', 'Confirmación al crear evento'],
          },
          {
            text: 'Optimizar rendimiento de carga inicial',
            colorTag: 'cyan',
            daysOffset: 4,
            labels: [{ name: 'Performance', color: '#00c2e0' }],
          },
        ],
      },
      {
        name: 'En Desarrollo',
        color: '#f59e0b',
        cards: [
          {
            text: 'Políticas RLS por usuario en tiempo real',
            description: 'Asegurar que cada usuario autenticado acceda únicamente a sus tareas.',
            colorTag: 'rose',
            coverColor: '#eb5a46',
            daysOffset: 0,
            labels: [{ name: 'Backend / RLS', color: '#eb5a46' }],
            checklist: ['Políticas SELECT/INSERT', 'Políticas UPDATE/DELETE', 'Pruebas con 2 cuentas'],
          },
        ],
      },
      {
        name: 'QA & Pruebas',
        color: '#8b5cf6',
        cards: [
          {
            text: 'Validación de impresión en Tablero y Cronograma',
            colorTag: 'violet',
            daysOffset: 1,
            labels: [{ name: 'QA', color: '#c377e0' }],
          },
        ],
      },
      {
        name: 'Desplegado',
        color: '#10b981',
        cards: [
          {
            text: 'Soporte PWA e instalación móvil',
            colorTag: 'emerald',
            coverColor: '#61bd4f',
            daysOffset: -2,
            labels: [{ name: 'Release v2.1', color: '#61bd46' }],
          },
        ],
      },
    ],
  },
  {
    id: 'tpl-calendario-contenido',
    title: 'Calendario Editorial y Marketing',
    category: 'Marketing',
    description:
      'Coordina campañas, publicaciones en redes sociales, diseños creativos y fechas de lanzamiento desde un solo tablero.',
    author: 'Marketing · Plantilla Editorial',
    popular: true,
    backgroundColor: 'linear-gradient(135deg, #4c1d95 0%, #7c3aed 60%, #a855f7 100%)',
    previewColor: '#7c3aed',
    coverImage: coverMarketing,
    iconKey: 'megaphone',
    workspaceDefault: 'Marketing y Contenidos',
    columns: [
      {
        name: 'Banco de Ideas',
        color: '#8b5cf6',
        cards: [
          {
            text: 'Video corto: 5 formas de organizar tu semana',
            colorTag: 'violet',
            daysOffset: 5,
            labels: [{ name: 'Reels / TikTok', color: '#ff78cb' }],
          },
          {
            text: 'Caso de éxito con cliente corporativo',
            colorTag: 'cyan',
            daysOffset: 8,
            labels: [{ name: 'Blog', color: '#0079bf' }],
          },
        ],
      },
      {
        name: 'En Redacción / Diseño',
        color: '#f59e0b',
        cards: [
          {
            text: 'Carrusel educativo de lanzamientos',
            description: '6 diapositivas con paleta visual de marca.',
            colorTag: 'amber',
            coverColor: '#c377e0',
            daysOffset: 2,
            labels: [{ name: 'Instagram', color: '#ff78cb' }],
            checklist: ['Copywriting', 'Artes gráficos', 'Aprobación final'],
          },
        ],
      },
      {
        name: 'Programado',
        color: '#06b6d4',
        cards: [
          {
            text: 'Newsletter mensual de novedades',
            colorTag: 'cyan',
            coverColor: '#00c2e0',
            daysOffset: 1,
            labels: [{ name: 'Email Marketing', color: '#00c2e0' }],
          },
        ],
      },
      {
        name: 'Publicado',
        color: '#10b981',
        cards: [
          {
            text: 'Anuncio oficial de nueva versión',
            colorTag: 'emerald',
            daysOffset: -1,
            labels: [{ name: 'Comunicado', color: '#61bd4f' }],
          },
        ],
      },
    ],
  },
  {
    id: 'tpl-crm-ventas',
    title: 'CRM y Embudo Comercial',
    category: 'Negocios',
    description:
      'Haz seguimiento visual de prospectos, cotizaciones enviadas, reuniones agendadas y cierres de ventas.',
    author: 'Comercial · Modelo CRM',
    backgroundColor: 'linear-gradient(135deg, #065f46 0%, #059669 50%, #10b981 100%)',
    previewColor: '#059669',
    coverImage: coverBusiness,
    iconKey: 'briefcase',
    workspaceDefault: 'Espacio de trabajo AJRC',
    columns: [
      {
        name: 'Nuevos Prospectos',
        color: '#06b6d4',
        cards: [
          {
            text: 'Grupo Logístico Norte — Cotización inicial',
            description: 'Solicitaron propuesta para 25 licencias anuales.',
            colorTag: 'cyan',
            coverColor: '#0079bf',
            daysOffset: 1,
            labels: [{ name: 'Cuenta Enterprise', color: '#0079bf' }],
          },
        ],
      },
      {
        name: 'Reunión Agendada',
        color: '#6366f1',
        cards: [
          {
            text: 'Demo comercial con Dirección Operativa',
            colorTag: 'indigo',
            daysOffset: 2,
            labels: [{ name: 'Demo en vivo', color: '#c377e0' }],
            checklist: ['Preparar presentación', 'Enviar enlace de Google Calendar'],
          },
        ],
      },
      {
        name: 'Propuesta Enviada',
        color: '#f59e0b',
        cards: [
          {
            text: 'Constructora del Pacífico — Revisión de contrato',
            colorTag: 'amber',
            coverColor: '#ff9f1a',
            daysOffset: 3,
            labels: [{ name: 'Prioridad Alta', color: '#eb5a46' }],
          },
        ],
      },
      {
        name: 'Cerrado Ganado',
        color: '#10b981',
        cards: [
          {
            text: 'Estudio Creativo Solís — Onboarding iniciado',
            colorTag: 'emerald',
            coverColor: '#61bd4f',
            daysOffset: -2,
            labels: [{ name: 'Cliente Activo', color: '#61bd4f' }],
          },
        ],
      },
    ],
  },
  {
    id: 'tpl-sistema-diseno',
    title: 'Flujo de Diseño UI/UX',
    category: 'Diseño',
    description:
      'Centraliza investigación, wireframes, prototipos interactivos y entregas listas para desarrollo.',
    author: 'Diseño · Modelo Studio',
    backgroundColor: 'linear-gradient(135deg, #881337 0%, #e11d48 60%, #fb7185 100%)',
    previewColor: '#e11d48',
    coverImage: coverDesign,
    iconKey: 'palette',
    workspaceDefault: 'Espacio de trabajo AJRC',
    columns: [
      {
        name: 'Descubrimiento',
        color: '#f43f5e',
        cards: [
          {
            text: 'Entrevistas rápidas con 5 usuarios clave',
            colorTag: 'rose',
            daysOffset: 3,
            labels: [{ name: 'Research', color: '#ff78cb' }],
          },
        ],
      },
      {
        name: 'Wireframes & Flujos',
        color: '#f59e0b',
        cards: [
          {
            text: 'Arquitectura de tarjetas y portadas visuales',
            colorTag: 'amber',
            coverColor: '#ff78cb',
            daysOffset: 1,
            labels: [{ name: 'UX', color: '#c377e0' }],
          },
        ],
      },
      {
        name: 'Prototipo Final',
        color: '#8b5cf6',
        cards: [
          {
            text: 'Componentes modo claro/oscuro y estados hover',
            colorTag: 'violet',
            daysOffset: 2,
            labels: [{ name: 'UI System', color: '#0079bf' }],
          },
        ],
      },
      {
        name: 'Listo para Dev',
        color: '#10b981',
        cards: [
          {
            text: 'Guía tipográfica y tokens de color',
            colorTag: 'emerald',
            coverColor: '#61bd4f',
            daysOffset: -1,
            labels: [{ name: 'Aprobado', color: '#61bd4f' }],
          },
        ],
      },
    ],
  },
  {
    id: 'tpl-trabajo-remoto',
    title: 'Centro de Equipo Remoto',
    category: 'Trabajo remoto',
    description:
      'Mantén alineado a tu equipo distribuido con metas semanales, anuncios importantes y seguimiento de bloqueos.',
    author: 'Equipos Remotos · Plantilla Colaborativa',
    backgroundColor: 'linear-gradient(135deg, #0c4a6e 0%, #0284c7 55%, #06b6d4 100%)',
    previewColor: '#0284c7',
    coverImage: coverProductivity,
    iconKey: 'globe',
    workspaceDefault: 'Espacio de trabajo AJRC',
    columns: [
      {
        name: 'Anuncios e Información',
        color: '#06b6d4',
        cards: [
          {
            text: 'Bienvenida y normas de comunicación asíncrona',
            description: 'Actualiza tus tarjetas al terminar cada jornada.',
            colorTag: 'cyan',
            coverColor: '#0079bf',
            labels: [{ name: 'Guía', color: '#0079bf' }],
          },
        ],
      },
      {
        name: 'Metas de la Semana',
        color: '#6366f1',
        cards: [
          {
            text: 'Sincronizar entregas con Google Calendar',
            colorTag: 'indigo',
            daysOffset: 2,
            labels: [{ name: 'Objetivo', color: '#61bd4f' }],
            checklist: ['Conectar cuenta', 'Verificar recordatorios'],
          },
        ],
      },
      {
        name: 'Bloqueos / Ayuda',
        color: '#f43f5e',
        cards: [
          {
            text: 'Revisar permisos de acceso compartido',
            colorTag: 'rose',
            daysOffset: 0,
            labels: [{ name: 'Requiere apoyo', color: '#eb5a46' }],
          },
        ],
      },
      {
        name: 'Logros Celebrados',
        color: '#10b981',
        cards: [
          {
            text: 'Meta mensual superada al 105%',
            colorTag: 'emerald',
            coverColor: '#61bd4f',
            labels: [{ name: 'Logro', color: '#61bd4f' }],
          },
        ],
      },
    ],
  },
  {
    id: 'tpl-productividad-personal',
    title: 'Organizador Semanal Personal',
    category: 'Productividad',
    description:
      'Planifica tu semana día a día, prioriza tus 3 tareas clave y conecta fechas límite con tu Google Calendar.',
    author: 'Productividad · Plantilla Semanal',
    backgroundColor: 'linear-gradient(135deg, #9a3412 0%, #ea580c 55%, #f59e0b 100%)',
    previewColor: '#ea580c',
    coverImage: coverProductivity,
    iconKey: 'target',
    workspaceDefault: 'Productividad Personal',
    columns: [
      {
        name: 'Bandeja de Entrada',
        color: '#64748b',
        cards: [
          {
            text: 'Renovar suscripciones y revisar facturas',
            colorTag: 'amber',
            daysOffset: 4,
            labels: [{ name: 'Administrativo', color: '#f2d600' }],
          },
        ],
      },
      {
        name: 'Prioridades de Hoy',
        color: '#f43f5e',
        cards: [
          {
            text: 'Completar informe ejecutivo de avances',
            colorTag: 'rose',
            coverColor: '#eb5a46',
            daysOffset: 0,
            labels: [{ name: 'Foco Principal', color: '#eb5a46' }],
            checklist: ['Recopilar métricas', 'Enviar por correo'],
          },
        ],
      },
      {
        name: 'Esta Semana',
        color: '#6366f1',
        cards: [
          {
            text: 'Reunión de seguimiento semanal',
            colorTag: 'indigo',
            daysOffset: 2,
            labels: [{ name: 'Agenda', color: '#0079bf' }],
          },
        ],
      },
      {
        name: 'Completado',
        color: '#10b981',
        cards: [
          {
            text: 'Planificar objetivos del mes',
            colorTag: 'emerald',
            coverColor: '#61bd4f',
            daysOffset: -1,
            labels: [{ name: 'Hecho', color: '#61bd4f' }],
          },
        ],
      },
    ],
  },
];

function addDaysToDate(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return getLocalDateString(d);
}

/**
 * Instantiates a full Board object from a template ready for local or cloud persistence.
 */
export function buildBoardFromTemplate(
  template: TrelloTemplate,
  customName?: string,
  workspaceName?: string
): Board {
  const ts = Date.now();
  const boardId = `board-${ts}`;

  const columns: BoardColumn[] = template.columns.map((colSeed, colIdx) => {
    const colId = `col-${ts}-${colIdx}`;
    const cards: TaskCard[] = colSeed.cards.map((cardSeed, cardIdx) => {
      const cardId = `card-${ts}-${colIdx}-${cardIdx}`;
      const labels: LabelItem[] = (cardSeed.labels || []).map((l, lIdx) => ({
        id: `lbl-${ts}-${colIdx}-${cardIdx}-${lIdx}`,
        name: l.name,
        color: l.color,
      }));
      const checklist: ChecklistItem[] = (cardSeed.checklist || []).map((text, chkIdx) => ({
        id: `chk-${ts}-${colIdx}-${cardIdx}-${chkIdx}`,
        text,
        completed: colIdx === template.columns.length - 1, // Last column tasks completed
      }));

      return {
        id: cardId,
        columnId: colId,
        text: cardSeed.text,
        description: cardSeed.description || '',
        dueDate: cardSeed.daysOffset !== undefined ? addDaysToDate(cardSeed.daysOffset) : '',
        dueTime: cardSeed.daysOffset !== undefined ? '10:00' : '',
        completed: colIdx === template.columns.length - 1,
        colorTag: cardSeed.colorTag || 'indigo',
        coverColor: cardSeed.coverColor,
        labels,
        checklist,
        position: cardIdx,
      };
    });

    return {
      id: colId,
      boardId,
      name: colSeed.name,
      position: colIdx,
      color: colSeed.color,
      cards,
    };
  });

  return {
    id: boardId,
    name: customName?.trim() || template.title,
    description: template.description,
    backgroundColor: template.backgroundColor,
    accentColor: template.previewColor,
    workspaceName: workspaceName || template.workspaceDefault,
    isStarred: false,
    columns,
    members: [
      {
        id: 'member-owner',
        name: 'Tú (Propietario)',
        email: 'usuario@taskforge.app',
        role: 'owner',
        avatarColor: template.previewColor || '#0079bf',
        joinedAt: getLocalDateString(),
      },
    ],
    inviteCode: `TASK-${String(ts).slice(-4)}`,
  };
}
