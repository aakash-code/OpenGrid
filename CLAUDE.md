# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

OpenGrid is an enterprise-grade DataGrid component for React, designed as an open-source alternative to AG Grid Enterprise. It provides features like row grouping, pivot tables, Excel export, range selection, clipboard operations, charts, sparklines, master/detail views, tree data, and virtual scrolling.

## Development Commands

```bash
npm run dev      # Start Vite dev server (http://localhost:5173)
npm run build    # TypeScript compilation + Vite production build
npm run lint     # Run ESLint
npm run preview  # Preview production build
```

## Architecture

### Core Structure

```
src/
├── App.tsx                          # Demo application showcasing the DataGrid
├── components/DataGrid/
│   ├── DataGrid.tsx                 # Main component (wraps GridProvider + DataGridInner)
│   ├── index.ts                     # Public exports
│   ├── types/index.ts               # All TypeScript interfaces (~1700 lines)
│   ├── context/GridContext.tsx      # React Context + useReducer state management
│   ├── core/                        # Core rendering components
│   │   ├── VirtualScroller.tsx      # Virtual scrolling for large datasets
│   │   ├── Header.tsx               # Column headers with sorting/filtering
│   │   ├── Row.tsx                  # Row rendering
│   │   └── Cell.tsx                 # Cell rendering and editing
│   ├── features/                    # Feature modules
│   │   ├── clipboard/               # Copy/paste functionality
│   │   ├── contextmenu/             # Right-click context menu
│   │   ├── export/                  # Excel/CSV export (uses xlsx library)
│   │   ├── sparklines/              # In-cell sparkline charts
│   │   ├── statusbar/               # Bottom status bar + pagination
│   │   ├── undo/                    # Undo/redo operations
│   │   ├── editing/                 # Cell editors + validation
│   │   └── formatting/              # Conditional formatting
│   ├── panels/                      # Side panels
│   │   ├── column/                  # Column visibility/grouping panel
│   │   └── filter/                  # Filter tool panel
│   ├── charts/                      # Integrated charting (uses Chart.js)
│   ├── hooks/                       # Custom React hooks
│   ├── utils/index.ts               # Data processing utilities
│   ├── workers/                     # Web Workers for sorting/filtering
│   ├── responsive/                  # Responsive/mobile support
│   └── accessibility/               # ARIA and keyboard navigation
```

### State Management

State is managed via React Context + useReducer in `GridContext.tsx`. The `GridProvider` wraps the grid and provides:
- `state`: All grid state (rows, columns, selection, filters, sorting, etc.)
- `dispatch`: Action dispatcher for state updates
- `api`: GridApi for programmatic control
- `columnApi`: ColumnApi for column operations

**Important Pattern**: The `api` and `columnApi` objects are memoized but depend on `state`, which means they're recreated on state changes. When using them in `useEffect` dependencies, use refs to avoid infinite loops:

```tsx
const optionsRef = useRef(options);
const apiRef = useRef(api);
optionsRef.current = options;
apiRef.current = api;

useEffect(() => {
  const currentApi = apiRef.current;
  // Use currentApi instead of api in deps
}, [/* avoid api in deps */]);
```

### Data Flow

1. `rowData` → `createRowNodes()` → `RowNode[]`
2. Apply grouping via `groupRows()` if `rowGroupColumns` set
3. Apply pivoting via `createPivotData()` if `pivotMode` enabled
4. Apply filtering via `filterRows()`
5. Apply sorting via `sortRows()`
6. Apply pagination via `paginateRows()` if `pagination` enabled
7. Render visible rows via `VirtualScroller`

### Key Types

- `GridOptions<T>`: Main props interface for DataGrid
- `ColumnDef<T>`: Column definition with rendering, editing, filtering options
- `RowNode<T>`: Internal row representation with hierarchy/grouping info
- `GridApi<T>`: Programmatic API for grid operations
- `ColumnApi`: API for column operations

## Tech Stack

- React 19 with TypeScript
- Vite for bundling
- Chart.js + react-chartjs-2 for charts
- xlsx for Excel export
- clsx for class composition
- date-fns for date handling
- Zustand available (hooks exist but Context is primary)
