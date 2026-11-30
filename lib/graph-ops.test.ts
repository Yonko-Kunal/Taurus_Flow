import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addEdgeToDiagram,
  addNodeToDiagram,
  canvasToScreen,
  computeBoundsFromItems,
  computeEdgeGeometry,
  computeFitViewport,
  deleteEdgeFromDiagram,
  deleteNodesFromDiagram,
  duplicateNodesInDiagram,
  exportDiagramToSvg,
  moveSectionWithNodes,
  nodesOverlap,
  reverseEdgeInDiagram,
  screenToCanvas,
  searchDiagramNodes,
  snapValue,
  updateNodeInDiagram,
  validateDiagramDocument,
  zoomAroundPoint,
} from './graph-ops';
import { buildTaurusMasterDiagram } from './taurus-seed';
import {
  createBlankDiagram,
  createDefaultWorkspace,
  loadWorkspaceFromStorage,
  saveWorkspaceToStorage,
  WORKSPACE_STORAGE_KEY,
} from './storage';

test('Taurus master seed compiles all 19 sections with valid references and zero overlaps', () => {
  const diagram = buildTaurusMasterDiagram();
  assert.equal(diagram.sections.length, 19);
  assert.ok(diagram.nodes.length >= 250, `Expected >=250 nodes, got ${diagram.nodes.length}`);
  assert.ok(diagram.edges.length >= 250, `Expected >=250 edges, got ${diagram.edges.length}`);

  const nodeIds = new Set(diagram.nodes.map((n) => n.id));
  assert.equal(nodeIds.size, diagram.nodes.length, 'All node IDs must be unique');

  const sectionIds = new Set(diagram.sections.map((s) => s.id));
  for (const node of diagram.nodes) {
    assert.ok(
      node.sectionId && sectionIds.has(node.sectionId),
      `Node ${node.id} must reference a valid section`
    );
  }

  for (const edge of diagram.edges) {
    assert.ok(nodeIds.has(edge.source), `Edge ${edge.id} has missing source ${edge.source}`);
    assert.ok(nodeIds.has(edge.target), `Edge ${edge.id} has missing target ${edge.target}`);
    assert.notEqual(edge.source, edge.target, `Edge ${edge.id} must not self-loop`);
  }

  // Assert zero node overlaps across the entire unified canvas
  for (let i = 0; i < diagram.nodes.length; i++) {
    for (let j = i + 1; j < diagram.nodes.length; j++) {
      const a = diagram.nodes[i];
      const b = diagram.nodes[j];
      assert.equal(
        nodesOverlap(a, b, 2),
        false,
        `Nodes "${a.id}" and "${b.id}" overlap at (${a.x},${a.y}) vs (${b.x},${b.y})`
      );
    }
  }
});

test('coordinate conversions and zoomAroundPoint preserve pivot point', () => {
  const vp = { x: 120, y: -45, zoom: 0.8 };
  const canvasPt = screenToCanvas(500, 300, vp);
  const backToScreen = canvasToScreen(canvasPt.x, canvasPt.y, vp);
  assert.ok(Math.abs(backToScreen.x - 500) < 0.001);
  assert.ok(Math.abs(backToScreen.y - 300) < 0.001);

  const zoomed = zoomAroundPoint(vp, 1.6, 500, 300);
  const afterCanvas = screenToCanvas(500, 300, zoomed);
  assert.ok(Math.abs(afterCanvas.x - canvasPt.x) < 0.001);
  assert.ok(Math.abs(afterCanvas.y - canvasPt.y) < 0.001);
  assert.equal(snapValue(37, 16, true), 32);
  assert.equal(snapValue(37, 16, false), 37);
});

test('node and edge CRUD, cascade deletion, duplication, and reversal', () => {
  let d = createBlankDiagram('Test');
  const r1 = addNodeToDiagram(d, { id: 'n1', title: 'Start', kind: 'entry', x: 100, y: 100 });
  d = r1.diagram;
  const r2 = addNodeToDiagram(d, { id: 'n2', title: 'Decision?', kind: 'decision', x: 100, y: 240 });
  d = r2.diagram;

  const e1 = addEdgeToDiagram(d, { id: 'e1', source: 'n1', target: 'n2', label: 'Next' });
  assert.ok(e1.edge);
  d = e1.diagram;

  // Duplicate edge rejected
  const dup = addEdgeToDiagram(d, { source: 'n1', target: 'n2' });
  assert.equal(dup.edge, null);

  // Self-loop rejected
  const selfLoop = addEdgeToDiagram(d, { source: 'n1', target: 'n1' });
  assert.equal(selfLoop.edge, null);

  // Update node title
  d = updateNodeInDiagram(d, 'n1', { title: 'Entry Screen' });
  assert.equal(d.nodes.find((n) => n.id === 'n1')?.title, 'Entry Screen');

  // Reverse edge
  d = reverseEdgeInDiagram(d, 'e1');
  assert.equal(d.edges[0].source, 'n2');
  assert.equal(d.edges[0].target, 'n1');

  // Duplicate selected pair preserves internal edge
  const cloned = duplicateNodesInDiagram(d, ['n1', 'n2']);
  assert.equal(cloned.createdIds.length, 2);
  assert.equal(cloned.diagram.nodes.length, 4);
  assert.equal(cloned.diagram.edges.length, 2);

  // Cascade delete removes edges attached to deleted node
  const afterDel = deleteNodesFromDiagram(d, ['n2']);
  assert.equal(afterDel.nodes.length, 1);
  assert.equal(afterDel.edges.length, 0);

  // Delete single edge
  const afterEdgeDel = deleteEdgeFromDiagram(d, 'e1');
  assert.equal(afterEdgeDel.edges.length, 0);
});

test('fit viewport, edge geometry, section movement, search, and SVG export', () => {
  const diagram = buildTaurusMasterDiagram();
  const bounds = computeBoundsFromItems(diagram.nodes, diagram.sections);
  assert.ok(bounds);
  const fit = computeFitViewport(bounds, 1440, 900, 64);
  assert.ok(fit.zoom >= 0.12 && fit.zoom <= 1.05);

  const src = diagram.nodes.find((n) => n.id === 'm-app')!;
  const tgt = diagram.nodes.find((n) => n.id === 'm-splash')!;
  const geom = computeEdgeGeometry(src, tgt, {});
  assert.equal(geom.sourceSide, 'bottom');
  assert.equal(geom.targetSide, 'top');
  assert.ok(geom.path.startsWith('M '));

  const moved = moveSectionWithNodes(diagram, 'sec-master', 50, -20);
  const movedSec = moved.sections.find((s) => s.id === 'sec-master')!;
  const origSec = diagram.sections.find((s) => s.id === 'sec-master')!;
  assert.equal(movedSec.x, origSec.x + 50);
  assert.equal(movedSec.y, origSec.y - 20);

  const matches = searchDiagramNodes(diagram, 'payslip');
  assert.ok(matches.length >= 2);

  const svg = exportDiagramToSvg(diagram, {
    showCrossFlowLinks: true,
    showEdgeLabels: true,
    showSections: true,
  });
  assert.ok(svg.startsWith('<svg '));
  assert.ok(svg.includes('#3E3E3E'));
  assert.ok(svg.includes('Taurus App'));
});

test('localStorage persistence round-trip and validation recovery', () => {
  const memory = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => {
      memory.set(k, v);
    },
  };

  // Fresh load returns default Taurus workspace
  const initial = loadWorkspaceFromStorage(mockStorage);
  assert.equal(initial.diagrams.length, 1);
  assert.equal(initial.diagrams[0].id, 'taurus-master-architecture');

  // Mutate and save
  initial.preferences.gridStyle = 'lines';
  initial.diagrams[0] = updateNodeInDiagram(initial.diagrams[0], 'm-app', {
    title: 'Taurus Mobile App',
  });
  assert.equal(saveWorkspaceToStorage(initial, mockStorage), true);

  // Reload and verify
  const reloaded = loadWorkspaceFromStorage(mockStorage);
  assert.equal(reloaded.preferences.gridStyle, 'lines');
  assert.equal(
    reloaded.diagrams[0].nodes.find((n) => n.id === 'm-app')?.title,
    'Taurus Mobile App'
  );

  // Malformed storage falls back gracefully
  memory.set(WORKSPACE_STORAGE_KEY, '{bad json');
  const recovered = loadWorkspaceFromStorage(mockStorage);
  assert.equal(recovered.diagrams.length, 1);
  assert.equal(recovered.diagrams[0].id, 'taurus-master-architecture');

  // Invalid document rejected
  assert.equal(validateDiagramDocument({ foo: 'bar' }), null);
});
