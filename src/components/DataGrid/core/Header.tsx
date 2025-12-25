import React, { useCallback, useState, useRef } from 'react';
import { useGrid } from '../context/GridContext';
import type { ColumnDef, SortDirection } from '../types';
import clsx from 'clsx';

interface HeaderProps {
  columnWidths: Map<string, number>;
  onColumnResize: (field: string, width: number) => void;
  onColumnMove: (fromIndex: number, toIndex: number) => void;
}

export function Header({
  columnWidths,
  onColumnResize,
  onColumnMove,
}: HeaderProps) {
  const { state, dispatch, options, api, columnApi } = useGrid();
  const { displayedColumns, sortModel, filterModel, rowGroupColumns } = state;

  return (
    <div className="og-header-container">
      {/* Group Header Row (for column groups) */}
      {displayedColumns.some(col => col.groupId) && (
        <div className="og-header-row og-header-group-row">
          <HeaderGroupRow columns={displayedColumns} columnWidths={columnWidths} />
        </div>
      )}

      {/* Main Header Row */}
      <div className="og-header-row">
        {displayedColumns.map((column, index) => (
          <HeaderCell
            key={column.field}
            column={column}
            index={index}
            width={columnWidths.get(column.field) || column.width || 150}
            sortDirection={sortModel.find(s => s.colId === column.field)?.sort || null}
            isFiltered={!!filterModel[column.field]}
            isGrouped={rowGroupColumns.includes(column.field)}
            isPivoted={state.pivotColumns.includes(column.field)}
            onResize={(width) => onColumnResize(column.field, width)}
            onSort={(dir, multiSort) => handleSort(column.field, dir, multiSort)}
            onMove={(toIndex) => onColumnMove(index, toIndex)}
          />
        ))}
      </div>

      {/* Floating Filter Row */}
      {options.floatingFiltersHeight !== 0 && displayedColumns.some(col => col.floatingFilter) && (
        <div className="og-header-row og-floating-filter-row">
          {displayedColumns.map(column => (
            <FloatingFilter
              key={column.field}
              column={column}
              width={columnWidths.get(column.field) || column.width || 150}
            />
          ))}
        </div>
      )}
    </div>
  );

  function handleSort(field: string, direction: SortDirection, multiSort: boolean) {
    const existingSort = sortModel.find(s => s.colId === field);

    let newSortModel;
    if (multiSort) {
      if (existingSort) {
        if (direction === null) {
          newSortModel = sortModel.filter(s => s.colId !== field);
        } else {
          newSortModel = sortModel.map(s =>
            s.colId === field ? { ...s, sort: direction } : s
          );
        }
      } else if (direction) {
        newSortModel = [...sortModel, { colId: field, sort: direction }];
      } else {
        newSortModel = sortModel;
      }
    } else {
      newSortModel = direction ? [{ colId: field, sort: direction }] : [];
    }

    dispatch({ type: 'SET_SORT_MODEL', payload: newSortModel });
    options.onSortChanged?.({
      type: 'sortChanged',
      source: 'header',
      api,
      columnApi,
      context: options.context,
    });
  }
}

// ============================================================================
// Header Cell Component
// ============================================================================

interface HeaderCellProps<T = any> {
  column: ColumnDef<T>;
  index: number;
  width: number;
  sortDirection: SortDirection;
  isFiltered: boolean;
  isGrouped: boolean;
  isPivoted: boolean;
  onResize: (width: number) => void;
  onSort: (direction: SortDirection, multiSort: boolean) => void;
  onMove: (toIndex: number) => void;
}

function HeaderCell<T = any>({
  column,
  index,
  width,
  sortDirection,
  isFiltered,
  isGrouped,
  isPivoted: _isPivoted,
  onResize,
  onSort,
  onMove,
}: HeaderCellProps<T>) {
  const { options, api, columnApi } = useGrid<T>();
  const cellRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  const isSortable = column.sortable !== false;
  const isResizable = column.resizable !== false;

  // Handle sort click
  const handleClick = useCallback((e: React.MouseEvent) => {
    if (!isSortable || isResizing) return;

    const multiSort = e.shiftKey || options.alwaysMultiSort;
    let nextSort: SortDirection;

    if (sortDirection === 'asc') {
      nextSort = 'desc';
    } else if (sortDirection === 'desc') {
      nextSort = null;
    } else {
      nextSort = 'asc';
    }

    onSort(nextSort, multiSort ?? false);
  }, [isSortable, isResizing, sortDirection, options.alwaysMultiSort, onSort]);

  // Handle resize
  const handleResizeStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsResizing(true);

    const startX = e.clientX;
    const startWidth = width;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const diff = moveEvent.clientX - startX;
      const newWidth = Math.max(column.minWidth || 50, startWidth + diff);
      if (column.maxWidth) {
        onResize(Math.min(column.maxWidth, newWidth));
      } else {
        onResize(newWidth);
      }
    };

    const handleMouseUp = () => {
      setIsResizing(false);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  }, [width, column.minWidth, column.maxWidth, onResize]);

  // Handle drag & drop
  const handleDragStart = useCallback((e: React.DragEvent) => {
    if (column.suppressMovable || column.lockPosition) return;

    setIsDragging(true);
    e.dataTransfer.setData('text/plain', String(index));
    e.dataTransfer.effectAllowed = 'move';
  }, [column.suppressMovable, column.lockPosition, index]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const fromIndex = parseInt(e.dataTransfer.getData('text/plain'), 10);
    if (fromIndex !== index) {
      onMove(index);
    }
  }, [index, onMove]);

  const handleDragEnd = useCallback(() => {
    setIsDragging(false);
  }, []);

  // Render custom header component if provided
  if (column.headerComponent) {
    const HeaderComponent = column.headerComponent;
    return (
      <div
        ref={cellRef}
        className={clsx('og-header-cell', column.headerClass, {
          'og-header-cell-sortable': isSortable,
          'og-header-cell-sorted': sortDirection !== null,
          'og-header-cell-filtered': isFiltered,
          'og-header-cell-grouped': isGrouped,
          'og-header-cell-dragging': isDragging,
        })}
        style={{ width, minWidth: column.minWidth, maxWidth: column.maxWidth }}
      >
        <HeaderComponent
          column={column}
          displayName={column.headerName}
          enableSorting={isSortable}
          enableMenu={true}
          showColumnMenu={(_btn) => setShowMenu(true)}
          progressSort={(multi) => handleClick({ shiftKey: multi } as any)}
          setSort={(sort, multi) => onSort(sort, multi ?? false)}
          api={api}
          columnApi={columnApi}
          context={options.context}
        />
      </div>
    );
  }

  return (
    <div
      ref={cellRef}
      className={clsx('og-header-cell', column.headerClass, {
        'og-header-cell-sortable': isSortable,
        'og-header-cell-sorted': sortDirection !== null,
        'og-header-cell-filtered': isFiltered,
        'og-header-cell-grouped': isGrouped,
        'og-header-cell-dragging': isDragging,
      })}
      style={{ width, minWidth: column.minWidth, maxWidth: column.maxWidth }}
      onClick={handleClick}
      draggable={!column.suppressMovable && !column.lockPosition}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onDragEnd={handleDragEnd}
    >
      <div className="og-header-cell-content">
        {/* Checkbox for header checkbox selection */}
        {column.headerCheckboxSelection && (
          <input
            type="checkbox"
            className="og-header-checkbox"
            onChange={(e) => {
              if (e.target.checked) {
                api.selectAll();
              } else {
                api.deselectAll();
              }
            }}
          />
        )}

        {/* Header Label */}
        <span className="og-header-cell-label">{column.headerName}</span>

        {/* Sort Icon */}
        {isSortable && sortDirection && (
          <span className="og-header-sort-icon">
            {sortDirection === 'asc' ? '▲' : '▼'}
          </span>
        )}

        {/* Filter Icon */}
        {isFiltered && (
          <span className="og-header-filter-icon">⌖</span>
        )}

        {/* Menu Button */}
        <button
          className="og-header-menu-button"
          onClick={(e) => {
            e.stopPropagation();
            setShowMenu(!showMenu);
          }}
        >
          ☰
        </button>
      </div>

      {/* Resize Handle */}
      {isResizable && (
        <div
          className="og-header-resize-handle"
          onMouseDown={handleResizeStart}
        />
      )}

      {/* Column Menu */}
      {showMenu && (
        <ColumnMenu
          column={column}
          onClose={() => setShowMenu(false)}
        />
      )}
    </div>
  );
}

// ============================================================================
// Column Menu Component
// ============================================================================

interface ColumnMenuProps<T = any> {
  column: ColumnDef<T>;
  onClose: () => void;
}

function ColumnMenu<T = any>({ column, onClose }: ColumnMenuProps<T>) {
  const { state, dispatch, columnApi } = useGrid<T>();
  const menuRef = useRef<HTMLDivElement>(null);

  // Close menu when clicking outside
  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  const isGrouped = state.rowGroupColumns.includes(column.field);
  const isPivoted = state.pivotColumns.includes(column.field);
  const isValue = state.valueColumns.includes(column.field);

  return (
    <div ref={menuRef} className="og-column-menu">
      <div className="og-column-menu-section">
        <button onClick={() => {
          dispatch({ type: 'SET_SORT_MODEL', payload: [{ colId: column.field, sort: 'asc' }] });
          onClose();
        }}>
          Sort Ascending
        </button>
        <button onClick={() => {
          dispatch({ type: 'SET_SORT_MODEL', payload: [{ colId: column.field, sort: 'desc' }] });
          onClose();
        }}>
          Sort Descending
        </button>
        <button onClick={() => {
          dispatch({ type: 'SET_SORT_MODEL', payload: state.sortModel.filter(s => s.colId !== column.field) });
          onClose();
        }}>
          Clear Sort
        </button>
      </div>

      <div className="og-column-menu-separator" />

      <div className="og-column-menu-section">
        <button onClick={() => {
          columnApi.setColumnPinned(column.field, 'left');
          onClose();
        }}>
          Pin Left
        </button>
        <button onClick={() => {
          columnApi.setColumnPinned(column.field, 'right');
          onClose();
        }}>
          Pin Right
        </button>
        <button onClick={() => {
          columnApi.setColumnPinned(column.field, null);
          onClose();
        }}>
          Unpin
        </button>
      </div>

      {column.enableRowGroup && (
        <>
          <div className="og-column-menu-separator" />
          <div className="og-column-menu-section">
            <button onClick={() => {
              if (isGrouped) {
                columnApi.removeRowGroupColumn(column.field);
              } else {
                columnApi.addRowGroupColumn(column.field);
              }
              onClose();
            }}>
              {isGrouped ? 'Remove Row Group' : 'Row Group by This Column'}
            </button>
          </div>
        </>
      )}

      {column.enablePivot && (
        <>
          <div className="og-column-menu-separator" />
          <div className="og-column-menu-section">
            <button onClick={() => {
              if (isPivoted) {
                columnApi.removePivotColumn(column.field);
              } else {
                columnApi.addPivotColumn(column.field);
              }
              onClose();
            }}>
              {isPivoted ? 'Remove Pivot' : 'Add to Pivot'}
            </button>
          </div>
        </>
      )}

      {column.enableValue && (
        <>
          <div className="og-column-menu-separator" />
          <div className="og-column-menu-section">
            <button onClick={() => {
              if (isValue) {
                columnApi.removeValueColumn(column.field);
              } else {
                columnApi.addValueColumn(column.field);
              }
              onClose();
            }}>
              {isValue ? 'Remove Value' : 'Add as Value'}
            </button>
          </div>
        </>
      )}

      <div className="og-column-menu-separator" />

      <div className="og-column-menu-section">
        <button onClick={() => {
          columnApi.autoSizeColumn(column.field);
          onClose();
        }}>
          Autosize Column
        </button>
        <button onClick={() => {
          columnApi.autoSizeAllColumns();
          onClose();
        }}>
          Autosize All Columns
        </button>
      </div>

      <div className="og-column-menu-separator" />

      <div className="og-column-menu-section">
        <button onClick={() => {
          columnApi.setColumnVisible(column.field, false);
          onClose();
        }}>
          Hide Column
        </button>
        <button onClick={() => {
          columnApi.resetColumnState();
          onClose();
        }}>
          Reset Columns
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// Header Group Row Component
// ============================================================================

interface HeaderGroupRowProps<T = any> {
  columns: ColumnDef<T>[];
  columnWidths: Map<string, number>;
}

function HeaderGroupRow<T = any>({ columns, columnWidths }: HeaderGroupRowProps<T>) {
  const groups: { groupId: string; headerName: string; width: number; columns: ColumnDef<T>[] }[] = [];

  let currentGroup: typeof groups[0] | null = null;

  columns.forEach(column => {
    const width = columnWidths.get(column.field) || column.width || 150;

    if (column.groupId) {
      if (currentGroup && currentGroup.groupId === column.groupId) {
        currentGroup.width += width;
        currentGroup.columns.push(column);
      } else {
        if (currentGroup) groups.push(currentGroup);
        currentGroup = {
          groupId: column.groupId,
          headerName: column.groupId,
          width,
          columns: [column],
        };
      }
    } else {
      if (currentGroup) groups.push(currentGroup);
      currentGroup = null;
      groups.push({
        groupId: column.field,
        headerName: '',
        width,
        columns: [column],
      });
    }
  });

  if (currentGroup) groups.push(currentGroup);

  return (
    <>
      {groups.map(group => (
        <div
          key={group.groupId}
          className="og-header-group-cell"
          style={{ width: group.width }}
        >
          {group.headerName}
        </div>
      ))}
    </>
  );
}

// ============================================================================
// Floating Filter Component
// ============================================================================

interface FloatingFilterProps<T = any> {
  column: ColumnDef<T>;
  width: number;
}

function FloatingFilter<T = any>({ column, width }: FloatingFilterProps<T>) {
  const { state, dispatch } = useGrid<T>();
  const [value, setValue] = useState('');

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setValue(newValue);

    const newFilterModel = { ...state.filterModel };

    if (newValue) {
      newFilterModel[column.field] = {
        filterType: column.filterType || 'text',
        type: 'contains',
        filter: newValue,
      };
    } else {
      delete newFilterModel[column.field];
    }

    dispatch({ type: 'SET_FILTER_MODEL', payload: newFilterModel });
  }, [column, state.filterModel, dispatch]);

  if (!column.floatingFilter) {
    return <div className="og-floating-filter-cell" style={{ width, minWidth: column.minWidth, maxWidth: column.maxWidth }} />;
  }

  return (
    <div className="og-floating-filter-cell" style={{ width, minWidth: column.minWidth, maxWidth: column.maxWidth }}>
      <input
        type="text"
        className="og-floating-filter-input"
        placeholder={`Filter ${column.headerName}...`}
        value={value}
        onChange={handleChange}
      />
    </div>
  );
}

export { HeaderCell, ColumnMenu, FloatingFilter };
