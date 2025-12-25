# OpenGrid

**Enterprise-grade DataGrid component for React** - A powerful, open-source alternative to AG Grid with Row Grouping, Pivot Tables, Excel Export, and more.

[![npm version](https://img.shields.io/npm/v/opengrid.svg)](https://www.npmjs.com/package/opengrid)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue.svg)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18%20%7C%2019-61DAFB.svg)](https://reactjs.org/)

## Installation

```bash
npm install opengrid
```

or

```bash
yarn add opengrid
```

## Quick Start

```tsx
import { DataGrid } from 'opengrid';
import 'opengrid/dist/opengrid.css';

const columns = [
  { field: 'id', headerName: 'ID', width: 80 },
  { field: 'name', headerName: 'Name', flex: 1 },
  { field: 'email', headerName: 'Email', flex: 1 },
  { field: 'department', headerName: 'Department', width: 150 },
];

const rows = [
  { id: 1, name: 'John Doe', email: 'john@example.com', department: 'Engineering' },
  { id: 2, name: 'Jane Smith', email: 'jane@example.com', department: 'Marketing' },
  { id: 3, name: 'Bob Johnson', email: 'bob@example.com', department: 'Sales' },
];

function App() {
  return (
    <div style={{ height: 500, width: '100%' }}>
      <DataGrid
        rowData={rows}
        columnDefs={columns}
        rowSelection="multiple"
      />
    </div>
  );
}
```

## Features

### Core Features
- **Virtual Scrolling** - Handle millions of rows with smooth scrolling performance
- **Column Resizing** - Drag to resize columns
- **Column Reordering** - Drag and drop to reorder columns
- **Column Pinning** - Pin columns to left or right
- **Sorting** - Single and multi-column sorting
- **Filtering** - Built-in filter types (text, number, date, set)
- **Quick Filter** - Global search across all columns

### Enterprise Features
- **Row Grouping** - Group rows by one or more columns with aggregation
- **Pivot Tables** - Transform data with pivot rows and columns
- **Tree Data** - Display hierarchical data structures
- **Master/Detail** - Expandable rows with nested grids
- **Range Selection** - Select cell ranges like a spreadsheet
- **Clipboard** - Copy/paste with Excel compatibility
- **Excel Export** - Export to .xlsx with formatting
- **Context Menu** - Right-click context menus
- **Status Bar** - Aggregation panels (sum, avg, count, min, max)
- **Integrated Charts** - Visualize data with built-in charts
- **Sparklines** - Mini charts in cells

### Additional Features
- **Row Selection** - Single/multiple row selection with checkbox support
- **Cell Editing** - Inline cell editing with validation
- **Custom Cell Renderers** - Render any React component in cells
- **Custom Editors** - Create custom input editors
- **Pagination** - Client-side pagination
- **Loading States** - Loading overlays and skeleton states
- **Themes** - Light and dark themes
- **Full TypeScript Support** - Complete type definitions

## API Reference

### GridOptions

| Prop | Type | Description |
|------|------|-------------|
| `rowData` | `T[]` | Array of row data |
| `columnDefs` | `ColDef[]` | Column definitions |
| `rowSelection` | `'single' \| 'multiple'` | Row selection mode |
| `rowHeight` | `number` | Height of each row (default: 40) |
| `headerHeight` | `number` | Height of header (default: 40) |
| `pagination` | `boolean` | Enable pagination |
| `paginationPageSize` | `number` | Rows per page |
| `quickFilterText` | `string` | Global filter text |
| `sideBar` | `boolean \| SideBarConfig` | Enable sidebar with panels |
| `enableCharts` | `boolean` | Enable integrated charts |
| `enableRangeSelection` | `boolean` | Enable cell range selection |
| `treeData` | `boolean` | Enable tree data mode |
| `getDataPath` | `(data: T) => string[]` | Get path for tree data |
| `getRowId` | `(data: T) => string` | Custom row ID getter |

### ColDef

| Prop | Type | Description |
|------|------|-------------|
| `field` | `string` | Field name in row data |
| `headerName` | `string` | Column header text |
| `width` | `number` | Fixed width |
| `flex` | `number` | Flex grow factor |
| `minWidth` | `number` | Minimum width |
| `maxWidth` | `number` | Maximum width |
| `sortable` | `boolean` | Enable sorting |
| `filter` | `boolean \| FilterType` | Enable filtering |
| `editable` | `boolean` | Enable cell editing |
| `pinned` | `'left' \| 'right'` | Pin column |
| `hide` | `boolean` | Hide column |
| `cellRenderer` | `ComponentType` | Custom cell renderer |
| `cellEditor` | `ComponentType` | Custom cell editor |
| `valueFormatter` | `(params) => string` | Format display value |
| `valueGetter` | `(params) => any` | Compute cell value |
| `aggFunc` | `'sum' \| 'avg' \| 'count' \| 'min' \| 'max'` | Aggregation function |
| `enableRowGroup` | `boolean` | Allow grouping by this column |
| `enablePivot` | `boolean` | Allow pivoting by this column |

### Events

| Event | Description |
|-------|-------------|
| `onGridReady` | Grid is initialized and ready |
| `onRowClicked` | Row is clicked |
| `onRowDoubleClicked` | Row is double-clicked |
| `onCellClicked` | Cell is clicked |
| `onCellValueChanged` | Cell value has changed |
| `onSelectionChanged` | Row selection has changed |
| `onSortChanged` | Sort model has changed |
| `onFilterChanged` | Filter model has changed |
| `onColumnResized` | Column has been resized |
| `onColumnMoved` | Column has been moved |

### Grid API

Access the API via `onGridReady`:

```tsx
const onGridReady = (params) => {
  const { api, columnApi } = params;

  // API methods
  api.setRowData(newData);
  api.getSelectedRows();
  api.selectAll();
  api.deselectAll();
  api.exportDataAsExcel();
  api.setQuickFilter('search text');
  api.refreshCells();
};
```

## Examples

### Row Grouping

```tsx
<DataGrid
  rowData={salesData}
  columnDefs={[
    { field: 'region', enableRowGroup: true, rowGroup: true },
    { field: 'product', enableRowGroup: true },
    { field: 'sales', aggFunc: 'sum' },
    { field: 'quantity', aggFunc: 'avg' },
  ]}
  groupDefaultExpanded={1}
/>
```

### Pivot Table

```tsx
<DataGrid
  rowData={salesData}
  columnDefs={[
    { field: 'region', enableRowGroup: true, rowGroup: true },
    { field: 'quarter', enablePivot: true, pivot: true },
    { field: 'sales', aggFunc: 'sum' },
  ]}
  pivotMode={true}
/>
```

### Excel Export

```tsx
const exportToExcel = () => {
  api.exportDataAsExcel({
    fileName: 'sales-report.xlsx',
    sheetName: 'Sales Data',
  });
};
```

### Custom Cell Renderer

```tsx
const StatusRenderer = ({ value }) => (
  <span className={`status-badge status-${value.toLowerCase()}`}>
    {value}
  </span>
);

const columns = [
  { field: 'status', cellRenderer: StatusRenderer },
];
```

## Browser Support

- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)

## Contributing

Contributions are welcome! Please read our contributing guidelines before submitting a pull request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

MIT License - see the [LICENSE](LICENSE) file for details.

## Author

**Aakash Sheladiya**

---

Made with love for the React community
