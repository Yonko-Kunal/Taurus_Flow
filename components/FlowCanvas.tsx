'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Diamond, Plus } from 'lucide-react';
import type {
  DiagramDocument,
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

const PORTS: PortSide[] = ['top', 'right', 'bottom', 'left'];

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
  const actionRef = useRef<PointerAction>(null);
  const [spacePressed, setSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [marqueeRect, setMarqueeRect] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const [draftConnect, setDraftConnect] = useState<ConnectDragState | null>(null);
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);
  const [inlineDraftTitle, setInlineDraftTitle] = useState('');
  const inlineInputRef = useRef<HTMLInputElement | null>(null);

  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;

  const diagramRef = useRef(diagram);
  diagramRef.current = diagram;

  const preferencesRef = useRef(preferences);
  preferencesRef.current = preferences;

  const nodeMap = useMemo(() => {
    const map = new Map<string, FlowNode>();
    for (const n of diagram.nodes) map.set(n.id, n);
    return map;
  }, [diagram.nodes]);

  const selectedNodeSet = useMemo(() => new Set(selection.nodeIds), [selection.nodeIds]);

  // Measure container for fit-to-view & minimap
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const notify = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        onContainerSizeChange({ width: rect.width, height: rect.height });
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

  // Native non-passive wheel listener for smooth pan & cursor-centered zoom
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const localX = e.clientX - rect.left;
      const localY = e.clientY - rect.top;
      const current = viewportRef.current;

      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) >= 40 && e.deltaX === 0) {
        // Mouse wheel zooms smoothly toward cursor (trackpad pinch also sets ctrlKey)
        const zoomFactor = Math.exp(-e.deltaY * 0.0016);
        const next = zoomAroundPoint(current, current.zoom * zoomFactor, localX, localY);
        onViewportChange(next);
      } else {
        // Fine 2-finger trackpad scroll pans the infinite canvas
        onViewportChange({
          ...current,
          x: current.x - e.deltaX,
          y: current.y - e.deltaY,
        });
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [onViewportChange]);

  const getLocalCoords = useCallback((clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return { x: clientX, y: clientY };
    return { x: clientX - rect.left, y: clientY - rect.top };
  }, []);

  // Global pointer move / up handlers for dragging nodes, sections, panning, marquee, and edges
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const action = actionRef.current;
      if (!action) return;

      const vp = viewportRef.current;
      const prefs = preferencesRef.current;

      if (action.type === 'pan') {
        const dx = e.clientX - action.startClientX;
        const dy = e.clientY - action.startClientY;
        onViewportChange({
          ...vp,
          x: action.initialX + dx,
          y: action.initialY + dy,
        });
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
        onMoveNodes(nextPositions, false);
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
        const x = Math.min(action.startCanvasX, canvasPt.x);
        const y = Math.min(action.startCanvasY, canvasPt.y);
        const width = Math.abs(canvasPt.x - action.startCanvasX);
        const height = Math.abs(canvasPt.y - action.startCanvasY);
        setMarqueeRect({ x, y, width, height });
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
            // Pick closest port side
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
        return;
      }

      if (action.type === 'nodes') {
        if (action.moved) {
          const currentPos: Record<string, { x: number; y: number }> = {};
          for (const id of Object.keys(action.initialPositions)) {
            const node = diagramRef.current.nodes.find((n) => n.id === id);
            if (node) currentPos[id] = { x: node.x, y: node.y };
          }
          onMoveNodes(currentPos, true);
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
  }, [getLocalCoords, onCreateEdge, onMoveNodes, onMoveSection, onSelectionChange, onViewportChange]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (editingNodeId) {
      onCommitNodeTitle(editingNodeId, inlineDraftTitle);
      onStartEditingNode(null);
    }

    // Middle click, Pan mode, or Space+drag initiates pan
    if (e.button === 1 || mode === 'pan' || spacePressed) {
      e.preventDefault();
      setIsPanning(true);
      actionRef.current = {
        type: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        initialX: viewport.x,
        initialY: viewport.y,
      };
      return;
    }

    if (e.button !== 0) return;

    // Clear selection and begin marquee selection
    onSelectionChange({ nodeIds: [], edgeId: null, sectionId: null });
    const local = getLocalCoords(e.clientX, e.clientY);
    const canvasPt = screenToCanvas(local.x, local.y, viewport);
    actionRef.current = {
      type: 'marquee',
      startCanvasX: canvasPt.x,
      startCanvasY: canvasPt.y,
      currentCanvasX: canvasPt.x,
      currentCanvasY: canvasPt.y,
    };
  };

  const handleCanvasDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    // Only create node when double-clicking empty canvas background
    if (e.target !== e.currentTarget) return;
    const local = getLocalCoords(e.clientX, e.clientY);
    const canvasPt = screenToCanvas(local.x, local.y, viewport);
    onCreateNodeAt(
      snapValue(canvasPt.x - 94, preferences.gridSize, preferences.snapToGrid),
      snapValue(canvasPt.y - 24, preferences.gridSize, preferences.snapToGrid)
    );
  };

  const handleNodePointerDown = (e: React.PointerEvent, node: FlowNode) => {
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
  };

  const handlePortPointerDown = (e: React.PointerEvent, node: FlowNode, side: PortSide) => {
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
  };

  const handleSectionHeaderPointerDown = (e: React.PointerEvent, sectionId: string) => {
    if (e.button !== 0 || mode === 'pan' || spacePressed) return;
    e.stopPropagation();
    onSelectionChange({ nodeIds: [], edgeId: null, sectionId });
    const local = getLocalCoords(e.clientX, e.clientY);
    const canvasPt = screenToCanvas(local.x, local.y, viewport);
    actionRef.current = {
      type: 'section',
      sectionId,
      lastCanvasX: canvasPt.x,
      lastCanvasY: canvasPt.y,
      moved: false,
    };
  };

  // Compute infinite monochrome grid CSS background
  const gridBackgroundStyle = useMemo<React.CSSProperties>(() => {
    if (preferences.gridStyle === 'none') {
      return { backgroundColor: '#FFFFFF' };
    }
    const step = Math.max(10, preferences.gridSize * viewport.zoom);
    const offsetX = ((viewport.x % step) + step) % step;
    const offsetY = ((viewport.y % step) + step) % step;

    if (preferences.gridStyle === 'dots') {
      return {
        backgroundColor: '#FFFFFF',
        backgroundImage: 'radial-gradient(circle, #D6D6D6 1px, transparent 1px)',
        backgroundSize: `${step}px ${step}px`,
        backgroundPosition: `${offsetX}px ${offsetY}px`,
      };
    }

    return {
      backgroundColor: '#FFFFFF',
      backgroundImage:
        'linear-gradient(to right, #EFEFEF 1px, transparent 1px), linear-gradient(to bottom, #EFEFEF 1px, transparent 1px)',
      backgroundSize: `${step}px ${step}px`,
      backgroundPosition: `${offsetX}px ${offsetY}px`,
    };
  }, [preferences.gridStyle, preferences.gridSize, viewport.x, viewport.y, viewport.zoom]);

  const visibleEdges = useMemo(() => {
    return diagram.edges
      .filter((e) => !(e.crossFlow && !preferences.showCrossFlowLinks))
      .map((edge) => {
        const source = nodeMap.get(edge.source);
        const target = nodeMap.get(edge.target);
        if (!source || !target) return null;
        const geometry = computeEdgeGeometry(source, target, edge);
        return { edge, geometry };
      })
      .filter(Boolean) as Array<{
      edge: DiagramDocument['edges'][number];
      geometry: ReturnType<typeof computeEdgeGeometry>;
    }>;
  }, [diagram.edges, nodeMap, preferences.showCrossFlowLinks]);

  const cursorClass = isPanning
    ? 'cursor-grabbing'
    : mode === 'pan' || spacePressed
      ? 'cursor-grab'
      : 'cursor-default';

  const singleSelectedNodeId =
    selection.nodeIds.length === 1 && !editingNodeId ? selection.nodeIds[0] : null;

  return (
    <div
      ref={containerRef}
      data-testid="flowchart-canvas"
      data-zoom={Math.round(viewport.zoom * 100)}
      data-node-count={diagram.nodes.length}
      data-edge-count={diagram.edges.length}
      onPointerDown={handleCanvasPointerDown}
      onDoubleClick={handleCanvasDoubleClick}
      style={gridBackgroundStyle}
      className={`relative w-full h-full overflow-hidden select-none ${cursorClass}`}
    >
      {/* Transformed infinite world */}
      <div
        style={{
          transform: `translate3d(${viewport.x}px, ${viewport.y}px, 0) scale(${viewport.zoom})`,
          transformOrigin: '0 0',
        }}
        className="absolute top-0 left-0 will-change-transform"
      >
        {/* Spatial Section Containers */}
        {preferences.showSections &&
          diagram.sections.map((section) => {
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
                className={`absolute rounded-[10px] transition-colors duration-150 pointer-events-none ${
                  isSelected
                    ? 'bg-[#F8F8F8] border-[1.5px] border-[#3E3E3E]'
                    : 'bg-[#FAFAFA]/80 border border-[#E2E2E2]'
                }`}
              >
                <button
                  type="button"
                  onPointerDown={(e) => handleSectionHeaderPointerDown(e, section.id)}
                  aria-label={`Select section ${section.title}`}
                  className="pointer-events-auto w-full text-left px-4 pt-3 pb-2 flex flex-col gap-0.5 rounded-t-[10px] hover:bg-[#F2F2F2]/80 transition-colors cursor-move focus:outline-none focus-visible:ring-1 focus-visible:ring-[#3E3E3E]"
                >
                  <span className="text-[13px] font-semibold tracking-[-0.01em] text-[#3E3E3E] leading-tight">
                    {section.title}
                  </span>
                  {section.subtitle && (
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

          {visibleEdges.map(({ edge, geometry }) => {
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
                {/* Wide clickable hit area */}
                <path
                  d={geometry.path}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={14}
                  className="pointer-events-auto cursor-pointer"
                  onPointerEnter={() => setHoveredEdgeId(edge.id)}
                  onPointerLeave={() =>
                    setHoveredEdgeId((prev) => (prev === edge.id ? null : prev))
                  }
                  onPointerDown={(e) => {
                    if (mode === 'pan' || spacePressed) return;
                    e.stopPropagation();
                    onSelectionChange({ nodeIds: [], edgeId: edge.id, sectionId: null });
                  }}
                />
                <path
                  d={geometry.path}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={strokeWidth}
                  strokeDasharray={dashArray}
                  markerEnd={markerEnd}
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

        {/* Edge Labels Layer (HTML for crisp Inter text & easy clicking) */}
        {preferences.showEdgeLabels &&
          visibleEdges.map(({ edge, geometry }) => {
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
                onPointerEnter={() => setHoveredEdgeId(edge.id)}
                onPointerLeave={() =>
                  setHoveredEdgeId((prev) => (prev === edge.id ? null : prev))
                }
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
                className={`absolute px-1.5 py-0.5 text-[10.5px] font-medium leading-none rounded-[4px] whitespace-nowrap transition-colors cursor-pointer ${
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
        {diagram.nodes.map((node) => {
          const isSelected = selectedNodeSet.has(node.id);
          const isEditing = editingNodeId === node.id;
          const isConnectHover = draftConnect?.hoverTargetId === node.id;
          const isSingleSelected = singleSelectedNodeId === node.id;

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
              onPointerDown={(e) => handleNodePointerDown(e, node)}
              onDoubleClick={(e) => {
                e.stopPropagation();
                onSelectionChange({ nodeIds: [node.id], edgeId: null, sectionId: null });
                onStartEditingNode(node.id);
              }}
              className={`group absolute flex items-center justify-center px-3 transition-shadow duration-150 ${surfaceClass} ${
                isSelected
                  ? 'ring-2 ring-[#3E3E3E] ring-offset-2 ring-offset-[#FFFFFF]'
                  : isConnectHover
                    ? 'ring-2 ring-[#757575] ring-offset-1 ring-offset-[#FFFFFF]'
                    : 'hover:shadow-[0_2px_8px_rgba(62,62,62,0.09)]'
              } ${mode === 'select' && !spacePressed ? 'cursor-pointer' : ''}`}
            >
              {isEditing ? (
                <input
                  ref={inlineInputRef}
                  type="text"
                  aria-label="Edit node title"
                  value={inlineDraftTitle}
                  onChange={(e) => setInlineDraftTitle(e.target.value)}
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
                    // Selection already handled on pointerDown; keep native button for keyboard & a11y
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
              {node.notes && !isEditing && (
                <span
                  title="Has specification notes"
                  className={`absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full pointer-events-none ${
                    node.kind === 'entry' ? 'bg-[#FFFFFF]/70' : 'bg-[#A3A3A3]'
                  }`}
                />
              )}

              {/* 4 Draggable Connection Handles */}
              {!isEditing &&
                mode === 'select' &&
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
                      onPointerDown={(e) => handlePortPointerDown(e, node, side)}
                      className={`absolute ${posClass} w-[10px] h-[10px] rounded-full bg-[#FFFFFF] border-[1.5px] border-[#3E3E3E] transition-opacity duration-150 cursor-crosshair ${
                        isSelected || isConnectHover
                          ? 'opacity-100'
                          : 'opacity-0 group-hover:opacity-100'
                      }`}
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
                  className="absolute -bottom-8 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-[#FFFFFF] border border-[#3E3E3E] text-[#3E3E3E] flex items-center justify-center hover:bg-[#3E3E3E] hover:text-[#FFFFFF] transition-colors shadow-[0_1px_4px_rgba(62,62,62,0.12)]"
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
              left: marqueeRect.x,
              top: marqueeRect.y,
              width: marqueeRect.width,
              height: marqueeRect.height,
            }}
            className="absolute border border-dashed border-[#3E3E3E] bg-[#3E3E3E]/[0.04] pointer-events-none"
          />
        )}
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
