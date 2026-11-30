'use client';

import React, { useMemo, useRef } from 'react';
import type { DiagramDocument, ViewportState } from '@/lib/types';
import { computeBoundsFromItems } from '@/lib/graph-ops';

interface MinimapProps {
  diagram: DiagramDocument;
  viewport: ViewportState;
  containerSize: { width: number; height: number };
  visible: boolean;
  navigatorOpen: boolean;
  inspectorOpen: boolean;
  onViewportChange: (next: ViewportState) => void;
}

const MAP_WIDTH = 160;
const MAP_HEIGHT = 100;
const MAP_PAD = 9;

export function Minimap({
  diagram,
  viewport,
  containerSize,
  visible,
  navigatorOpen,
  inspectorOpen,
  onViewportChange,
}: MinimapProps) {
  const draggingRef = useRef(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const metrics = useMemo(() => {
    const bounds = computeBoundsFromItems(diagram.nodes, diagram.sections);
    if (!bounds) return null;
    const scaleX = (MAP_WIDTH - MAP_PAD * 2) / Math.max(1, bounds.width);
    const scaleY = (MAP_HEIGHT - MAP_PAD * 2) / Math.max(1, bounds.height);
    const scale = Math.min(scaleX, scaleY);
    const offsetX = (MAP_WIDTH - bounds.width * scale) / 2 - bounds.minX * scale;
    const offsetY = (MAP_HEIGHT - bounds.height * scale) / 2 - bounds.minY * scale;
    return { bounds, scale, offsetX, offsetY };
  }, [diagram.nodes, diagram.sections]);

  // Avoid colliding with the centered bottom toolbar when both drawers are open on laptop/desktop widths
  const crowdedByDrawers = navigatorOpen && inspectorOpen && containerSize.width < 1536;
  if (!visible || !metrics || crowdedByDrawers) return null;

  const { scale, offsetX, offsetY } = metrics;

  // Current viewport box in canvas coordinates
  const vpCanvasX = -viewport.x / viewport.zoom;
  const vpCanvasY = -viewport.y / viewport.zoom;
  const vpCanvasW = containerSize.width / viewport.zoom;
  const vpCanvasH = containerSize.height / viewport.zoom;

  const vpMapX = vpCanvasX * scale + offsetX;
  const vpMapY = vpCanvasY * scale + offsetY;
  const vpMapW = Math.max(8, vpCanvasW * scale);
  const vpMapH = Math.max(6, vpCanvasH * scale);

  const centerOnPointer = (clientX: number, clientY: number) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    const canvasX = (localX - offsetX) / scale;
    const canvasY = (localY - offsetY) / scale;
    const leftInset = navigatorOpen && containerSize.width >= 768 ? 280 : 0;
    const rightInset = inspectorOpen && containerSize.width >= 768 ? 292 : 0;
    const centerScreenX = leftInset + Math.max(200, containerSize.width - leftInset - rightInset) / 2;
    onViewportChange({
      ...viewport,
      x: centerScreenX - canvasX * viewport.zoom,
      y: containerSize.height / 2 - canvasY * viewport.zoom,
    });
  };

  return (
    <div
      aria-label="Canvas minimap"
      className={`hidden md:block fixed bottom-5 z-20 bg-[#FFFFFF]/95 border border-[#D4D4D4] rounded-[8px] shadow-[0_2px_10px_rgba(62,62,62,0.06)] overflow-hidden transition-[right] duration-150 ${
        inspectorOpen ? 'right-[308px]' : 'right-5'
      }`}
    >
      <svg
        ref={svgRef}
        width={MAP_WIDTH}
        height={MAP_HEIGHT}
        onPointerDown={(e) => {
          e.stopPropagation();
          draggingRef.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          centerOnPointer(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          centerOnPointer(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          draggingRef.current = false;
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
          }
        }}
        className="block cursor-crosshair"
      >
        {/* Sections */}
        {diagram.sections.map((s) => (
          <rect
            key={s.id}
            x={s.x * scale + offsetX}
            y={s.y * scale + offsetY}
            width={Math.max(2, s.width * scale)}
            height={Math.max(2, s.height * scale)}
            fill="#F4F4F4"
            stroke="#DFDFDF"
            strokeWidth={0.75}
            rx={1.5}
          />
        ))}

        {/* Nodes */}
        {diagram.nodes.map((n) => (
          <rect
            key={n.id}
            x={n.x * scale + offsetX}
            y={n.y * scale + offsetY}
            width={Math.max(2.2, n.width * scale)}
            height={Math.max(1.5, n.height * scale)}
            fill={n.kind === 'entry' ? '#3E3E3E' : '#8A8A8A'}
            rx={0.5}
          />
        ))}

        {/* Viewport indicator */}
        <rect
          x={vpMapX}
          y={vpMapY}
          width={vpMapW}
          height={vpMapH}
          fill="#3E3E3E"
          fillOpacity={0.07}
          stroke="#3E3E3E"
          strokeWidth={1.2}
          rx={1.5}
        />
      </svg>
    </div>
  );
}
