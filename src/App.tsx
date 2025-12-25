import { useState, useMemo, useCallback, useRef } from 'react';
import { DataGrid } from './components/DataGrid';
import type { GridOptions, ColumnDef, GridApi, ColumnApi } from './components/DataGrid';
import './App.css';

// ============================================================================
// Sample Data Types
// ============================================================================

interface Employee {
  id: number;
  name: string;
  email: string;
  department: string;
  position: string;
  salary: number;
  startDate: string;
  performance: number;
  active: boolean;
  manager: string;
  location: string;
  skills: string[];
  salesData: number[];
}

// ============================================================================
// Generate Sample Data
// ============================================================================

const departments = ['Engineering', 'Sales', 'Marketing', 'HR', 'Finance', 'Operations'];
const positions = ['Junior', 'Mid-Level', 'Senior', 'Lead', 'Manager', 'Director'];
const locations = ['New York', 'San Francisco', 'London', 'Tokyo', 'Sydney', 'Berlin'];
const managers = ['Alice Johnson', 'Bob Smith', 'Carol White', 'David Brown', 'Eve Davis'];

function generateEmployees(count: number): Employee[] {
  const employees: Employee[] = [];

  for (let i = 1; i <= count; i++) {
    const dept = departments[Math.floor(Math.random() * departments.length)];
    const pos = positions[Math.floor(Math.random() * positions.length)];

    employees.push({
      id: i,
      name: `Employee ${i}`,
      email: `employee${i}@company.com`,
      department: dept,
      position: pos,
      salary: Math.floor(50000 + Math.random() * 150000),
      startDate: new Date(2015 + Math.floor(Math.random() * 9), Math.floor(Math.random() * 12), Math.floor(Math.random() * 28) + 1).toISOString().split('T')[0],
      performance: Math.floor(Math.random() * 100),
      active: Math.random() > 0.1,
      manager: managers[Math.floor(Math.random() * managers.length)],
      location: locations[Math.floor(Math.random() * locations.length)],
      skills: ['JavaScript', 'React', 'Node.js', 'Python', 'SQL'].slice(0, Math.floor(Math.random() * 5) + 1),
      salesData: Array.from({ length: 12 }, () => Math.floor(Math.random() * 100)),
    });
  }

  return employees;
}

// ============================================================================
// Demo Application
// ============================================================================

function App() {
  const [rowData] = useState<Employee[]>(() => generateEmployees(1000));
  const [quickFilter, setQuickFilter] = useState('');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const gridApiRef = useRef<GridApi<Employee> | null>(null);
  const columnApiRef = useRef<ColumnApi | null>(null);

  // ============================================================================
  // Column Definitions
  // ============================================================================

  const columnDefs = useMemo<ColumnDef<Employee>[]>(() => [
    {
      field: 'id',
      headerName: 'ID',
      width: 80,
      sortable: true,
      filterable: true,
      pinned: 'left',
      checkboxSelection: true,
      headerCheckboxSelection: true,
    },
    {
      field: 'name',
      headerName: 'Name',
      width: 150,
      sortable: true,
      filterable: true,
      floatingFilter: true,
      editable: true,
      filterType: 'text',
    },
    {
      field: 'email',
      headerName: 'Email',
      width: 220,
      sortable: true,
      filterable: true,
      floatingFilter: true,
    },
    {
      field: 'department',
      headerName: 'Department',
      width: 130,
      sortable: true,
      filterable: true,
      filterType: 'set',
      enableRowGroup: true,
      enablePivot: true,
      floatingFilter: true,
    },
    {
      field: 'position',
      headerName: 'Position',
      width: 120,
      sortable: true,
      filterable: true,
      filterType: 'set',
      enableRowGroup: true,
    },
    {
      field: 'salary',
      headerName: 'Salary',
      width: 130,
      sortable: true,
      filterable: true,
      filterType: 'number',
      type: 'currency',
      enableValue: true,
      aggFunc: 'sum',
      editable: true,
      cellStyle: (params) => {
        if (params.value > 100000) {
          return { color: '#4CAF50', fontWeight: 'bold' };
        }
        return {};
      },
    },
    {
      field: 'performance',
      headerName: 'Performance',
      width: 140,
      sortable: true,
      filterable: true,
      filterType: 'number',
      type: 'number',
      enableValue: true,
      aggFunc: 'avg',
      cellRenderer: ({ value }: { value: number }) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div
            style={{
              width: 60,
              height: 8,
              background: '#e0e0e0',
              borderRadius: 4,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${value}%`,
                height: '100%',
                background: value >= 80 ? '#4CAF50' : value >= 50 ? '#FFC107' : '#F44336',
              }}
            />
          </div>
          <span>{value}%</span>
        </div>
      ),
    },
    {
      field: 'startDate',
      headerName: 'Start Date',
      width: 120,
      sortable: true,
      filterable: true,
      filterType: 'date',
      type: 'date',
    },
    {
      field: 'active',
      headerName: 'Active',
      width: 100,
      sortable: true,
      filterable: true,
      filterType: 'boolean',
      type: 'boolean',
      cellRenderer: ({ value }: { value: boolean }) => (
        <span
          style={{
            display: 'inline-block',
            padding: '2px 8px',
            borderRadius: 12,
            fontSize: 11,
            fontWeight: 600,
            background: value ? '#E8F5E9' : '#FFEBEE',
            color: value ? '#2E7D32' : '#C62828',
          }}
        >
          {value ? 'Active' : 'Inactive'}
        </span>
      ),
    },
    {
      field: 'manager',
      headerName: 'Manager',
      width: 140,
      sortable: true,
      filterable: true,
      filterType: 'set',
      enableRowGroup: true,
    },
    {
      field: 'location',
      headerName: 'Location',
      width: 130,
      sortable: true,
      filterable: true,
      filterType: 'set',
      enableRowGroup: true,
      enablePivot: true,
    },
    {
      field: 'salesData',
      headerName: 'Sales Trend',
      width: 150,
      sortable: false,
      filterable: false,
      sparkline: {
        type: 'line',
        stroke: '#2196F3',
        fill: 'rgba(33, 150, 243, 0.2)',
      },
    },
  ], []);

  // ============================================================================
  // Default Column Definition
  // ============================================================================

  const defaultColDef = useMemo<Partial<ColumnDef<Employee>>>(() => ({
    sortable: true,
    filterable: true,
    resizable: true,
    minWidth: 80,
  }), []);

  // ============================================================================
  // Grid Options
  // ============================================================================

  const gridOptions = useMemo<GridOptions<Employee>>(() => ({
    columnDefs,
    defaultColDef,
    rowData,

    // Selection
    rowSelection: 'multiple',
    enableRangeSelection: true,
    enableFillHandle: true,

    // Grouping
    rowGroupPanelShow: 'always',
    groupDefaultExpanded: 1,
    groupDisplayType: 'singleColumn',
    autoGroupColumnDef: {
      field: '__group',
      headerName: 'Group',
      minWidth: 200,
    },

    // Pagination
    pagination: true,
    paginationPageSize: 50,
    paginationPageSizeSelector: [25, 50, 100, 250, 500],

    // Sidebar
    sideBar: true,

    // Status Bar
    statusPanels: [
      { statusPanel: 'agTotalAndFilteredRowCountComponent', align: 'left' },
      { statusPanel: 'agSelectedRowCountComponent', align: 'center' },
      { statusPanel: 'agAggregationComponent', align: 'right' },
    ],

    // Charts
    enableCharts: true,

    // Animations
    animateRows: true,
    enableCellChangeFlash: true,

    // Quick Filter
    quickFilterText: quickFilter,

    // Editing
    undoRedoCellEditing: true,
    undoRedoCellEditingLimit: 20,

    // Events
    onGridReady: (params) => {
      gridApiRef.current = params.api;
      columnApiRef.current = params.columnApi;
      console.log('OpenGrid ready!');
    },
    onSelectionChanged: (event) => {
      console.log('Selection changed:', event.api.getSelectedRows().length, 'rows selected');
    },
    onCellValueChanged: (event) => {
      console.log('Cell value changed:', event.column.field, event.oldValue, '->', event.newValue);
    },
    onSortChanged: (event) => {
      console.log('Sort changed:', event.api.getSortModel());
    },
    onFilterChanged: (event) => {
      console.log('Filter changed:', event.api.getFilterModel());
    },
    onRowGroupOpened: (event) => {
      console.log('Row group opened:', event.node.id, event.expanded);
    },

    // Row ID
    getRowId: (params) => String(params.data.id),

    // Row Height
    rowHeight: 40,
    headerHeight: 48,
  }), [columnDefs, defaultColDef, rowData, quickFilter]);

  // ============================================================================
  // Actions
  // ============================================================================

  const handleExportExcel = useCallback(() => {
    gridApiRef.current?.exportDataAsExcel({
      fileName: 'employees.xlsx',
      sheetName: 'Employees',
    });
  }, []);

  const handleExportCsv = useCallback(() => {
    gridApiRef.current?.exportDataAsCsv({
      fileName: 'employees.csv',
    });
  }, []);

  const handleSelectAll = useCallback(() => {
    gridApiRef.current?.selectAll();
  }, []);

  const handleDeselectAll = useCallback(() => {
    gridApiRef.current?.deselectAll();
  }, []);

  const handleExpandAll = useCallback(() => {
    gridApiRef.current?.expandAll();
  }, []);

  const handleCollapseAll = useCallback(() => {
    gridApiRef.current?.collapseAll();
  }, []);

  const handleAutoSizeColumns = useCallback(() => {
    columnApiRef.current?.autoSizeAllColumns();
  }, []);

  const handleResetColumns = useCallback(() => {
    columnApiRef.current?.resetColumnState();
  }, []);

  // ============================================================================
  // Render
  // ============================================================================

  return (
    <div className={`app ${theme === 'dark' ? 'og-theme-dark' : ''}`}>
      {/* Header */}
      <header className="app-header">
        <div className="app-title">
          <h1>OpenGrid</h1>
          <span className="app-subtitle">Enterprise DataGrid for React</span>
        </div>
        <div className="app-actions">
          <input
            type="text"
            placeholder="Quick search..."
            value={quickFilter}
            onChange={(e) => setQuickFilter(e.target.value)}
            className="search-input"
          />
          <button onClick={handleExportExcel} title="Export to Excel">
            Excel
          </button>
          <button onClick={handleExportCsv} title="Export to CSV">
            CSV
          </button>
          <button onClick={() => setTheme(t => t === 'light' ? 'dark' : 'light')}>
            {theme === 'light' ? 'Dark' : 'Light'}
          </button>
        </div>
      </header>

      {/* Toolbar */}
      <div className="app-toolbar">
        <div className="toolbar-group">
          <button onClick={handleSelectAll}>Select All</button>
          <button onClick={handleDeselectAll}>Deselect All</button>
        </div>
        <div className="toolbar-group">
          <button onClick={handleExpandAll}>Expand All</button>
          <button onClick={handleCollapseAll}>Collapse All</button>
        </div>
        <div className="toolbar-group">
          <button onClick={handleAutoSizeColumns}>Auto-size Columns</button>
          <button onClick={handleResetColumns}>Reset Columns</button>
        </div>
      </div>

      {/* Grid */}
      <div className="app-grid">
        <DataGrid {...gridOptions} />
      </div>

      {/* Footer */}
      <footer className="app-footer">
        <div>
          <strong>OpenGrid</strong> - Open Source AG Grid Enterprise Alternative
        </div>
        <div className="feature-badges">
          <span className="badge">Row Grouping</span>
          <span className="badge">Pivot Tables</span>
          <span className="badge">Excel Export</span>
          <span className="badge">Range Selection</span>
          <span className="badge">Clipboard</span>
          <span className="badge">Charts</span>
          <span className="badge">Sparklines</span>
          <span className="badge">Master/Detail</span>
          <span className="badge">Tree Data</span>
          <span className="badge">Server-Side</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
