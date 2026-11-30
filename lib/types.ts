export type NodeKind = 'entry' | 'screen' | 'decision' | 'action' | 'note';

export type PortSide = 'top' | 'right' | 'bottom' | 'left';

export interface FlowNode {
  id: string;
  title: string;
  subtitle?: string;
  notes?: string;
  kind: NodeKind;
  sectionId?: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FlowEdge {
  id: string;
  source: string;
  target: string;
  sourceSide?: PortSide;
  targetSide?: PortSide;
  label?: string;
  dashed?: boolean;
  crossFlow?: boolean;
}

export interface FlowSection {
  id: string;
  title: string;
  subtitle?: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ViewportState {
  x: number;
  y: number;
  zoom: number;
}

export interface DiagramDocument {
  id: string;
  name: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
  sections: FlowSection[];
  viewport?: ViewportState;
}

export type GridStyle = 'dots' | 'lines' | 'none';
export type InteractionMode = 'select' | 'pan';

export interface UserPreferences {
  gridStyle: GridStyle;
  snapToGrid: boolean;
  gridSize: number;
  showCrossFlowLinks: boolean;
  showEdgeLabels: boolean;
  showMinimap: boolean;
  showSections: boolean;
  navigatorOpen: boolean;
}

export interface PersistedWorkspace {
  version: number;
  activeDiagramId: string;
  diagrams: DiagramDocument[];
  preferences: UserPreferences;
}

export interface SelectionState {
  nodeIds: string[];
  edgeId: string | null;
  sectionId: string | null;
}

export interface BoundingBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}
