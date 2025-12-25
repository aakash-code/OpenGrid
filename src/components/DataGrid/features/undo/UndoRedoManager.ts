// ============================================================================
// Undo/Redo Manager - Transaction-Based Change Tracking
// ============================================================================

// ============================================================================
// Types
// ============================================================================

export type ActionType =
  | 'CELL_EDIT'
  | 'ROW_ADD'
  | 'ROW_DELETE'
  | 'ROW_UPDATE'
  | 'ROWS_ADD'
  | 'ROWS_DELETE'
  | 'PASTE'
  | 'FILL'
  | 'CLEAR'
  | 'SORT'
  | 'FILTER'
  | 'GROUP'
  | 'COLUMN_MOVE'
  | 'COLUMN_RESIZE'
  | 'COLUMN_VISIBILITY'
  | 'CUSTOM';

export interface UndoAction<T = any> {
  /** Unique action ID */
  id: string;
  /** Action type */
  type: ActionType;
  /** Timestamp */
  timestamp: number;
  /** Description for UI */
  description: string;
  /** Data before the change */
  beforeState: T;
  /** Data after the change */
  afterState: T;
  /** Affected row IDs */
  affectedRowIds?: string[];
  /** Affected column fields */
  affectedFields?: string[];
  /** Custom metadata */
  metadata?: Record<string, any>;
}

export interface Transaction {
  /** Transaction ID */
  id: string;
  /** Actions in this transaction */
  actions: UndoAction[];
  /** Transaction description */
  description: string;
  /** Timestamp */
  timestamp: number;
  /** Is transaction complete */
  complete: boolean;
}

export interface UndoRedoState {
  /** Can undo */
  canUndo: boolean;
  /** Can redo */
  canRedo: boolean;
  /** Undo stack size */
  undoStackSize: number;
  /** Redo stack size */
  redoStackSize: number;
  /** Current transaction */
  currentTransaction: Transaction | null;
  /** Last action description */
  lastActionDescription: string | null;
}

export interface UndoRedoConfig {
  /** Maximum stack size */
  maxStackSize?: number;
  /** Enable transaction batching */
  enableTransactions?: boolean;
  /** Auto-commit transaction timeout (ms) */
  transactionTimeout?: number;
  /** Actions to exclude from undo */
  excludedActions?: ActionType[];
  /** Custom undo handler */
  onUndo?: (action: UndoAction) => Promise<void> | void;
  /** Custom redo handler */
  onRedo?: (action: UndoAction) => Promise<void> | void;
  /** On state change */
  onStateChange?: (state: UndoRedoState) => void;
}

// ============================================================================
// Undo/Redo Manager Class
// ============================================================================

export class UndoRedoManager<T = any> {
  private undoStack: Transaction[] = [];
  private redoStack: Transaction[] = [];
  private currentTransaction: Transaction | null = null;
  private transactionTimer: ReturnType<typeof setTimeout> | null = null;
  private config: Required<UndoRedoConfig>;
  private idCounter = 0;
  private listeners: Set<(state: UndoRedoState) => void> = new Set();

  constructor(config: UndoRedoConfig = {}) {
    this.config = {
      maxStackSize: 100,
      enableTransactions: true,
      transactionTimeout: 1000,
      excludedActions: [],
      onUndo: () => {},
      onRedo: () => {},
      onStateChange: () => {},
      ...config,
    };
  }

  /**
   * Generate unique ID
   */
  private generateId(): string {
    return `action_${++this.idCounter}_${Date.now()}`;
  }

  /**
   * Get current state
   */
  getState(): UndoRedoState {
    return {
      canUndo: this.undoStack.length > 0,
      canRedo: this.redoStack.length > 0,
      undoStackSize: this.undoStack.length,
      redoStackSize: this.redoStack.length,
      currentTransaction: this.currentTransaction,
      lastActionDescription: this.undoStack.length > 0
        ? this.undoStack[this.undoStack.length - 1].description
        : null,
    };
  }

  /**
   * Notify state change
   */
  private notifyStateChange(): void {
    const state = this.getState();
    this.config.onStateChange(state);
    for (const listener of this.listeners) {
      listener(state);
    }
  }

  /**
   * Subscribe to state changes
   */
  subscribe(listener: (state: UndoRedoState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Start a new transaction
   */
  beginTransaction(description: string = 'Transaction'): string {
    if (this.currentTransaction) {
      this.commitTransaction();
    }

    this.currentTransaction = {
      id: this.generateId(),
      actions: [],
      description,
      timestamp: Date.now(),
      complete: false,
    };

    // Set auto-commit timer
    if (this.config.transactionTimeout > 0) {
      this.transactionTimer = setTimeout(() => {
        this.commitTransaction();
      }, this.config.transactionTimeout);
    }

    return this.currentTransaction.id;
  }

  /**
   * Commit current transaction
   */
  commitTransaction(): void {
    if (this.transactionTimer) {
      clearTimeout(this.transactionTimer);
      this.transactionTimer = null;
    }

    if (!this.currentTransaction || this.currentTransaction.actions.length === 0) {
      this.currentTransaction = null;
      return;
    }

    this.currentTransaction.complete = true;
    this.pushToUndoStack(this.currentTransaction);
    this.currentTransaction = null;
    this.notifyStateChange();
  }

  /**
   * Rollback current transaction
   */
  rollbackTransaction(): void {
    if (this.transactionTimer) {
      clearTimeout(this.transactionTimer);
      this.transactionTimer = null;
    }

    this.currentTransaction = null;
  }

  /**
   * Push transaction to undo stack
   */
  private pushToUndoStack(transaction: Transaction): void {
    this.undoStack.push(transaction);

    // Enforce max stack size
    while (this.undoStack.length > this.config.maxStackSize) {
      this.undoStack.shift();
    }

    // Clear redo stack on new action
    this.redoStack = [];
  }

  /**
   * Record an action
   */
  recordAction(
    type: ActionType,
    beforeState: T,
    afterState: T,
    options: {
      description?: string;
      affectedRowIds?: string[];
      affectedFields?: string[];
      metadata?: Record<string, any>;
    } = {}
  ): string | null {
    // Check if action type is excluded
    if (this.config.excludedActions.includes(type)) {
      return null;
    }

    const action: UndoAction<T> = {
      id: this.generateId(),
      type,
      timestamp: Date.now(),
      description: options.description || this.getDefaultDescription(type),
      beforeState,
      afterState,
      affectedRowIds: options.affectedRowIds,
      affectedFields: options.affectedFields,
      metadata: options.metadata,
    };

    // Add to current transaction or create new one
    if (this.config.enableTransactions) {
      if (!this.currentTransaction) {
        this.beginTransaction(action.description);
      }
      this.currentTransaction!.actions.push(action);

      // Reset auto-commit timer
      if (this.transactionTimer) {
        clearTimeout(this.transactionTimer);
        this.transactionTimer = setTimeout(() => {
          this.commitTransaction();
        }, this.config.transactionTimeout);
      }
    } else {
      // Direct push without transaction
      const transaction: Transaction = {
        id: this.generateId(),
        actions: [action],
        description: action.description,
        timestamp: Date.now(),
        complete: true,
      };
      this.pushToUndoStack(transaction);
      this.notifyStateChange();
    }

    return action.id;
  }

  /**
   * Get default description for action type
   */
  private getDefaultDescription(type: ActionType): string {
    switch (type) {
      case 'CELL_EDIT': return 'Edit cell';
      case 'ROW_ADD': return 'Add row';
      case 'ROW_DELETE': return 'Delete row';
      case 'ROW_UPDATE': return 'Update row';
      case 'ROWS_ADD': return 'Add rows';
      case 'ROWS_DELETE': return 'Delete rows';
      case 'PASTE': return 'Paste';
      case 'FILL': return 'Fill cells';
      case 'CLEAR': return 'Clear cells';
      case 'SORT': return 'Sort';
      case 'FILTER': return 'Filter';
      case 'GROUP': return 'Group';
      case 'COLUMN_MOVE': return 'Move column';
      case 'COLUMN_RESIZE': return 'Resize column';
      case 'COLUMN_VISIBILITY': return 'Toggle column visibility';
      default: return 'Action';
    }
  }

  /**
   * Record cell edit
   */
  recordCellEdit(
    rowId: string,
    field: string,
    oldValue: any,
    newValue: any
  ): string | null {
    return this.recordAction(
      'CELL_EDIT',
      { rowId, field, value: oldValue } as any,
      { rowId, field, value: newValue } as any,
      {
        description: `Edit ${field}`,
        affectedRowIds: [rowId],
        affectedFields: [field],
      }
    );
  }

  /**
   * Record row addition
   */
  recordRowAdd(rowData: any, rowId: string): string | null {
    return this.recordAction(
      'ROW_ADD',
      null as any,
      { rowId, data: rowData } as any,
      {
        description: 'Add row',
        affectedRowIds: [rowId],
      }
    );
  }

  /**
   * Record row deletion
   */
  recordRowDelete(rowData: any, rowId: string, rowIndex: number): string | null {
    return this.recordAction(
      'ROW_DELETE',
      { rowId, data: rowData, index: rowIndex } as any,
      null as any,
      {
        description: 'Delete row',
        affectedRowIds: [rowId],
      }
    );
  }

  /**
   * Record paste operation
   */
  recordPaste(
    cells: Array<{ rowId: string; field: string; oldValue: any; newValue: any }>
  ): string | null {
    const rowIds = [...new Set(cells.map(c => c.rowId))];
    const fields = [...new Set(cells.map(c => c.field))];

    return this.recordAction(
      'PASTE',
      cells.map(c => ({ rowId: c.rowId, field: c.field, value: c.oldValue })) as any,
      cells.map(c => ({ rowId: c.rowId, field: c.field, value: c.newValue })) as any,
      {
        description: `Paste ${cells.length} cells`,
        affectedRowIds: rowIds,
        affectedFields: fields,
      }
    );
  }

  /**
   * Undo last action
   */
  async undo(): Promise<UndoAction[] | null> {
    // Commit any pending transaction first
    if (this.currentTransaction) {
      this.commitTransaction();
    }

    if (this.undoStack.length === 0) {
      return null;
    }

    const transaction = this.undoStack.pop()!;

    // Execute undo for each action in reverse order
    const actions = [...transaction.actions].reverse();

    for (const action of actions) {
      await this.config.onUndo(action);
    }

    // Push to redo stack
    this.redoStack.push(transaction);

    this.notifyStateChange();
    return actions;
  }

  /**
   * Redo last undone action
   */
  async redo(): Promise<UndoAction[] | null> {
    if (this.redoStack.length === 0) {
      return null;
    }

    const transaction = this.redoStack.pop()!;

    // Execute redo for each action
    for (const action of transaction.actions) {
      await this.config.onRedo(action);
    }

    // Push back to undo stack
    this.undoStack.push(transaction);

    this.notifyStateChange();
    return transaction.actions;
  }

  /**
   * Check if can undo
   */
  canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  /**
   * Check if can redo
   */
  canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  /**
   * Get undo stack
   */
  getUndoStack(): Transaction[] {
    return [...this.undoStack];
  }

  /**
   * Get redo stack
   */
  getRedoStack(): Transaction[] {
    return [...this.redoStack];
  }

  /**
   * Clear all history
   */
  clear(): void {
    this.undoStack = [];
    this.redoStack = [];
    this.currentTransaction = null;

    if (this.transactionTimer) {
      clearTimeout(this.transactionTimer);
      this.transactionTimer = null;
    }

    this.notifyStateChange();
  }

  /**
   * Get action by ID
   */
  getAction(actionId: string): UndoAction | null {
    for (const transaction of [...this.undoStack, ...this.redoStack]) {
      const action = transaction.actions.find(a => a.id === actionId);
      if (action) return action;
    }
    return null;
  }

  /**
   * Destroy manager
   */
  destroy(): void {
    this.clear();
    this.listeners.clear();
  }
}

// ============================================================================
// React Hook
// ============================================================================

import { useRef, useState, useEffect, useCallback } from 'react';

export function useUndoRedo<T = any>(
  config?: UndoRedoConfig,
  applyUndo?: (action: UndoAction<T>) => void,
  applyRedo?: (action: UndoAction<T>) => void
) {
  const managerRef = useRef<UndoRedoManager<T> | null>(null);
  const [state, setState] = useState<UndoRedoState>({
    canUndo: false,
    canRedo: false,
    undoStackSize: 0,
    redoStackSize: 0,
    currentTransaction: null,
    lastActionDescription: null,
  });

  useEffect(() => {
    managerRef.current = new UndoRedoManager<T>({
      ...config,
      onUndo: applyUndo,
      onRedo: applyRedo,
    });

    const unsubscribe = managerRef.current.subscribe(setState);

    return () => {
      unsubscribe();
      managerRef.current?.destroy();
    };
  }, []);

  const undo = useCallback(async () => {
    return managerRef.current?.undo() ?? null;
  }, []);

  const redo = useCallback(async () => {
    return managerRef.current?.redo() ?? null;
  }, []);

  const recordAction = useCallback((
    type: ActionType,
    beforeState: T,
    afterState: T,
    options?: {
      description?: string;
      affectedRowIds?: string[];
      affectedFields?: string[];
      metadata?: Record<string, any>;
    }
  ) => {
    return managerRef.current?.recordAction(type, beforeState, afterState, options) ?? null;
  }, []);

  const recordCellEdit = useCallback((
    rowId: string,
    field: string,
    oldValue: any,
    newValue: any
  ) => {
    return managerRef.current?.recordCellEdit(rowId, field, oldValue, newValue) ?? null;
  }, []);

  const beginTransaction = useCallback((description?: string) => {
    return managerRef.current?.beginTransaction(description) ?? null;
  }, []);

  const commitTransaction = useCallback(() => {
    managerRef.current?.commitTransaction();
  }, []);

  const rollbackTransaction = useCallback(() => {
    managerRef.current?.rollbackTransaction();
  }, []);

  const clear = useCallback(() => {
    managerRef.current?.clear();
  }, []);

  return {
    ...state,
    undo,
    redo,
    recordAction,
    recordCellEdit,
    beginTransaction,
    commitTransaction,
    rollbackTransaction,
    clear,
    manager: managerRef.current,
  };
}

// ============================================================================
// Keyboard Shortcut Integration
// ============================================================================

export function setupUndoRedoKeyboardShortcuts(
  container: HTMLElement,
  manager: UndoRedoManager
): () => void {
  const handleKeyDown = async (e: KeyboardEvent) => {
    const isCtrlOrMeta = e.ctrlKey || e.metaKey;

    if (isCtrlOrMeta && e.key === 'z' && !e.shiftKey) {
      e.preventDefault();
      await manager.undo();
    } else if (
      (isCtrlOrMeta && e.key === 'y') ||
      (isCtrlOrMeta && e.shiftKey && e.key === 'z')
    ) {
      e.preventDefault();
      await manager.redo();
    }
  };

  container.addEventListener('keydown', handleKeyDown);

  return () => {
    container.removeEventListener('keydown', handleKeyDown);
  };
}

export default UndoRedoManager;
