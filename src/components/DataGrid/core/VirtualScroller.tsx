import React, { useCallback, useEffect, useRef, useState, useMemo } from 'react';
import { useGrid } from '../context/GridContext';
import type { RowNode } from '../types';

interface VirtualScrollerProps<T = any> {
  children: (props: { visibleRows: RowNode<T>[]; startIndex: number }) => React.ReactNode;
  rowHeight?: number;
  overscan?: number;
}

export function VirtualScroller<T = any>({
  children,
  rowHeight: defaultRowHeight = 40,
  overscan = 5,
}: VirtualScrollerProps<T>) {
  const { state, options } = useGrid<T>();
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [containerHeight, setContainerHeight] = useState(0);

  const rowHeight = options.rowHeight || defaultRowHeight;
  const { displayedRows } = state;

  // Calculate virtual scroll dimensions
  const totalHeight = displayedRows.length * rowHeight;

  // Calculate visible range
  const startIndex = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
  const endIndex = Math.min(
    displayedRows.length,
    Math.ceil((scrollTop + containerHeight) / rowHeight) + overscan
  );

  const visibleRows = useMemo(() => {
    return displayedRows.slice(startIndex, endIndex);
  }, [displayedRows, startIndex, endIndex]);

  const offsetY = startIndex * rowHeight;

  // Handle scroll
  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  }, []);

  // Handle resize
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const resizeObserver = new ResizeObserver(entries => {
      for (const entry of entries) {
        setContainerHeight(entry.contentRect.height);
      }
    });

    resizeObserver.observe(container);
    setContainerHeight(container.clientHeight);

    return () => {
      resizeObserver.disconnect();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="og-virtual-scroller"
      style={{
        height: '100%',
        overflow: 'auto',
        position: 'relative',
      }}
      onScroll={handleScroll}
    >
      <div
        className="og-virtual-spacer"
        style={{
          height: totalHeight,
          position: 'relative',
        }}
      >
        <div
          className="og-virtual-content"
          style={{
            position: 'absolute',
            top: offsetY,
            left: 0,
            right: 0,
          }}
        >
          {children({ visibleRows, startIndex })}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Horizontal Virtual Scroller for Columns
// ============================================================================

interface HorizontalVirtualScrollerProps {
  children: (props: {
    visibleColumns: { column: any; left: number; width: number }[];
    totalWidth: number;
  }) => React.ReactNode;
  columns: any[];
  columnWidths: Map<string, number>;
  overscan?: number;
}

export function HorizontalVirtualScroller({
  children,
  columns,
  columnWidths,
  overscan = 2,
}: HorizontalVirtualScrollerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollLeft, setScrollLeft] = useState(0);
  const [containerWidth, setContainerWidth] = useState(0);

  // Calculate column positions
  const columnPositions = useMemo(() => {
    const positions: { column: any; left: number; width: number }[] = [];
    let currentLeft = 0;

    columns.forEach(column => {
      const width = columnWidths.get(column.field) || column.width || 150;
      positions.push({ column, left: currentLeft, width });
      currentLeft += width;
    });

    return positions;
  }, [columns, columnWidths]);

  const totalWidth = columnPositions.reduce((sum, pos) => sum + pos.width, 0);

  // Calculate visible columns
  const visibleColumns = useMemo(() => {
    const startX = scrollLeft - (overscan * 150);
    const endX = scrollLeft + containerWidth + (overscan * 150);

    return columnPositions.filter(
      pos => pos.left + pos.width > startX && pos.left < endX
    );
  }, [columnPositions, scrollLeft, containerWidth, overscan]);

  // Handle scroll
  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    setScrollLeft(e.currentTarget.scrollLeft);
  }, []);

  // Handle resize
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const resizeObserver = new ResizeObserver(entries => {
      for (const entry of entries) {
        setContainerWidth(entry.contentRect.width);
      }
    });

    resizeObserver.observe(container);
    setContainerWidth(container.clientWidth);

    return () => {
      resizeObserver.disconnect();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="og-horizontal-virtual-scroller"
      style={{
        overflow: 'auto',
        width: '100%',
      }}
      onScroll={handleScroll}
    >
      {children({ visibleColumns, totalWidth })}
    </div>
  );
}
