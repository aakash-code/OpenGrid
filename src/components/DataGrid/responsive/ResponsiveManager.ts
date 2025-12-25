// ============================================================================
// Responsive Manager - Breakpoint Detection & Column Prioritization
// ============================================================================

import type { ColumnDef } from '../types';

// ============================================================================
// Types
// ============================================================================

export type Breakpoint = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl';

export interface BreakpointConfig {
  xs: number;  // < 480px
  sm: number;  // >= 480px
  md: number;  // >= 768px
  lg: number;  // >= 1024px
  xl: number;  // >= 1280px
  xxl: number; // >= 1536px
}

export interface ResponsiveConfig {
  /** Custom breakpoint widths */
  breakpoints?: Partial<BreakpointConfig>;
  /** Enable responsive mode */
  enabled?: boolean;
  /** Minimum columns to show */
  minColumns?: number;
  /** Default column priority (higher = shown first) */
  defaultPriority?: number;
  /** Auto-hide columns based on priority */
  autoHideColumns?: boolean;
  /** Stack columns on mobile */
  stackOnMobile?: boolean;
  /** Mobile breakpoint for card view */
  mobileBreakpoint?: Breakpoint;
}

export interface ResponsiveState {
  currentBreakpoint: Breakpoint;
  width: number;
  height: number;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  visibleColumns: string[];
  hiddenColumns: string[];
}

export interface ColumnPriority {
  field: string;
  priority: number;
  minBreakpoint?: Breakpoint;
  hideOnBreakpoints?: Breakpoint[];
}

// ============================================================================
// Default Breakpoints
// ============================================================================

const DEFAULT_BREAKPOINTS: BreakpointConfig = {
  xs: 0,
  sm: 480,
  md: 768,
  lg: 1024,
  xl: 1280,
  xxl: 1536,
};

const BREAKPOINT_ORDER: Breakpoint[] = ['xs', 'sm', 'md', 'lg', 'xl', 'xxl'];

// ============================================================================
// Responsive Manager Class
// ============================================================================

export class ResponsiveManager {
  private config: Required<ResponsiveConfig>;
  private breakpoints: BreakpointConfig;
  private columns: ColumnDef[] = [];
  private columnPriorities: Map<string, ColumnPriority> = new Map();
  private state: ResponsiveState;
  private resizeObserver: ResizeObserver | null = null;
  private container: HTMLElement | null = null;
  private listeners: Set<(state: ResponsiveState) => void> = new Set();

  constructor(config: ResponsiveConfig = {}) {
    this.config = {
      breakpoints: {},
      enabled: true,
      minColumns: 1,
      defaultPriority: 50,
      autoHideColumns: true,
      stackOnMobile: true,
      mobileBreakpoint: 'sm',
      ...config,
    };

    this.breakpoints = { ...DEFAULT_BREAKPOINTS, ...this.config.breakpoints };

    this.state = {
      currentBreakpoint: 'lg',
      width: typeof window !== 'undefined' ? window.innerWidth : 1024,
      height: typeof window !== 'undefined' ? window.innerHeight : 768,
      isMobile: false,
      isTablet: false,
      isDesktop: true,
      visibleColumns: [],
      hiddenColumns: [],
    };
  }

  /**
   * Initialize with container element
   */
  init(container: HTMLElement, columns: ColumnDef[]): void {
    this.container = container;
    this.columns = columns;

    // Initialize column priorities
    this.initColumnPriorities(columns);

    // Set up resize observer
    this.resizeObserver = new ResizeObserver(this.handleResize.bind(this));
    this.resizeObserver.observe(container);

    // Initial measurement
    this.measure();
  }

  /**
   * Destroy manager
   */
  destroy(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.container = null;
    this.listeners.clear();
  }

  /**
   * Initialize column priorities from column definitions
   */
  private initColumnPriorities(columns: ColumnDef[]): void {
    this.columnPriorities.clear();

    columns.forEach((col, index) => {
      const priority: ColumnPriority = {
        field: col.field,
        priority: (col as any).responsivePriority ?? this.config.defaultPriority - index,
        minBreakpoint: (col as any).minBreakpoint,
        hideOnBreakpoints: (col as any).hideOnBreakpoints,
      };

      this.columnPriorities.set(col.field, priority);
    });
  }

  /**
   * Set column priorities
   */
  setColumnPriorities(priorities: ColumnPriority[]): void {
    for (const priority of priorities) {
      this.columnPriorities.set(priority.field, priority);
    }
    this.updateVisibleColumns();
  }

  /**
   * Handle container resize
   */
  private handleResize(entries: ResizeObserverEntry[]): void {
    const entry = entries[0];
    if (!entry) return;

    const { width, height } = entry.contentRect;
    this.updateState(width, height);
  }

  /**
   * Measure container and update state
   */
  private measure(): void {
    if (!this.container) return;

    const { width, height } = this.container.getBoundingClientRect();
    this.updateState(width, height);
  }

  /**
   * Update responsive state
   */
  private updateState(width: number, height: number): void {
    const breakpoint = this.getBreakpoint(width);
    const mobileBreakpointIndex = BREAKPOINT_ORDER.indexOf(this.config.mobileBreakpoint);
    const currentBreakpointIndex = BREAKPOINT_ORDER.indexOf(breakpoint);

    const isMobile = currentBreakpointIndex <= mobileBreakpointIndex;
    const isTablet = breakpoint === 'md' || breakpoint === 'lg';
    const isDesktop = currentBreakpointIndex >= BREAKPOINT_ORDER.indexOf('lg');

    this.state = {
      currentBreakpoint: breakpoint,
      width,
      height,
      isMobile,
      isTablet,
      isDesktop,
      visibleColumns: [],
      hiddenColumns: [],
    };

    if (this.config.autoHideColumns) {
      this.updateVisibleColumns();
    }

    this.notifyListeners();
  }

  /**
   * Get breakpoint for width
   */
  private getBreakpoint(width: number): Breakpoint {
    if (width >= this.breakpoints.xxl) return 'xxl';
    if (width >= this.breakpoints.xl) return 'xl';
    if (width >= this.breakpoints.lg) return 'lg';
    if (width >= this.breakpoints.md) return 'md';
    if (width >= this.breakpoints.sm) return 'sm';
    return 'xs';
  }

  /**
   * Update visible columns based on current breakpoint
   */
  private updateVisibleColumns(): void {
    if (!this.config.enabled) {
      this.state.visibleColumns = this.columns.map(c => c.field);
      this.state.hiddenColumns = [];
      return;
    }

    const currentBreakpointIndex = BREAKPOINT_ORDER.indexOf(this.state.currentBreakpoint);

    // Sort columns by priority
    const sortedColumns = [...this.columns].sort((a, b) => {
      const priorityA = this.columnPriorities.get(a.field)?.priority ?? 0;
      const priorityB = this.columnPriorities.get(b.field)?.priority ?? 0;
      return priorityB - priorityA;
    });

    const visible: string[] = [];
    const hidden: string[] = [];

    for (const col of sortedColumns) {
      const priority = this.columnPriorities.get(col.field);

      // Check if column should be hidden on this breakpoint
      if (priority?.hideOnBreakpoints?.includes(this.state.currentBreakpoint)) {
        hidden.push(col.field);
        continue;
      }

      // Check minimum breakpoint
      if (priority?.minBreakpoint) {
        const minIndex = BREAKPOINT_ORDER.indexOf(priority.minBreakpoint);
        if (currentBreakpointIndex < minIndex) {
          hidden.push(col.field);
          continue;
        }
      }

      // Check if we have room for more columns
      if (visible.length < this.getMaxColumns()) {
        visible.push(col.field);
      } else {
        hidden.push(col.field);
      }
    }

    // Ensure minimum columns
    while (visible.length < this.config.minColumns && hidden.length > 0) {
      visible.push(hidden.shift()!);
    }

    this.state.visibleColumns = visible;
    this.state.hiddenColumns = hidden;
  }

  /**
   * Get maximum columns for current breakpoint
   */
  private getMaxColumns(): number {
    switch (this.state.currentBreakpoint) {
      case 'xs': return 2;
      case 'sm': return 3;
      case 'md': return 5;
      case 'lg': return 8;
      case 'xl': return 12;
      case 'xxl': return Infinity;
      default: return Infinity;
    }
  }

  /**
   * Get current state
   */
  getState(): ResponsiveState {
    return { ...this.state };
  }

  /**
   * Check if should use mobile card view
   */
  shouldUseMobileView(): boolean {
    return this.config.stackOnMobile && this.state.isMobile;
  }

  /**
   * Get column widths for current breakpoint
   */
  getColumnWidths(): Map<string, number> {
    const widths = new Map<string, number>();
    const availableWidth = this.state.width;
    const visibleCount = this.state.visibleColumns.length;

    if (visibleCount === 0) return widths;

    // Calculate base width
    const baseWidth = Math.floor(availableWidth / visibleCount);

    for (const field of this.state.visibleColumns) {
      const col = this.columns.find(c => c.field === field);

      if (col?.minWidth && baseWidth < col.minWidth) {
        widths.set(field, col.minWidth);
      } else if (col?.maxWidth && baseWidth > col.maxWidth) {
        widths.set(field, col.maxWidth);
      } else {
        widths.set(field, baseWidth);
      }
    }

    return widths;
  }

  /**
   * Subscribe to state changes
   */
  subscribe(listener: (state: ResponsiveState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Notify listeners of state change
   */
  private notifyListeners(): void {
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<ResponsiveConfig>): void {
    Object.assign(this.config, config);
    if (config.breakpoints) {
      this.breakpoints = { ...DEFAULT_BREAKPOINTS, ...config.breakpoints };
    }
    this.measure();
  }

  /**
   * Force recalculation
   */
  refresh(): void {
    this.measure();
  }

  /**
   * Check if a breakpoint is active
   */
  isBreakpoint(breakpoint: Breakpoint): boolean {
    return this.state.currentBreakpoint === breakpoint;
  }

  /**
   * Check if current breakpoint is at least the specified one
   */
  isBreakpointUp(breakpoint: Breakpoint): boolean {
    const currentIndex = BREAKPOINT_ORDER.indexOf(this.state.currentBreakpoint);
    const targetIndex = BREAKPOINT_ORDER.indexOf(breakpoint);
    return currentIndex >= targetIndex;
  }

  /**
   * Check if current breakpoint is at most the specified one
   */
  isBreakpointDown(breakpoint: Breakpoint): boolean {
    const currentIndex = BREAKPOINT_ORDER.indexOf(this.state.currentBreakpoint);
    const targetIndex = BREAKPOINT_ORDER.indexOf(breakpoint);
    return currentIndex <= targetIndex;
  }
}

// ============================================================================
// React Hook
// ============================================================================

import { useRef, useState, useEffect, useCallback } from 'react';

export function useResponsive(
  containerRef: React.RefObject<HTMLElement>,
  columns: ColumnDef[],
  config?: ResponsiveConfig
) {
  const managerRef = useRef<ResponsiveManager | null>(null);
  const [state, setState] = useState<ResponsiveState>({
    currentBreakpoint: 'lg',
    width: 0,
    height: 0,
    isMobile: false,
    isTablet: false,
    isDesktop: true,
    visibleColumns: columns.map(c => c.field),
    hiddenColumns: [],
  });

  useEffect(() => {
    if (!containerRef.current) return;

    managerRef.current = new ResponsiveManager(config);
    managerRef.current.init(containerRef.current, columns);

    const unsubscribe = managerRef.current.subscribe(setState);

    return () => {
      unsubscribe();
      managerRef.current?.destroy();
    };
  }, [containerRef.current, columns]);

  const refresh = useCallback(() => {
    managerRef.current?.refresh();
  }, []);

  const setColumnPriorities = useCallback((priorities: ColumnPriority[]) => {
    managerRef.current?.setColumnPriorities(priorities);
  }, []);

  return {
    ...state,
    refresh,
    setColumnPriorities,
    shouldUseMobileView: managerRef.current?.shouldUseMobileView() ?? false,
    getColumnWidths: () => managerRef.current?.getColumnWidths() ?? new Map(),
    isBreakpoint: (bp: Breakpoint) => managerRef.current?.isBreakpoint(bp) ?? false,
    isBreakpointUp: (bp: Breakpoint) => managerRef.current?.isBreakpointUp(bp) ?? false,
    isBreakpointDown: (bp: Breakpoint) => managerRef.current?.isBreakpointDown(bp) ?? false,
  };
}

export default ResponsiveManager;
