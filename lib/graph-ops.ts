import type {
  BoundingBox,
  DiagramDocument,
  FlowEdge,
  FlowNode,
  FlowSection,
  NodeKind,
  PortSide,
  ViewportState,
} from './types';

export const MIN_ZOOM = 0.12;
export const MAX_ZOOM = 2.5;

export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

export function snapValue(value: number, gridSize: number, enabled: boolean): number {
  if (!enabled || gridSize <= 0) return Math.round(value);
  return Math.round(value / gridSize) * gridSize;
}

export function screenToCanvas(
  screenX: number,
  screenY: number,
  viewport: ViewportState
): { x: number; y: number } {
  return {
    x: (screenX - viewport.x) / viewport.zoom,
    y: (screenY - viewport.y) / viewport.zoom,
  };
}

export function canvasToScreen(
  canvasX: number,
  canvasY: number,
  viewport: ViewportState
): { x: number; y: number } {
  return {
    x: canvasX * viewport.zoom + viewport.x,
    y: canvasY * viewport.zoom + viewport.y,
  };
}

export function zoomAroundPoint(
  viewport: ViewportState,
  targetZoom: number,
  pivotScreenX: number,
  pivotScreenY: number
): ViewportState {
  const nextZoom = clampZoom(targetZoom);
  const canvasPivot = screenToCanvas(pivotScreenX, pivotScreenY, viewport);
  return {
    zoom: nextZoom,
    x: pivotScreenX - canvasPivot.x * nextZoom,
    y: pivotScreenY - canvasPivot.y * nextZoom,
  };
}

export function getDefaultNodeDimensions(kind: NodeKind): { width: number; height: number } {
  switch (kind) {
    case 'entry':
      return { width: 196, height: 50 };
    case 'decision':
      return { width: 192, height: 54 };
    case 'action':
      return { width: 184, height: 46 };
    case 'note':
      return { width: 220, height: 74 };
    case 'screen':
    default:
      return { width: 188, height: 48 };
  }
}

export function computeBoundsFromItems(
  nodes: FlowNode[],
  sections: FlowSection[] = []
): BoundingBox | null {
  if (nodes.length === 0 && sections.length === 0) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const n of nodes) {
    if (n.x < minX) minX = n.x;
    if (n.y < minY) minY = n.y;
    if (n.x + n.width > maxX) maxX = n.x + n.width;
    if (n.y + n.height > maxY) maxY = n.y + n.height;
  }

  for (const s of sections) {
    if (s.x < minX) minX = s.x;
    if (s.y < minY) minY = s.y;
    if (s.x + s.width > maxX) maxX = s.x + s.width;
    if (s.y + s.height > maxY) maxY = s.y + s.height;
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
  };
}

export function computeFitViewport(
  bounds: BoundingBox,
  canvasWidth: number,
  canvasHeight: number,
  padding = 72,
  maxAutoZoom = 1.05
): ViewportState {
  const usableW = Math.max(120, canvasWidth - padding * 2);
  const usableH = Math.max(120, canvasHeight - padding * 2);
  const scaleX = usableW / Math.max(1, bounds.width);
  const scaleY = usableH / Math.max(1, bounds.height);
  const rawZoom = clampZoom(Math.min(scaleX, scaleY, maxAutoZoom));
  const zoom = clampZoom(Math.round(rawZoom * 100) / 100);

  const centerX = bounds.minX + bounds.width / 2;
  const centerY = bounds.minY + bounds.height / 2;

  return {
    zoom,
    x: Math.round(canvasWidth / 2 - centerX * zoom),
    y: Math.round(canvasHeight / 2 - centerY * zoom),
  };
}

export function getPortPoint(node: FlowNode, side: PortSide): { x: number; y: number } {
  switch (side) {
    case 'top':
      return { x: node.x + node.width / 2, y: node.y };
    case 'bottom':
      return { x: node.x + node.width / 2, y: node.y + node.height };
    case 'left':
      return { x: node.x, y: node.y + node.height / 2 };
    case 'right':
      return { x: node.x + node.width, y: node.y + node.height / 2 };
  }
}

export function resolveEdgePorts(
  source: FlowNode,
  target: FlowNode,
  explicitSource?: PortSide,
  explicitTarget?: PortSide
): { sourceSide: PortSide; targetSide: PortSide } {
  if (explicitSource && explicitTarget) {
    return { sourceSide: explicitSource, targetSide: explicitTarget };
  }

  const sx = source.x + source.width / 2;
  const sy = source.y + source.height / 2;
  const tx = target.x + target.width / 2;
  const ty = target.y + target.height / 2;
  const dx = tx - sx;
  const dy = ty - sy;

  let sourceSide: PortSide;
  let targetSide: PortSide;

  if (Math.abs(dy) >= Math.abs(dx) * 0.65) {
    if (dy >= 0) {
      sourceSide = 'bottom';
      targetSide = 'top';
    } else {
      sourceSide = 'top';
      targetSide = 'bottom';
    }
  } else if (dx >= 0) {
    sourceSide = 'right';
    targetSide = 'left';
  } else {
    sourceSide = 'left';
    targetSide = 'right';
  }

  return {
    sourceSide: explicitSource ?? sourceSide,
    targetSide: explicitTarget ?? targetSide,
  };
}

function getPortDirectionVector(side: PortSide): { dx: number; dy: number } {
  switch (side) {
    case 'top':
      return { dx: 0, dy: -1 };
    case 'bottom':
      return { dx: 0, dy: 1 };
    case 'left':
      return { dx: -1, dy: 0 };
    case 'right':
      return { dx: 1, dy: 0 };
  }
}

export interface ComputedEdgeGeometry {
  path: string;
  labelX: number;
  labelY: number;
  start: { x: number; y: number };
  end: { x: number; y: number };
  sourceSide: PortSide;
  targetSide: PortSide;
}

export function computeEdgeGeometry(
  source: FlowNode,
  target: FlowNode,
  edge: Pick<FlowEdge, 'sourceSide' | 'targetSide'>
): ComputedEdgeGeometry {
  const { sourceSide, targetSide } = resolveEdgePorts(
    source,
    target,
    edge.sourceSide,
    edge.targetSide
  );

  const start = getPortPoint(source, sourceSide);
  const end = getPortPoint(target, targetSide);

  const dist = Math.hypot(end.x - start.x, end.y - start.y);
  const offset = Math.min(110, Math.max(28, dist * 0.36));

  const sVec = getPortDirectionVector(sourceSide);
  const tVec = getPortDirectionVector(targetSide);

  const c1x = start.x + sVec.dx * offset;
  const c1y = start.y + sVec.dy * offset;
  const c2x = end.x + tVec.dx * offset;
  const c2y = end.y + tVec.dy * offset;

  const path = `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(
    1
  )}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;

  // Cubic Bezier midpoint at t = 0.5
  const labelX = 0.125 * start.x + 0.375 * c1x + 0.375 * c2x + 0.125 * end.x;
  const labelY = 0.125 * start.y + 0.375 * c1y + 0.375 * c2y + 0.125 * end.y;

  return { path, labelX, labelY, start, end, sourceSide, targetSide };
}

export function computeDraftConnectionPath(
  start: { x: number; y: number },
  sourceSide: PortSide,
  end: { x: number; y: number }
): string {
  const dist = Math.hypot(end.x - start.x, end.y - start.y);
  const offset = Math.min(90, Math.max(24, dist * 0.35));
  const sVec = getPortDirectionVector(sourceSide);
  const c1x = start.x + sVec.dx * offset;
  const c1y = start.y + sVec.dy * offset;
  return `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} Q ${c1x.toFixed(1)} ${c1y.toFixed(
    1
  )}, ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
}

export function createUniqueId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function addNodeToDiagram(
  diagram: DiagramDocument,
  params: {
    id?: string;
    title: string;
    subtitle?: string;
    notes?: string;
    kind?: NodeKind;
    sectionId?: string;
    x: number;
    y: number;
  }
): { diagram: DiagramDocument; node: FlowNode } {
  const kind = params.kind ?? 'screen';
  const dims = getDefaultNodeDimensions(kind);
  const node: FlowNode = {
    id: params.id ?? createUniqueId('node'),
    title: params.title,
    subtitle: params.subtitle,
    notes: params.notes,
    kind,
    sectionId: params.sectionId,
    x: Math.round(params.x),
    y: Math.round(params.y),
    width: dims.width,
    height: dims.height,
  };

  return {
    node,
    diagram: {
      ...diagram,
      updatedAt: new Date().toISOString(),
      nodes: [...diagram.nodes, node],
    },
  };
}

export function updateNodeInDiagram(
  diagram: DiagramDocument,
  nodeId: string,
  patch: Partial<Omit<FlowNode, 'id'>>
): DiagramDocument {
  let changed = false;
  const nodes = diagram.nodes.map((n) => {
    if (n.id !== nodeId) return n;
    changed = true;
    const nextKind = patch.kind ?? n.kind;
    const dims =
      patch.kind && patch.kind !== n.kind && patch.width === undefined && patch.height === undefined
        ? getDefaultNodeDimensions(nextKind)
        : { width: patch.width ?? n.width, height: patch.height ?? n.height };
    return {
      ...n,
      ...patch,
      width: dims.width,
      height: dims.height,
    };
  });

  if (!changed) return diagram;
  return {
    ...diagram,
    updatedAt: new Date().toISOString(),
    nodes,
  };
}

export function moveNodesInDiagram(
  diagram: DiagramDocument,
  positions: Record<string, { x: number; y: number }>
): DiagramDocument {
  const nodes = diagram.nodes.map((n) => {
    const pos = positions[n.id];
    if (!pos) return n;
    return { ...n, x: pos.x, y: pos.y };
  });
  return {
    ...diagram,
    updatedAt: new Date().toISOString(),
    nodes,
  };
}

export function deleteNodesFromDiagram(
  diagram: DiagramDocument,
  nodeIds: string[]
): DiagramDocument {
  if (nodeIds.length === 0) return diagram;
  const toRemove = new Set(nodeIds);
  return {
    ...diagram,
    updatedAt: new Date().toISOString(),
    nodes: diagram.nodes.filter((n) => !toRemove.has(n.id)),
    edges: diagram.edges.filter((e) => !toRemove.has(e.source) && !toRemove.has(e.target)),
  };
}

export function duplicateNodesInDiagram(
  diagram: DiagramDocument,
  nodeIds: string[],
  offsetX = 36,
  offsetY = 36
): { diagram: DiagramDocument; createdIds: string[] } {
  const selected = new Set(nodeIds);
  const idMap = new Map<string, string>();
  const newNodes: FlowNode[] = [];

  for (const n of diagram.nodes) {
    if (!selected.has(n.id)) continue;
    const newId = createUniqueId('node');
    idMap.set(n.id, newId);
    newNodes.push({
      ...n,
      id: newId,
      x: n.x + offsetX,
      y: n.y + offsetY,
    });
  }

  const newEdges: FlowEdge[] = [];
  for (const e of diagram.edges) {
    const newSource = idMap.get(e.source);
    const newTarget = idMap.get(e.target);
    if (newSource && newTarget) {
      newEdges.push({
        ...e,
        id: createUniqueId('edge'),
        source: newSource,
        target: newTarget,
      });
    }
  }

  return {
    createdIds: newNodes.map((n) => n.id),
    diagram: {
      ...diagram,
      updatedAt: new Date().toISOString(),
      nodes: [...diagram.nodes, ...newNodes],
      edges: [...diagram.edges, ...newEdges],
    },
  };
}

export function addEdgeToDiagram(
  diagram: DiagramDocument,
  params: {
    id?: string;
    source: string;
    target: string;
    sourceSide?: PortSide;
    targetSide?: PortSide;
    label?: string;
    dashed?: boolean;
    crossFlow?: boolean;
  }
): { diagram: DiagramDocument; edge: FlowEdge | null } {
  if (params.source === params.target) {
    return { diagram, edge: null };
  }
  const hasSource = diagram.nodes.some((n) => n.id === params.source);
  const hasTarget = diagram.nodes.some((n) => n.id === params.target);
  if (!hasSource || !hasTarget) {
    return { diagram, edge: null };
  }

  const exists = diagram.edges.some(
    (e) => e.source === params.source && e.target === params.target
  );
  if (exists) {
    return { diagram, edge: null };
  }

  const edge: FlowEdge = {
    id: params.id ?? createUniqueId('edge'),
    source: params.source,
    target: params.target,
    sourceSide: params.sourceSide,
    targetSide: params.targetSide,
    label: params.label,
    dashed: params.dashed,
    crossFlow: params.crossFlow,
  };

  return {
    edge,
    diagram: {
      ...diagram,
      updatedAt: new Date().toISOString(),
      edges: [...diagram.edges, edge],
    },
  };
}

export function updateEdgeInDiagram(
  diagram: DiagramDocument,
  edgeId: string,
  patch: Partial<Omit<FlowEdge, 'id'>>
): DiagramDocument {
  let changed = false;
  const edges = diagram.edges.map((e) => {
    if (e.id !== edgeId) return e;
    changed = true;
    return { ...e, ...patch };
  });
  if (!changed) return diagram;
  return {
    ...diagram,
    updatedAt: new Date().toISOString(),
    edges,
  };
}

export function deleteEdgeFromDiagram(
  diagram: DiagramDocument,
  edgeId: string
): DiagramDocument {
  return {
    ...diagram,
    updatedAt: new Date().toISOString(),
    edges: diagram.edges.filter((e) => e.id !== edgeId),
  };
}

export function reverseEdgeInDiagram(
  diagram: DiagramDocument,
  edgeId: string
): DiagramDocument {
  return {
    ...diagram,
    updatedAt: new Date().toISOString(),
    edges: diagram.edges.map((e) =>
      e.id === edgeId
        ? {
            ...e,
            source: e.target,
            target: e.source,
            sourceSide: e.targetSide,
            targetSide: e.sourceSide,
          }
        : e
    ),
  };
}

export function addSectionToDiagram(
  diagram: DiagramDocument,
  params: {
    id?: string;
    title: string;
    subtitle?: string;
    x: number;
    y: number;
    width?: number;
    height?: number;
  }
): { diagram: DiagramDocument; section: FlowSection } {
  const section: FlowSection = {
    id: params.id ?? createUniqueId('sec'),
    title: params.title,
    subtitle: params.subtitle,
    x: Math.round(params.x),
    y: Math.round(params.y),
    width: params.width ?? 640,
    height: params.height ?? 420,
  };
  return {
    section,
    diagram: {
      ...diagram,
      updatedAt: new Date().toISOString(),
      sections: [...diagram.sections, section],
    },
  };
}

export function updateSectionInDiagram(
  diagram: DiagramDocument,
  sectionId: string,
  patch: Partial<Omit<FlowSection, 'id'>>
): DiagramDocument {
  return {
    ...diagram,
    updatedAt: new Date().toISOString(),
    sections: diagram.sections.map((s) => (s.id === sectionId ? { ...s, ...patch } : s)),
  };
}

export function moveSectionWithNodes(
  diagram: DiagramDocument,
  sectionId: string,
  deltaX: number,
  deltaY: number
): DiagramDocument {
  return {
    ...diagram,
    updatedAt: new Date().toISOString(),
    sections: diagram.sections.map((s) =>
      s.id === sectionId ? { ...s, x: s.x + deltaX, y: s.y + deltaY } : s
    ),
    nodes: diagram.nodes.map((n) =>
      n.sectionId === sectionId ? { ...n, x: n.x + deltaX, y: n.y + deltaY } : n
    ),
  };
}

export function deleteSectionFromDiagram(
  diagram: DiagramDocument,
  sectionId: string,
  deleteChildren = false
): DiagramDocument {
  const sections = diagram.sections.filter((s) => s.id !== sectionId);
  if (deleteChildren) {
    const childIds = diagram.nodes
      .filter((n) => n.sectionId === sectionId)
      .map((n) => n.id);
    return deleteNodesFromDiagram({ ...diagram, sections }, childIds);
  }
  return {
    ...diagram,
    updatedAt: new Date().toISOString(),
    sections,
    nodes: diagram.nodes.map((n) =>
      n.sectionId === sectionId ? { ...n, sectionId: undefined } : n
    ),
  };
}

export function fitSectionBounds(
  diagram: DiagramDocument,
  sectionId: string,
  paddingX = 36,
  paddingTop = 64,
  paddingBottom = 36
): DiagramDocument {
  const members = diagram.nodes.filter((n) => n.sectionId === sectionId);
  if (members.length === 0) return diagram;
  const bounds = computeBoundsFromItems(members);
  if (!bounds) return diagram;
  return updateSectionInDiagram(diagram, sectionId, {
    x: bounds.minX - paddingX,
    y: bounds.minY - paddingTop,
    width: bounds.width + paddingX * 2,
    height: bounds.height + paddingTop + paddingBottom,
  });
}

export function searchDiagramNodes(diagram: DiagramDocument, query: string): FlowNode[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return [];
  const sectionTitles = new Map(diagram.sections.map((s) => [s.id, s.title.toLowerCase()]));
  return diagram.nodes.filter((n) => {
    if (n.title.toLowerCase().includes(trimmed)) return true;
    if (n.subtitle && n.subtitle.toLowerCase().includes(trimmed)) return true;
    if (n.notes && n.notes.toLowerCase().includes(trimmed)) return true;
    if (n.sectionId && (sectionTitles.get(n.sectionId) ?? '').includes(trimmed)) return true;
    return false;
  });
}

export function nodesOverlap(a: FlowNode, b: FlowNode, minGap = 0): boolean {
  return (
    a.x < b.x + b.width + minGap &&
    a.x + a.width + minGap > b.x &&
    a.y < b.y + b.height + minGap &&
    a.y + a.height + minGap > b.y
  );
}

export function validateDiagramDocument(raw: unknown): DiagramDocument | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.name !== 'string' || !Array.isArray(obj.nodes) || !Array.isArray(obj.edges)) {
    return null;
  }

  const nodes: FlowNode[] = [];
  const nodeIds = new Set<string>();
  for (const item of obj.nodes) {
    if (!item || typeof item !== 'object') continue;
    const n = item as Record<string, unknown>;
    if (typeof n.id !== 'string' || typeof n.title !== 'string') continue;
    if (typeof n.x !== 'number' || typeof n.y !== 'number') continue;
    const kind: NodeKind =
      n.kind === 'entry' ||
      n.kind === 'screen' ||
      n.kind === 'decision' ||
      n.kind === 'action' ||
      n.kind === 'note'
        ? n.kind
        : 'screen';
    const dims = getDefaultNodeDimensions(kind);
    nodes.push({
      id: n.id,
      title: n.title,
      subtitle: typeof n.subtitle === 'string' ? n.subtitle : undefined,
      notes: typeof n.notes === 'string' ? n.notes : undefined,
      kind,
      sectionId: typeof n.sectionId === 'string' ? n.sectionId : undefined,
      x: n.x,
      y: n.y,
      width: typeof n.width === 'number' && n.width > 40 ? n.width : dims.width,
      height: typeof n.height === 'number' && n.height > 24 ? n.height : dims.height,
    });
    nodeIds.add(n.id);
  }

  const edges: FlowEdge[] = [];
  for (const item of obj.edges) {
    if (!item || typeof item !== 'object') continue;
    const e = item as Record<string, unknown>;
    if (typeof e.id !== 'string' || typeof e.source !== 'string' || typeof e.target !== 'string') {
      continue;
    }
    if (!nodeIds.has(e.source) || !nodeIds.has(e.target)) continue;
    edges.push({
      id: e.id,
      source: e.source,
      target: e.target,
      sourceSide: isPortSide(e.sourceSide) ? e.sourceSide : undefined,
      targetSide: isPortSide(e.targetSide) ? e.targetSide : undefined,
      label: typeof e.label === 'string' ? e.label : undefined,
      dashed: typeof e.dashed === 'boolean' ? e.dashed : undefined,
      crossFlow: typeof e.crossFlow === 'boolean' ? e.crossFlow : undefined,
    });
  }

  const sections: FlowSection[] = [];
  if (Array.isArray(obj.sections)) {
    for (const item of obj.sections) {
      if (!item || typeof item !== 'object') continue;
      const s = item as Record<string, unknown>;
      if (
        typeof s.id !== 'string' ||
        typeof s.title !== 'string' ||
        typeof s.x !== 'number' ||
        typeof s.y !== 'number' ||
        typeof s.width !== 'number' ||
        typeof s.height !== 'number'
      ) {
        continue;
      }
      sections.push({
        id: s.id,
        title: s.title,
        subtitle: typeof s.subtitle === 'string' ? s.subtitle : undefined,
        x: s.x,
        y: s.y,
        width: s.width,
        height: s.height,
      });
    }
  }

  const now = new Date().toISOString();
  return {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id : createUniqueId('diag'),
    name: obj.name.trim() || 'Untitled Diagram',
    description: typeof obj.description === 'string' ? obj.description : undefined,
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : now,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : now,
    nodes,
    edges,
    sections,
  };
}

function isPortSide(val: unknown): val is PortSide {
  return val === 'top' || val === 'right' || val === 'bottom' || val === 'left';
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function exportDiagramToSvg(
  diagram: DiagramDocument,
  options: { showCrossFlowLinks: boolean; showEdgeLabels: boolean; showSections: boolean }
): string {
  const bounds = computeBoundsFromItems(diagram.nodes, options.showSections ? diagram.sections : []);
  if (!bounds) {
    return '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="100%" height="100%" fill="#FFFFFF"/></svg>';
  }

  const pad = 64;
  const viewX = bounds.minX - pad;
  const viewY = bounds.minY - pad;
  const width = Math.ceil(bounds.width + pad * 2);
  const height = Math.ceil(bounds.height + pad * 2);

  const nodeMap = new Map(diagram.nodes.map((n) => [n.id, n]));
  const parts: string[] = [];

  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${viewX} ${viewY} ${width} ${height}" style="font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif; background: #FFFFFF;">`
  );
  parts.push(`<defs>
    <marker id="arrow-solid" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
      <path d="M 1 1.2 L 7 4 L 1 6.8 z" fill="#3E3E3E" />
    </marker>
    <marker id="arrow-cross" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
      <path d="M 1 1.2 L 7 4 L 1 6.8 z" fill="#A3A3A3" />
    </marker>
  </defs>`);
  parts.push(`<rect x="${viewX}" y="${viewY}" width="${width}" height="${height}" fill="#FFFFFF" />`);

  if (options.showSections) {
    for (const s of diagram.sections) {
      parts.push(
        `<g>
          <rect x="${s.x}" y="${s.y}" width="${s.width}" height="${s.height}" rx="10" fill="#FAFAFA" stroke="#D4D4D4" stroke-width="1" />
          <text x="${s.x + 18}" y="${s.y + 28}" fill="#3E3E3E" font-size="13" font-weight="600">${escapeXml(s.title)}</text>
          ${
            s.subtitle
              ? `<text x="${s.x + 18}" y="${s.y + 44}" fill="#757575" font-size="11">${escapeXml(s.subtitle)}</text>`
              : ''
          }
        </g>`
      );
    }
  }

  for (const e of diagram.edges) {
    if (e.crossFlow && !options.showCrossFlowLinks) continue;
    const src = nodeMap.get(e.source);
    const tgt = nodeMap.get(e.target);
    if (!src || !tgt) continue;
    const geom = computeEdgeGeometry(src, tgt, e);
    const stroke = e.crossFlow ? '#A3A3A3' : '#3E3E3E';
    const dash = e.dashed || e.crossFlow ? ' stroke-dasharray="5 4"' : '';
    const marker = e.crossFlow ? 'url(#arrow-cross)' : 'url(#arrow-solid)';
    parts.push(
      `<path d="${geom.path}" fill="none" stroke="${stroke}" stroke-width="${
        e.crossFlow ? 1.1 : 1.3
      }"${dash} marker-end="${marker}" />`
    );
    if (options.showEdgeLabels && e.label) {
      const labelW = Math.max(32, e.label.length * 6.8 + 14);
      parts.push(
        `<rect x="${geom.labelX - labelW / 2}" y="${geom.labelY - 10}" width="${labelW}" height="20" rx="4" fill="#FFFFFF" stroke="#D4D4D4" stroke-width="1" />`
      );
      parts.push(
        `<text x="${geom.labelX}" y="${geom.labelY + 4}" text-anchor="middle" fill="#3E3E3E" font-size="10.5" font-weight="500">${escapeXml(
          e.label
        )}</text>`
      );
    }
  }

  for (const n of diagram.nodes) {
    const fill =
      n.kind === 'entry'
        ? '#3E3E3E'
        : n.kind === 'decision'
          ? '#F4F4F4'
          : n.kind === 'action'
            ? '#FAFAFA'
            : '#FFFFFF';
    const textFill = n.kind === 'entry' ? '#FFFFFF' : '#3E3E3E';
    const stroke = n.kind === 'action' ? '#757575' : '#3E3E3E';
    const dash = n.kind === 'decision' ? ' stroke-dasharray="4 3"' : n.kind === 'note' ? ' stroke-dasharray="2 2"' : '';
    const radius = n.kind === 'entry' ? 8 : 6;
    parts.push(
      `<g>
        <rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" rx="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="${
          n.kind === 'entry' || n.kind === 'screen' ? 1.4 : 1.2
        }"${dash} />
        <text x="${n.x + n.width / 2}" y="${n.y + n.height / 2 + 4}" text-anchor="middle" fill="${textFill}" font-size="12" font-weight="500">${escapeXml(
          n.title
        )}</text>
      </g>`
    );
  }

  parts.push('</svg>');
  return parts.join('\n');
}
