import { useEffect, useRef, useState } from 'react';
import { useGrid } from '../../context/GridContext';
import type { ContextMenuItem, RowNode, ColumnDef } from '../../types';
import { copySelectedCellsToClipboard, copySelectedRowsToClipboard, pasteFromClipboard } from '../clipboard/Clipboard';
import { exportDataAsExcel, exportDataAsCsv } from '../export/ExcelExport';
import clsx from 'clsx';

export function ContextMenu<T = any>() {
  const { state, dispatch, options, api, columnApi } = useGrid<T>();
  const menuRef = useRef<HTMLDivElement>(null);
  const { contextMenu } = state;

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        dispatch({
          type: 'SET_CONTEXT_MENU',
          payload: { ...contextMenu, visible: false },
        });
      }
    };

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        dispatch({
          type: 'SET_CONTEXT_MENU',
          payload: { ...contextMenu, visible: false },
        });
      }
    };

    if (contextMenu.visible) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleEscape);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [contextMenu.visible, dispatch]);

  // Position adjustment to keep menu in viewport
  useEffect(() => {
    if (contextMenu.visible && menuRef.current) {
      const menu = menuRef.current;
      const rect = menu.getBoundingClientRect();
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;

      let { x, y } = contextMenu;

      if (x + rect.width > viewportWidth) {
        x = viewportWidth - rect.width - 10;
      }

      if (y + rect.height > viewportHeight) {
        y = viewportHeight - rect.height - 10;
      }

      menu.style.left = `${x}px`;
      menu.style.top = `${y}px`;
    }
  }, [contextMenu]);

  if (!contextMenu.visible) {
    return null;
  }

  // Build menu items
  const menuItems = buildMenuItems(contextMenu, state, api, columnApi, options, dispatch);

  return (
    <div
      ref={menuRef}
      className="og-context-menu"
      style={{
        position: 'fixed',
        left: contextMenu.x,
        top: contextMenu.y,
        zIndex: 10000,
      }}
    >
      {menuItems.map((item, index) => (
        <ContextMenuItemComponent
          key={index}
          item={item}
          onClose={() => {
            dispatch({
              type: 'SET_CONTEXT_MENU',
              payload: { ...contextMenu, visible: false },
            });
          }}
        />
      ))}
    </div>
  );
}

// ============================================================================
// Context Menu Item Component
// ============================================================================

interface ContextMenuItemComponentProps {
  item: ContextMenuItem;
  onClose: () => void;
}

function ContextMenuItemComponent({ item, onClose }: ContextMenuItemComponentProps) {
  const [showSubMenu, setShowSubMenu] = useState(false);

  if (item.separator) {
    return <div className="og-context-menu-separator" />;
  }

  const handleClick = () => {
    if (item.disabled) return;
    if (item.subMenu && item.subMenu.length > 0) {
      setShowSubMenu(!showSubMenu);
      return;
    }
    item.action?.();
    onClose();
  };

  return (
    <div
      className={clsx('og-context-menu-item', item.cssClasses, {
        'og-context-menu-item-disabled': item.disabled,
        'og-context-menu-item-checked': item.checked,
        'og-context-menu-item-has-submenu': item.subMenu && item.subMenu.length > 0,
      })}
      onClick={handleClick}
      onMouseEnter={() => item.subMenu && setShowSubMenu(true)}
      onMouseLeave={() => item.subMenu && setShowSubMenu(false)}
      title={item.tooltip}
    >
      {item.icon && <span className="og-context-menu-icon">{item.icon}</span>}
      <span className="og-context-menu-label">{item.name}</span>
      {item.shortcut && <span className="og-context-menu-shortcut">{item.shortcut}</span>}
      {item.checked !== undefined && (
        <span className="og-context-menu-check">{item.checked ? '✓' : ''}</span>
      )}
      {item.subMenu && item.subMenu.length > 0 && (
        <span className="og-context-menu-arrow">▶</span>
      )}

      {showSubMenu && item.subMenu && item.subMenu.length > 0 && (
        <div className="og-context-menu og-context-submenu">
          {item.subMenu.map((subItem, index) => (
            <ContextMenuItemComponent key={index} item={subItem} onClose={onClose} />
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Build Menu Items
// ============================================================================

function buildMenuItems<T>(
  contextMenu: {
    items: ContextMenuItem[];
    rowNode: RowNode<T> | null;
    column: ColumnDef<T> | null;
  },
  state: any,
  api: any,
  columnApi: any,
  options: any,
  dispatch: any
): ContextMenuItem[] {
  // If custom items provided, use them
  if (contextMenu.items && contextMenu.items.length > 0) {
    return contextMenu.items;
  }

  // Build default menu items
  const items: ContextMenuItem[] = [];
  const ctx = {
    api,
    columnApi,
    displayedRows: state.displayedRows,
    displayedColumns: state.displayedColumns,
    selectedNodes: state.selectedNodes,
    cellRanges: state.cellRanges,
    focusedCell: state.focusedCell,
    context: options.context,
    onPasteValue: (nodeId: string, field: string, value: any) => {
      dispatch({ type: 'UPDATE_CELL_VALUE', payload: { nodeId, field, value } });
    },
  };

  // Copy items
  items.push({
    name: 'Copy',
    shortcut: 'Ctrl+C',
    icon: '📋',
    action: () => copySelectedCellsToClipboard({}, ctx),
  });

  items.push({
    name: 'Copy with Headers',
    icon: '📋',
    action: () => copySelectedCellsToClipboard({ includeHeaders: true }, ctx),
  });

  items.push({
    name: 'Copy Row',
    icon: '📋',
    action: () => copySelectedRowsToClipboard({}, ctx),
  });

  // Paste item
  items.push({
    name: 'Paste',
    shortcut: 'Ctrl+V',
    icon: '📥',
    action: () => pasteFromClipboard({}, ctx),
  });

  items.push({ separator: true, name: '' });

  // Export items
  items.push({
    name: 'Export',
    icon: '📤',
    subMenu: [
      {
        name: 'Export to Excel',
        icon: '📊',
        action: () => exportDataAsExcel({}, ctx),
      },
      {
        name: 'Export to CSV',
        icon: '📄',
        action: () => exportDataAsCsv({}, ctx),
      },
      { separator: true, name: '' },
      {
        name: 'Export Selected Rows',
        icon: '📊',
        action: () => exportDataAsExcel({ onlySelected: true }, ctx),
      },
    ],
  });

  items.push({ separator: true, name: '' });

  // Column items
  if (contextMenu.column) {
    const col = contextMenu.column;
    const isGrouped = state.rowGroupColumns.includes(col.field);
    const isPivoted = state.pivotColumns.includes(col.field);

    items.push({
      name: 'Sort Ascending',
      icon: '↑',
      action: () => {
        dispatch({ type: 'SET_SORT_MODEL', payload: [{ colId: col.field, sort: 'asc' }] });
      },
    });

    items.push({
      name: 'Sort Descending',
      icon: '↓',
      action: () => {
        dispatch({ type: 'SET_SORT_MODEL', payload: [{ colId: col.field, sort: 'desc' }] });
      },
    });

    items.push({ separator: true, name: '' });

    items.push({
      name: 'Pin Column',
      icon: '📌',
      subMenu: [
        {
          name: 'Pin Left',
          action: () => columnApi.setColumnPinned(col.field, 'left'),
        },
        {
          name: 'Pin Right',
          action: () => columnApi.setColumnPinned(col.field, 'right'),
        },
        {
          name: 'No Pin',
          action: () => columnApi.setColumnPinned(col.field, null),
        },
      ],
    });

    if (col.enableRowGroup) {
      items.push({
        name: isGrouped ? 'Remove Row Group' : 'Group by This Column',
        icon: '📁',
        action: () => {
          if (isGrouped) {
            columnApi.removeRowGroupColumn(col.field);
          } else {
            columnApi.addRowGroupColumn(col.field);
          }
        },
      });
    }

    if (col.enablePivot) {
      items.push({
        name: isPivoted ? 'Remove Pivot' : 'Add to Pivot',
        icon: '🔄',
        action: () => {
          if (isPivoted) {
            columnApi.removePivotColumn(col.field);
          } else {
            columnApi.addPivotColumn(col.field);
          }
        },
      });
    }

    items.push({ separator: true, name: '' });

    items.push({
      name: 'Hide Column',
      icon: '👁️',
      action: () => columnApi.setColumnVisible(col.field, false),
    });

    items.push({
      name: 'Auto-size Column',
      icon: '↔️',
      action: () => columnApi.autoSizeColumn(col.field),
    });

    items.push({
      name: 'Auto-size All Columns',
      icon: '↔️',
      action: () => columnApi.autoSizeAllColumns(),
    });
  }

  items.push({ separator: true, name: '' });

  // Chart item
  if (options.enableCharts && state.cellRanges.length > 0) {
    items.push({
      name: 'Chart Range',
      icon: '📈',
      subMenu: [
        {
          name: 'Bar Chart',
          action: () => api.createRangeChart({ chartType: 'bar', cellRange: state.cellRanges[0] }),
        },
        {
          name: 'Line Chart',
          action: () => api.createRangeChart({ chartType: 'line', cellRange: state.cellRanges[0] }),
        },
        {
          name: 'Pie Chart',
          action: () => api.createRangeChart({ chartType: 'pie', cellRange: state.cellRanges[0] }),
        },
        {
          name: 'Area Chart',
          action: () => api.createRangeChart({ chartType: 'area', cellRange: state.cellRanges[0] }),
        },
      ],
    });
  }

  // Selection items
  items.push({
    name: 'Select All',
    shortcut: 'Ctrl+A',
    action: () => api.selectAll(),
  });

  items.push({
    name: 'Clear Selection',
    action: () => api.deselectAll(),
  });

  // Reset items
  items.push({ separator: true, name: '' });

  items.push({
    name: 'Reset Columns',
    action: () => columnApi.resetColumnState(),
  });

  items.push({
    name: 'Clear Filters',
    action: () => api.setFilterModel(null),
  });

  return items;
}

// ============================================================================
// Default Context Menu Items Factory
// ============================================================================

export function getDefaultContextMenuItems(): string[] {
  return [
    'copy',
    'copyWithHeaders',
    'paste',
    'separator',
    'export',
    'separator',
    'chartRange',
  ];
}

export function createDefaultContextMenuItem(
  itemName: string,
  ctx: any
): ContextMenuItem | null {
  switch (itemName) {
    case 'copy':
      return {
        name: 'Copy',
        shortcut: 'Ctrl+C',
        icon: '📋',
        action: () => copySelectedCellsToClipboard({}, ctx),
      };

    case 'copyWithHeaders':
      return {
        name: 'Copy with Headers',
        icon: '📋',
        action: () => copySelectedCellsToClipboard({ includeHeaders: true }, ctx),
      };

    case 'paste':
      return {
        name: 'Paste',
        shortcut: 'Ctrl+V',
        icon: '📥',
        action: () => pasteFromClipboard({}, ctx),
      };

    case 'separator':
      return { separator: true, name: '' };

    case 'export':
      return {
        name: 'Export',
        icon: '📤',
        subMenu: [
          { name: 'Excel Export', action: () => exportDataAsExcel({}, ctx) },
          { name: 'CSV Export', action: () => exportDataAsCsv({}, ctx) },
        ],
      };

    default:
      return null;
  }
}
