// ============================================================================
// ARIA Manager - Accessibility Attributes Generator
// ============================================================================

// Types imported for documentation purposes
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import type { RowNode as _RowNode, ColumnDef as _ColumnDef, GridApi as _GridApi } from '../types';

// ============================================================================
// Types
// ============================================================================

export interface GridAriaProps {
  role: 'grid';
  'aria-label': string;
  'aria-describedby'?: string;
  'aria-rowcount': number;
  'aria-colcount': number;
  'aria-multiselectable'?: boolean;
  'aria-readonly'?: boolean;
  'aria-busy'?: boolean;
}

export interface RowAriaProps {
  role: 'row';
  'aria-rowindex': number;
  'aria-selected'?: boolean;
  'aria-expanded'?: boolean;
  'aria-level'?: number;
  'aria-setsize'?: number;
  'aria-posinset'?: number;
}

export interface CellAriaProps {
  role: 'gridcell' | 'columnheader' | 'rowheader';
  'aria-colindex': number;
  'aria-rowindex'?: number;
  'aria-selected'?: boolean;
  'aria-readonly'?: boolean;
  'aria-required'?: boolean;
  'aria-invalid'?: boolean | 'grammar' | 'spelling';
  'aria-describedby'?: string;
  'aria-labelledby'?: string;
  'aria-sort'?: 'ascending' | 'descending' | 'none' | 'other';
  'aria-expanded'?: boolean;
  'aria-haspopup'?: boolean | 'menu' | 'listbox' | 'tree' | 'grid' | 'dialog';
}

export interface AriaManagerConfig {
  /** Grid label for screen readers */
  gridLabel?: string;
  /** ID of element describing the grid */
  gridDescribedBy?: string;
  /** Enable live regions for updates */
  enableLiveRegion?: boolean;
  /** Politeness level for live region */
  liveRegionPoliteness?: 'polite' | 'assertive';
  /** Announce row count changes */
  announceRowCount?: boolean;
  /** Announce selection changes */
  announceSelection?: boolean;
  /** Announce sort changes */
  announceSort?: boolean;
  /** Announce filter changes */
  announceFilter?: boolean;
}

// ============================================================================
// ARIA Manager Class
// ============================================================================

export class AriaManager {
  private config: Required<AriaManagerConfig>;
  private liveRegion: HTMLElement | null = null;
  private announcementQueue: string[] = [];
  private isProcessingQueue: boolean = false;

  constructor(config: AriaManagerConfig = {}) {
    this.config = {
      gridLabel: 'Data Grid',
      gridDescribedBy: '',
      enableLiveRegion: true,
      liveRegionPoliteness: 'polite',
      announceRowCount: true,
      announceSelection: true,
      announceSort: true,
      announceFilter: true,
      ...config,
    };
  }

  /**
   * Initialize ARIA manager
   */
  init(container: HTMLElement): void {
    if (this.config.enableLiveRegion) {
      this.createLiveRegion(container);
    }
  }

  /**
   * Destroy ARIA manager
   */
  destroy(): void {
    if (this.liveRegion) {
      this.liveRegion.remove();
      this.liveRegion = null;
    }
  }

  /**
   * Create live region for announcements
   */
  private createLiveRegion(container: HTMLElement): void {
    this.liveRegion = document.createElement('div');
    this.liveRegion.setAttribute('aria-live', this.config.liveRegionPoliteness);
    this.liveRegion.setAttribute('aria-atomic', 'true');
    this.liveRegion.setAttribute('role', 'status');
    this.liveRegion.className = 'og-aria-live-region sr-only';
    this.liveRegion.style.cssText = `
      position: absolute;
      width: 1px;
      height: 1px;
      margin: -1px;
      padding: 0;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    `;
    container.appendChild(this.liveRegion);
  }

  /**
   * Announce message to screen readers
   */
  announce(message: string, priority: 'polite' | 'assertive' = 'polite'): void {
    if (!this.config.enableLiveRegion || !this.liveRegion) return;

    // Add to queue
    if (priority === 'assertive') {
      this.announcementQueue.unshift(message);
    } else {
      this.announcementQueue.push(message);
    }

    this.processQueue();
  }

  /**
   * Process announcement queue
   */
  private processQueue(): void {
    if (this.isProcessingQueue || this.announcementQueue.length === 0) return;
    if (!this.liveRegion) return;

    this.isProcessingQueue = true;
    const message = this.announcementQueue.shift()!;

    // Clear and update live region
    this.liveRegion.textContent = '';

    requestAnimationFrame(() => {
      if (this.liveRegion) {
        this.liveRegion.textContent = message;
      }

      // Process next message after delay
      setTimeout(() => {
        this.isProcessingQueue = false;
        this.processQueue();
      }, 500);
    });
  }

  // ============================================================================
  // Grid-level ARIA
  // ============================================================================

  /**
   * Get ARIA props for grid container
   */
  getGridAriaProps(options: {
    rowCount: number;
    colCount: number;
    multiSelect?: boolean;
    readonly?: boolean;
    loading?: boolean;
  }): GridAriaProps {
    const props: GridAriaProps = {
      role: 'grid',
      'aria-label': this.config.gridLabel,
      'aria-rowcount': options.rowCount,
      'aria-colcount': options.colCount,
    };

    if (this.config.gridDescribedBy) {
      props['aria-describedby'] = this.config.gridDescribedBy;
    }

    if (options.multiSelect) {
      props['aria-multiselectable'] = true;
    }

    if (options.readonly) {
      props['aria-readonly'] = true;
    }

    if (options.loading) {
      props['aria-busy'] = true;
    }

    return props;
  }

  // ============================================================================
  // Row-level ARIA
  // ============================================================================

  /**
   * Get ARIA props for a row
   */
  getRowAriaProps(options: {
    rowIndex: number;
    isSelected?: boolean;
    isExpanded?: boolean;
    level?: number;
    setSize?: number;
    posInSet?: number;
    isGroup?: boolean;
  }): RowAriaProps {
    const props: RowAriaProps = {
      role: 'row',
      'aria-rowindex': options.rowIndex + 1, // 1-indexed
    };

    if (options.isSelected !== undefined) {
      props['aria-selected'] = options.isSelected;
    }

    if (options.isGroup && options.isExpanded !== undefined) {
      props['aria-expanded'] = options.isExpanded;
    }

    if (options.level !== undefined) {
      props['aria-level'] = options.level + 1; // 1-indexed
    }

    if (options.setSize !== undefined) {
      props['aria-setsize'] = options.setSize;
    }

    if (options.posInSet !== undefined) {
      props['aria-posinset'] = options.posInSet + 1; // 1-indexed
    }

    return props;
  }

  // ============================================================================
  // Cell-level ARIA
  // ============================================================================

  /**
   * Get ARIA props for a cell
   */
  getCellAriaProps(options: {
    colIndex: number;
    rowIndex?: number;
    isHeader?: boolean;
    isRowHeader?: boolean;
    isSelected?: boolean;
    isReadonly?: boolean;
    isRequired?: boolean;
    isInvalid?: boolean;
    invalidType?: 'grammar' | 'spelling';
    describedBy?: string;
    labelledBy?: string;
    sortDirection?: 'asc' | 'desc' | null;
    hasPopup?: boolean | 'menu' | 'listbox' | 'tree' | 'grid' | 'dialog';
    isExpanded?: boolean;
  }): CellAriaProps {
    let role: 'gridcell' | 'columnheader' | 'rowheader' = 'gridcell';
    if (options.isHeader) role = 'columnheader';
    if (options.isRowHeader) role = 'rowheader';

    const props: CellAriaProps = {
      role,
      'aria-colindex': options.colIndex + 1, // 1-indexed
    };

    if (options.rowIndex !== undefined) {
      props['aria-rowindex'] = options.rowIndex + 1;
    }

    if (options.isSelected !== undefined) {
      props['aria-selected'] = options.isSelected;
    }

    if (options.isReadonly) {
      props['aria-readonly'] = true;
    }

    if (options.isRequired) {
      props['aria-required'] = true;
    }

    if (options.isInvalid) {
      props['aria-invalid'] = options.invalidType || true;
    }

    if (options.describedBy) {
      props['aria-describedby'] = options.describedBy;
    }

    if (options.labelledBy) {
      props['aria-labelledby'] = options.labelledBy;
    }

    if (options.sortDirection !== undefined) {
      if (options.sortDirection === 'asc') {
        props['aria-sort'] = 'ascending';
      } else if (options.sortDirection === 'desc') {
        props['aria-sort'] = 'descending';
      } else {
        props['aria-sort'] = 'none';
      }
    }

    if (options.hasPopup) {
      props['aria-haspopup'] = options.hasPopup;
    }

    if (options.isExpanded !== undefined) {
      props['aria-expanded'] = options.isExpanded;
    }

    return props;
  }

  // ============================================================================
  // Announcements
  // ============================================================================

  /**
   * Announce row count change
   */
  announceRowCount(count: number, filtered?: boolean): void {
    if (!this.config.announceRowCount) return;

    let message = `${count} row${count !== 1 ? 's' : ''}`;
    if (filtered) {
      message += ' (filtered)';
    }

    this.announce(message);
  }

  /**
   * Announce selection change
   */
  announceSelection(count: number, total: number): void {
    if (!this.config.announceSelection) return;

    let message: string;
    if (count === 0) {
      message = 'No rows selected';
    } else if (count === total) {
      message = `All ${count} rows selected`;
    } else {
      message = `${count} of ${total} rows selected`;
    }

    this.announce(message);
  }

  /**
   * Announce sort change
   */
  announceSort(columnName: string, direction: 'asc' | 'desc' | null): void {
    if (!this.config.announceSort) return;

    let message: string;
    if (direction === null) {
      message = `Sorting cleared for ${columnName}`;
    } else {
      message = `Sorted by ${columnName} ${direction === 'asc' ? 'ascending' : 'descending'}`;
    }

    this.announce(message);
  }

  /**
   * Announce filter change
   */
  announceFilter(columnName: string, isActive: boolean, resultCount?: number): void {
    if (!this.config.announceFilter) return;

    let message: string;
    if (isActive) {
      message = `Filter applied to ${columnName}`;
      if (resultCount !== undefined) {
        message += `, ${resultCount} result${resultCount !== 1 ? 's' : ''}`;
      }
    } else {
      message = `Filter cleared for ${columnName}`;
    }

    this.announce(message);
  }

  /**
   * Announce cell value
   */
  announceCellValue(
    columnName: string,
    value: any,
    rowIndex: number
  ): void {
    const displayValue = value === null || value === undefined ? 'empty' : String(value);
    const message = `Row ${rowIndex + 1}, ${columnName}: ${displayValue}`;
    this.announce(message);
  }

  /**
   * Announce edit start
   */
  announceEditStart(columnName: string, currentValue: any): void {
    const displayValue = currentValue === null || currentValue === undefined ? 'empty' : String(currentValue);
    this.announce(`Editing ${columnName}, current value: ${displayValue}`);
  }

  /**
   * Announce edit complete
   */
  announceEditComplete(columnName: string, newValue: any, success: boolean): void {
    if (success) {
      const displayValue = newValue === null || newValue === undefined ? 'cleared' : String(newValue);
      this.announce(`${columnName} updated to: ${displayValue}`);
    } else {
      this.announce(`Edit cancelled for ${columnName}`);
    }
  }

  /**
   * Announce validation error
   */
  announceValidationError(columnName: string, errorMessage: string): void {
    this.announce(`Error in ${columnName}: ${errorMessage}`, 'assertive');
  }

  /**
   * Announce group expand/collapse
   */
  announceGroupToggle(groupName: string, isExpanded: boolean, childCount: number): void {
    const action = isExpanded ? 'expanded' : 'collapsed';
    this.announce(`Group ${groupName} ${action}, ${childCount} item${childCount !== 1 ? 's' : ''}`);
  }

  /**
   * Announce loading state
   */
  announceLoading(isLoading: boolean): void {
    if (isLoading) {
      this.announce('Loading data...');
    } else {
      this.announce('Data loaded');
    }
  }

  /**
   * Announce page change
   */
  announcePageChange(currentPage: number, totalPages: number): void {
    this.announce(`Page ${currentPage} of ${totalPages}`);
  }

  /**
   * Update config
   */
  updateConfig(config: Partial<AriaManagerConfig>): void {
    Object.assign(this.config, config);
  }
}

// ============================================================================
// React Hook
// ============================================================================

import { useRef, useCallback, useEffect } from 'react';

export function useAriaManager(
  containerRef: React.RefObject<HTMLElement>,
  config?: AriaManagerConfig
) {
  const managerRef = useRef<AriaManager | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    managerRef.current = new AriaManager(config);
    managerRef.current.init(containerRef.current);

    return () => {
      managerRef.current?.destroy();
    };
  }, [containerRef.current]);

  const announce = useCallback((message: string, priority?: 'polite' | 'assertive') => {
    managerRef.current?.announce(message, priority);
  }, []);

  return {
    manager: managerRef.current,
    announce,
    getGridAriaProps: managerRef.current?.getGridAriaProps.bind(managerRef.current),
    getRowAriaProps: managerRef.current?.getRowAriaProps.bind(managerRef.current),
    getCellAriaProps: managerRef.current?.getCellAriaProps.bind(managerRef.current),
  };
}

// ============================================================================
// Singleton for global usage
// ============================================================================

export const ariaManager = new AriaManager();

export default AriaManager;
