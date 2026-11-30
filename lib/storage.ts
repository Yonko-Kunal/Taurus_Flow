import type { DiagramDocument, PersistedWorkspace, UserPreferences } from './types';
import { createUniqueId, validateDiagramDocument } from './graph-ops';
import { buildTaurusMasterDiagram } from './taurus-seed';

export const WORKSPACE_STORAGE_KEY = 'taurus_flowchart_workspace_v1';

export const DEFAULT_PREFERENCES: UserPreferences = {
  gridStyle: 'dots',
  snapToGrid: true,
  gridSize: 16,
  showCrossFlowLinks: true,
  showEdgeLabels: true,
  showMinimap: true,
  showSections: true,
  navigatorOpen: false,
};

export function createDefaultWorkspace(): PersistedWorkspace {
  const taurus = buildTaurusMasterDiagram();
  return {
    version: 1,
    activeDiagramId: taurus.id,
    diagrams: [taurus],
    preferences: { ...DEFAULT_PREFERENCES },
  };
}

export function createBlankDiagram(name = 'Untitled Flowchart'): DiagramDocument {
  const now = new Date().toISOString();
  return {
    id: createUniqueId('diag'),
    name,
    description: '',
    createdAt: now,
    updatedAt: now,
    nodes: [],
    edges: [],
    sections: [],
  };
}

export function loadWorkspaceFromStorage(
  storage?: Pick<Storage, 'getItem'> | null
): PersistedWorkspace {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;

  if (!store) return createDefaultWorkspace();

  try {
    const raw = store.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) return createDefaultWorkspace();
    const parsed = JSON.parse(raw) as Partial<PersistedWorkspace>;

    const diagrams: DiagramDocument[] = [];
    if (Array.isArray(parsed.diagrams)) {
      for (const item of parsed.diagrams) {
        const validated = validateDiagramDocument(item);
        if (validated) {
          // Preserve viewport if valid
          const rawVp = (item as DiagramDocument).viewport;
          if (
            rawVp &&
            typeof rawVp.x === 'number' &&
            typeof rawVp.y === 'number' &&
            typeof rawVp.zoom === 'number'
          ) {
            validated.viewport = rawVp;
          }
          diagrams.push(validated);
        }
      }
    }

    if (diagrams.length === 0) {
      return createDefaultWorkspace();
    }

    const activeDiagramId =
      typeof parsed.activeDiagramId === 'string' &&
      diagrams.some((d) => d.id === parsed.activeDiagramId)
        ? parsed.activeDiagramId
        : diagrams[0].id;

    const p = (parsed.preferences ?? {}) as Partial<UserPreferences>;
    const preferences: UserPreferences = {
      gridStyle:
        p.gridStyle === 'dots' || p.gridStyle === 'lines' || p.gridStyle === 'none'
          ? p.gridStyle
          : DEFAULT_PREFERENCES.gridStyle,
      snapToGrid:
        typeof p.snapToGrid === 'boolean' ? p.snapToGrid : DEFAULT_PREFERENCES.snapToGrid,
      gridSize:
        typeof p.gridSize === 'number' && p.gridSize >= 8 && p.gridSize <= 64
          ? p.gridSize
          : DEFAULT_PREFERENCES.gridSize,
      showCrossFlowLinks:
        typeof p.showCrossFlowLinks === 'boolean'
          ? p.showCrossFlowLinks
          : DEFAULT_PREFERENCES.showCrossFlowLinks,
      showEdgeLabels:
        typeof p.showEdgeLabels === 'boolean'
          ? p.showEdgeLabels
          : DEFAULT_PREFERENCES.showEdgeLabels,
      showMinimap:
        typeof p.showMinimap === 'boolean' ? p.showMinimap : DEFAULT_PREFERENCES.showMinimap,
      showSections:
        typeof p.showSections === 'boolean' ? p.showSections : DEFAULT_PREFERENCES.showSections,
      navigatorOpen:
        typeof p.navigatorOpen === 'boolean' ? p.navigatorOpen : DEFAULT_PREFERENCES.navigatorOpen,
    };

    return {
      version: 1,
      activeDiagramId,
      diagrams,
      preferences,
    };
  } catch {
    return createDefaultWorkspace();
  }
}

export function saveWorkspaceToStorage(
  workspace: PersistedWorkspace,
  storage?: Pick<Storage, 'setItem'> | null
): boolean {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;

  if (!store) return false;

  try {
    store.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(workspace));
    return true;
  } catch {
    return false;
  }
}
