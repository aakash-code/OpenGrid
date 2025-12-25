import { useState, useCallback, useMemo } from 'react';
import { useGrid } from '../../context/GridContext';
import type { ColumnDef, FilterType } from '../../types';
import clsx from 'clsx';

// ============================================================================
// Filter Tool Panel
// ============================================================================

export function FilterToolPanel() {
  const { state, dispatch } = useGrid();
  const [searchText, setSearchText] = useState('');
  const [expandedFilters, setExpandedFilters] = useState<Set<string>>(new Set());

  const { columnDefs, filterModel } = state;

  // Filter columns that are filterable
  const filterableColumns = useMemo(() => {
    return columnDefs.filter(col => col.filterable !== false);
  }, [columnDefs]);

  // Filter by search
  const filteredColumns = useMemo(() => {
    if (!searchText) return filterableColumns;
    const search = searchText.toLowerCase();
    return filterableColumns.filter(col =>
      col.headerName.toLowerCase().includes(search) ||
      col.field.toLowerCase().includes(search)
    );
  }, [filterableColumns, searchText]);

  // Check if column has active filter
  const hasActiveFilter = useCallback((field: string): boolean => {
    return !!filterModel[field];
  }, [filterModel]);

  // Toggle filter expansion
  const toggleExpanded = useCallback((field: string) => {
    setExpandedFilters(prev => {
      const next = new Set(prev);
      if (next.has(field)) {
        next.delete(field);
      } else {
        next.add(field);
      }
      return next;
    });
  }, []);

  // Clear all filters
  const clearAllFilters = useCallback(() => {
    dispatch({ type: 'SET_FILTER_MODEL', payload: {} });
  }, [dispatch]);

  // Clear single filter
  const clearFilter = useCallback((field: string) => {
    const newFilterModel = { ...filterModel };
    delete newFilterModel[field];
    dispatch({ type: 'SET_FILTER_MODEL', payload: newFilterModel });
  }, [filterModel, dispatch]);

  // Count active filters
  const activeFilterCount = Object.keys(filterModel).length;

  return (
    <div className="og-tool-panel og-filter-tool-panel">
      {/* Header */}
      <div className="og-tool-panel-header">
        <input
          type="text"
          className="og-tool-panel-search"
          placeholder="Search filters..."
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
        />
      </div>

      {/* Actions */}
      <div className="og-tool-panel-actions">
        <button onClick={clearAllFilters} disabled={activeFilterCount === 0}>
          Clear All ({activeFilterCount})
        </button>
        <button onClick={() => setExpandedFilters(new Set(filterableColumns.map(c => c.field)))}>
          Expand All
        </button>
        <button onClick={() => setExpandedFilters(new Set())}>
          Collapse All
        </button>
      </div>

      {/* Filter List */}
      <div className="og-filter-list">
        {filteredColumns.map(column => (
          <FilterItem
            key={column.field}
            column={column}
            isExpanded={expandedFilters.has(column.field)}
            onToggleExpanded={() => toggleExpanded(column.field)}
            hasActiveFilter={hasActiveFilter(column.field)}
            onClearFilter={() => clearFilter(column.field)}
          />
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// Filter Item Component
// ============================================================================

interface FilterItemProps {
  column: ColumnDef;
  isExpanded: boolean;
  onToggleExpanded: () => void;
  hasActiveFilter: boolean;
  onClearFilter: () => void;
}

function FilterItem({
  column,
  isExpanded,
  onToggleExpanded,
  hasActiveFilter,
  onClearFilter,
}: FilterItemProps) {
  return (
    <div className={clsx('og-filter-item', { 'og-filter-active': hasActiveFilter })}>
      <div className="og-filter-item-header" onClick={onToggleExpanded}>
        <button className="og-filter-expand-btn">
          {isExpanded ? '▼' : '▶'}
        </button>
        <span className="og-filter-item-label">{column.headerName}</span>
        {hasActiveFilter && (
          <button
            className="og-filter-clear-btn"
            onClick={(e) => {
              e.stopPropagation();
              onClearFilter();
            }}
            title="Clear filter"
          >
            ×
          </button>
        )}
      </div>
      {isExpanded && (
        <div className="og-filter-item-content">
          <FilterComponent column={column} />
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Filter Component (based on filter type)
// ============================================================================

interface FilterComponentProps {
  column: ColumnDef;
}

function FilterComponent({ column }: FilterComponentProps) {
  const filterType = column.filterType || getDefaultFilterType(column);

  switch (filterType) {
    case 'text':
      return <TextFilter column={column} />;
    case 'number':
      return <NumberFilter column={column} />;
    case 'date':
      return <DateFilter column={column} />;
    case 'set':
      return <SetFilter column={column} />;
    case 'boolean':
      return <BooleanFilter column={column} />;
    default:
      return <TextFilter column={column} />;
  }
}

function getDefaultFilterType(column: ColumnDef): FilterType {
  switch (column.type) {
    case 'number':
    case 'currency':
    case 'percentage':
      return 'number';
    case 'date':
      return 'date';
    case 'boolean':
      return 'boolean';
    default:
      return 'text';
  }
}

// ============================================================================
// Text Filter
// ============================================================================

function TextFilter({ column }: { column: ColumnDef }) {
  const { state, dispatch } = useGrid();
  const filter = state.filterModel[column.field];

  const [filterType, setFilterType] = useState(filter?.type || 'contains');
  const [filterValue, setFilterValue] = useState(filter?.filter || '');

  const applyFilter = useCallback(() => {
    const newFilterModel = { ...state.filterModel };
    if (filterValue) {
      newFilterModel[column.field] = {
        filterType: 'text',
        type: filterType,
        filter: filterValue,
      };
    } else {
      delete newFilterModel[column.field];
    }
    dispatch({ type: 'SET_FILTER_MODEL', payload: newFilterModel });
  }, [column.field, filterType, filterValue, state.filterModel, dispatch]);

  return (
    <div className="og-filter-text">
      <select
        value={filterType}
        onChange={(e) => setFilterType(e.target.value)}
        className="og-filter-type-select"
      >
        <option value="contains">Contains</option>
        <option value="notContains">Not Contains</option>
        <option value="equals">Equals</option>
        <option value="notEqual">Not Equals</option>
        <option value="startsWith">Starts With</option>
        <option value="endsWith">Ends With</option>
        <option value="blank">Blank</option>
        <option value="notBlank">Not Blank</option>
      </select>
      {filterType !== 'blank' && filterType !== 'notBlank' && (
        <input
          type="text"
          value={filterValue}
          onChange={(e) => setFilterValue(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && applyFilter()}
          placeholder="Filter value..."
          className="og-filter-input"
        />
      )}
      <div className="og-filter-buttons">
        <button onClick={applyFilter}>Apply</button>
        <button onClick={() => {
          setFilterValue('');
          const newFilterModel = { ...state.filterModel };
          delete newFilterModel[column.field];
          dispatch({ type: 'SET_FILTER_MODEL', payload: newFilterModel });
        }}>Clear</button>
      </div>
    </div>
  );
}

// ============================================================================
// Number Filter
// ============================================================================

function NumberFilter({ column }: { column: ColumnDef }) {
  const { state, dispatch } = useGrid();
  const filter = state.filterModel[column.field];

  const [filterType, setFilterType] = useState(filter?.type || 'equals');
  const [filterValue, setFilterValue] = useState(filter?.filter?.toString() || '');
  const [filterTo, setFilterTo] = useState(filter?.filterTo?.toString() || '');

  const applyFilter = useCallback(() => {
    const newFilterModel = { ...state.filterModel };
    if (filterValue || filterType === 'blank' || filterType === 'notBlank') {
      newFilterModel[column.field] = {
        filterType: 'number',
        type: filterType,
        filter: parseFloat(filterValue),
        filterTo: filterTo ? parseFloat(filterTo) : undefined,
      };
    } else {
      delete newFilterModel[column.field];
    }
    dispatch({ type: 'SET_FILTER_MODEL', payload: newFilterModel });
  }, [column.field, filterType, filterValue, filterTo, state.filterModel, dispatch]);

  return (
    <div className="og-filter-number">
      <select
        value={filterType}
        onChange={(e) => setFilterType(e.target.value)}
        className="og-filter-type-select"
      >
        <option value="equals">Equals</option>
        <option value="notEqual">Not Equals</option>
        <option value="lessThan">Less Than</option>
        <option value="lessThanOrEqual">Less Than or Equal</option>
        <option value="greaterThan">Greater Than</option>
        <option value="greaterThanOrEqual">Greater Than or Equal</option>
        <option value="inRange">In Range</option>
        <option value="blank">Blank</option>
        <option value="notBlank">Not Blank</option>
      </select>
      {filterType !== 'blank' && filterType !== 'notBlank' && (
        <>
          <input
            type="number"
            value={filterValue}
            onChange={(e) => setFilterValue(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && applyFilter()}
            placeholder={filterType === 'inRange' ? 'From...' : 'Filter value...'}
            className="og-filter-input"
          />
          {filterType === 'inRange' && (
            <input
              type="number"
              value={filterTo}
              onChange={(e) => setFilterTo(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && applyFilter()}
              placeholder="To..."
              className="og-filter-input"
            />
          )}
        </>
      )}
      <div className="og-filter-buttons">
        <button onClick={applyFilter}>Apply</button>
        <button onClick={() => {
          setFilterValue('');
          setFilterTo('');
          const newFilterModel = { ...state.filterModel };
          delete newFilterModel[column.field];
          dispatch({ type: 'SET_FILTER_MODEL', payload: newFilterModel });
        }}>Clear</button>
      </div>
    </div>
  );
}

// ============================================================================
// Date Filter
// ============================================================================

function DateFilter({ column }: { column: ColumnDef }) {
  const { state, dispatch } = useGrid();
  const filter = state.filterModel[column.field];

  const [filterType, setFilterType] = useState(filter?.type || 'equals');
  const [filterValue, setFilterValue] = useState(filter?.filter || '');
  const [filterTo, setFilterTo] = useState(filter?.filterTo || '');

  const applyFilter = useCallback(() => {
    const newFilterModel = { ...state.filterModel };
    if (filterValue || filterType === 'blank' || filterType === 'notBlank') {
      newFilterModel[column.field] = {
        filterType: 'date',
        type: filterType,
        filter: filterValue,
        filterTo: filterTo || undefined,
      };
    } else {
      delete newFilterModel[column.field];
    }
    dispatch({ type: 'SET_FILTER_MODEL', payload: newFilterModel });
  }, [column.field, filterType, filterValue, filterTo, state.filterModel, dispatch]);

  return (
    <div className="og-filter-date">
      <select
        value={filterType}
        onChange={(e) => setFilterType(e.target.value)}
        className="og-filter-type-select"
      >
        <option value="equals">Equals</option>
        <option value="notEqual">Not Equals</option>
        <option value="lessThan">Before</option>
        <option value="greaterThan">After</option>
        <option value="inRange">In Range</option>
        <option value="blank">Blank</option>
        <option value="notBlank">Not Blank</option>
      </select>
      {filterType !== 'blank' && filterType !== 'notBlank' && (
        <>
          <input
            type="date"
            value={filterValue}
            onChange={(e) => setFilterValue(e.target.value)}
            className="og-filter-input"
          />
          {filterType === 'inRange' && (
            <input
              type="date"
              value={filterTo}
              onChange={(e) => setFilterTo(e.target.value)}
              className="og-filter-input"
            />
          )}
        </>
      )}
      <div className="og-filter-buttons">
        <button onClick={applyFilter}>Apply</button>
        <button onClick={() => {
          setFilterValue('');
          setFilterTo('');
          const newFilterModel = { ...state.filterModel };
          delete newFilterModel[column.field];
          dispatch({ type: 'SET_FILTER_MODEL', payload: newFilterModel });
        }}>Clear</button>
      </div>
    </div>
  );
}

// ============================================================================
// Set Filter (Checkbox Filter)
// ============================================================================

function SetFilter({ column }: { column: ColumnDef }) {
  const { state, dispatch } = useGrid();
  const filter = state.filterModel[column.field];
  const [searchText, setSearchText] = useState('');

  // Get unique values
  const uniqueValues = useMemo(() => {
    const values = new Set<any>();
    state.allRowNodes.forEach(node => {
      const value = node.data[column.field];
      if (value !== undefined && value !== null) {
        values.add(value);
      }
    });
    return Array.from(values).sort();
  }, [state.allRowNodes, column.field]);

  // Filter values by search
  const filteredValues = useMemo(() => {
    if (!searchText) return uniqueValues;
    const search = searchText.toLowerCase();
    return uniqueValues.filter(v => String(v).toLowerCase().includes(search));
  }, [uniqueValues, searchText]);

  // Selected values
  const selectedValues = new Set<any>(filter?.values || uniqueValues);

  const toggleValue = useCallback((value: any) => {
    const newSelected = new Set(selectedValues);
    if (newSelected.has(value)) {
      newSelected.delete(value);
    } else {
      newSelected.add(value);
    }

    const newFilterModel = { ...state.filterModel };
    if (newSelected.size === uniqueValues.length) {
      delete newFilterModel[column.field];
    } else {
      newFilterModel[column.field] = {
        filterType: 'set',
        values: Array.from(newSelected),
      };
    }
    dispatch({ type: 'SET_FILTER_MODEL', payload: newFilterModel });
  }, [selectedValues, uniqueValues, column.field, state.filterModel, dispatch]);

  const selectAll = useCallback(() => {
    const newFilterModel = { ...state.filterModel };
    delete newFilterModel[column.field];
    dispatch({ type: 'SET_FILTER_MODEL', payload: newFilterModel });
  }, [column.field, state.filterModel, dispatch]);

  const deselectAll = useCallback(() => {
    const newFilterModel = { ...state.filterModel };
    newFilterModel[column.field] = {
      filterType: 'set',
      values: [],
    };
    dispatch({ type: 'SET_FILTER_MODEL', payload: newFilterModel });
  }, [column.field, state.filterModel, dispatch]);

  return (
    <div className="og-filter-set">
      <input
        type="text"
        value={searchText}
        onChange={(e) => setSearchText(e.target.value)}
        placeholder="Search..."
        className="og-filter-search"
      />
      <div className="og-filter-set-actions">
        <button onClick={selectAll}>Select All</button>
        <button onClick={deselectAll}>Deselect All</button>
      </div>
      <div className="og-filter-set-list">
        {filteredValues.map((value, index) => (
          <label key={index} className="og-filter-set-item">
            <input
              type="checkbox"
              checked={selectedValues.has(value)}
              onChange={() => toggleValue(value)}
            />
            <span>{String(value)}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// Boolean Filter
// ============================================================================

function BooleanFilter({ column }: { column: ColumnDef }) {
  const { state, dispatch } = useGrid();
  const filter = state.filterModel[column.field];

  const [filterValue, setFilterValue] = useState<string>(
    filter?.filter === true ? 'true' : filter?.filter === false ? 'false' : 'all'
  );

  const applyFilter = useCallback((value: string) => {
    setFilterValue(value);
    const newFilterModel = { ...state.filterModel };
    if (value === 'all') {
      delete newFilterModel[column.field];
    } else {
      newFilterModel[column.field] = {
        filterType: 'boolean',
        filter: value === 'true',
      };
    }
    dispatch({ type: 'SET_FILTER_MODEL', payload: newFilterModel });
  }, [column.field, state.filterModel, dispatch]);

  return (
    <div className="og-filter-boolean">
      <label>
        <input
          type="radio"
          name={`filter-${column.field}`}
          checked={filterValue === 'all'}
          onChange={() => applyFilter('all')}
        />
        All
      </label>
      <label>
        <input
          type="radio"
          name={`filter-${column.field}`}
          checked={filterValue === 'true'}
          onChange={() => applyFilter('true')}
        />
        True
      </label>
      <label>
        <input
          type="radio"
          name={`filter-${column.field}`}
          checked={filterValue === 'false'}
          onChange={() => applyFilter('false')}
        />
        False
      </label>
    </div>
  );
}
