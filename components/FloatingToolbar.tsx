'use client';

import React, { useRef, useState } from 'react';
import {
  Diamond,
  Download,
  FolderPlus,
  Hand,
  Maximize2,
  Minus,
  MousePointer2,
  PanelLeft,
  Plus,
  Redo2,
  RotateCcw,
  SlidersHorizontal,
  SquarePlus,
  Undo2,
  Upload,
} from 'lucide-react';
import type { GridStyle, InteractionMode, NodeKind, UserPreferences } from '@/lib/types';

interface TopBarProps {
  diagramName: string;
  nodeCount: number;
  edgeCount: number;
  navigatorOpen: boolean;
  onToggleNavigator: () => void;
  onRenameDiagram: (nextName: string) => void;
  onAddNode: (kind: NodeKind) => void;
}

export function TopBar({
  diagramName,
  nodeCount,
  edgeCount,
  navigatorOpen,
  onToggleNavigator,
  onRenameDiagram,
  onAddNode,
}: TopBarProps) {
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(diagramName);

  const commitName = () => {
    const trimmed = draftName.trim();
    if (trimmed && trimmed !== diagramName) {
      onRenameDiagram(trimmed);
    } else {
      setDraftName(diagramName);
    }
    setEditingName(false);
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-40 h-12 bg-[#FFFFFF]/95 backdrop-blur-[2px] border-b border-[#E5E5E5] px-4 flex items-center justify-between gap-6">
      {/* Zone 1: Navigator toggle & Diagram title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          aria-label={navigatorOpen ? 'Hide navigator' : 'Open navigator'}
          aria-expanded={navigatorOpen}
          onClick={onToggleNavigator}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-[5px] border transition-colors whitespace-nowrap shrink-0 ${
            navigatorOpen
              ? 'bg-[#3E3E3E] text-[#FFFFFF] border-[#3E3E3E]'
              : 'bg-[#FFFFFF] text-[#3E3E3E] border-[#E0E0E0] hover:border-[#3E3E3E]'
          }`}
        >
          <PanelLeft className="w-3.5 h-3.5" />
          <span>Flows</span>
        </button>

        <span className="h-4 w-px bg-[#E5E5E5] shrink-0" aria-hidden="true" />

        {editingName ? (
          <input
            type="text"
            aria-label="Diagram name"
            autoFocus
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitName();
              if (e.key === 'Escape') {
                setDraftName(diagramName);
                setEditingName(false);
              }
            }}
            className="text-sm font-semibold text-[#3E3E3E] bg-[#FAFAFA] border border-[#3E3E3E] rounded-[4px] px-2 py-0.5 outline-none min-w-[200px]"
          />
        ) : (
          <button
            type="button"
            title="Click to rename diagram"
            onClick={() => {
              setDraftName(diagramName);
              setEditingName(true);
            }}
            className="text-sm font-semibold tracking-[-0.015em] text-[#3E3E3E] hover:underline truncate text-left"
          >
            {diagramName}
          </button>
        )}
      </div>

      {/* Zone 2: Quiet unboxed structural summary */}
      <div className="hidden md:flex items-center gap-2 text-xs text-[#757575] tabular-nums whitespace-nowrap shrink-0">
        <span>{nodeCount} nodes</span>
        <span aria-hidden="true">·</span>
        <span>{edgeCount} links</span>
      </div>

      {/* Zone 3: Single primary action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={() => onAddNode('screen')}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#FFFFFF] bg-[#3E3E3E] rounded-[5px] hover:bg-[#262626] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Node</span>
        </button>
      </div>
    </header>
  );
}

interface BottomDockProps {
  mode: InteractionMode;
  zoom: number;
  canUndo: boolean;
  canRedo: boolean;
  centerOffsetPx: number;
  preferences: UserPreferences;
  onModeChange: (mode: InteractionMode) => void;
  onAddNode: (kind: NodeKind) => void;
  onAddSection: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onFitAll: () => void;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onExportSvg: () => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onResetTaurusDefault: () => void;
}

export function BottomDock({
  mode,
  zoom,
  canUndo,
  canRedo,
  centerOffsetPx,
  preferences,
  onModeChange,
  onAddNode,
  onAddSection,
  onUndo,
  onRedo,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onFitAll,
  onUpdatePreferences,
  onExportSvg,
  onExportJson,
  onImportJson,
  onResetTaurusDefault,
}: BottomDockProps) {
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const gridOptions: Array<{ value: GridStyle; label: string }> = [
    { value: 'dots', label: 'Dots' },
    { value: 'lines', label: 'Lines' },
    { value: 'none', label: 'Blank' },
  ];

  return (
    <div
      style={{
        left: centerOffsetPx === 0 ? '50%' : `calc(50% + ${centerOffsetPx}px)`,
      }}
      className="fixed bottom-4 sm:bottom-5 -translate-x-1/2 z-30 flex flex-col items-center max-w-[calc(100vw-20px)] transition-[left] duration-150"
    >
      {/* Preferences & Data Popover */}
      {prefsOpen && (
        <div
          role="dialog"
          aria-label="Canvas preferences and diagram actions"
          className="mb-2.5 w-[280px] bg-[#FFFFFF] border border-[#D4D4D4] rounded-[8px] shadow-[0_4px_18px_rgba(62,62,62,0.08)] p-4 space-y-4"
        >
          <div className="space-y-1.5">
            <span className="block text-[11px] font-semibold text-[#757575]">Canvas Grid</span>
            <div className="grid grid-cols-3 gap-1">
              {gridOptions.map((g) => {
                const active = preferences.gridStyle === g.value;
                return (
                  <button
                    key={g.value}
                    type="button"
                    onClick={() => onUpdatePreferences({ gridStyle: g.value })}
                    className={`py-1.5 text-xs font-medium rounded-[5px] border transition-colors ${
                      active
                        ? 'bg-[#3E3E3E] text-[#FFFFFF] border-[#3E3E3E]'
                        : 'bg-[#FFFFFF] text-[#3E3E3E] border-[#E0E0E0] hover:border-[#3E3E3E]'
                    }`}
                  >
                    {g.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-[#EFEFEF]">
            <span className="block text-[11px] font-semibold text-[#757575]">Display</span>
            {[
              { key: 'snapToGrid' as const, label: 'Snap to grid' },
              { key: 'showCrossFlowLinks' as const, label: 'Cross-flow links' },
              { key: 'showEdgeLabels' as const, label: 'Connection labels' },
              { key: 'showSections' as const, label: 'Section frames' },
              { key: 'showMinimap' as const, label: 'Minimap' },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between text-xs text-[#3E3E3E] cursor-pointer"
              >
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={preferences[item.key]}
                  onChange={(e) => onUpdatePreferences({ [item.key]: e.target.checked })}
                  className="accent-[#3E3E3E]"
                />
              </label>
            ))}
          </div>

          <div className="space-y-1.5 pt-2 border-t border-[#EFEFEF]">
            <span className="block text-[11px] font-semibold text-[#757575]">Import / Export</span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={onExportSvg}
                className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs font-medium text-[#3E3E3E] border border-[#D4D4D4] rounded-[5px] hover:border-[#3E3E3E]"
              >
                <Download className="w-3.5 h-3.5" />
                SVG
              </button>
              <button
                type="button"
                onClick={onExportJson}
                className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs font-medium text-[#3E3E3E] border border-[#D4D4D4] rounded-[5px] hover:border-[#3E3E3E]"
              >
                <Download className="w-3.5 h-3.5" />
                JSON
              </button>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs font-medium text-[#3E3E3E] border border-[#D4D4D4] rounded-[5px] hover:border-[#3E3E3E]"
            >
              <Upload className="w-3.5 h-3.5" />
              Import JSON Diagram
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onImportJson(file);
                  e.target.value = '';
                  setPrefsOpen(false);
                }
              }}
            />
          </div>

          <div className="pt-2 border-t border-[#EFEFEF]">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs text-[#5A5A5A] hover:text-[#3E3E3E] border border-[#E5E5E5] rounded-[5px] hover:border-[#3E3E3E]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Taurus Default
              </button>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#5A5A5A]">Restore original?</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-2 py-1 text-[11px] text-[#5A5A5A] hover:text-[#3E3E3E]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmReset(false);
                      setPrefsOpen(false);
                      onResetTaurusDefault();
                    }}
                    className="px-2.5 py-1 text-[11px] font-medium bg-[#3E3E3E] text-[#FFFFFF] rounded-[4px]"
                  >
                    Restore
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Floating Minimalist Dock */}
      <div
        role="toolbar"
        aria-label="Canvas controls"
        className="flex items-center gap-0.5 sm:gap-1 bg-[#FFFFFF] border border-[#D4D4D4] rounded-[8px] px-1 sm:px-1.5 py-1 shadow-[0_2px_12px_rgba(62,62,62,0.07)] max-w-full overflow-x-auto"
      >
        {/* Mode Select / Pan */}
        <button
          type="button"
          aria-label="Select tool"
          aria-pressed={mode === 'select'}
          title="Select (V)"
          onClick={() => onModeChange('select')}
          className={`p-2 rounded-[5px] transition-colors ${
            mode === 'select'
              ? 'bg-[#3E3E3E] text-[#FFFFFF]'
              : 'text-[#3E3E3E] hover:bg-[#F2F2F2]'
          }`}
        >
          <MousePointer2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          aria-label="Pan tool"
          aria-pressed={mode === 'pan'}
          title="Pan (H or hold Space)"
          onClick={() => onModeChange('pan')}
          className={`p-2 rounded-[5px] transition-colors ${
            mode === 'pan'
              ? 'bg-[#3E3E3E] text-[#FFFFFF]'
              : 'text-[#3E3E3E] hover:bg-[#F2F2F2]'
          }`}
        >
          <Hand className="w-3.5 h-3.5" />
        </button>

        <span className="h-4 w-px bg-[#E5E5E5] mx-0.5" aria-hidden="true" />

        {/* Creation */}
        <button
          type="button"
          aria-label="Add screen node"
          title="Add Screen Node"
          onClick={() => onAddNode('screen')}
          className="p-2 rounded-[5px] text-[#3E3E3E] hover:bg-[#F2F2F2] transition-colors"
        >
          <SquarePlus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          aria-label="Add decision node"
          title="Add Decision Node"
          onClick={() => onAddNode('decision')}
          className="p-2 rounded-[5px] text-[#3E3E3E] hover:bg-[#F2F2F2] transition-colors"
        >
          <Diamond className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          aria-label="Add section frame"
          title="Add Section Frame"
          onClick={onAddSection}
          className="p-2 rounded-[5px] text-[#3E3E3E] hover:bg-[#F2F2F2] transition-colors"
        >
          <FolderPlus className="w-3.5 h-3.5" />
        </button>

        <span className="h-4 w-px bg-[#E5E5E5] mx-0.5" aria-hidden="true" />

        {/* Undo / Redo */}
        <button
          type="button"
          aria-label="Undo"
          title="Undo (Ctrl+Z)"
          disabled={!canUndo}
          onClick={onUndo}
          className="p-2 rounded-[5px] text-[#3E3E3E] hover:bg-[#F2F2F2] disabled:opacity-30 disabled:pointer-events-none transition-colors"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          aria-label="Redo"
          title="Redo (Ctrl+Shift+Z)"
          disabled={!canRedo}
          onClick={onRedo}
          className="p-2 rounded-[5px] text-[#3E3E3E] hover:bg-[#F2F2F2] disabled:opacity-30 disabled:pointer-events-none transition-colors"
        >
          <Redo2 className="w-3.5 h-3.5" />
        </button>

        <span className="h-4 w-px bg-[#E5E5E5] mx-0.5" aria-hidden="true" />

        {/* Zoom Controls */}
        <button
          type="button"
          aria-label="Zoom out"
          title="Zoom Out (-)"
          onClick={onZoomOut}
          className="p-2 rounded-[5px] text-[#3E3E3E] hover:bg-[#F2F2F2] transition-colors"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          aria-label="Reset zoom to 100 percent"
          title="Reset to 100%"
          onClick={onResetZoom}
          className="px-1.5 py-1 text-[11px] font-medium text-[#3E3E3E] hover:bg-[#F2F2F2] rounded-[4px] tabular-nums min-w-[44px] text-center"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          aria-label="Zoom in"
          title="Zoom In (+)"
          onClick={onZoomIn}
          className="p-2 rounded-[5px] text-[#3E3E3E] hover:bg-[#F2F2F2] transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          aria-label="Fit entire diagram"
          title="Fit All (F)"
          onClick={onFitAll}
          className="p-2 rounded-[5px] text-[#3E3E3E] hover:bg-[#F2F2F2] transition-colors"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>

        <span className="h-4 w-px bg-[#E5E5E5] mx-0.5" aria-hidden="true" />

        {/* Preferences */}
        <button
          type="button"
          aria-label="Preferences and export"
          aria-expanded={prefsOpen}
          title="Preferences & Export"
          onClick={() => {
            setPrefsOpen((prev) => !prev);
            setConfirmReset(false);
          }}
          className={`p-2 rounded-[5px] transition-colors ${
            prefsOpen
              ? 'bg-[#3E3E3E] text-[#FFFFFF]'
              : 'text-[#3E3E3E] hover:bg-[#F2F2F2]'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
