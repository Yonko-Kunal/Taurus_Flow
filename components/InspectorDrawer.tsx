'use client';

import React, { useMemo } from 'react';
import {
  AlignHorizontalJustifyCenter,
  AlignVerticalJustifyCenter,
  ArrowLeftRight,
  Copy,
  Maximize,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { DiagramDocument, FlowEdge, FlowNode, FlowSection, NodeKind, SelectionState } from '@/lib/types';

interface InspectorDrawerProps {
  diagram: DiagramDocument;
  selection: SelectionState;
  onClose: () => void;
  onUpdateNode: (nodeId: string, patch: Partial<Omit<FlowNode, 'id'>>) => void;
  onDeleteNodes: (nodeIds: string[]) => void;
  onDuplicateNodes: (nodeIds: string[]) => void;
  onQuickAddChild: (parentId: string) => void;
  onAlignNodes: (axis: 'horizontal' | 'vertical') => void;
  onUpdateEdge: (edgeId: string, patch: Partial<Omit<FlowEdge, 'id'>>) => void;
  onReverseEdge: (edgeId: string) => void;
  onDeleteEdge: (edgeId: string) => void;
  onUpdateSection: (sectionId: string, patch: Partial<Omit<FlowSection, 'id'>>) => void;
  onFitSectionBounds: (sectionId: string) => void;
  onDeleteSection: (sectionId: string, deleteChildren: boolean) => void;
  onFocusNode: (nodeId: string) => void;
}

const NODE_KINDS: Array<{ value: NodeKind; label: string }> = [
  { value: 'entry', label: 'Entry' },
  { value: 'screen', label: 'Screen' },
  { value: 'decision', label: 'Decision' },
  { value: 'action', label: 'Action' },
  { value: 'note', label: 'Note' },
];

const QUICK_EDGE_LABELS = ['Yes', 'No', 'Approve', 'Reject', 'Return'];

export function InspectorDrawer({
  diagram,
  selection,
  onClose,
  onUpdateNode,
  onDeleteNodes,
  onDuplicateNodes,
  onQuickAddChild,
  onAlignNodes,
  onUpdateEdge,
  onReverseEdge,
  onDeleteEdge,
  onUpdateSection,
  onFitSectionBounds,
  onDeleteSection,
  onFocusNode,
}: InspectorDrawerProps) {
  const nodeMap = useMemo(
    () => new Map(diagram.nodes.map((n) => [n.id, n])),
    [diagram.nodes]
  );

  const selectedNode =
    selection.nodeIds.length === 1 ? nodeMap.get(selection.nodeIds[0]) ?? null : null;
  const selectedEdge = selection.edgeId
    ? diagram.edges.find((e) => e.id === selection.edgeId) ?? null
    : null;
  const selectedSection = selection.sectionId
    ? diagram.sections.find((s) => s.id === selection.sectionId) ?? null
    : null;
  const multiCount = selection.nodeIds.length > 1 ? selection.nodeIds.length : 0;

  const hasSelection = Boolean(selectedNode || selectedEdge || selectedSection || multiCount > 0);
  if (!hasSelection) return null;

  const connectedEdges = selectedNode
    ? diagram.edges.filter(
        (e) => e.source === selectedNode.id || e.target === selectedNode.id
      )
    : [];

  return (
    <aside
      aria-label="Selection inspector"
      className="fixed top-12 right-0 bottom-0 z-30 w-[292px] bg-[#FFFFFF] border-l border-[#E5E5E5] flex flex-col"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#EFEFEF]">
        <span className="text-xs font-semibold text-[#3E3E3E]">
          {selectedNode
            ? 'Node'
            : selectedEdge
              ? 'Connection'
              : selectedSection
                ? 'Section'
                : `${multiCount} Nodes Selected`}
        </span>
        <button
          type="button"
          aria-label="Close inspector"
          onClick={onClose}
          className="p-1 rounded-[4px] text-[#757575] hover:text-[#3E3E3E] hover:bg-[#F5F5F5] transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
        {/* Single Node Editor */}
        {selectedNode && (
          <>
            <div className="space-y-1.5">
              <label
                htmlFor="inspector-node-title"
                className="block text-[11px] font-medium text-[#757575]"
              >
                Title
              </label>
              <input
                id="inspector-node-title"
                type="text"
                value={selectedNode.title}
                onChange={(e) => onUpdateNode(selectedNode.id, { title: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs text-[#3E3E3E] bg-[#FFFFFF] border border-[#D4D4D4] rounded-[5px] focus:outline-none focus:border-[#3E3E3E]"
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-[11px] font-medium text-[#757575]">Node Type</span>
              <div className="grid grid-cols-3 gap-1">
                {NODE_KINDS.map((k) => {
                  const active = selectedNode.kind === k.value;
                  return (
                    <button
                      key={k.value}
                      type="button"
                      onClick={() => onUpdateNode(selectedNode.id, { kind: k.value })}
                      className={`px-2 py-1.5 text-[11px] font-medium rounded-[5px] border transition-colors ${
                        active
                          ? 'bg-[#3E3E3E] text-[#FFFFFF] border-[#3E3E3E]'
                          : 'bg-[#FFFFFF] text-[#3E3E3E] border-[#E0E0E0] hover:border-[#3E3E3E]'
                      }`}
                    >
                      {k.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {diagram.sections.length > 0 && (
              <div className="space-y-1.5">
                <label
                  htmlFor="inspector-node-section"
                  className="block text-[11px] font-medium text-[#757575]"
                >
                  Section
                </label>
                <select
                  id="inspector-node-section"
                  value={selectedNode.sectionId ?? ''}
                  onChange={(e) =>
                    onUpdateNode(selectedNode.id, {
                      sectionId: e.target.value || undefined,
                    })
                  }
                  className="w-full px-2.5 py-1.5 text-xs text-[#3E3E3E] bg-[#FFFFFF] border border-[#D4D4D4] rounded-[5px] focus:outline-none focus:border-[#3E3E3E]"
                >
                  <option value="">Unassigned</option>
                  {diagram.sections.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="inspector-node-notes"
                className="block text-[11px] font-medium text-[#757575]"
              >
                Notes & Specification
              </label>
              <textarea
                id="inspector-node-notes"
                rows={4}
                value={selectedNode.notes ?? ''}
                onChange={(e) =>
                  onUpdateNode(selectedNode.id, {
                    notes: e.target.value || undefined,
                  })
                }
                placeholder="Add screen states, role rules, or implementation notes..."
                className="w-full px-2.5 py-2 text-xs text-[#3E3E3E] placeholder:text-[#A3A3A3] bg-[#FAFAFA] border border-[#D4D4D4] rounded-[5px] focus:outline-none focus:border-[#3E3E3E] focus:bg-[#FFFFFF] resize-y leading-relaxed"
              />
            </div>

            {/* Connections list */}
            <div className="space-y-1.5">
              <span className="block text-[11px] font-medium text-[#757575]">
                Connections ({connectedEdges.length})
              </span>
              {connectedEdges.length === 0 ? (
                <p className="text-xs text-[#8A8A8A]">
                  Drag from a handle on the node to connect it to another node.
                </p>
              ) : (
                <ul className="space-y-1">
                  {connectedEdges.map((edge) => {
                    const isOutgoing = edge.source === selectedNode.id;
                    const peerId = isOutgoing ? edge.target : edge.source;
                    const peer = nodeMap.get(peerId);
                    if (!peer) return null;
                    return (
                      <li
                        key={edge.id}
                        className="flex items-center justify-between gap-2 px-2 py-1.5 bg-[#FAFAFA] border border-[#EAEAEA] rounded-[5px]"
                      >
                        <button
                          type="button"
                          onClick={() => onFocusNode(peer.id)}
                          className="flex-1 min-w-0 text-left text-xs text-[#3E3E3E] hover:underline truncate"
                        >
                          <span className="text-[#8A8A8A] mr-1">
                            {isOutgoing ? '→' : '←'}
                          </span>
                          {peer.title}
                          {edge.label && (
                            <span className="text-[#8A8A8A]"> · {edge.label}</span>
                          )}
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove connection to ${peer.title}`}
                          onClick={() => onDeleteEdge(edge.id)}
                          className="p-1 text-[#8A8A8A] hover:text-[#3E3E3E] rounded-[4px]"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Actions */}
            <div className="pt-2 border-t border-[#EFEFEF] space-y-2">
              <button
                type="button"
                onClick={() => onQuickAddChild(selectedNode.id)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#3E3E3E] bg-[#FAFAFA] border border-[#D4D4D4] rounded-[5px] hover:border-[#3E3E3E] transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Connected Node
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onDuplicateNodes([selectedNode.id])}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#3E3E3E] bg-[#FFFFFF] border border-[#D4D4D4] rounded-[5px] hover:border-[#3E3E3E] transition-colors"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Duplicate
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteNodes([selectedNode.id])}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#FFFFFF] bg-[#3E3E3E] border border-[#3E3E3E] rounded-[5px] hover:bg-[#262626] transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              </div>
            </div>
          </>
        )}

        {/* Single Edge Editor */}
        {selectedEdge && (
          <>
            <div className="text-xs text-[#5A5A5A] bg-[#FAFAFA] border border-[#EAEAEA] rounded-[5px] px-3 py-2">
              <span className="font-medium text-[#3E3E3E]">
                {nodeMap.get(selectedEdge.source)?.title ?? selectedEdge.source}
              </span>
              <span className="mx-1.5 text-[#8A8A8A]">→</span>
              <span className="font-medium text-[#3E3E3E]">
                {nodeMap.get(selectedEdge.target)?.title ?? selectedEdge.target}
              </span>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="inspector-edge-label"
                className="block text-[11px] font-medium text-[#757575]"
              >
                Label
              </label>
              <input
                id="inspector-edge-label"
                type="text"
                value={selectedEdge.label ?? ''}
                onChange={(e) =>
                  onUpdateEdge(selectedEdge.id, {
                    label: e.target.value || undefined,
                  })
                }
                placeholder="Optional condition or branch label..."
                className="w-full px-2.5 py-1.5 text-xs text-[#3E3E3E] placeholder:text-[#A3A3A3] bg-[#FFFFFF] border border-[#D4D4D4] rounded-[5px] focus:outline-none focus:border-[#3E3E3E]"
              />
              <div className="flex flex-wrap gap-1 pt-1">
                {QUICK_EDGE_LABELS.map((lbl) => (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => onUpdateEdge(selectedEdge.id, { label: lbl })}
                    className="px-2 py-0.5 text-[11px] text-[#5A5A5A] border border-[#E0E0E0] rounded-[4px] hover:border-[#3E3E3E] hover:text-[#3E3E3E]"
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-[11px] font-medium text-[#757575]">Line Style</span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateEdge(selectedEdge.id, { dashed: false })}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-[5px] border transition-colors ${
                    !selectedEdge.dashed
                      ? 'bg-[#3E3E3E] text-[#FFFFFF] border-[#3E3E3E]'
                      : 'bg-[#FFFFFF] text-[#3E3E3E] border-[#E0E0E0] hover:border-[#3E3E3E]'
                  }`}
                >
                  Solid
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateEdge(selectedEdge.id, { dashed: true })}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-[5px] border transition-colors ${
                    selectedEdge.dashed
                      ? 'bg-[#3E3E3E] text-[#FFFFFF] border-[#3E3E3E]'
                      : 'bg-[#FFFFFF] text-[#3E3E3E] border-[#E0E0E0] hover:border-[#3E3E3E]'
                  }`}
                >
                  Dashed
                </button>
              </div>
            </div>

            <label className="flex items-center justify-between gap-2 text-xs text-[#3E3E3E] cursor-pointer">
              <span>Cross-flow reference link</span>
              <input
                type="checkbox"
                checked={Boolean(selectedEdge.crossFlow)}
                onChange={(e) =>
                  onUpdateEdge(selectedEdge.id, {
                    crossFlow: e.target.checked,
                    dashed: e.target.checked ? true : selectedEdge.dashed,
                  })
                }
                className="accent-[#3E3E3E]"
              />
            </label>

            <div className="pt-2 border-t border-[#EFEFEF] grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onReverseEdge(selectedEdge.id)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#3E3E3E] bg-[#FFFFFF] border border-[#D4D4D4] rounded-[5px] hover:border-[#3E3E3E] transition-colors"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                Reverse
              </button>
              <button
                type="button"
                onClick={() => onDeleteEdge(selectedEdge.id)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#FFFFFF] bg-[#3E3E3E] border border-[#3E3E3E] rounded-[5px] hover:bg-[#262626] transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            </div>
          </>
        )}

        {/* Section Editor */}
        {selectedSection && (
          <>
            <div className="space-y-1.5">
              <label
                htmlFor="inspector-section-title"
                className="block text-[11px] font-medium text-[#757575]"
              >
                Section Title
              </label>
              <input
                id="inspector-section-title"
                type="text"
                value={selectedSection.title}
                onChange={(e) =>
                  onUpdateSection(selectedSection.id, { title: e.target.value })
                }
                className="w-full px-2.5 py-1.5 text-xs text-[#3E3E3E] bg-[#FFFFFF] border border-[#D4D4D4] rounded-[5px] focus:outline-none focus:border-[#3E3E3E]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="inspector-section-subtitle"
                className="block text-[11px] font-medium text-[#757575]"
              >
                Description
              </label>
              <textarea
                id="inspector-section-subtitle"
                rows={3}
                value={selectedSection.subtitle ?? ''}
                onChange={(e) =>
                  onUpdateSection(selectedSection.id, {
                    subtitle: e.target.value || undefined,
                  })
                }
                className="w-full px-2.5 py-1.5 text-xs text-[#3E3E3E] bg-[#FAFAFA] border border-[#D4D4D4] rounded-[5px] focus:outline-none focus:border-[#3E3E3E] focus:bg-[#FFFFFF]"
              />
            </div>

            <div className="pt-2 border-t border-[#EFEFEF] space-y-2">
              <button
                type="button"
                onClick={() => onFitSectionBounds(selectedSection.id)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#3E3E3E] bg-[#FFFFFF] border border-[#D4D4D4] rounded-[5px] hover:border-[#3E3E3E] transition-colors"
              >
                <Maximize className="w-3.5 h-3.5" />
                Fit Frame to Nodes
              </button>
              <button
                type="button"
                onClick={() => onDeleteSection(selectedSection.id, false)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#3E3E3E] bg-[#FAFAFA] border border-[#D4D4D4] rounded-[5px] hover:border-[#3E3E3E] transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove Frame Only
              </button>
              <button
                type="button"
                onClick={() => onDeleteSection(selectedSection.id, true)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#FFFFFF] bg-[#3E3E3E] border border-[#3E3E3E] rounded-[5px] hover:bg-[#262626] transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Section & Nodes
              </button>
            </div>
          </>
        )}

        {/* Multi-Selection Editor */}
        {multiCount > 0 && (
          <div className="space-y-3">
            <p className="text-xs text-[#5A5A5A] leading-relaxed">
              Drag any selected node to move all {multiCount} nodes together, or align them below.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onAlignNodes('horizontal')}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#3E3E3E] bg-[#FFFFFF] border border-[#D4D4D4] rounded-[5px] hover:border-[#3E3E3E]"
              >
                <AlignHorizontalJustifyCenter className="w-3.5 h-3.5" />
                Align X
              </button>
              <button
                type="button"
                onClick={() => onAlignNodes('vertical')}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#3E3E3E] bg-[#FFFFFF] border border-[#D4D4D4] rounded-[5px] hover:border-[#3E3E3E]"
              >
                <AlignVerticalJustifyCenter className="w-3.5 h-3.5" />
                Align Y
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#EFEFEF]">
              <button
                type="button"
                onClick={() => onDuplicateNodes(selection.nodeIds)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#3E3E3E] bg-[#FFFFFF] border border-[#D4D4D4] rounded-[5px] hover:border-[#3E3E3E]"
              >
                <Copy className="w-3.5 h-3.5" />
                Duplicate
              </button>
              <button
                type="button"
                onClick={() => onDeleteNodes(selection.nodeIds)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#FFFFFF] bg-[#3E3E3E] border border-[#3E3E3E] rounded-[5px] hover:bg-[#262626]"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete ({multiCount})
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
