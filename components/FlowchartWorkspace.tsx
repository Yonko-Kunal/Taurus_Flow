'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  DiagramDocument,
  FlowEdge,
  FlowNode,
  FlowSection,
  InteractionMode,
  NodeKind,
  PersistedWorkspace,
  PortSide,
  SelectionState,
  UserPreferences,
  ViewportState,
} from '@/lib/types';
import {
  addEdgeToDiagram,
  addNodeToDiagram,
  addSectionToDiagram,
  computeBoundsFromItems,
  computeFitViewport,
  createUniqueId,
  deleteEdgeFromDiagram,
  deleteNodesFromDiagram,
  deleteSectionFromDiagram,
  duplicateNodesInDiagram,
  exportDiagramToSvg,
  fitSectionBounds,
  moveNodesInDiagram,
  moveSectionWithNodes,
  reverseEdgeInDiagram,
  screenToCanvas,
  snapValue,
  updateEdgeInDiagram,
  updateNodeInDiagram,
  updateSectionInDiagram,
  validateDiagramDocument,
  zoomAroundPoint,
} from '@/lib/graph-ops';
import { buildTaurusMasterDiagram } from '@/lib/taurus-seed';
import {
  createBlankDiagram,
  createDefaultWorkspace,
  loadWorkspaceFromStorage,
  saveWorkspaceToStorage,
} from '@/lib/storage';
import { FlowCanvas } from './FlowCanvas';
import { NavigatorDrawer } from './NavigatorDrawer';
import { InspectorDrawer } from './InspectorDrawer';
import { BottomDock, TopBar } from './FloatingToolbar';
import { Minimap } from './Minimap';

const MAX_HISTORY = 40;
const NAVIGATOR_WIDTH = 280;
const INSPECTOR_WIDTH = 292;

interface HistoryWorkspaceState {
  workspace: PersistedWorkspace;
  past: DiagramDocument[];
  future: DiagramDocument[];
}

function getActiveDiagramFromWorkspace(ws: PersistedWorkspace): DiagramDocument {
  return ws.diagrams.find((d) => d.id === ws.activeDiagramId) ?? ws.diagrams[0];
}

function computeInitialSectionViewport(
  diagram: DiagramDocument,
  width: number,
  height: number
): ViewportState {
  if (diagram.viewport) return diagram.viewport;
  // On first load of the unified Taurus diagram, focus clearly on Section 1 so labels are immediately legible
  const firstSec = diagram.sections[0];
  if (firstSec) {
    return computeFitViewport(
      {
        minX: firstSec.x,
        minY: firstSec.y,
        maxX: firstSec.x + firstSec.width,
        maxY: firstSec.y + firstSec.height,
        width: firstSec.width,
        height: firstSec.height,
      },
      width,
      height,
      88,
      0.95
    );
  }
  const bounds = computeBoundsFromItems(diagram.nodes, diagram.sections);
  if (bounds) {
    return computeFitViewport(bounds, width, height, 80, 1);
  }
  return { x: width / 2, y: height / 2, zoom: 1 };
}

export function FlowchartWorkspace() {
  // Atomic state combining workspace + undo/redo stacks (100% pure & React 19 StrictMode safe)
  const [historyState, setHistoryState] = useState<HistoryWorkspaceState>(() => ({
    workspace: createDefaultWorkspace(),
    past: [],
    future: [],
  }));
  const [hydrated, setHydrated] = useState(false);
  const [mode, setMode] = useState<InteractionMode>('select');
  const [selection, setSelection] = useState<SelectionState>({
    nodeIds: [],
    edgeId: null,
    sectionId: null,
  });
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [containerSize, setContainerSize] = useState({ width: 1440, height: 852 });
  const [viewport, setViewport] = useState<ViewportState>({ x: 40, y: 24, zoom: 0.85 });
  const [notice, setNotice] = useState<string | null>(null);

  const dragSnapshotRef = useRef<DiagramDocument | null>(null);
  const latestViewportRef = useRef<ViewportState>(viewport);
  useEffect(() => {
    latestViewportRef.current = viewport;
  }, [viewport]);

  const { workspace, past, future } = historyState;

  const activeDiagram = useMemo(
    () => getActiveDiagramFromWorkspace(workspace),
    [workspace]
  );

  const selectedSectionId = useMemo(() => {
    if (selection.sectionId) return selection.sectionId;
    if (selection.nodeIds.length > 0) {
      const firstNode = activeDiagram.nodes.find((n) => n.id === selection.nodeIds[0]);
      if (firstNode?.sectionId) return firstNode.sectionId;
    }
    if (selection.edgeId) {
      const edge = activeDiagram.edges.find((e) => e.id === selection.edgeId);
      if (edge) {
        const srcNode = activeDiagram.nodes.find((n) => n.id === edge.source);
        if (srcNode?.sectionId) return srcNode.sectionId;
      }
    }
    return null;
  }, [activeDiagram.edges, activeDiagram.nodes, selection]);

  const inspectorOpen =
    selection.nodeIds.length > 0 ||
    selection.edgeId !== null ||
    selection.sectionId !== null;

  // Unobstructed canvas insets on desktop when drawers are open
  const getVisibleCanvasInsets = useCallback(
    (overrideInspectorOpen?: boolean) => {
      const isDesktop = containerSize.width >= 768;
      const left = workspace.preferences.navigatorOpen && isDesktop ? NAVIGATOR_WIDTH : 0;
      const right =
        (overrideInspectorOpen ?? inspectorOpen) && isDesktop ? INSPECTOR_WIDTH : 0;
      const availableWidth = Math.max(320, containerSize.width - left - right);
      return {
        left,
        right,
        availableWidth,
        centerX: left + availableWidth / 2,
        centerY: containerSize.height / 2,
      };
    },
    [containerSize.height, containerSize.width, inspectorOpen, workspace.preferences.navigatorOpen]
  );

  const showNotice = useCallback((message: string) => {
    setNotice(message);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 2600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // Load persisted diagrams & preferences strictly after mount (zero hydration mismatch)
  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      const loaded = loadWorkspaceFromStorage();
      setHistoryState({ workspace: loaded, past: [], future: [] });
      const active = getActiveDiagramFromWorkspace(loaded);
      const w = window.innerWidth || 1440;
      const h = Math.max(400, (window.innerHeight || 900) - 48);
      setViewport(computeInitialSectionViewport(active, w, h));
      setHydrated(true);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  // Persist workspace content & preferences promptly (220ms)
  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      const nextWorkspace: PersistedWorkspace = {
        ...workspace,
        diagrams: workspace.diagrams.map((d) =>
          d.id === workspace.activeDiagramId ? { ...d, viewport: latestViewportRef.current } : d
        ),
      };
      saveWorkspaceToStorage(nextWorkspace);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [workspace, hydrated]);

  // Persist camera viewport lazily (900ms) so panning/zooming stays 100% hitch-free
  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => {
      const nextWorkspace: PersistedWorkspace = {
        ...workspace,
        diagrams: workspace.diagrams.map((d) =>
          d.id === workspace.activeDiagramId ? { ...d, viewport } : d
        ),
      };
      saveWorkspaceToStorage(nextWorkspace);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [viewport, hydrated]); // eslint-disable-line react-hooks/exhaustive-deps

  // Pure atomic diagram mutation with optional undo history entry
  const applyDiagramMutation = useCallback(
    (updater: (current: DiagramDocument) => DiagramDocument, recordHistory = true) => {
      setHistoryState((prev) => {
        const current = getActiveDiagramFromWorkspace(prev.workspace);
        const nextDiagram = updater(current);
        if (nextDiagram === current) return prev;
        return {
          workspace: {
            ...prev.workspace,
            diagrams: prev.workspace.diagrams.map((d) =>
              d.id === current.id ? nextDiagram : d
            ),
          },
          past: recordHistory ? [...prev.past.slice(-(MAX_HISTORY - 1)), current] : prev.past,
          future: recordHistory ? [] : prev.future,
        };
      });
    },
    []
  );

  const handleUpdatePreferences = useCallback((patch: Partial<UserPreferences>) => {
    setHistoryState((prev) => ({
      ...prev,
      workspace: {
        ...prev.workspace,
        preferences: { ...prev.workspace.preferences, ...patch },
      },
    }));
  }, []);

  const handleUndo = useCallback(() => {
    setHistoryState((prev) => {
      if (prev.past.length === 0) return prev;
      const previousDoc = prev.past[prev.past.length - 1];
      const current = getActiveDiagramFromWorkspace(prev.workspace);
      return {
        workspace: {
          ...prev.workspace,
          diagrams: prev.workspace.diagrams.map((d) =>
            d.id === current.id ? previousDoc : d
          ),
        },
        past: prev.past.slice(0, -1),
        future: [current, ...prev.future.slice(0, MAX_HISTORY - 1)],
      };
    });
    setSelection({ nodeIds: [], edgeId: null, sectionId: null });
    setEditingNodeId(null);
  }, []);

  const handleRedo = useCallback(() => {
    setHistoryState((prev) => {
      if (prev.future.length === 0) return prev;
      const nextDoc = prev.future[0];
      const current = getActiveDiagramFromWorkspace(prev.workspace);
      return {
        workspace: {
          ...prev.workspace,
          diagrams: prev.workspace.diagrams.map((d) =>
            d.id === current.id ? nextDoc : d
          ),
        },
        past: [...prev.past.slice(-(MAX_HISTORY - 1)), current],
        future: prev.future.slice(1),
      };
    });
    setSelection({ nodeIds: [], edgeId: null, sectionId: null });
    setEditingNodeId(null);
  }, []);

  const handleMoveNodes = useCallback(
    (positions: Record<string, { x: number; y: number }>, commitHistory: boolean) => {
      if (!dragSnapshotRef.current) {
        dragSnapshotRef.current = activeDiagram;
      }
      if (commitHistory) {
        const beforeDrag = dragSnapshotRef.current;
        dragSnapshotRef.current = null;
        setHistoryState((prev) => {
          const current = getActiveDiagramFromWorkspace(prev.workspace);
          const nextDiagram = moveNodesInDiagram(current, positions);
          return {
            workspace: {
              ...prev.workspace,
              diagrams: prev.workspace.diagrams.map((d) =>
                d.id === current.id ? nextDiagram : d
              ),
            },
            past: beforeDrag
              ? [...prev.past.slice(-(MAX_HISTORY - 1)), beforeDrag]
              : prev.past,
            future: beforeDrag ? [] : prev.future,
          };
        });
      } else {
        applyDiagramMutation((cur) => moveNodesInDiagram(cur, positions), false);
      }
    },
    [activeDiagram, applyDiagramMutation]
  );

  const handleMoveSection = useCallback(
    (sectionId: string, deltaX: number, deltaY: number, commitHistory: boolean) => {
      if (!dragSnapshotRef.current) {
        dragSnapshotRef.current = activeDiagram;
      }
      if (commitHistory) {
        const beforeDrag = dragSnapshotRef.current;
        dragSnapshotRef.current = null;
        if (beforeDrag) {
          setHistoryState((prev) => ({
            ...prev,
            past: [...prev.past.slice(-(MAX_HISTORY - 1)), beforeDrag],
            future: [],
          }));
        }
        return;
      }
      applyDiagramMutation(
        (cur) => moveSectionWithNodes(cur, sectionId, deltaX, deltaY),
        false
      );
    },
    [activeDiagram, applyDiagramMutation]
  );

  const handleAddNodeAtCenter = useCallback(
    (kind: NodeKind) => {
      const { centerX, centerY } = getVisibleCanvasInsets(true);
      const center = screenToCanvas(centerX, centerY, viewport);
      const x = snapValue(
        center.x - 94,
        workspace.preferences.gridSize,
        workspace.preferences.snapToGrid
      );
      const y = snapValue(
        center.y - 24,
        workspace.preferences.gridSize,
        workspace.preferences.snapToGrid
      );

      const newNodeId = createUniqueId('node');
      applyDiagramMutation((cur) => {
        const res = addNodeToDiagram(cur, {
          id: newNodeId,
          title:
            kind === 'decision'
              ? 'Condition?'
              : kind === 'note'
                ? 'Architecture note'
                : 'New Screen',
          kind,
          x,
          y,
        });
        return res.diagram;
      }, true);

      setSelection({ nodeIds: [newNodeId], edgeId: null, sectionId: null });
      setEditingNodeId(newNodeId);
    },
    [
      applyDiagramMutation,
      getVisibleCanvasInsets,
      viewport,
      workspace.preferences.gridSize,
      workspace.preferences.snapToGrid,
    ]
  );

  const handleCreateNodeAt = useCallback(
    (canvasX: number, canvasY: number) => {
      const newNodeId = createUniqueId('node');
      applyDiagramMutation((cur) => {
        const res = addNodeToDiagram(cur, {
          id: newNodeId,
          title: 'New Node',
          kind: 'screen',
          x: canvasX,
          y: canvasY,
        });
        return res.diagram;
      }, true);

      setSelection({ nodeIds: [newNodeId], edgeId: null, sectionId: null });
      setEditingNodeId(newNodeId);
    },
    [applyDiagramMutation]
  );

  const handleQuickAddChild = useCallback(
    (parentId: string) => {
      const parent = activeDiagram.nodes.find((n) => n.id === parentId);
      if (!parent) return;

      const x = snapValue(
        parent.x,
        workspace.preferences.gridSize,
        workspace.preferences.snapToGrid
      );
      const y = snapValue(
        parent.y + parent.height + 56,
        workspace.preferences.gridSize,
        workspace.preferences.snapToGrid
      );

      const newNodeId = createUniqueId('node');
      const newEdgeId = createUniqueId('edge');

      applyDiagramMutation((cur) => {
        const nodeRes = addNodeToDiagram(cur, {
          id: newNodeId,
          title: 'Next Step',
          kind: 'screen',
          sectionId: parent.sectionId,
          x,
          y,
        });
        const edgeRes = addEdgeToDiagram(nodeRes.diagram, {
          id: newEdgeId,
          source: parentId,
          target: newNodeId,
          sourceSide: 'bottom',
          targetSide: 'top',
        });
        return edgeRes.diagram;
      }, true);

      setSelection({ nodeIds: [newNodeId], edgeId: null, sectionId: null });
      setEditingNodeId(newNodeId);
    },
    [
      activeDiagram.nodes,
      applyDiagramMutation,
      workspace.preferences.gridSize,
      workspace.preferences.snapToGrid,
    ]
  );

  const handleAddSection = useCallback(() => {
    const { centerX, centerY } = getVisibleCanvasInsets(true);
    const center = screenToCanvas(centerX, centerY, viewport);
    const newSectionId = createUniqueId('sec');
    applyDiagramMutation((cur) => {
      const res = addSectionToDiagram(cur, {
        id: newSectionId,
        title: `Flow Section ${cur.sections.length + 1}`,
        subtitle: 'Drag header to organize related nodes',
        x: snapValue(
          center.x - 300,
          workspace.preferences.gridSize,
          workspace.preferences.snapToGrid
        ),
        y: snapValue(
          center.y - 180,
          workspace.preferences.gridSize,
          workspace.preferences.snapToGrid
        ),
      });
      return res.diagram;
    }, true);
    setSelection({ nodeIds: [], edgeId: null, sectionId: newSectionId });
  }, [
    applyDiagramMutation,
    getVisibleCanvasInsets,
    viewport,
    workspace.preferences.gridSize,
    workspace.preferences.snapToGrid,
  ]);

  const handleCommitNodeTitle = useCallback(
    (nodeId: string, title: string) => {
      const trimmed = title.trim();
      if (!trimmed) return;
      applyDiagramMutation((cur) => updateNodeInDiagram(cur, nodeId, { title: trimmed }), true);
    },
    [applyDiagramMutation]
  );

  const handleUpdateNode = useCallback(
    (nodeId: string, patch: Partial<Omit<FlowNode, 'id'>>) => {
      applyDiagramMutation((cur) => updateNodeInDiagram(cur, nodeId, patch), true);
    },
    [applyDiagramMutation]
  );

  const handleDeleteNodes = useCallback(
    (nodeIds: string[]) => {
      if (nodeIds.length === 0) return;
      applyDiagramMutation((cur) => deleteNodesFromDiagram(cur, nodeIds), true);
      setSelection({ nodeIds: [], edgeId: null, sectionId: null });
      setEditingNodeId(null);
    },
    [applyDiagramMutation]
  );

  const handleDuplicateNodes = useCallback(
    (nodeIds: string[]) => {
      if (nodeIds.length === 0) return;
      const { diagram: duplicatedDiagram, createdIds } = duplicateNodesInDiagram(
        activeDiagram,
        nodeIds
      );
      if (createdIds.length === 0) return;
      applyDiagramMutation(() => duplicatedDiagram, true);
      setSelection({ nodeIds: createdIds, edgeId: null, sectionId: null });
    },
    [activeDiagram, applyDiagramMutation]
  );

  const handleAlignNodes = useCallback(
    (axis: 'horizontal' | 'vertical') => {
      if (selection.nodeIds.length < 2) return;
      const targets = activeDiagram.nodes.filter((n) => selection.nodeIds.includes(n.id));
      if (targets.length < 2) return;
      const positions: Record<string, { x: number; y: number }> = {};
      if (axis === 'horizontal') {
        const avgX = Math.round(targets.reduce((a, n) => a + n.x, 0) / targets.length);
        for (const n of targets) positions[n.id] = { x: avgX, y: n.y };
      } else {
        const avgY = Math.round(targets.reduce((a, n) => a + n.y, 0) / targets.length);
        for (const n of targets) positions[n.id] = { x: n.x, y: avgY };
      }
      applyDiagramMutation((cur) => moveNodesInDiagram(cur, positions), true);
    },
    [activeDiagram.nodes, applyDiagramMutation, selection.nodeIds]
  );

  const handleCreateEdge = useCallback(
    (sourceId: string, targetId: string, sourceSide?: PortSide, targetSide?: PortSide) => {
      if (sourceId === targetId) return;
      const alreadyExists = activeDiagram.edges.some(
        (e) => e.source === sourceId && e.target === targetId
      );
      if (alreadyExists) return;

      const newEdgeId = createUniqueId('edge');
      applyDiagramMutation((cur) => {
        const res = addEdgeToDiagram(cur, {
          id: newEdgeId,
          source: sourceId,
          target: targetId,
          sourceSide,
          targetSide,
        });
        return res.diagram;
      }, true);
      setSelection({ nodeIds: [], edgeId: newEdgeId, sectionId: null });
    },
    [activeDiagram.edges, applyDiagramMutation]
  );

  const handleUpdateEdge = useCallback(
    (edgeId: string, patch: Partial<Omit<FlowEdge, 'id'>>) => {
      applyDiagramMutation((cur) => updateEdgeInDiagram(cur, edgeId, patch), true);
    },
    [applyDiagramMutation]
  );

  const handleReverseEdge = useCallback(
    (edgeId: string) => {
      applyDiagramMutation((cur) => reverseEdgeInDiagram(cur, edgeId), true);
    },
    [applyDiagramMutation]
  );

  const handleDeleteEdge = useCallback(
    (edgeId: string) => {
      applyDiagramMutation((cur) => deleteEdgeFromDiagram(cur, edgeId), true);
      setSelection({ nodeIds: [], edgeId: null, sectionId: null });
    },
    [applyDiagramMutation]
  );

  const handleUpdateSection = useCallback(
    (sectionId: string, patch: Partial<Omit<FlowSection, 'id'>>) => {
      applyDiagramMutation((cur) => updateSectionInDiagram(cur, sectionId, patch), true);
    },
    [applyDiagramMutation]
  );

  const handleFitSectionBounds = useCallback(
    (sectionId: string) => {
      applyDiagramMutation((cur) => fitSectionBounds(cur, sectionId), true);
    },
    [applyDiagramMutation]
  );

  const handleDeleteSection = useCallback(
    (sectionId: string, deleteChildren: boolean) => {
      applyDiagramMutation(
        (cur) => deleteSectionFromDiagram(cur, sectionId, deleteChildren),
        true
      );
      setSelection({ nodeIds: [], edgeId: null, sectionId: null });
    },
    [applyDiagramMutation]
  );

  // Camera navigation — centered inside the unobstructed canvas region
  const handleFitAll = useCallback(() => {
    const { left, availableWidth, centerX, centerY } = getVisibleCanvasInsets();
    const bounds = computeBoundsFromItems(
      activeDiagram.nodes,
      workspace.preferences.showSections ? activeDiagram.sections : []
    );
    if (!bounds) {
      setViewport({ x: centerX, y: centerY, zoom: 1 });
      return;
    }
    const fitted = computeFitViewport(bounds, availableWidth, containerSize.height, 64, 1);
    setViewport({ ...fitted, x: fitted.x + left });
  }, [
    activeDiagram.nodes,
    activeDiagram.sections,
    containerSize.height,
    getVisibleCanvasInsets,
    workspace.preferences.showSections,
  ]);

  const handleFocusSection = useCallback(
    (sectionId: string) => {
      const sec = activeDiagram.sections.find((s) => s.id === sectionId);
      if (!sec) return;
      // Selecting a section opens the Inspector drawer, so account for both drawers
      const { left, availableWidth } = getVisibleCanvasInsets(true);
      const fitted = computeFitViewport(
        {
          minX: sec.x,
          minY: sec.y,
          maxX: sec.x + sec.width,
          maxY: sec.y + sec.height,
          width: sec.width,
          height: sec.height,
        },
        availableWidth,
        containerSize.height,
        72,
        1.05
      );
      setViewport({ ...fitted, x: fitted.x + left });
      setSelection({ nodeIds: [], edgeId: null, sectionId });
    },
    [activeDiagram.sections, containerSize.height, getVisibleCanvasInsets]
  );

  const handleFocusNode = useCallback(
    (nodeId: string) => {
      const node = activeDiagram.nodes.find((n) => n.id === nodeId);
      if (!node) return;
      const { centerX, centerY } = getVisibleCanvasInsets(true);
      const targetZoom = Math.round(Math.max(viewport.zoom, 0.95) * 100) / 100;
      const nodeCenterX = node.x + node.width / 2;
      const nodeCenterY = node.y + node.height / 2;
      setViewport({
        zoom: targetZoom,
        x: Math.round(centerX - nodeCenterX * targetZoom),
        y: Math.round(centerY - nodeCenterY * targetZoom),
      });
      setSelection({ nodeIds: [node.id], edgeId: null, sectionId: null });
    },
    [activeDiagram.nodes, getVisibleCanvasInsets, viewport.zoom]
  );

  const handleZoomIn = useCallback(() => {
    const { centerX, centerY } = getVisibleCanvasInsets();
    setViewport((vp) => zoomAroundPoint(vp, vp.zoom * 1.2, centerX, centerY));
  }, [getVisibleCanvasInsets]);

  const handleZoomOut = useCallback(() => {
    const { centerX, centerY } = getVisibleCanvasInsets();
    setViewport((vp) => zoomAroundPoint(vp, vp.zoom / 1.2, centerX, centerY));
  }, [getVisibleCanvasInsets]);

  const handleResetZoom = useCallback(() => {
    const { centerX, centerY } = getVisibleCanvasInsets();
    setViewport((vp) => zoomAroundPoint(vp, 1, centerX, centerY));
  }, [getVisibleCanvasInsets]);

  // Multi-diagram operations
  const handleSelectDiagram = useCallback(
    (diagramId: string) => {
      const target = workspace.diagrams.find((d) => d.id === diagramId);
      if (!target) return;
      setHistoryState((prev) => ({
        workspace: {
          ...prev.workspace,
          activeDiagramId: diagramId,
          diagrams: prev.workspace.diagrams.map((d) =>
            d.id === prev.workspace.activeDiagramId ? { ...d, viewport } : d
          ),
        },
        past: [],
        future: [],
      }));
      setSelection({ nodeIds: [], edgeId: null, sectionId: null });
      setEditingNodeId(null);
      setViewport(
        computeInitialSectionViewport(target, containerSize.width, containerSize.height)
      );
    },
    [containerSize.height, containerSize.width, viewport, workspace.diagrams]
  );

  const handleCreateDiagram = useCallback(() => {
    const blank = createBlankDiagram(`Flowchart ${workspace.diagrams.length + 1}`);
    setHistoryState((prev) => ({
      workspace: {
        ...prev.workspace,
        activeDiagramId: blank.id,
        diagrams: [
          ...prev.workspace.diagrams.map((d) =>
            d.id === prev.workspace.activeDiagramId ? { ...d, viewport } : d
          ),
          blank,
        ],
      },
      past: [],
      future: [],
    }));
    setSelection({ nodeIds: [], edgeId: null, sectionId: null });
    setViewport({ x: containerSize.width / 2, y: containerSize.height / 2, zoom: 1 });
  }, [containerSize.height, containerSize.width, viewport, workspace.diagrams.length]);

  const handleDuplicateDiagram = useCallback(
    (diagramId: string) => {
      const source = workspace.diagrams.find((d) => d.id === diagramId);
      if (!source) return;
      const now = new Date().toISOString();
      const copy: DiagramDocument = {
        ...JSON.parse(JSON.stringify(source)),
        id: createUniqueId('diag'),
        name: `${source.name} (Copy)`,
        createdAt: now,
        updatedAt: now,
      };
      setHistoryState((prev) => ({
        workspace: {
          ...prev.workspace,
          activeDiagramId: copy.id,
          diagrams: [...prev.workspace.diagrams, copy],
        },
        past: [],
        future: [],
      }));
      setSelection({ nodeIds: [], edgeId: null, sectionId: null });
      showNotice('Diagram duplicated');
    },
    [showNotice, workspace.diagrams]
  );

  const handleDeleteDiagram = useCallback((diagramId: string) => {
    setHistoryState((prev) => {
      if (prev.workspace.diagrams.length <= 1) return prev;
      const remaining = prev.workspace.diagrams.filter((d) => d.id !== diagramId);
      const nextActive =
        prev.workspace.activeDiagramId === diagramId
          ? remaining[0].id
          : prev.workspace.activeDiagramId;
      return {
        workspace: {
          ...prev.workspace,
          activeDiagramId: nextActive,
          diagrams: remaining,
        },
        past: [],
        future: [],
      };
    });
    setSelection({ nodeIds: [], edgeId: null, sectionId: null });
  }, []);

  const handleRenameDiagram = useCallback(
    (nextName: string) => {
      applyDiagramMutation((cur) => ({ ...cur, name: nextName }), false);
    },
    [applyDiagramMutation]
  );

  const handleResetTaurusDefault = useCallback(() => {
    const fresh = buildTaurusMasterDiagram();
    setHistoryState((prev) => {
      const exists = prev.workspace.diagrams.some((d) => d.id === fresh.id);
      const nextDiagrams = exists
        ? prev.workspace.diagrams.map((d) => (d.id === fresh.id ? fresh : d))
        : [fresh, ...prev.workspace.diagrams];
      return {
        workspace: {
          ...prev.workspace,
          activeDiagramId: fresh.id,
          diagrams: nextDiagrams,
        },
        past: [],
        future: [],
      };
    });
    setSelection({ nodeIds: [], edgeId: null, sectionId: null });
    setViewport(
      computeInitialSectionViewport(fresh, containerSize.width, containerSize.height)
    );
    showNotice('Restored default Taurus architecture');
  }, [containerSize.height, containerSize.width, showNotice]);

  // Export / Import
  const triggerDownload = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportSvg = useCallback(() => {
    const svg = exportDiagramToSvg(activeDiagram, {
      showCrossFlowLinks: workspace.preferences.showCrossFlowLinks,
      showEdgeLabels: workspace.preferences.showEdgeLabels,
      showSections: workspace.preferences.showSections,
    });
    const safeName = activeDiagram.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    triggerDownload(svg, `${safeName || 'flowchart'}.svg`, 'image/svg+xml;charset=utf-8');
    showNotice('Exported SVG');
  }, [activeDiagram, showNotice, workspace.preferences]);

  const handleExportJson = useCallback(() => {
    const safeName = activeDiagram.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    triggerDownload(
      JSON.stringify(activeDiagram, null, 2),
      `${safeName || 'flowchart'}.json`,
      'application/json;charset=utf-8'
    );
    showNotice('Exported JSON');
  }, [activeDiagram, showNotice]);

  const handleImportJson = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const validated = validateDiagramDocument(parsed);
        if (!validated) {
          showNotice('Invalid diagram JSON file');
          return;
        }
        const imported: DiagramDocument = {
          ...validated,
          id: createUniqueId('diag'),
        };
        setHistoryState((prev) => ({
          workspace: {
            ...prev.workspace,
            activeDiagramId: imported.id,
            diagrams: [...prev.workspace.diagrams, imported],
          },
          past: [],
          future: [],
        }));
        setSelection({ nodeIds: [], edgeId: null, sectionId: null });
        const bounds = computeBoundsFromItems(imported.nodes, imported.sections);
        if (bounds) {
          setViewport(computeFitViewport(bounds, containerSize.width, containerSize.height, 72, 1));
        }
        showNotice(`Imported "${imported.name}"`);
      } catch {
        showNotice('Could not read JSON file');
      }
    },
    [containerSize.height, containerSize.width, showNotice]
  );

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (inInput) return;

      const mod = e.metaKey || e.ctrlKey;

      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }

      if (mod && e.key.toLowerCase() === 'd') {
        if (selection.nodeIds.length > 0) {
          e.preventDefault();
          handleDuplicateNodes(selection.nodeIds);
        }
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selection.nodeIds.length > 0) {
          e.preventDefault();
          handleDeleteNodes(selection.nodeIds);
        } else if (selection.edgeId) {
          e.preventDefault();
          handleDeleteEdge(selection.edgeId);
        } else if (selection.sectionId) {
          e.preventDefault();
          handleDeleteSection(selection.sectionId, false);
        }
        return;
      }

      if (e.key === 'Escape') {
        setSelection({ nodeIds: [], edgeId: null, sectionId: null });
        setEditingNodeId(null);
        return;
      }

      if (!mod && e.key.toLowerCase() === 'v') {
        setMode('select');
      } else if (!mod && e.key.toLowerCase() === 'h') {
        setMode('pan');
      } else if (!mod && e.key.toLowerCase() === 'f') {
        handleFitAll();
      } else if (!mod && (e.key === '+' || e.key === '=')) {
        handleZoomIn();
      } else if (!mod && e.key === '-') {
        handleZoomOut();
      } else if (!mod && e.key === '0') {
        handleResetZoom();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    handleDeleteEdge,
    handleDeleteNodes,
    handleDeleteSection,
    handleDuplicateNodes,
    handleFitAll,
    handleRedo,
    handleResetZoom,
    handleUndo,
    handleZoomIn,
    handleZoomOut,
    selection.edgeId,
    selection.nodeIds,
    selection.sectionId,
  ]);

  const dockCenterOffsetPx = useMemo(() => {
    if (containerSize.width < 768) return 0;
    const left = workspace.preferences.navigatorOpen ? NAVIGATOR_WIDTH : 0;
    const right = inspectorOpen ? INSPECTOR_WIDTH : 0;
    return Math.round((left - right) / 2);
  }, [containerSize.width, inspectorOpen, workspace.preferences.navigatorOpen]);

  return (
    <div className="relative w-screen h-screen bg-[#FFFFFF] text-[#3E3E3E] overflow-hidden">
      <TopBar
        diagramName={activeDiagram.name}
        nodeCount={activeDiagram.nodes.length}
        edgeCount={activeDiagram.edges.length}
        navigatorOpen={workspace.preferences.navigatorOpen}
        onToggleNavigator={() =>
          handleUpdatePreferences({ navigatorOpen: !workspace.preferences.navigatorOpen })
        }
        onRenameDiagram={handleRenameDiagram}
        onAddNode={handleAddNodeAtCenter}
      />

      <NavigatorDrawer
        open={workspace.preferences.navigatorOpen}
        diagrams={workspace.diagrams}
        activeDiagram={activeDiagram}
        selectedSectionId={selectedSectionId}
        onClose={() => handleUpdatePreferences({ navigatorOpen: false })}
        onSelectDiagram={handleSelectDiagram}
        onCreateDiagram={handleCreateDiagram}
        onDuplicateDiagram={handleDuplicateDiagram}
        onDeleteDiagram={handleDeleteDiagram}
        onFocusSection={handleFocusSection}
        onFocusNode={handleFocusNode}
        onFitAll={handleFitAll}
      />

      <main className="w-full h-full pt-12">
        <FlowCanvas
          diagram={activeDiagram}
          viewport={viewport}
          preferences={workspace.preferences}
          mode={mode}
          selection={selection}
          editingNodeId={editingNodeId}
          onViewportChange={setViewport}
          onSelectionChange={setSelection}
          onStartEditingNode={setEditingNodeId}
          onCommitNodeTitle={handleCommitNodeTitle}
          onMoveNodes={handleMoveNodes}
          onMoveSection={handleMoveSection}
          onCreateEdge={handleCreateEdge}
          onQuickAddChild={handleQuickAddChild}
          onCreateNodeAt={handleCreateNodeAt}
          onContainerSizeChange={setContainerSize}
        />
      </main>

      <InspectorDrawer
        diagram={activeDiagram}
        selection={selection}
        onClose={() => setSelection({ nodeIds: [], edgeId: null, sectionId: null })}
        onUpdateNode={handleUpdateNode}
        onDeleteNodes={handleDeleteNodes}
        onDuplicateNodes={handleDuplicateNodes}
        onQuickAddChild={handleQuickAddChild}
        onAlignNodes={handleAlignNodes}
        onUpdateEdge={handleUpdateEdge}
        onReverseEdge={handleReverseEdge}
        onDeleteEdge={handleDeleteEdge}
        onUpdateSection={handleUpdateSection}
        onFitSectionBounds={handleFitSectionBounds}
        onDeleteSection={handleDeleteSection}
        onFocusNode={handleFocusNode}
      />

      <BottomDock
        mode={mode}
        zoom={viewport.zoom}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        centerOffsetPx={dockCenterOffsetPx}
        preferences={workspace.preferences}
        onModeChange={setMode}
        onAddNode={handleAddNodeAtCenter}
        onAddSection={handleAddSection}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onResetZoom={handleResetZoom}
        onFitAll={handleFitAll}
        onUpdatePreferences={handleUpdatePreferences}
        onExportSvg={handleExportSvg}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        onResetTaurusDefault={handleResetTaurusDefault}
      />

      <Minimap
        diagram={activeDiagram}
        viewport={viewport}
        containerSize={containerSize}
        visible={workspace.preferences.showMinimap}
        navigatorOpen={workspace.preferences.navigatorOpen}
        inspectorOpen={inspectorOpen}
        onViewportChange={setViewport}
      />

      {/* Quiet monochrome toast notification for export/import/reset feedback */}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 text-xs font-medium bg-[#3E3E3E] text-[#FFFFFF] rounded-[5px] shadow-[0_2px_10px_rgba(62,62,62,0.14)]"
        >
          {notice}
        </div>
      )}
    </div>
  );
}
