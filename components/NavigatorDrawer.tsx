'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy,
  FilePlus2,
  Maximize2,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { DiagramDocument } from '@/lib/types';
import { searchDiagramNodes } from '@/lib/graph-ops';

interface NavigatorDrawerProps {
  open: boolean;
  diagrams: DiagramDocument[];
  activeDiagram: DiagramDocument;
  selectedSectionId: string | null;
  onClose: () => void;
  onSelectDiagram: (diagramId: string) => void;
  onCreateDiagram: () => void;
  onDuplicateDiagram: (diagramId: string) => void;
  onDeleteDiagram: (diagramId: string) => void;
  onFocusSection: (sectionId: string) => void;
  onFocusNode: (nodeId: string) => void;
  onFitAll: () => void;
}

export function NavigatorDrawer({
  open,
  diagrams,
  activeDiagram,
  selectedSectionId,
  onClose,
  onSelectDiagram,
  onCreateDiagram,
  onDuplicateDiagram,
  onDeleteDiagram,
  onFocusSection,
  onFocusNode,
  onFitAll,
}: NavigatorDrawerProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const sectionBtnRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  useEffect(() => {
    if (!open || !selectedSectionId) return;
    const el = sectionBtnRefs.current.get(selectedSectionId);
    if (el) {
      el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [open, selectedSectionId]);

  const searchResults = useMemo(
    () => searchDiagramNodes(activeDiagram, searchQuery),
    [activeDiagram, searchQuery]
  );

  const nodeCountBySection = useMemo(() => {
    const counts = new Map<string, number>();
    for (const n of activeDiagram.nodes) {
      if (n.sectionId) {
        counts.set(n.sectionId, (counts.get(n.sectionId) ?? 0) + 1);
      }
    }
    return counts;
  }, [activeDiagram.nodes]);

  if (!open) return null;

  return (
    <aside
      aria-label="Diagram navigator"
      className="fixed top-12 left-0 bottom-0 z-30 w-[280px] bg-[#FFFFFF] border-r border-[#E5E5E5] flex flex-col"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#EFEFEF]">
        <span className="text-xs font-semibold text-[#3E3E3E]">Navigator</span>
        <button
          type="button"
          aria-label="Close navigator"
          onClick={onClose}
          className="p-1 rounded-[4px] text-[#757575] hover:text-[#3E3E3E] hover:bg-[#F5F5F5] transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Search nodes */}
      <div className="px-3.5 py-3 border-b border-[#EFEFEF]">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            aria-label="Search nodes in diagram"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search nodes or flows..."
            className="w-full pl-8 pr-7 py-1.5 text-xs text-[#3E3E3E] placeholder:text-[#9E9E9E] bg-[#FAFAFA] border border-[#E2E2E2] rounded-[5px] focus:outline-none focus:border-[#3E3E3E] focus:bg-[#FFFFFF] transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8A8A8A] hover:text-[#3E3E3E]"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {searchQuery.trim().length > 0 && (
          <div className="mt-2 max-h-48 overflow-y-auto divide-y divide-[#F2F2F2] border border-[#EAEAEA] rounded-[5px]">
            {searchResults.length === 0 ? (
              <p className="px-3 py-2.5 text-xs text-[#8A8A8A]">No matching nodes</p>
            ) : (
              searchResults.slice(0, 30).map((node) => (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => onFocusNode(node.id)}
                  className="w-full text-left px-3 py-2 hover:bg-[#F5F5F5] transition-colors flex flex-col gap-0.5"
                >
                  <span className="text-xs font-medium text-[#3E3E3E] truncate">{node.title}</span>
                  <span className="text-[11px] text-[#8A8A8A] capitalize">{node.kind}</span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Scrollable Sections & Saved Diagrams */}
      <div className="flex-1 overflow-y-auto">
        {/* Flow Sections */}
        <div className="px-3.5 py-3 border-b border-[#EFEFEF]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold text-[#757575]">
              Flow Sections ({activeDiagram.sections.length})
            </span>
            <button
              type="button"
              onClick={onFitAll}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5A5A5A] hover:text-[#3E3E3E] transition-colors"
            >
              <Maximize2 className="w-3 h-3" />
              Fit All
            </button>
          </div>

          {activeDiagram.sections.length === 0 ? (
            <p className="text-xs text-[#8A8A8A] py-1">No sections in this diagram yet.</p>
          ) : (
            <ul className="space-y-0.5">
              {activeDiagram.sections.map((sec) => {
                const count = nodeCountBySection.get(sec.id) ?? 0;
                const isSelected = selectedSectionId === sec.id;
                return (
                  <li key={sec.id}>
                    <button
                      ref={(el) => {
                        if (el) sectionBtnRefs.current.set(sec.id, el);
                        else sectionBtnRefs.current.delete(sec.id);
                      }}
                      type="button"
                      aria-current={isSelected ? 'true' : undefined}
                      data-selected={isSelected ? 'true' : undefined}
                      onClick={() => onFocusSection(sec.id)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-[5px] text-xs transition-colors flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'bg-[#3E3E3E] text-[#FFFFFF] font-medium'
                          : 'text-[#3E3E3E] hover:bg-[#F4F4F4]'
                      }`}
                    >
                      <span className="truncate">{sec.title}</span>
                      <span
                        className={`text-[11px] tabular-nums shrink-0 ${
                          isSelected ? 'text-[#D4D4D4]' : 'text-[#8A8A8A]'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Local Diagrams */}
        <div className="px-3.5 py-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold text-[#757575]">
              Saved Diagrams ({diagrams.length})
            </span>
            <button
              type="button"
              aria-label="New blank diagram"
              onClick={onCreateDiagram}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#3E3E3E] hover:underline"
            >
              <FilePlus2 className="w-3 h-3" />
              New
            </button>
          </div>

          <ul className="space-y-1">
            {diagrams.map((d) => {
              const isActive = d.id === activeDiagram.id;
              const isConfirming = pendingDeleteId === d.id;
              return (
                <li
                  key={d.id}
                  className={`rounded-[5px] border transition-colors ${
                    isActive
                      ? 'border-[#3E3E3E] bg-[#FAFAFA]'
                      : 'border-transparent hover:bg-[#F5F5F5]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 px-2.5 py-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setPendingDeleteId(null);
                        onSelectDiagram(d.id);
                      }}
                      className="flex-1 min-w-0 text-left"
                    >
                      <p className="text-xs font-medium text-[#3E3E3E] truncate">{d.name}</p>
                      <p className="text-[11px] text-[#8A8A8A] tabular-nums">
                        {d.nodes.length} nodes · {d.edges.length} links
                      </p>
                    </button>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        aria-label={`Duplicate ${d.name}`}
                        title="Duplicate diagram"
                        onClick={() => onDuplicateDiagram(d.id)}
                        className="p-1 text-[#757575] hover:text-[#3E3E3E] rounded-[4px] hover:bg-[#EAEAEA]"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      {diagrams.length > 1 && (
                        <button
                          type="button"
                          aria-label={`Delete ${d.name}`}
                          title="Delete diagram"
                          onClick={() =>
                            setPendingDeleteId(isConfirming ? null : d.id)
                          }
                          className="p-1 text-[#757575] hover:text-[#3E3E3E] rounded-[4px] hover:bg-[#EAEAEA]"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {isConfirming && (
                    <div className="px-2.5 pb-2 flex items-center justify-between gap-2 border-t border-[#EAEAEA] pt-1.5">
                      <span className="text-[11px] text-[#5A5A5A]">Delete diagram?</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(null)}
                          className="px-2 py-0.5 text-[11px] text-[#5A5A5A] hover:text-[#3E3E3E]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPendingDeleteId(null);
                            onDeleteDiagram(d.id);
                          }}
                          className="px-2 py-0.5 text-[11px] font-medium bg-[#3E3E3E] text-[#FFFFFF] rounded-[4px]"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </aside>
  );
}
