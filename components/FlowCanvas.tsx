'use client';

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Diamond, Plus } from 'lucide-react';
import type {
  BoundingBox,
  DiagramDocument,
  FlowEdge,
  FlowNode,
  InteractionMode,
  PortSide,
  SelectionState,
  UserPreferences,
  ViewportState,
} from '@/lib/types';
import {
  computeDraftConnectionPath,
  computeEdgeGeometry,
  type ComputedEdgeGeometry,
  getPortPoint,
  screenToCanvas,
  snapValue,
  zoomAroundPoint,
} from '@/lib/graph-ops';

interface FlowCanvasProps {
  diagram: DiagramDocument;
  viewport: ViewportState;
  preferences: UserPreferences;
  mode: InteractionMode;
  selection: SelectionState;
  editingNodeId: string | null;
  onViewportChange: (next: ViewportState) => void;
  onSelectionChange: (next: SelectionState) => void;
  onStartEditingNode: (nodeId: string | null) => void;
  onCommitNodeTitle: (nodeId: string, title: string) => void;
  onMoveNodes: (positions: Record<string, { x: number; y: number }>, commitHistory: boolean) => void;
  onMoveSection: (sectionId: string, deltaX: number, deltaY: number, commitHistory: boolean) => void;
  onCreateEdge: (
    sourceId: string,
    targetId: string,
    sourceSide?: PortSide,
    targetSide?: PortSide
  ) => void;
  onQuickAddChild: (parentId: string) => void;
  onCreateNodeAt: (canvasX: number, canvasY: number) => void;
  onContainerSizeChange: (size: { width: number; height: number }) => void;
}

interface DragNodesState {
  type: 'nodes';
  startClientX: number;
  startClientY: number;
  initialPositions: Record<string, { x: number; y: number }>;
  moved: boolean;
}

interface DragSectionState {
  type: 'section';
  sectionId: string;
  lastCanvasX: number;
  lastCanvasY: number;
  moved: boolean;
}

interface PanDragState {
  type: 'pan';
  startClientX: number;
  startClientY: number;
  initialX: number;
  initialY: number;
}

interface MarqueeDragState {
  type: 'marquee';
  startCanvasX: number;
  startCanvasY: number;
  currentCanvasX: number;
  currentCanvasY: number;
}

interface ConnectDragState {
  type: 'connect';
  sourceId: string;
  sourceSide: PortSide;
  startPoint: { x: number; y: number };
  currentPoint: { x: number; y: number };
  hoverTargetId: string | null;
  hoverTargetSide: PortSide | null;
}

type PointerAction =
  | DragNodesState
  | DragSectionState
  | PanDragState
  | MarqueeDragState
  | ConnectDragState
  | null;

interface EdgeWithGeometry {
  edge: FlowEdge;
  geometry: ComputedEdgeGeometry;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

interface CullRect {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

const PORTS: PortSide[] = ['top', 'right', 'bottom', 'left'];

function rectsIntersect(
  aMinX: number,
  aMinY: number,
  aMaxX: number,
  aMaxY: number,
  b: CullRect
): boolean {
  return aMaxX >= b.minX && aMinX <= b.maxX && aMaxY >= b.minY && aMinY <= b.maxY;
}

function computeScreenCanvasBox(
  vp: ViewportState,
  size: { width: number; height: number }
): CullRect {
  const minX = -vp.x / vp.zoom;
  const minY = -vp.y / vp.zoom;
  const maxX = minX + size.width / vp.zoom;
  const maxY = minY + size.height / vp.zoom;
  return { minX, minY, maxX, maxY };
}

function expandCullBox(screenBox: CullRect, zoom: number): CullRect {
  const pad = Math.min(2600, Math.max(700, Math.round(900 / Math.max(0.25, zoom))));
  return {
    minX: screenBox.minX - pad,
    minY: screenBox.minY - pad,
    maxX: screenBox.maxX + pad,
    maxY: screenBox.maxY + pad,
  };
}

function computeGridCssValues(
  vp: ViewportState,
  gridStyle: UserPreferences['gridStyle'],
  gridSize: number
): {
  backgroundColor: string;
  backgroundImage: string;
  backgroundSize: string;
  backgroundPosition: string;
} {
  if (gridStyle === 'none') {
    return {
      backgroundColor: '#FFFFFF',
      backgroundImage: 'none',
      backgroundSize: 'auto',
      backgroundPosition: '0px 0px',
    };
  }
  const step = Math.max(10, gridSize * vp.zoom);
  const offsetX = Math.round(((vp.x % step) + step) % step);
  const offsetY = Math.round(((vp.y % step) + step) % step);

  if (gridStyle === 'dots') {
    return {
      backgroundColor: '#FFFFFF',
      backgroundImage: 'radial-gradient(circle, #D6D6D6 1px, transparent 1px)',
      backgroundSize: `${step.toFixed(2)}px ${step.toFixed(2)}px`,
      backgroundPosition: `${offsetX}px ${offsetY}px`,
    };
  }

  return {
    backgroundColor: '#FFFFFF',
    backgroundImage:
      'linear-gradient(to right, #EFEFEF 1px, transparent 1px), linear-gradient(to bottom, #EFEFEF 1px, transparent 1px)',
    backgroundSize: `${step.toFixed(2)}px ${step.toFixed(2)}px`,
    backgroundPosition: `${offsetX}px ${offsetY}px`,
  };
}

interface FlowWorldProps {
  diagram: DiagramDocument;
  visibleEdges: EdgeWithGeometry[];
  cullRect: CullRect;
  isOverviewZoom: boolean;
  showSections: boolean;
  showEdgeLabels: boolean;
  mode: InteractionMode;
  spacePressed: boolean;
  selection: SelectionState;
  selectedNodeSet: Set<string>;
  editingNodeId: string | null;
  inlineDraftTitle: string;
  hoveredNodeId: string | null;
  hoveredEdgeId: string | null;
  draftConnect: ConnectDragState | null;
  marqueeRect: BoundingBox | null;
  inlineInputRef: React.RefObject<HTMLInputElement | null>;
  onSelectionChange: (next: SelectionState) => void;
  onStartEditingNode: (nodeId: string | null) => void;
  onCommitNodeTitle: (nodeId: string, title: string) => void;
  onInlineDraftTitleChange: (val: string) => void;
  onQuickAddChild: (parentId: string) => void;
  onNodePointerDown: (e: React.PointerEvent, node: FlowNode) => void;
  onPortPointerDown: (e: React.PointerEvent, node: FlowNode, side: PortSide) => void;
  onSectionHeaderPointerDown: (e: React.PointerEvent, sectionId: string) => void;
  onHoverNode: (nodeId: string | null) => void;
  onHoverEdge: (edgeId: string | null) => void;
}

const FlowWorld = React.memo(function FlowWorld({
  diagram,
  visibleEdges,
  cullRect,
  isOverviewZoom,
  showSections,
  showEdgeLabels,
  mode,
  spacePressed,
  selection,
  selectedNodeSet,
  editingNodeId,
  inlineDraftTitle,
  hoveredNodeId,
  hoveredEdgeId,
  draftConnect,
  marqueeRect,
  inlineInputRef,
  onSelectionChange,
  onStartEditingNode,
  onCommitNodeTitle,
  onInlineDraftTitleChange,
  onQuickAddChild,
  onNodePointerDown,
  onPortPointerDown,
  onSectionHeaderPointerDown,
  onHoverNode,
  onHoverEdge,
}: FlowWorldProps) {
  const culledSections = useMemo(() => {
    if (!showSections) return [];
    return diagram.sections.filter(
      (s) =>
        selection.sectionId === s.id ||
        rectsIntersect(s.x, s.y, s.x + s.width, s.y + s.height, cullRect)
    );
  }, [cullRect, diagram.sections, selection.sectionId, showSections]);

  const culledNodes = useMemo(() => {
    return diagram.nodes.filter((n) => {
      if (
        selectedNodeSet.has(n.id) ||
        editingNodeId === n.id ||
        draftConnect?.sourceId === n.id ||
        draftConnect?.hoverTargetId === n.id
      ) {
        return true;
      }
      return rectsIntersect(n.x, n.y, n.x + n.width, n.y + n.height, cullRect);
    });
  }, [
    cullRect,
    diagram.nodes,
    draftConnect?.hoverTargetId,
    draftConnect?.sourceId,
    editingNodeId,
    selectedNodeSet,
  ]);

  const culledEdges = useMemo(() => {
    return visibleEdges.filter(({ edge, minX, minY, maxX, maxY }) => {
      if (
        selection.edgeId === edge.id ||
        selectedNodeSet.has(edge.source) ||
        selectedNodeSet.has(edge.target)
      ) {
        return true;
      }
      return rectsIntersect(minX, minY, maxX, maxY, cullRect);
    });
  }, [cullRect, selectedNodeSet, selection.edgeId, visibleEdges]);

  const singleSelectedNodeId =
    selection.nodeIds.length === 1 && !editingNodeId ? selection.nodeIds[0] : null;

  return (
    <>
      {/* Spatial Section Containers */}
      {culledSections.map((section) => {
        const isSelected = selection.sectionId === section.id;
        return (
          <div
            key={section.id}
            data-section-id={section.id}
            style={{
              left: section.x,
              top: section.y,
              width: section.width,
              height: section.height,
            }}
            className={`absolute rounded-[10px] pointer-events-none ${
              isSelected
                ? 'bg-[#F8F8F8] border-[1.5px] border-[#3E3E3E]'
                : 'bg-[#FAFAFA]/85 border border-[#E2E2E2]'
            }`}
          >
            <button
              type="button"
              onPointerDown={(e) => onSectionHeaderPointerDown(e, section.id)}
              aria-label={`Select section ${section.title}`}
              className="pointer-events-auto w-full text-left px-4 pt-3 pb-2 flex flex-col gap-0.5 rounded-t-[10px] hover:bg-[#F2F2F2]/80 cursor-move focus:outline-none focus-visible:ring-1 focus-visible:ring-[#3E3E3E]"
            >
              <span className="text-[13px] font-semibold tracking-[-0.01em] text-[#3E3E3E] leading-tight">
                {section.title}
              </span>
              {section.subtitle && !isOverviewZoom && (
                <span className="text-[11px] text-[#757575] leading-snug truncate">
                  {section.subtitle}
                </span>
              )}
            </button>
          </div>
        );
      })}

      {/* SVG Edge Layer */}
      <svg
        className="absolute top-0 left-0 overflow-visible pointer-events-none"
        width="1"
        height="1"
        aria-hidden="true"
      >
        <defs>
          <marker
            id="arrow-primary"
            markerWidth="8"
            markerHeight="8"
            refX="7"
            refY="4"
            orient="auto"
          >
            <path d="M 1 1.4 L 7 4 L 1 6.6 z" fill="#3E3E3E" />
          </marker>
          <marker
            id="arrow-selected"
            markerWidth="9"
            markerHeight="9"
            refX="7.5"
            refY="4.5"
            orient="auto"
          >
            <path d="M 1 1.5 L 7.5 4.5 L 1 7.5 z" fill="#1F1F1F" />
          </marker>
          <marker
            id="arrow-cross"
            markerWidth="7"
            markerHeight="7"
            refX="6"
            refY="3.5"
            orient="auto"
          >
            <path d="M 1 1.2 L 6 3.5 L 1 5.8 z" fill="#CFCFCF" />
          </marker>
        </defs>

        {culledEdges.map(({ edge, geometry }) => {
          const isSelected = selection.edgeId === edge.id;
          const isHovered = hoveredEdgeId === edge.id;
          const isRelatedToSelectedNode =
            selectedNodeSet.has(edge.source) || selectedNodeSet.has(edge.target);
          const isCross = Boolean(edge.crossFlow);
          const isEmphasized = isSelected || isHovered || isRelatedToSelectedNode;
          const strokeColor = isSelected
            ? '#1F1F1F'
            : isHovered || isRelatedToSelectedNode
              ? '#3E3E3E'
              : isCross
                ? '#D8D8D8'
                : '#5A5A5A';
          const strokeWidth = isSelected
            ? 2.2
            : isHovered || isRelatedToSelectedNode
              ? 1.65
              : isCross
                ? 1.0
                : 1.3;
          const dashArray = edge.dashed || isCross ? '5 4' : undefined;
          const markerEnd = isSelected
            ? 'url(#arrow-selected)'
            : isCross && !isEmphasized
              ? 'url(#arrow-cross)'
              : 'url(#arrow-primary)';

          return (
            <g key={edge.id}>
              {!isOverviewZoom && (
                <path
                  d={geometry.path}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={14}
                  className="pointer-events-auto cursor-pointer"
                  onPointerEnter={() => onHoverEdge(edge.id)}
                  onPointerLeave={() => onHoverEdge(null)}
                  onPointerDown={(e) => {
                    if (mode === 'pan' || spacePressed) return;
                    e.stopPropagation();
                    onSelectionChange({ nodeIds: [], edgeId: edge.id, sectionId: null });
                  }}
                />
              )}
              <path
                d={geometry.path}
                fill="none"
                stroke={strokeColor}
                strokeWidth={strokeWidth}
                strokeDasharray={dashArray}
                markerEnd={isOverviewZoom && !isEmphasized ? undefined : markerEnd}
                className="pointer-events-none"
              />
            </g>
          );
        })}

        {/* Draft rubber-band edge while dragging from a port */}
        {draftConnect && (
          <path
            d={computeDraftConnectionPath(
              draftConnect.startPoint,
              draftConnect.sourceSide,
              draftConnect.currentPoint
            )}
            fill="none"
            stroke="#3E3E3E"
            strokeWidth={1.6}
            strokeDasharray="4 3"
            markerEnd="url(#arrow-primary)"
          />
        )}
      </svg>

      {/* Edge Labels Layer (HTML for crisp Inter text & easy clicking; hidden at tiny overview zoom) */}
      {showEdgeLabels &&
        !isOverviewZoom &&
        culledEdges.map(({ edge, geometry }) => {
          if (!edge.label) return null;
          const isSelected = selection.edgeId === edge.id;
          const isHovered = hoveredEdgeId === edge.id;
          const isRelatedToSelectedNode =
            selectedNodeSet.has(edge.source) || selectedNodeSet.has(edge.target);
          const isCross = Boolean(edge.crossFlow);

          // Show cross-flow link labels contextually when focused/hovered so unrelated sections stay clean
          if (isCross && !isSelected && !isHovered && !isRelatedToSelectedNode) {
            return null;
          }

          return (
            <button
              key={`lbl-${edge.id}`}
              type="button"
              aria-label={`Select link ${edge.label}`}
              onPointerEnter={() => onHoverEdge(edge.id)}
              onPointerLeave={() => onHoverEdge(null)}
              onPointerDown={(e) => {
                if (mode === 'pan' || spacePressed) return;
                e.stopPropagation();
                onSelectionChange({ nodeIds: [], edgeId: edge.id, sectionId: null });
              }}
              style={{
                left: geometry.labelX,
                top: geometry.labelY,
                transform: 'translate(-50%, -50%)',
              }}
              className={`absolute px-1.5 py-0.5 text-[10.5px] font-medium leading-none rounded-[4px] whitespace-nowrap cursor-pointer ${
                isSelected
                  ? 'z-20 bg-[#3E3E3E] text-[#FFFFFF] border border-[#3E3E3E]'
                  : isCross
                    ? 'z-20 bg-[#FFFFFF] text-[#3E3E3E] border border-[#3E3E3E] shadow-[0_1px_4px_rgba(62,62,62,0.1)]'
                    : 'z-10 bg-[#FFFFFF] text-[#3E3E3E] border border-[#D4D4D4] hover:border-[#3E3E3E]'
              }`}
            >
              {edge.label}
            </button>
          );
        })}

      {/* Nodes Layer */}
      {culledNodes.map((node) => {
        const isSelected = selectedNodeSet.has(node.id);
        const isEditing = editingNodeId === node.id;
        const isHovered = hoveredNodeId === node.id;
        const isConnectHover = draftConnect?.hoverTargetId === node.id;
        const isSingleSelected = singleSelectedNodeId === node.id;
        const showPorts =
          !isEditing &&
          !isOverviewZoom &&
          mode === 'select' &&
          (isSelected || isHovered || isConnectHover || Boolean(draftConnect));

        let surfaceClass = 'bg-[#FFFFFF] text-[#3E3E3E] border-[1.5px] border-[#3E3E3E] rounded-[6px]';
        if (node.kind === 'entry') {
          surfaceClass = 'bg-[#3E3E3E] text-[#FFFFFF] border-[1.5px] border-[#3E3E3E] rounded-[8px]';
        } else if (node.kind === 'decision') {
          surfaceClass =
            'bg-[#F4F4F4] text-[#3E3E3E] border-[1.5px] border-dashed border-[#3E3E3E] rounded-[6px]';
        } else if (node.kind === 'action') {
          surfaceClass = 'bg-[#FAFAFA] text-[#3E3E3E] border border-[#7A7A7A] rounded-[6px]';
        } else if (node.kind === 'note') {
          surfaceClass =
            'bg-[#FFFFFF] text-[#5A5A5A] border border-dotted border-[#9E9E9E] rounded-[4px]';
        }

        return (
          <div
            key={node.id}
            data-node-id={node.id}
            style={{
              left: node.x,
              top: node.y,
              width: node.width,
              height: node.height,
            }}
            onPointerEnter={() => {
              if (!isOverviewZoom) onHoverNode(node.id);
            }}
            onPointerLeave={() => {
              if (hoveredNodeId === node.id) onHoverNode(null);
            }}
            onPointerDown={(e) => onNodePointerDown(e, node)}
            onDoubleClick={(e) => {
              e.stopPropagation();
              onSelectionChange({ nodeIds: [node.id], edgeId: null, sectionId: null });
              onStartEditingNode(node.id);
            }}
            className={`group absolute flex items-center justify-center px-3 ${surfaceClass} ${
              isSelected
                ? 'ring-2 ring-[#3E3E3E] ring-offset-2 ring-offset-[#FFFFFF]'
                : isConnectHover
                  ? 'ring-2 ring-[#757575] ring-offset-1 ring-offset-[#FFFFFF]'
                  : ''
            } ${mode === 'select' && !spacePressed ? 'cursor-pointer' : ''}`}
          >
            {isEditing ? (
              <input
                ref={inlineInputRef}
                type="text"
                aria-label="Edit node title"
                value={inlineDraftTitle}
                onChange={(e) => onInlineDraftTitleChange(e.target.value)}
                onPointerDown={(e) => e.stopPropagation()}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Enter') {
                    onCommitNodeTitle(node.id, inlineDraftTitle);
                    onStartEditingNode(null);
                  } else if (e.key === 'Escape') {
                    onStartEditingNode(null);
                  }
                }}
                onBlur={() => {
                  onCommitNodeTitle(node.id, inlineDraftTitle);
                  onStartEditingNode(null);
                }}
                className={`w-full text-center text-[12.5px] font-medium bg-transparent outline-none border-b ${
                  node.kind === 'entry'
                    ? 'text-[#FFFFFF] border-[#FFFFFF]/60'
                    : 'text-[#3E3E3E] border-[#3E3E3E]'
                }`}
              />
            ) : (
              <button
                type="button"
                aria-label={`${node.title} (${node.kind} node)`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!selectedNodeSet.has(node.id)) {
                    onSelectionChange({ nodeIds: [node.id], edgeId: null, sectionId: null });
                  }
                }}
                className="w-full h-full flex items-center justify-center gap-1.5 text-center focus:outline-none"
              >
                {node.kind === 'decision' && (
                  <Diamond className="w-3 h-3 shrink-0 text-[#3E3E3E]" strokeWidth={1.75} />
                )}
                <span
                  className={`text-[12.5px] leading-tight line-clamp-2 ${
                    node.kind === 'entry'
                      ? 'font-semibold tracking-[-0.01em]'
                      : node.kind === 'action'
                        ? 'font-normal'
                        : 'font-medium'
                  }`}
                >
                  {node.title}
                </span>
              </button>
            )}

            {/* Subtle indicator dot if node has architectural notes */}
            {node.notes && !isEditing && !isOverviewZoom && (
              <span
                title="Has specification notes"
                className={`absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full pointer-events-none ${
                  node.kind === 'entry' ? 'bg-[#FFFFFF]/70' : 'bg-[#A3A3A3]'
                }`}
              />
            )}

            {/* Lazy-mounted 4 Connection Handles (only rendered on hover/selection/drag) */}
            {showPorts &&
              PORTS.map((side) => {
                const posClass =
                  side === 'top'
                    ? '-top-[5px] left-1/2 -translate-x-1/2'
                    : side === 'bottom'
                      ? '-bottom-[5px] left-1/2 -translate-x-1/2'
                      : side === 'left'
                        ? '-left-[5px] top-1/2 -translate-y-1/2'
                        : '-right-[5px] top-1/2 -translate-y-1/2';

                return (
                  <span
                    key={side}
                    role="button"
                    tabIndex={-1}
                    aria-label={`Connect from ${side} of ${node.title}`}
                    onPointerDown={(e) => onPortPointerDown(e, node, side)}
                    className={`absolute ${posClass} w-[10px] h-[10px] rounded-full bg-[#FFFFFF] border-[1.5px] border-[#3E3E3E] cursor-crosshair`}
                  />
                );
              })}

            {/* Quick-add connected child node action when single node is selected */}
            {isSingleSelected && mode === 'select' && (
              <button
                type="button"
                aria-label={`Add connected node below ${node.title}`}
                title="Add connected node"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onQuickAddChild(node.id);
                }}
                className="absolute -bottom-8 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-[#FFFFFF] border border-[#3E3E3E] text-[#3E3E3E] flex items-center justify-center hover:bg-[#3E3E3E] hover:text-[#FFFFFF] shadow-[0_1px_4px_rgba(62,62,62,0.12)]"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={2} />
              </button>
            )}
          </div>
        );
      })}

      {/* Marquee selection box */}
      {marqueeRect && (
        <div
          style={{
            left: marqueeRect.minX,
            top: marqueeRect.minY,
            width: marqueeRect.width,
            height: marqueeRect.height,
          }}
          className="absolute border border-dashed border-[#3E3E3E] bg-[#3E3E3E]/[0.04] pointer-events-none"
        />
      )}
    </>
  );
});

export function FlowCanvas({
  diagram,
  viewport,
  preferences,
  mode,
  selection,
  editingNodeId,
  onViewportChange,
  onSelectionChange,
  onStartEditingNode,
  onCommitNodeTitle,
  onMoveNodes,
  onMoveSection,
  onCreateEdge,
  onQuickAddChild,
  onCreateNodeAt,
  onContainerSizeChange,
}: FlowCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const actionRef = useRef<PointerAction>(null);
  const inlineInputRef = useRef<HTMLInputElement | null>(null);

  const [spacePressed, setSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [marqueeRect, setMarqueeRect] = useState<BoundingBox | null>(null);
  const [draftConnect, setDraftConnect] = useState<ConnectDragState | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);
  const [inlineDraftTitle, setInlineDraftTitle] = useState('');
  const [containerSize, setContainerSize] = useState({ width: 1440, height: 852 });

  const liveViewportRef = useRef<ViewportState>(viewport);
  const cameraRafRef = useRef<number | null>(null);
  const wheelSyncTimerRef = useRef<number | null>(null);
  const wheelSettleTimerRef = useRef<number | null>(null);
  const nodeDragRafRef = useRef<number | null>(null);
  const pendingNodePositionsRef = useRef<Record<string, { x: number; y: number }> | null>(null);

  const diagramRef = useRef(diagram);
  const preferencesRef = useRef(preferences);

  // Buffered cull window so small pans/zooms trigger ZERO React re-renders
  const [cullRect, setCullRect] = useState<CullRect>(() =>
    expandCullBox(computeScreenCanvasBox(viewport, { width: 1440, height: 852 }), viewport.zoom)
  );
  const cullRectRef = useRef(cullRect);

  useLayoutEffect(() => {
    diagramRef.current = diagram;
    preferencesRef.current = preferences;
    cullRectRef.current = cullRect;
  }, [cullRect, diagram, preferences]);

  const maybeExpandCullRect = useCallback(
    (vp: ViewportState, size: { width: number; height: number }) => {
      const screenBox = computeScreenCanvasBox(vp, size);
      const cur = cullRectRef.current;
      const margin = 220;
      const needsUpdate =
        screenBox.minX - margin < cur.minX ||
        screenBox.minY - margin < cur.minY ||
        screenBox.maxX + margin > cur.maxX ||
        screenBox.maxY + margin > cur.maxY ||
        (cur.maxX - cur.minX) > (screenBox.maxX - screenBox.minX) * 4.5;

      if (needsUpdate) {
        const next = expandCullBox(screenBox, vp.zoom);
        cullRectRef.current = next;
        setCullRect(next);
      }
    },
    []
  );

  // Apply camera transform & grid directly to DOM without waiting for React reconciliation
  const applyCameraToDom = useCallback(
    (vp: ViewportState) => {
      const worldEl = worldRef.current;
      const containerEl = containerRef.current;
      if (worldEl) {
        // 2D translate rounded to integer pixels + scale WITHOUT will-change-transform -> razor-sharp text
        worldEl.style.transform = `translate(${Math.round(vp.x)}px, ${Math.round(vp.y)}px) scale(${vp.zoom})`;
      }
      if (containerEl) {
        const gridCss = computeGridCssValues(
          vp,
          preferencesRef.current.gridStyle,
          preferencesRef.current.gridSize
        );
        containerEl.style.backgroundColor = gridCss.backgroundColor;
        containerEl.style.backgroundImage = gridCss.backgroundImage;
        containerEl.style.backgroundSize = gridCss.backgroundSize;
        containerEl.style.backgroundPosition = gridCss.backgroundPosition;
        containerEl.dataset.zoom = String(Math.round(vp.zoom * 100));
      }
    },
    []
  );

  const scheduleCameraRaf = useCallback(() => {
    if (cameraRafRef.current !== null) return;
    cameraRafRef.current = window.requestAnimationFrame(() => {
      cameraRafRef.current = null;
      applyCameraToDom(liveViewportRef.current);
      maybeExpandCullRect(liveViewportRef.current, containerSize);
    });
  }, [applyCameraToDom, containerSize, maybeExpandCullRect]);

  // Sync external viewport changes (Fit All, Navigator jump, Zoom buttons, Minimap)
  useLayoutEffect(() => {
    liveViewportRef.current = viewport;
    applyCameraToDom(viewport);
    maybeExpandCullRect(viewport, containerSize);
  }, [viewport, preferences.gridStyle, preferences.gridSize, containerSize, applyCameraToDom, maybeExpandCullRect]);

  useEffect(() => {
    return () => {
      if (cameraRafRef.current !== null) window.cancelAnimationFrame(cameraRafRef.current);
      if (nodeDragRafRef.current !== null) window.cancelAnimationFrame(nodeDragRafRef.current);
      if (wheelSyncTimerRef.current !== null) window.clearTimeout(wheelSyncTimerRef.current);
      if (wheelSettleTimerRef.current !== null) window.clearTimeout(wheelSettleTimerRef.current);
    };
  }, []);

  const nodeMap = useMemo(() => {
    const map = new Map<string, FlowNode>();
    for (const n of diagram.nodes) map.set(n.id, n);
    return map;
  }, [diagram.nodes]);

  const selectedNodeSet = useMemo(() => new Set(selection.nodeIds), [selection.nodeIds]);

  // Measure container for fit-to-view, culling & minimap
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const notify = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const nextSize = { width: rect.width, height: rect.height };
        setContainerSize(nextSize);
        onContainerSizeChange(nextSize);
      }
    };
    notify();
    const observer = new ResizeObserver(notify);
    observer.observe(el);
    return () => observer.disconnect();
  }, [onContainerSizeChange]);

  // Spacebar temporary pan mode
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.code === 'Space' &&
        !e.repeat &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        setSpacePressed(true);
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePressed(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Focus inline edit input when editing starts
  useEffect(() => {
    if (editingNodeId) {
      const node = diagramRef.current.nodes.find((n) => n.id === editingNodeId);
      setInlineDraftTitle(node?.title ?? '');
      requestAnimationFrame(() => {
        inlineInputRef.current?.focus();
        inlineInputRef.current?.select();
      });
    }
  }, [editingNodeId]);

  // Native non-passive wheel listener with direct RAF transform & throttled React sync
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const localX = e.clientX - rect.left;
      const localY = e.clientY - rect.top;
      const current = liveViewportRef.current;

      let next: ViewportState;
      if (e.ctrlKey || e.metaKey || (Math.abs(e.deltaY) >= 40 && e.deltaX === 0)) {
        const zoomFactor = Math.exp(-e.deltaY * 0.0016);
        next = zoomAroundPoint(current, current.zoom * zoomFactor, localX, localY);
      } else {
        next = {
          ...current,
          x: current.x - e.deltaX,
          y: current.y - e.deltaY,
        };
      }

      liveViewportRef.current = next;
      scheduleCameraRaf();

      // Throttle React state sync during active scrolling (~100ms) for Dock zoom % & Minimap
      if (wheelSyncTimerRef.current === null) {
        wheelSyncTimerRef.current = window.setTimeout(() => {
          wheelSyncTimerRef.current = null;
          onViewportChange(liveViewportRef.current);
        }, 100);
      }

      // Snap cleanly to rounded pixel/zoom values once scrolling settles so text is razor-sharp
      if (wheelSettleTimerRef.current !== null) {
        window.clearTimeout(wheelSettleTimerRef.current);
      }
      wheelSettleTimerRef.current = window.setTimeout(() => {
        wheelSettleTimerRef.current = null;
        if (wheelSyncTimerRef.current !== null) {
          window.clearTimeout(wheelSyncTimerRef.current);
          wheelSyncTimerRef.current = null;
        }
        const settled: ViewportState = {
          zoom: Math.round(liveViewportRef.current.zoom * 100) / 100,
          x: Math.round(liveViewportRef.current.x),
          y: Math.round(liveViewportRef.current.y),
        };
        liveViewportRef.current = settled;
        applyCameraToDom(settled);
        onViewportChange(settled);
      }, 110);
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [applyCameraToDom, onViewportChange, scheduleCameraRaf]);

  const getLocalCoords = useCallback((clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return { x: clientX, y: clientY };
    return { x: clientX - rect.left, y: clientY - rect.top };
  }, []);

  // Global pointer move / up handlers
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const action = actionRef.current;
      if (!action) return;

      const vp = liveViewportRef.current;
      const prefs = preferencesRef.current;

      if (action.type === 'pan') {
        const dx = e.clientX - action.startClientX;
        const dy = e.clientY - action.startClientY;
        liveViewportRef.current = {
          ...vp,
          x: action.initialX + dx,
          y: action.initialY + dy,
        };
        scheduleCameraRaf();
        return;
      }

      if (action.type === 'nodes') {
        const dx = (e.clientX - action.startClientX) / vp.zoom;
        const dy = (e.clientY - action.startClientY) / vp.zoom;
        if (!action.moved && Math.hypot(dx, dy) < 2) return;
        action.moved = true;

        const nextPositions: Record<string, { x: number; y: number }> = {};
        for (const [id, init] of Object.entries(action.initialPositions)) {
          nextPositions[id] = {
            x: snapValue(init.x + dx, prefs.gridSize, prefs.snapToGrid),
            y: snapValue(init.y + dy, prefs.gridSize, prefs.snapToGrid),
          };
        }
        pendingNodePositionsRef.current = nextPositions;
        if (nodeDragRafRef.current === null) {
          nodeDragRafRef.current = window.requestAnimationFrame(() => {
            nodeDragRafRef.current = null;
            if (pendingNodePositionsRef.current) {
              onMoveNodes(pendingNodePositionsRef.current, false);
            }
          });
        }
        return;
      }

      if (action.type === 'section') {
        const local = getLocalCoords(e.clientX, e.clientY);
        const canvasPt = screenToCanvas(local.x, local.y, vp);
        const rawDx = canvasPt.x - action.lastCanvasX;
        const rawDy = canvasPt.y - action.lastCanvasY;
        const stepDx = prefs.snapToGrid
          ? Math.round(rawDx / prefs.gridSize) * prefs.gridSize
          : Math.round(rawDx);
        const stepDy = prefs.snapToGrid
          ? Math.round(rawDy / prefs.gridSize) * prefs.gridSize
          : Math.round(rawDy);
        if (stepDx === 0 && stepDy === 0) return;
        action.moved = true;
        action.lastCanvasX += stepDx;
        action.lastCanvasY += stepDy;
        onMoveSection(action.sectionId, stepDx, stepDy, false);
        return;
      }

      if (action.type === 'marquee') {
        const local = getLocalCoords(e.clientX, e.clientY);
        const canvasPt = screenToCanvas(local.x, local.y, vp);
        action.currentCanvasX = canvasPt.x;
        action.currentCanvasY = canvasPt.y;
        const minX = Math.min(action.startCanvasX, canvasPt.x);
        const minY = Math.min(action.startCanvasY, canvasPt.y);
        const width = Math.abs(canvasPt.x - action.startCanvasX);
        const height = Math.abs(canvasPt.y - action.startCanvasY);
        setMarqueeRect({
          minX,
          minY,
          maxX: minX + width,
          maxY: minY + height,
          width,
          height,
        });
        return;
      }

      if (action.type === 'connect') {
        const local = getLocalCoords(e.clientX, e.clientY);
        const canvasPt = screenToCanvas(local.x, local.y, vp);

        let hoverTargetId: string | null = null;
        let hoverTargetSide: PortSide | null = null;

        for (const n of diagramRef.current.nodes) {
          if (n.id === action.sourceId) continue;
          const pad = 10;
          if (
            canvasPt.x >= n.x - pad &&
            canvasPt.x <= n.x + n.width + pad &&
            canvasPt.y >= n.y - pad &&
            canvasPt.y <= n.y + n.height + pad
          ) {
            hoverTargetId = n.id;
            let bestDist = Infinity;
            for (const side of PORTS) {
              const p = getPortPoint(n, side);
              const d = Math.hypot(canvasPt.x - p.x, canvasPt.y - p.y);
              if (d < bestDist) {
                bestDist = d;
                hoverTargetSide = side;
              }
            }
            break;
          }
        }

        const updated: ConnectDragState = {
          ...action,
          currentPoint: canvasPt,
          hoverTargetId,
          hoverTargetSide,
        };
        actionRef.current = updated;
        setDraftConnect(updated);
      }
    };

    const handlePointerUp = () => {
      const action = actionRef.current;
      if (!action) return;
      actionRef.current = null;

      if (action.type === 'pan') {
        setIsPanning(false);
        const settled: ViewportState = {
          ...liveViewportRef.current,
          x: Math.round(liveViewportRef.current.x),
          y: Math.round(liveViewportRef.current.y),
        };
        liveViewportRef.current = settled;
        applyCameraToDom(settled);
        onViewportChange(settled);
        return;
      }

      if (action.type === 'nodes') {
        if (nodeDragRafRef.current !== null) {
          window.cancelAnimationFrame(nodeDragRafRef.current);
          nodeDragRafRef.current = null;
        }
        if (action.moved) {
          const finalPos = pendingNodePositionsRef.current;
          pendingNodePositionsRef.current = null;
          if (finalPos) {
            onMoveNodes(finalPos, true);
          } else {
            const currentPos: Record<string, { x: number; y: number }> = {};
            for (const id of Object.keys(action.initialPositions)) {
              const node = diagramRef.current.nodes.find((n) => n.id === id);
              if (node) currentPos[id] = { x: node.x, y: node.y };
            }
            onMoveNodes(currentPos, true);
          }
        }
        return;
      }

      if (action.type === 'section') {
        if (action.moved) {
          onMoveSection(action.sectionId, 0, 0, true);
        }
        return;
      }

      if (action.type === 'marquee') {
        const minX = Math.min(action.startCanvasX, action.currentCanvasX);
        const minY = Math.min(action.startCanvasY, action.currentCanvasY);
        const maxX = Math.max(action.startCanvasX, action.currentCanvasX);
        const maxY = Math.max(action.startCanvasY, action.currentCanvasY);
        setMarqueeRect(null);

        if (maxX - minX > 6 || maxY - minY > 6) {
          const hitIds = diagramRef.current.nodes
            .filter(
              (n) =>
                n.x < maxX && n.x + n.width > minX && n.y < maxY && n.y + n.height > minY
            )
            .map((n) => n.id);
          onSelectionChange({ nodeIds: hitIds, edgeId: null, sectionId: null });
        }
        return;
      }

      if (action.type === 'connect') {
        setDraftConnect(null);
        if (action.hoverTargetId) {
          onCreateEdge(
            action.sourceId,
            action.hoverTargetId,
            action.sourceSide,
            action.hoverTargetSide ?? undefined
          );
        }
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [
    applyCameraToDom,
    getLocalCoords,
    onCreateEdge,
    onMoveNodes,
    onMoveSection,
    onSelectionChange,
    onViewportChange,
    scheduleCameraRaf,
  ]);

  const handleCanvasPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (editingNodeId) {
        onCommitNodeTitle(editingNodeId, inlineDraftTitle);
        onStartEditingNode(null);
      }

      const vp = liveViewportRef.current;

      // Middle click, Pan mode, or Space+drag initiates pan
      if (e.button === 1 || mode === 'pan' || spacePressed) {
        e.preventDefault();
        setIsPanning(true);
        actionRef.current = {
          type: 'pan',
          startClientX: e.clientX,
          startClientY: e.clientY,
          initialX: vp.x,
          initialY: vp.y,
        };
        return;
      }

      if (e.button !== 0) return;

      onSelectionChange({ nodeIds: [], edgeId: null, sectionId: null });
      const local = getLocalCoords(e.clientX, e.clientY);
      const canvasPt = screenToCanvas(local.x, local.y, vp);
      actionRef.current = {
        type: 'marquee',
        startCanvasX: canvasPt.x,
        startCanvasY: canvasPt.y,
        currentCanvasX: canvasPt.x,
        currentCanvasY: canvasPt.y,
      };
    },
    [
      editingNodeId,
      getLocalCoords,
      inlineDraftTitle,
      mode,
      onCommitNodeTitle,
      onSelectionChange,
      onStartEditingNode,
      spacePressed,
    ]
  );

  const handleCanvasDoubleClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (e.target !== e.currentTarget) return;
      const local = getLocalCoords(e.clientX, e.clientY);
      const canvasPt = screenToCanvas(local.x, local.y, liveViewportRef.current);
      onCreateNodeAt(
        snapValue(canvasPt.x - 94, preferences.gridSize, preferences.snapToGrid),
        snapValue(canvasPt.y - 24, preferences.gridSize, preferences.snapToGrid)
      );
    },
    [getLocalCoords, onCreateNodeAt, preferences.gridSize, preferences.snapToGrid]
  );

  const handleNodePointerDown = useCallback(
    (e: React.PointerEvent, node: FlowNode) => {
      if (e.button !== 0) return;
      if (mode === 'pan' || spacePressed) return;
      e.stopPropagation();

      if (editingNodeId === node.id) return;
      if (editingNodeId && editingNodeId !== node.id) {
        onCommitNodeTitle(editingNodeId, inlineDraftTitle);
        onStartEditingNode(null);
      }

      let nextIds: string[];
      if (e.shiftKey) {
        if (selectedNodeSet.has(node.id)) {
          nextIds = selection.nodeIds.filter((id) => id !== node.id);
        } else {
          nextIds = [...selection.nodeIds, node.id];
        }
      } else if (selectedNodeSet.has(node.id)) {
        nextIds = selection.nodeIds;
      } else {
        nextIds = [node.id];
      }

      onSelectionChange({ nodeIds: nextIds, edgeId: null, sectionId: null });

      const initialPositions: Record<string, { x: number; y: number }> = {};
      for (const id of nextIds) {
        const target = nodeMap.get(id);
        if (target) initialPositions[id] = { x: target.x, y: target.y };
      }

      actionRef.current = {
        type: 'nodes',
        startClientX: e.clientX,
        startClientY: e.clientY,
        initialPositions,
        moved: false,
      };
    },
    [
      editingNodeId,
      inlineDraftTitle,
      mode,
      nodeMap,
      onCommitNodeTitle,
      onSelectionChange,
      onStartEditingNode,
      selectedNodeSet,
      selection.nodeIds,
      spacePressed,
    ]
  );

  const handlePortPointerDown = useCallback(
    (e: React.PointerEvent, node: FlowNode, side: PortSide) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      const startPoint = getPortPoint(node, side);
      const connectState: ConnectDragState = {
        type: 'connect',
        sourceId: node.id,
        sourceSide: side,
        startPoint,
        currentPoint: startPoint,
        hoverTargetId: null,
        hoverTargetSide: null,
      };
      actionRef.current = connectState;
      setDraftConnect(connectState);
    },
    []
  );

  const handleSectionHeaderPointerDown = useCallback(
    (e: React.PointerEvent, sectionId: string) => {
      if (e.button !== 0 || mode === 'pan' || spacePressed) return;
      e.stopPropagation();
      onSelectionChange({ nodeIds: [], edgeId: null, sectionId });
      const local = getLocalCoords(e.clientX, e.clientY);
      const canvasPt = screenToCanvas(local.x, local.y, liveViewportRef.current);
      actionRef.current = {
        type: 'section',
        sectionId,
        lastCanvasX: canvasPt.x,
        lastCanvasY: canvasPt.y,
        moved: false,
      };
    },
    [getLocalCoords, mode, onSelectionChange, spacePressed]
  );

  const visibleEdges = useMemo<EdgeWithGeometry[]>(() => {
    return diagram.edges
      .filter((e) => !(e.crossFlow && !preferences.showCrossFlowLinks))
      .map((edge) => {
        const source = nodeMap.get(edge.source);
        const target = nodeMap.get(edge.target);
        if (!source || !target) return null;
        const geometry = computeEdgeGeometry(source, target, edge);
        const minX = Math.min(geometry.start.x, geometry.end.x, geometry.labelX) - 40;
        const minY = Math.min(geometry.start.y, geometry.end.y, geometry.labelY) - 40;
        const maxX = Math.max(geometry.start.x, geometry.end.x, geometry.labelX) + 40;
        const maxY = Math.max(geometry.start.y, geometry.end.y, geometry.labelY) + 40;
        return { edge, geometry, minX, minY, maxX, maxY };
      })
      .filter(Boolean) as EdgeWithGeometry[];
  }, [diagram.edges, nodeMap, preferences.showCrossFlowLinks]);

  const initialGridCss = useMemo(
    () => computeGridCssValues(viewport, preferences.gridStyle, preferences.gridSize),
    // Only used for SSR / initial attribute; live pan/zoom mutates style directly
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [preferences.gridStyle, preferences.gridSize]
  );

  const cursorClass = isPanning
    ? 'cursor-grabbing'
    : mode === 'pan' || spacePressed
      ? 'cursor-grab'
      : 'cursor-default';

  const isOverviewZoom = viewport.zoom < 0.35;

  return (
    <div
      ref={containerRef}
      data-testid="flowchart-canvas"
      data-zoom={Math.round(viewport.zoom * 100)}
      data-node-count={diagram.nodes.length}
      data-edge-count={diagram.edges.length}
      onPointerDown={handleCanvasPointerDown}
      onDoubleClick={handleCanvasDoubleClick}
      style={initialGridCss}
      className={`relative w-full h-full overflow-hidden select-none ${cursorClass}`}
    >
      {/* Transformed infinite world (2D translate+scale without will-change-transform -> crisp Inter text) */}
      <div
        ref={worldRef}
        style={{
          transform: `translate(${Math.round(viewport.x)}px, ${Math.round(viewport.y)}px) scale(${viewport.zoom})`,
          transformOrigin: '0 0',
        }}
        className="absolute top-0 left-0"
      >
        <FlowWorld
          diagram={diagram}
          visibleEdges={visibleEdges}
          cullRect={cullRect}
          isOverviewZoom={isOverviewZoom}
          showSections={preferences.showSections}
          showEdgeLabels={preferences.showEdgeLabels}
          mode={mode}
          spacePressed={spacePressed}
          selection={selection}
          selectedNodeSet={selectedNodeSet}
          editingNodeId={editingNodeId}
          inlineDraftTitle={inlineDraftTitle}
          hoveredNodeId={hoveredNodeId}
          hoveredEdgeId={hoveredEdgeId}
          draftConnect={draftConnect}
          marqueeRect={marqueeRect}
          inlineInputRef={inlineInputRef}
          onSelectionChange={onSelectionChange}
          onStartEditingNode={onStartEditingNode}
          onCommitNodeTitle={onCommitNodeTitle}
          onInlineDraftTitleChange={setInlineDraftTitle}
          onQuickAddChild={onQuickAddChild}
          onNodePointerDown={handleNodePointerDown}
          onPortPointerDown={handlePortPointerDown}
          onSectionHeaderPointerDown={handleSectionHeaderPointerDown}
          onHoverNode={setHoveredNodeId}
          onHoverEdge={setHoveredEdgeId}
        />
      </div>

      {/* Empty canvas calm state */}
      {diagram.nodes.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="pointer-events-auto text-center max-w-xs px-6 py-5 bg-[#FFFFFF]/95 border border-[#E0E0E0] rounded-[8px]">
            <p className="text-sm font-medium text-[#3E3E3E]">Empty canvas</p>
            <p className="mt-1 text-xs text-[#757575] leading-relaxed">
              Double-click anywhere on the canvas or use the toolbar below to add your first node.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
