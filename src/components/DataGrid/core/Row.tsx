import React, { useCallback, useMemo, memo } from 'react';
import { useGrid } from '../context/GridContext';
import { Cell } from './Cell';
import type { RowNode, ColumnDef } from '../types';
import clsx from 'clsx';

interface RowProps<T = any> {
  node: RowNode<T>;
  rowIndex: number;
  columnWidths: Map<string, number>;
  style?: React.CSSProperties;
}

export const Row = memo(function Row<T = any>({
  node,
  rowIndex,
  columnWidths,
  style,
}: RowProps<T>) {
  const { state, dispatch, options, api, columnApi } = useGrid<T>();
  const { displayedColumns, selectedNodes, expandedGroups, editingCell } = state;

  const isSelected = selectedNodes.has(node.id);
  const isExpanded = node.group ? expandedGroups.has(node.id) : false;

  // Calculate row styles
  const rowStyle = useMemo(() => {
    let baseStyle = { ...style };

    if (options.getRowStyle) {
      const customStyle = options.getRowStyle({
        data: node.data,
        node,
        rowIndex,
        api,
        columnApi,
        context: options.context,
      });
      if (customStyle) {
        baseStyle = { ...baseStyle, ...customStyle };
      }
    }

    if (options.rowStyle) {
      baseStyle = { ...baseStyle, ...options.rowStyle };
    }

    return baseStyle;
  }, [style, options, node, rowIndex, api, columnApi]);

  // Calculate row class
  const rowClass = useMemo(() => {
    const classes = ['og-row'];

    if (options.rowClass) {
      classes.push(options.rowClass);
    }

    if (options.getRowClass) {
      const customClass = options.getRowClass({
        data: node.data,
        node,
        rowIndex,
        api,
        columnApi,
        context: options.context,
      });
      if (customClass) {
        if (Array.isArray(customClass)) {
          classes.push(...customClass);
        } else {
          classes.push(customClass);
        }
      }
    }

    return classes;
  }, [options, node, rowIndex, api, columnApi]);

  // Handle row click
  const handleRowClick = useCallback((e: React.MouseEvent) => {
    if (options.suppressRowClickSelection) return;

    const isMultiSelect = options.rowSelection === 'multiple';
    const clearOthers = !e.ctrlKey && !e.metaKey && !e.shiftKey;

    if (e.shiftKey && isMultiSelect && state.displayedRows.length > 0) {
      // Range selection
      const lastSelectedId = Array.from(selectedNodes).pop();
      if (lastSelectedId) {
        const startIdx = state.displayedRows.findIndex(r => r.id === lastSelectedId);
        const endIdx = state.displayedRows.findIndex(r => r.id === node.id);
        const minIdx = Math.min(startIdx, endIdx);
        const maxIdx = Math.max(startIdx, endIdx);

        for (let i = minIdx; i <= maxIdx; i++) {
          dispatch({
            type: 'SELECT_NODE',
            payload: { nodeId: state.displayedRows[i].id, selected: true, clearOthers: i === minIdx },
          });
        }
      }
    } else {
      dispatch({
        type: 'SELECT_NODE',
        payload: {
          nodeId: node.id,
          selected: clearOthers ? true : !isSelected,
          clearOthers: clearOthers && !isMultiSelect,
        },
      });
    }

    options.onRowClicked?.({
      type: 'rowClicked',
      data: node.data,
      node,
      rowIndex,
      event: e.nativeEvent,
      api,
      columnApi,
      context: options.context,
    });
  }, [options, selectedNodes, isSelected, node, rowIndex, dispatch, state.displayedRows, api, columnApi]);

  // Handle row double click
  const handleRowDoubleClick = useCallback((e: React.MouseEvent) => {
    options.onRowDoubleClicked?.({
      type: 'rowDoubleClicked',
      data: node.data,
      node,
      rowIndex,
      event: e.nativeEvent,
      api,
      columnApi,
      context: options.context,
    });
  }, [options, node, rowIndex, api, columnApi]);

  // Handle expand/collapse for group rows
  const handleExpandClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    dispatch({ type: 'TOGGLE_GROUP_EXPANDED', payload: node.id });

    options.onRowGroupOpened?.({
      type: 'rowGroupOpened',
      data: node.data,
      node,
      rowIndex,
      expanded: !isExpanded,
      api,
      columnApi,
      context: options.context,
    });
  }, [dispatch, node, rowIndex, isExpanded, options, api, columnApi]);

  // Render group row
  if (node.group) {
    return (
      <div
        className={clsx(...rowClass, 'og-row-group', {
          'og-row-selected': isSelected,
          'og-row-expanded': isExpanded,
        })}
        style={rowStyle}
        onClick={handleRowClick}
        onDoubleClick={handleRowDoubleClick}
        data-row-index={rowIndex}
        role="row"
        aria-expanded={isExpanded}
        aria-level={node.level + 1}
      >
        <GroupRowContent
          node={node}
          columns={displayedColumns}
          columnWidths={columnWidths}
          isExpanded={isExpanded}
          onExpandClick={handleExpandClick}
        />
      </div>
    );
  }

  // Render detail row (for master/detail)
  if (node.detail && options.detailCellRenderer) {
    const DetailRenderer = options.detailCellRenderer;
    return (
      <div
        className={clsx(...rowClass, 'og-row-detail')}
        style={rowStyle}
        data-row-index={rowIndex}
        role="row"
      >
        <DetailRenderer
          data={node.data}
          node={node}
          api={api}
          columnApi={columnApi}
          context={options.context}
          registerDetailWithMaster={() => {}}
        />
      </div>
    );
  }

  // Render normal row
  return (
    <div
      className={clsx(...rowClass, {
        'og-row-selected': isSelected,
        'og-row-even': rowIndex % 2 === 0,
        'og-row-odd': rowIndex % 2 === 1,
        'og-row-first': node.firstChild,
        'og-row-last': node.lastChild,
      })}
      style={rowStyle}
      onClick={handleRowClick}
      onDoubleClick={handleRowDoubleClick}
      data-row-index={rowIndex}
      role="row"
      aria-selected={isSelected}
      aria-level={node.level + 1}
    >
      {/* Master/Detail expand button */}
      {options.masterDetail && options.isRowMaster?.(node.data) && (
        <button
          className="og-row-master-expand"
          onClick={handleExpandClick}
          aria-label={isExpanded ? 'Collapse detail' : 'Expand detail'}
        >
          {isExpanded ? '▼' : '▶'}
        </button>
      )}

      {displayedColumns.map((column, colIndex) => (
        <Cell
          key={column.field}
          node={node as any}
          column={column as any}
          colIndex={colIndex}
          rowIndex={rowIndex}
          width={columnWidths.get(column.field) || column.width || 150}
          isEditing={
            editingCell?.rowIndex === rowIndex &&
            editingCell?.column.field === column.field
          }
        />
      ))}
    </div>
  );
});

// ============================================================================
// Group Row Content
// ============================================================================

interface GroupRowContentProps<T = any> {
  node: RowNode<T>;
  columns: ColumnDef<T>[];
  columnWidths: Map<string, number>;
  isExpanded: boolean;
  onExpandClick: (e: React.MouseEvent) => void;
}

function GroupRowContent<T = any>({
  node,
  columns,
  columnWidths: _columnWidths,
  isExpanded,
  onExpandClick,
}: GroupRowContentProps<T>) {
  const { options, api, columnApi } = useGrid<T>();

  // If custom group row renderer is provided
  if (options.groupRowRenderer) {
    const GroupRenderer = options.groupRowRenderer;
    return (
      <GroupRenderer
        node={node}
        value={Object.values(node.groupData || {})[0]}
        valueFormatted={null}
        api={api}
        columnApi={columnApi}
        context={options.context}
        eGridCell={null as any}
        rowIndex={node.rowIndex}
        column={columns[0]}
        colDef={columns[0]}
        expanded={isExpanded}
        setExpanded={(_expanded) => onExpandClick({} as any)}
        childCount={node.allChildrenCount || 0}
      />
    );
  }

  // Default group row rendering
  const groupField = Object.keys(node.groupData || {})[0];
  const groupValue = node.groupData?.[groupField];
  const childCount = node.allChildrenCount || 0;

  return (
    <div className="og-group-row-content" style={{ paddingLeft: node.level * 20 }}>
      <button
        className="og-group-expand-button"
        onClick={onExpandClick}
        aria-label={isExpanded ? 'Collapse group' : 'Expand group'}
      >
        {isExpanded ? '▼' : '▶'}
      </button>

      <span className="og-group-value">
        {groupField}: {groupValue}
      </span>

      <span className="og-group-child-count">
        ({childCount} {childCount === 1 ? 'item' : 'items'})
      </span>

      {/* Aggregation values */}
      {node.aggData && Object.entries(node.aggData).length > 0 && (
        <div className="og-group-aggregations">
          {Object.entries(node.aggData).map(([field, value]) => {
            const column = columns.find(c => c.field === field);
            if (!column) return null;

            return (
              <span key={field} className="og-group-agg-value">
                {column.headerName}: {typeof value === 'number' ? value.toLocaleString() : value}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Full Width Row (for detail rows)
// ============================================================================

interface FullWidthRowProps<T = any> {
  node: RowNode<T>;
  rowIndex: number;
  style?: React.CSSProperties;
}

export function FullWidthRow<T = any>({ node, rowIndex, style }: FullWidthRowProps<T>) {
  const { options, api, columnApi } = useGrid<T>();

  if (!options.detailCellRenderer) {
    return null;
  }

  const DetailRenderer = options.detailCellRenderer;

  return (
    <div
      className="og-row og-row-full-width og-row-detail"
      style={style}
      data-row-index={rowIndex}
      role="row"
    >
      <DetailRenderer
        data={node.data}
        node={node}
        api={api}
        columnApi={columnApi}
        context={options.context}
        registerDetailWithMaster={() => {}}
      />
    </div>
  );
}
