// ============================================================================
// OpenGrid - Enterprise DataGrid Types
// ============================================================================

export type SortDirection = 'asc' | 'desc' | null;

export type FilterType =
  | 'text'
  | 'number'
  | 'date'
  | 'set'
  | 'boolean'
  | 'custom';

export type AggregationType =
  | 'sum'
  | 'avg'
  | 'count'
  | 'min'
  | 'max'
  | 'first'
  | 'last'
  | 'custom';

export type CellDataType =
  | 'text'
  | 'number'
  | 'date'
  | 'boolean'
  | 'currency'
  | 'percentage';

export interface ColumnDef<T = any> {
  field: string;
  headerName: string;
  width?: number;
  minWidth?: number;
  maxWidth?: number;
  flex?: number;
  sortable?: boolean;
  filterable?: boolean;
  resizable?: boolean;
  editable?: boolean | ((params: CellEditParams<T>) => boolean);
  pinned?: 'left' | 'right' | null;
  hide?: boolean;
  lockVisible?: boolean;
  lockPosition?: boolean;
  suppressMovable?: boolean;

  // Cell rendering
  cellRenderer?: React.ComponentType<CellRendererParams<T>>;
  cellEditor?: React.ComponentType<CellEditorParams<T>>;
  cellClass?: string | ((params: CellClassParams<T>) => string);
  cellStyle?: React.CSSProperties | ((params: CellClassParams<T>) => React.CSSProperties);
  headerClass?: string;
  headerComponent?: React.ComponentType<HeaderRendererParams>;

  // Value handling
  valueGetter?: (params: ValueGetterParams<T>) => any;
  valueSetter?: (params: ValueSetterParams<T>) => boolean;
  valueFormatter?: (params: ValueFormatterParams<T>) => string;
  valueParser?: (params: ValueParserParams<T>) => any;

  // Filtering
  filterType?: FilterType;
  filterParams?: FilterParams;
  floatingFilter?: boolean;

  // Grouping & Aggregation
  enableRowGroup?: boolean;
  enablePivot?: boolean;
  enableValue?: boolean;
  aggFunc?: AggregationType | ((params: AggFuncParams<T>) => any);
  allowedAggFuncs?: AggregationType[];

  // Tree Data
  showRowGroup?: boolean | string;

  // Sparklines
  sparkline?: SparklineOptions;

  // Tooltip
  tooltipField?: string;
  tooltipValueGetter?: (params: TooltipParams<T>) => string;

  // Column Group
  children?: ColumnDef<T>[];
  groupId?: string;
  openByDefault?: boolean;
  marryChildren?: boolean;

  // Checkbox
  checkboxSelection?: boolean | ((params: CheckboxSelectionParams<T>) => boolean);
  headerCheckboxSelection?: boolean;
  headerCheckboxSelectionFilteredOnly?: boolean;

  // Data type
  type?: CellDataType;

  // Copy/paste
  suppressPaste?: boolean;

  // Context menu
  contextMenuItems?: ContextMenuItem[] | ((params: GetContextMenuItemsParams<T>) => ContextMenuItem[]);
}

export interface RowNode<T = any> {
  id: string;
  data: T;
  rowIndex: number;
  level: number;
  parent?: RowNode<T>;
  children?: RowNode<T>[];
  expanded?: boolean;
  selected?: boolean;
  group?: boolean;
  groupData?: Record<string, any>;
  aggData?: Record<string, any>;
  footer?: boolean;
  leafGroup?: boolean;
  firstChild?: boolean;
  lastChild?: boolean;
  childIndex?: number;
  allChildrenCount?: number;
  allLeafChildren?: RowNode<T>[];
  detail?: boolean;
  master?: boolean;
  detailNode?: RowNode<T>;
  rowHeight?: number;
  rowTop?: number;
  quickFilterAggregateText?: string;
  dragging?: boolean;
  rowPinned?: 'top' | 'bottom' | null;
  selectable?: boolean;
}

export interface CellPosition {
  rowIndex: number;
  column: ColumnDef;
  rowPinned?: 'top' | 'bottom' | null;
}

export interface CellRange {
  id: string;
  startRow: { rowIndex: number; rowPinned?: 'top' | 'bottom' | null };
  endRow: { rowIndex: number; rowPinned?: 'top' | 'bottom' | null };
  columns: ColumnDef[];
  startColumn: ColumnDef;
}

// ============================================================================
// Cell Params
// ============================================================================

export interface CellRendererParams<T = any> {
  value: any;
  valueFormatted: string | null;
  data: T;
  node: RowNode<T>;
  column: ColumnDef<T>;
  colDef: ColumnDef<T>;
  rowIndex: number;
  api: GridApi<T>;
  columnApi: ColumnApi;
  context: any;
  eGridCell: HTMLElement;
  eParentOfValue: HTMLElement;
  refreshCell: () => void;
  getValue: () => any;
  setValue: (value: any) => void;
}

export interface CellEditorParams<T = any> {
  value: any;
  data: T;
  node: RowNode<T>;
  column: ColumnDef<T>;
  colDef: ColumnDef<T>;
  rowIndex: number;
  api: GridApi<T>;
  columnApi: ColumnApi;
  context: any;
  cellStartedEdit: boolean;
  charPress: string | null;
  keyPress: number | null;
  stopEditing: (suppressNavigateAfterEdit?: boolean) => void;
  onValueChange: (value: any) => void;
  eGridCell: HTMLElement;
  parseValue: (value: any) => any;
  formatValue: (value: any) => string;
}

export interface CellEditParams<T = any> {
  data: T;
  node: RowNode<T>;
  column: ColumnDef<T>;
  colDef: ColumnDef<T>;
  rowIndex: number;
  api: GridApi<T>;
  columnApi: ColumnApi;
  context: any;
}

export interface CellClassParams<T = any> {
  value: any;
  data: T;
  node: RowNode<T>;
  column: ColumnDef<T>;
  colDef: ColumnDef<T>;
  rowIndex: number;
  api: GridApi<T>;
  columnApi: ColumnApi;
  context: any;
}

export interface ValueGetterParams<T = any> {
  data: T;
  node: RowNode<T>;
  column: ColumnDef<T>;
  colDef: ColumnDef<T>;
  api: GridApi<T>;
  columnApi: ColumnApi;
  context: any;
  getValue: (field: string) => any;
}

export interface ValueSetterParams<T = any> {
  data: T;
  node: RowNode<T>;
  column: ColumnDef<T>;
  colDef: ColumnDef<T>;
  oldValue: any;
  newValue: any;
  api: GridApi<T>;
  columnApi: ColumnApi;
  context: any;
}

export interface ValueFormatterParams<T = any> {
  value: any;
  data: T;
  node: RowNode<T>;
  column: ColumnDef<T>;
  colDef: ColumnDef<T>;
  api: GridApi<T>;
  columnApi: ColumnApi;
  context: any;
}

export interface ValueParserParams<T = any> {
  oldValue: any;
  newValue: any;
  data: T;
  node: RowNode<T>;
  column: ColumnDef<T>;
  colDef: ColumnDef<T>;
  api: GridApi<T>;
  columnApi: ColumnApi;
  context: any;
}

export interface TooltipParams<T = any> {
  value: any;
  valueFormatted: string | null;
  data: T;
  node: RowNode<T>;
  column: ColumnDef<T>;
  colDef: ColumnDef<T>;
  rowIndex: number;
  api: GridApi<T>;
  columnApi: ColumnApi;
  context: any;
}

export interface HeaderRendererParams {
  column: ColumnDef;
  displayName: string;
  enableSorting: boolean;
  enableMenu: boolean;
  showColumnMenu: (buttonElement: HTMLElement) => void;
  progressSort: (multiSort?: boolean) => void;
  setSort: (sort: SortDirection, multiSort?: boolean) => void;
  api: GridApi;
  columnApi: ColumnApi;
  context: any;
}

export interface CheckboxSelectionParams<T = any> {
  node: RowNode<T>;
  data: T;
  column: ColumnDef<T>;
  colDef: ColumnDef<T>;
  context: any;
  api: GridApi<T>;
  columnApi: ColumnApi;
}

export interface AggFuncParams<T = any> {
  values: any[];
  rowNode: RowNode<T>;
  column: ColumnDef<T>;
  colDef: ColumnDef<T>;
  api: GridApi<T>;
  columnApi: ColumnApi;
  context: any;
}

// ============================================================================
// Filter Types
// ============================================================================

export interface FilterParams {
  values?: any[];
  valueGetter?: (params: ValueGetterParams) => any;
  valueFormatter?: (params: ValueFormatterParams) => string;
  textCustomComparator?: (filter: string, value: any, filterText: string) => boolean;
  caseSensitive?: boolean;
  defaultOption?: string;
  filterOptions?: FilterOption[];
  suppressAndOrCondition?: boolean;
  buttons?: ('apply' | 'clear' | 'reset' | 'cancel')[];
  closeOnApply?: boolean;
  debounceMs?: number;
  newRowsAction?: 'keep' | 'clear';

  // Set filter specific
  excelMode?: 'windows' | 'mac';
  cellRenderer?: React.ComponentType<any>;
  selectAllOnMiniFilter?: boolean;
  showTooltips?: boolean;
  suppressSelectAll?: boolean;
  suppressMiniFilter?: boolean;

  // Number filter specific
  allowedCharPattern?: string;
  numberParser?: (text: string) => number;

  // Date filter specific
  comparator?: (filterDate: Date, cellValue: any) => number;
  browserDatePicker?: boolean;
  minValidYear?: number;
  maxValidYear?: number;
}

export interface FilterOption {
  displayKey: string;
  displayName: string;
  predicate?: (filterValues: any[], cellValue: any) => boolean;
  numberOfInputs?: number;
}

export interface FilterModel {
  [field: string]: {
    filterType: FilterType;
    type?: string;
    filter?: any;
    filterTo?: any;
    values?: any[];
    condition1?: FilterCondition;
    condition2?: FilterCondition;
    operator?: 'AND' | 'OR';
  };
}

export interface FilterCondition {
  type: string;
  filter?: any;
  filterTo?: any;
  dateFrom?: string;
  dateTo?: string;
}

// ============================================================================
// Sorting Types
// ============================================================================

export interface SortModel {
  colId: string;
  sort: SortDirection;
}

// ============================================================================
// Selection Types
// ============================================================================

export type RowSelection = 'single' | 'multiple';

export interface SelectionChangedEvent<T = any> {
  api: GridApi<T>;
  columnApi: ColumnApi;
  type: 'selectionChanged';
  source: 'api' | 'checkbox' | 'rowClicked' | 'space';
}

export interface RangeSelectionChangedEvent<T = any> {
  api: GridApi<T>;
  columnApi: ColumnApi;
  type: 'rangeSelectionChanged';
  started: boolean;
  finished: boolean;
}

// ============================================================================
// Context Menu Types
// ============================================================================

export interface ContextMenuItem {
  name: string;
  action?: () => void;
  shortcut?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  checked?: boolean;
  subMenu?: ContextMenuItem[];
  cssClasses?: string[];
  tooltip?: string;
  separator?: boolean;
}

export interface GetContextMenuItemsParams<T = any> {
  column: ColumnDef<T>;
  node: RowNode<T>;
  value: any;
  api: GridApi<T>;
  columnApi: ColumnApi;
  context: any;
  defaultItems: string[];
}

// ============================================================================
// Export Types
// ============================================================================

export interface ExportParams {
  fileName?: string;
  sheetName?: string;
  columnKeys?: string[];
  allColumns?: boolean;
  onlySelected?: boolean;
  onlySelectedAllPages?: boolean;
  skipHeader?: boolean;
  skipFooters?: boolean;
  skipGroups?: boolean;
  skipPinnedTop?: boolean;
  skipPinnedBottom?: boolean;
  suppressQuotes?: boolean;
  columnSeparator?: string;
  processCellCallback?: (params: ProcessCellParams) => string;
  processHeaderCallback?: (params: ProcessHeaderParams) => string;
  processGroupHeaderCallback?: (params: ProcessGroupHeaderParams) => string;
  processRowGroupCallback?: (params: ProcessRowGroupParams) => string;
}

export interface ExcelExportParams extends ExportParams {
  author?: string;
  headerRowHeight?: number;
  rowHeight?: number;
  sheetName?: string;
  margins?: ExcelMargins;
  pageSetup?: ExcelPageSetup;
  fontSize?: number;
  prependContent?: ExcelCell[][];
  appendContent?: ExcelCell[][];
  exportMode?: 'xlsx' | 'xml';
  exportAsExcelTable?: boolean;
  freezeRows?: number;
  freezeColumns?: number;
}

export interface ExcelMargins {
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
  header?: number;
  footer?: number;
}

export interface ExcelPageSetup {
  orientation?: 'Portrait' | 'Landscape';
  pageSize?: 'Letter' | 'Legal' | 'A4' | 'A3' | 'Tabloid';
}

export interface ExcelCell {
  data?: {
    type?: 'String' | 'Number' | 'Boolean' | 'DateTime';
    value?: any;
  };
  styleId?: string;
  mergeAcross?: number;
}

export interface ProcessCellParams<T = any> {
  value: any;
  node: RowNode<T>;
  column: ColumnDef<T>;
  api: GridApi<T>;
  columnApi: ColumnApi;
  context: any;
  type: 'header' | 'body' | 'footer';
}

export interface ProcessHeaderParams {
  column: ColumnDef;
  api: GridApi;
  columnApi: ColumnApi;
  context: any;
}

export interface ProcessGroupHeaderParams {
  columnGroup: ColumnDef;
  api: GridApi;
  columnApi: ColumnApi;
  context: any;
}

export interface ProcessRowGroupParams<T = any> {
  node: RowNode<T>;
  api: GridApi<T>;
  columnApi: ColumnApi;
  context: any;
}

// ============================================================================
// Clipboard Types
// ============================================================================

export interface ClipboardParams {
  includeHeaders?: boolean;
  includeGroupHeaders?: boolean;
  columnSeparator?: string;
  processCellForClipboard?: (params: ProcessCellParams) => string;
  processHeaderForClipboard?: (params: ProcessHeaderParams) => string;
  processCellFromClipboard?: (params: ProcessCellFromClipboardParams) => any;
  suppressCopyRowsToClipboard?: boolean;
  suppressCopySingleCellRanges?: boolean;
  suppressLastEmptyLineOnPaste?: boolean;
  suppressClipboardPaste?: boolean;
}

export interface ProcessCellFromClipboardParams<T = any> {
  value: any;
  node: RowNode<T>;
  column: ColumnDef<T>;
  api: GridApi<T>;
  columnApi: ColumnApi;
  context: any;
}

// ============================================================================
// Master/Detail Types
// ============================================================================

export interface MasterDetailParams<T = any> {
  masterDetail?: boolean;
  isRowMaster?: (data: T) => boolean;
  detailCellRenderer?: React.ComponentType<DetailCellRendererParams<T>>;
  detailCellRendererParams?: any;
  detailRowHeight?: number;
  detailRowAutoHeight?: boolean;
  embedFullWidthRows?: boolean;
  keepDetailRows?: boolean;
  keepDetailRowsCount?: number;
}

export interface DetailCellRendererParams<T = any> {
  data: T;
  node: RowNode<T>;
  api: GridApi<T>;
  columnApi: ColumnApi;
  context: any;
  registerDetailWithMaster: (detailGrid: GridApi) => void;
}

// ============================================================================
// Tree Data Types
// ============================================================================

export interface TreeDataParams<T = any> {
  treeData?: boolean;
  getDataPath?: (data: T) => string[];
  autoGroupColumnDef?: ColumnDef<T>;
  groupDefaultExpanded?: number;
  groupMaintainOrder?: boolean;
  groupRemoveSingleChildren?: boolean;
  groupRemoveLowestSingleChildren?: boolean;
}

// ============================================================================
// Pivot Types
// ============================================================================

export interface PivotParams {
  pivotMode?: boolean;
  pivotPanelShow?: 'always' | 'onlyWhenPivoting' | 'never';
  pivotColumnGroupTotals?: 'before' | 'after';
  pivotRowTotals?: 'before' | 'after';
  pivotSuppressAutoColumn?: boolean;
  processSecondaryColDef?: (colDef: ColumnDef) => void;
  processSecondaryColGroupDef?: (colDef: ColumnDef) => void;
  pivotMaxGeneratedColumns?: number;
}

// ============================================================================
// Grouping Types
// ============================================================================

export interface GroupingParams<T = any> {
  groupDisplayType?: 'singleColumn' | 'multipleColumns' | 'groupRows' | 'custom';
  groupDefaultExpanded?: number;
  autoGroupColumnDef?: ColumnDef<T>;
  groupMaintainOrder?: boolean;
  groupSelectsChildren?: boolean;
  groupSelectsFiltered?: boolean;
  groupIncludeFooter?: boolean;
  groupIncludeTotalFooter?: boolean;
  groupSuppressBlankHeader?: boolean;
  groupRowsSticky?: boolean;
  showOpenedGroup?: boolean;
  groupRemoveSingleChildren?: boolean;
  groupRemoveLowestSingleChildren?: boolean;
  groupHideOpenParents?: boolean;
  rowGroupPanelShow?: 'always' | 'onlyWhenGrouping' | 'never';
  groupRowRenderer?: React.ComponentType<GroupCellRendererParams<T>>;
  groupRowRendererParams?: any;
  suppressDragLeaveHidesColumns?: boolean;
  suppressMakeColumnVisibleAfterUnGroup?: boolean;
  groupAggFiltering?: boolean | ((params: GroupAggFilteringParams<T>) => boolean);
  groupLockGroupColumns?: number;
}

export interface GroupCellRendererParams<T = any> {
  node: RowNode<T>;
  value: any;
  valueFormatted: string | null;
  api: GridApi<T>;
  columnApi: ColumnApi;
  context: any;
  eGridCell: HTMLElement;
  rowIndex: number;
  column: ColumnDef<T>;
  colDef: ColumnDef<T>;
  expanded: boolean;
  setExpanded: (expanded: boolean) => void;
  childCount: number;
}

export interface GroupAggFilteringParams<T = any> {
  node: RowNode<T>;
  column: ColumnDef<T>;
  colDef: ColumnDef<T>;
  api: GridApi<T>;
  columnApi: ColumnApi;
  context: any;
}

// ============================================================================
// Status Bar Types
// ============================================================================

export interface StatusBarParams {
  statusPanels?: StatusPanelDef[];
}

export interface StatusPanelDef {
  statusPanel: string | React.ComponentType<StatusPanelParams>;
  statusPanelParams?: any;
  align?: 'left' | 'center' | 'right';
  key?: string;
}

export interface StatusPanelParams<T = any> {
  api: GridApi<T>;
  columnApi: ColumnApi;
  context: any;
}

// ============================================================================
// Chart Types
// ============================================================================

export interface ChartParams {
  enableCharts?: boolean;
  chartThemes?: string[];
  customChartThemes?: Record<string, ChartTheme>;
  chartThemeOverrides?: ChartThemeOverrides;
  chartToolPanelsDef?: ChartToolPanelsDef;
  suppressChartToolPanelsButton?: boolean;
  getChartToolbarItems?: () => ChartToolbarItem[];
  createChartContainer?: (chartRef: ChartRef) => void;
}

export interface ChartTheme {
  palette?: ChartPalette;
  overrides?: ChartThemeOverrides;
}

export interface ChartPalette {
  fills?: string[];
  strokes?: string[];
}

export interface ChartThemeOverrides {
  common?: any;
  bar?: any;
  column?: any;
  line?: any;
  area?: any;
  scatter?: any;
  pie?: any;
  histogram?: any;
}

export interface ChartToolPanelsDef {
  defaultToolPanel?: string;
  panels?: ChartToolPanelDef[];
}

export interface ChartToolPanelDef {
  type: string;
  optionsFunc?: () => any;
}

export type ChartToolbarItem =
  | 'chartSettings'
  | 'chartData'
  | 'chartFormat'
  | 'chartLink'
  | 'chartUnlink'
  | 'chartDownload';

export interface ChartRef {
  chartId: string;
  chart: any;
  chartElement: HTMLElement;
  destroyChart: () => void;
}

export interface CreateChartParams {
  chartType: ChartType;
  cellRange: CellRange;
  chartThemeOverrides?: ChartThemeOverrides;
  chartContainer?: HTMLElement;
  suppressChartRanges?: boolean;
  aggFunc?: AggregationType;
  unlinkChart?: boolean;
}

export type ChartType =
  | 'bar'
  | 'stackedBar'
  | 'normalizedBar'
  | 'column'
  | 'stackedColumn'
  | 'normalizedColumn'
  | 'line'
  | 'scatter'
  | 'bubble'
  | 'pie'
  | 'doughnut'
  | 'area'
  | 'stackedArea'
  | 'normalizedArea'
  | 'histogram';

// ============================================================================
// Sparkline Types
// ============================================================================

export interface SparklineOptions {
  type: 'line' | 'bar' | 'column' | 'area';
  valueGetter?: (params: ValueGetterParams) => number[];
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  padding?: SparklinePadding;
  xKey?: string;
  yKey?: string;
  highlightStyle?: SparklineHighlightStyle;
  marker?: SparklineMarker;
  line?: SparklineLineOptions;
  bar?: SparklineBarOptions;
  axis?: SparklineAxisOptions;
  tooltip?: SparklineTooltipOptions;
}

export interface SparklinePadding {
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
}

export interface SparklineHighlightStyle {
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  size?: number;
}

export interface SparklineMarker {
  enabled?: boolean;
  shape?: 'circle' | 'square' | 'diamond' | 'triangle';
  size?: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
}

export interface SparklineLineOptions {
  stroke?: string;
  strokeWidth?: number;
}

export interface SparklineBarOptions {
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  paddingInner?: number;
  paddingOuter?: number;
}

export interface SparklineAxisOptions {
  type?: 'category' | 'number' | 'time';
  stroke?: string;
  strokeWidth?: number;
}

export interface SparklineTooltipOptions {
  enabled?: boolean;
  container?: HTMLElement;
  renderer?: (params: SparklineTooltipRendererParams) => string;
}

export interface SparklineTooltipRendererParams {
  context: any;
  datum: any;
  xKey: string;
  yKey: string;
  xValue: any;
  yValue: any;
}

// ============================================================================
// Server-Side Row Model Types
// ============================================================================

export interface ServerSideParams<T = any> {
  rowModelType?: 'clientSide' | 'serverSide' | 'infinite' | 'viewport';
  serverSideDatasource?: ServerSideDatasource<T>;
  serverSideInitialRowCount?: number;
  serverSideStoreType?: 'full' | 'partial';
  serverSideSortAllLevels?: boolean;
  serverSideFilterAllLevels?: boolean;
  serverSideOnlyRefreshFilteredGroups?: boolean;
  serverSideSortOnServer?: boolean;
  serverSideFilterOnServer?: boolean;
  cacheBlockSize?: number;
  maxBlocksInCache?: number;
  maxConcurrentDatasourceRequests?: number;
  blockLoadDebounceMillis?: number;
  purgeClosedRowNodes?: boolean;
  getChildCount?: (data: T) => number;
  isServerSideGroupOpenByDefault?: (params: IsServerSideGroupOpenByDefaultParams<T>) => boolean;
  isApplyServerSideTransaction?: (params: IsApplyServerSideTransactionParams<T>) => boolean;
  isServerSideGroup?: (data: T) => boolean;
  getServerSideGroupKey?: (data: T) => string;
}

export interface ServerSideDatasource<T = any> {
  getRows: (params: ServerSideGetRowsParams<T>) => void;
  destroy?: () => void;
}

export interface ServerSideGetRowsParams<T = any> {
  request: ServerSideGetRowsRequest;
  parentNode: RowNode<T>;
  success: (params: ServerSideSuccessParams<T>) => void;
  fail: () => void;
  api: GridApi<T>;
  columnApi: ColumnApi;
  context: any;
}

export interface ServerSideGetRowsRequest {
  startRow: number;
  endRow: number;
  rowGroupCols: RowGroupCol[];
  valueCols: ValueCol[];
  pivotCols: PivotCol[];
  pivotMode: boolean;
  groupKeys: string[];
  filterModel: FilterModel;
  sortModel: SortModel[];
}

export interface ServerSideSuccessParams<T = any> {
  rowData: T[];
  rowCount?: number;
  storeInfo?: any;
}

export interface RowGroupCol {
  id: string;
  displayName: string;
  field: string;
}

export interface ValueCol {
  id: string;
  displayName: string;
  field: string;
  aggFunc: string;
}

export interface PivotCol {
  id: string;
  displayName: string;
  field: string;
}

export interface IsServerSideGroupOpenByDefaultParams<T = any> {
  data: T;
  rowNode: RowNode<T>;
}

export interface IsApplyServerSideTransactionParams<T = any> {
  transaction: ServerSideTransaction<T>;
  parentNode: RowNode<T>;
  storeInfo: any;
}

export interface ServerSideTransaction<T = any> {
  route?: string[];
  add?: T[];
  update?: T[];
  remove?: T[];
}

// ============================================================================
// API Types
// ============================================================================

export interface GridApi<T = any> {
  // Data
  setRowData: (rowData: T[]) => void;
  getRowNode: (id: string) => RowNode<T> | undefined;
  forEachNode: (callback: (node: RowNode<T>, index: number) => void) => void;
  forEachNodeAfterFilter: (callback: (node: RowNode<T>, index: number) => void) => void;
  forEachNodeAfterFilterAndSort: (callback: (node: RowNode<T>, index: number) => void) => void;
  forEachLeafNode: (callback: (node: RowNode<T>, index: number) => void) => void;
  getDisplayedRowAtIndex: (index: number) => RowNode<T> | undefined;
  getDisplayedRowCount: () => number;
  getModel: () => RowModel<T>;

  // Selection
  selectAll: (source?: string) => void;
  deselectAll: (source?: string) => void;
  selectAllFiltered: (source?: string) => void;
  deselectAllFiltered: (source?: string) => void;
  selectAllOnCurrentPage: (source?: string) => void;
  deselectAllOnCurrentPage: (source?: string) => void;
  getSelectedNodes: () => RowNode<T>[];
  getSelectedRows: () => T[];
  setNodesSelected: (params: { nodes: RowNode<T>[]; newValue: boolean; source?: string }) => void;
  selectNode: (node: RowNode<T>, clearSelection?: boolean) => void;
  deselectNode: (node: RowNode<T>) => void;

  // Navigation
  ensureIndexVisible: (index: number, position?: 'top' | 'middle' | 'bottom') => void;
  ensureNodeVisible: (node: RowNode<T>, position?: 'top' | 'middle' | 'bottom') => void;

  // Range Selection
  getCellRanges: () => CellRange[];
  addCellRange: (params: AddCellRangeParams) => void;
  clearRangeSelection: () => void;

  // Filtering
  setFilterModel: (model: FilterModel | null) => void;
  getFilterModel: () => FilterModel;
  setQuickFilter: (quickFilter: string) => void;
  isQuickFilterPresent: () => boolean;
  isColumnFilterPresent: () => boolean;
  isAnyFilterPresent: () => boolean;
  getFilterInstance: <F = any>(colKey: string) => F | undefined;
  destroyFilter: (colKey: string) => void;
  onFilterChanged: (source?: string) => void;

  // Sorting
  setSortModel: (model: SortModel[]) => void;
  getSortModel: () => SortModel[];
  onSortChanged: () => void;

  // Grouping
  expandAll: () => void;
  collapseAll: () => void;
  setRowNodeExpanded: (rowNode: RowNode<T>, expanded: boolean, expandParents?: boolean) => void;
  onGroupExpandedOrCollapsed: () => void;

  // Refresh
  refreshCells: (params?: RefreshCellsParams<T>) => void;
  redrawRows: (params?: RedrawRowsParams<T>) => void;
  refreshHeader: () => void;

  // Editing
  startEditingCell: (params: StartEditingCellParams) => void;
  stopEditing: (cancel?: boolean) => void;
  getEditingCells: () => CellPosition[];

  // Clipboard
  copyToClipboard: (params?: ClipboardParams) => void;
  copySelectedRowsToClipboard: (params?: ClipboardParams) => void;
  copySelectedRangeToClipboard: (params?: ClipboardParams) => void;
  pasteFromClipboard: () => void;

  // Export
  exportDataAsCsv: (params?: ExportParams) => void;
  exportDataAsExcel: (params?: ExcelExportParams) => void;
  getDataAsCsv: (params?: ExportParams) => string;
  getDataAsExcel: (params?: ExcelExportParams) => Blob;

  // Chart
  createRangeChart: (params: CreateChartParams) => ChartRef | undefined;
  createPivotChart: (params: CreateChartParams) => ChartRef | undefined;
  getChartRef: (chartId: string) => ChartRef | undefined;
  getChartModels: () => any[];
  destroyChart: (chartId: string) => void;

  // Pagination
  paginationGoToPage: (page: number) => void;
  paginationGoToNextPage: () => void;
  paginationGoToPreviousPage: () => void;
  paginationGoToFirstPage: () => void;
  paginationGoToLastPage: () => void;
  paginationGetPageSize: () => number;
  paginationSetPageSize: (size: number) => void;
  paginationGetCurrentPage: () => number;
  paginationGetTotalPages: () => number;
  paginationGetRowCount: () => number;

  // Scrolling (ensureIndexVisible and ensureNodeVisible defined in Navigation section)
  ensureColumnVisible: (colId: string, position?: 'auto' | 'start' | 'middle' | 'end') => void;
  getVerticalPixelRange: () => { top: number; bottom: number };
  getHorizontalPixelRange: () => { left: number; right: number };

  // Row Pinning
  setPinnedTopRowData: (rows: T[]) => void;
  setPinnedBottomRowData: (rows: T[]) => void;
  getPinnedTopRowCount: () => number;
  getPinnedBottomRowCount: () => number;
  getPinnedTopRow: (index: number) => RowNode<T> | undefined;
  getPinnedBottomRow: (index: number) => RowNode<T> | undefined;

  // Context
  getContext: () => any;

  // Overlays
  showLoadingOverlay: () => void;
  showNoRowsOverlay: () => void;
  hideOverlay: () => void;

  // Flash Cells
  flashCells: (params?: FlashCellsParams<T>) => void;

  // Master Detail
  getDetailGridInfo: (detailGridId: string) => DetailGridInfo<T> | undefined;
  forEachDetailGridInfo: (callback: (detailGridInfo: DetailGridInfo<T>, index: number) => void) => void;

  // Destroy
  destroy: () => void;
  isDestroyed: () => boolean;

  // Events
  addEventListener: (eventType: string, listener: (event: any) => void) => void;
  removeEventListener: (eventType: string, listener: (event: any) => void) => void;

  // Misc
  sizeColumnsToFit: (params?: SizeColumnsToFitParams) => void;
  resetRowHeights: () => void;
  onRowHeightChanged: () => void;
  getValue: (colKey: string, rowNode: RowNode<T>) => any;
  setHeaderHeight: (height: number) => void;
  setGroupHeaderHeight: (height: number) => void;
  setFloatingFiltersHeight: (height: number) => void;
  setPivotHeaderHeight: (height: number) => void;
  setPivotGroupHeaderHeight: (height: number) => void;
}

export interface ColumnApi {
  getColumn: (colId: string) => ColumnDef | undefined;
  getColumns: () => ColumnDef[] | undefined;
  getAllColumns: () => ColumnDef[] | undefined;
  getAllDisplayedColumns: () => ColumnDef[];
  getAllDisplayedVirtualColumns: () => ColumnDef[];
  getDisplayedCenterColumns: () => ColumnDef[];
  getDisplayedLeftColumns: () => ColumnDef[];
  getDisplayedRightColumns: () => ColumnDef[];
  getAllDisplayedColumnGroups: () => ColumnDef[];

  setColumnVisible: (colId: string, visible: boolean) => void;
  setColumnsVisible: (colIds: string[], visible: boolean) => void;
  setColumnPinned: (colId: string, pinned: 'left' | 'right' | null) => void;
  setColumnsPinned: (colIds: string[], pinned: 'left' | 'right' | null) => void;

  getColumnState: () => ColumnState[];
  setColumnState: (state: ColumnState[]) => boolean;
  resetColumnState: () => void;
  applyColumnState: (params: ApplyColumnStateParams) => boolean;

  getColumnGroupState: () => ColumnGroupState[];
  setColumnGroupState: (state: ColumnGroupState[]) => void;
  resetColumnGroupState: () => void;

  isPinning: () => boolean;
  isPinningLeft: () => boolean;
  isPinningRight: () => boolean;

  moveColumn: (colId: string, toIndex: number) => void;
  moveColumns: (colIds: string[], toIndex: number) => void;
  moveColumnByIndex: (fromIndex: number, toIndex: number) => void;

  setColumnWidth: (colId: string, width: number, finished?: boolean, source?: string) => void;
  setColumnWidths: (columnWidths: { key: string; newWidth: number }[], finished?: boolean, source?: string) => void;

  ensureColumnVisible: (colId: string | number) => void;

  getRowGroupColumns: () => ColumnDef[];
  setRowGroupColumns: (colIds: string[]) => void;
  addRowGroupColumn: (colId: string) => void;
  addRowGroupColumns: (colIds: string[]) => void;
  removeRowGroupColumn: (colId: string) => void;
  removeRowGroupColumns: (colIds: string[]) => void;
  moveRowGroupColumn: (fromIndex: number, toIndex: number) => void;

  getPivotColumns: () => ColumnDef[];
  setPivotColumns: (colIds: string[]) => void;
  addPivotColumn: (colId: string) => void;
  addPivotColumns: (colIds: string[]) => void;
  removePivotColumn: (colId: string) => void;
  removePivotColumns: (colIds: string[]) => void;

  getValueColumns: () => ColumnDef[];
  setValueColumns: (colIds: string[]) => void;
  addValueColumn: (colId: string) => void;
  addValueColumns: (colIds: string[]) => void;
  removeValueColumn: (colId: string) => void;
  removeValueColumns: (colIds: string[]) => void;

  sizeColumnsToFit: (gridWidth: number) => void;
  autoSizeColumn: (colId: string, skipHeader?: boolean) => void;
  autoSizeColumns: (colIds: string[], skipHeader?: boolean) => void;
  autoSizeAllColumns: (skipHeader?: boolean) => void;
}

export interface RowModel<T = any> {
  getRow: (index: number) => RowNode<T> | undefined;
  getRowCount: () => number;
  getTopLevelRowCount: () => number;
  getTopLevelRowDisplayedIndex: (topLevelIndex: number) => number;
  getRowIndexAtPixel: (pixel: number) => number;
  isRowPresent: (rowNode: RowNode<T>) => boolean;
  getRowBounds: (index: number) => { rowTop: number; rowHeight: number } | null;
  isEmpty: () => boolean;
  isRowsToRender: () => boolean;
  forEachNode: (callback: (node: RowNode<T>, index: number) => void) => void;
  getNodesInRangeForSelection: (firstInRange: RowNode<T>, lastInRange: RowNode<T>) => RowNode<T>[];
}

export interface ColumnState {
  colId: string;
  width?: number;
  hide?: boolean;
  pinned?: 'left' | 'right' | null;
  sort?: SortDirection;
  sortIndex?: number | null;
  aggFunc?: string | null;
  rowGroup?: boolean;
  rowGroupIndex?: number | null;
  pivot?: boolean;
  pivotIndex?: number | null;
  flex?: number | null;
}

export interface ColumnGroupState {
  groupId: string;
  open: boolean;
}

export interface ApplyColumnStateParams {
  state: ColumnState[];
  applyOrder?: boolean;
  defaultState?: ColumnState;
}

export interface AddCellRangeParams {
  rowStartIndex?: number;
  rowStartPinned?: 'top' | 'bottom' | null;
  rowEndIndex?: number;
  rowEndPinned?: 'top' | 'bottom' | null;
  columnStart?: string | ColumnDef;
  columnEnd?: string | ColumnDef;
  columns?: (string | ColumnDef)[];
}

export interface RefreshCellsParams<T = any> {
  rowNodes?: RowNode<T>[];
  columns?: (string | ColumnDef)[];
  force?: boolean;
  suppressFlash?: boolean;
}

export interface RedrawRowsParams<T = any> {
  rowNodes?: RowNode<T>[];
}

export interface StartEditingCellParams {
  rowIndex: number;
  colKey: string;
  rowPinned?: 'top' | 'bottom' | null;
  keyPress?: number;
  charPress?: string;
}

export interface FlashCellsParams<T = any> {
  rowNodes?: RowNode<T>[];
  columns?: (string | ColumnDef)[];
  flashDelay?: number;
  fadeDelay?: number;
}

export interface DetailGridInfo<T = any> {
  id: string;
  api: GridApi<T>;
  columnApi: ColumnApi;
}

export interface SizeColumnsToFitParams {
  defaultMinWidth?: number;
  defaultMaxWidth?: number;
  columnLimits?: { key: string; minWidth?: number; maxWidth?: number }[];
}

// ============================================================================
// Grid Options (Main Props Interface)
// ============================================================================

export interface GridOptions<T = any>
  extends MasterDetailParams<T>,
          TreeDataParams<T>,
          PivotParams,
          GroupingParams<T>,
          StatusBarParams,
          ChartParams,
          ServerSideParams<T>,
          ClipboardParams {
  // Column Definitions
  columnDefs: ColumnDef<T>[];
  defaultColDef?: Partial<ColumnDef<T>>;
  defaultColGroupDef?: Partial<ColumnDef<T>>;

  // Row Data
  rowData?: T[];
  getRowId?: (params: GetRowIdParams<T>) => string;
  getRowClass?: (params: RowClassParams<T>) => string | string[] | undefined;
  getRowStyle?: (params: RowClassParams<T>) => React.CSSProperties | undefined;
  getRowHeight?: (params: RowHeightParams<T>) => number | undefined;
  isExternalFilterPresent?: () => boolean;
  doesExternalFilterPass?: (node: RowNode<T>) => boolean;

  // Selection
  rowSelection?: RowSelection;
  rowMultiSelectWithClick?: boolean;
  isRowSelectable?: (node: RowNode<T>) => boolean;
  suppressRowClickSelection?: boolean;
  suppressRowDeselection?: boolean;
  suppressCellSelection?: boolean;
  enableRangeSelection?: boolean;
  enableRangeHandle?: boolean;
  enableFillHandle?: boolean;
  fillHandleDirection?: 'x' | 'y' | 'xy';
  suppressMultiRangeSelection?: boolean;

  // Editing
  editType?: 'fullRow';
  singleClickEdit?: boolean;
  suppressClickEdit?: boolean;
  enterMovesDown?: boolean;
  enterMovesDownAfterEdit?: boolean;
  undoRedoCellEditing?: boolean;
  undoRedoCellEditingLimit?: number;
  stopEditingWhenCellsLoseFocus?: boolean;

  // Sorting
  sortingOrder?: SortDirection[];
  accentedSort?: boolean;
  unSortIcon?: boolean;
  suppressMultiSort?: boolean;
  alwaysMultiSort?: boolean;
  multiSortKey?: 'ctrl' | 'shift';
  suppressMaintainUnsortedOrder?: boolean;
  postSortRows?: (params: PostSortRowsParams<T>) => void;

  // Filtering
  quickFilterText?: string;
  cacheQuickFilter?: boolean;
  excludeHiddenColumnsFromQuickFilter?: boolean;
  includeHiddenColumnsInQuickFilter?: boolean;

  // Pagination
  pagination?: boolean;
  paginationPageSize?: number;
  paginationPageSizeSelector?: number[] | boolean;
  paginationAutoPageSize?: boolean;
  suppressPaginationPanel?: boolean;

  // Row Height
  rowHeight?: number;
  getBusinessKeyForNode?: (node: RowNode<T>) => string;
  domLayout?: 'normal' | 'autoHeight' | 'print';

  // Header
  headerHeight?: number;
  groupHeaderHeight?: number;
  floatingFiltersHeight?: number;
  pivotHeaderHeight?: number;
  pivotGroupHeaderHeight?: number;

  // Scrolling
  alwaysShowHorizontalScroll?: boolean;
  alwaysShowVerticalScroll?: boolean;
  suppressHorizontalScroll?: boolean;
  suppressScrollOnNewData?: boolean;
  suppressAnimationFrame?: boolean;
  suppressColumnVirtualisation?: boolean;
  suppressRowVirtualisation?: boolean;
  rowBuffer?: number;

  // Styling
  rowClass?: string;
  rowStyle?: React.CSSProperties;

  // Overlays
  overlayLoadingTemplate?: string;
  overlayNoRowsTemplate?: string;
  loadingOverlayComponent?: React.ComponentType<any>;
  noRowsOverlayComponent?: React.ComponentType<any>;

  // Context Menu
  getContextMenuItems?: (params: GetContextMenuItemsParams<T>) => ContextMenuItem[];
  preventDefaultOnContextMenu?: boolean;
  allowContextMenuWithControlKey?: boolean;

  // Sidebar
  sideBar?: SideBarDef | boolean;
  suppressMenuHide?: boolean;

  // Localization
  localeText?: { [key: string]: string };

  // Accessibility
  ensureDomOrder?: boolean;
  suppressColumnMoveAnimation?: boolean;
  suppressMovableColumns?: boolean;
  suppressFieldDotNotation?: boolean;

  // Animation
  animateRows?: boolean;

  // Clipboard
  enableCellTextSelection?: boolean;

  // Undo/Redo
  enableCellChangeFlash?: boolean;

  // Other
  context?: any;
  debug?: boolean;

  // Callbacks
  onGridReady?: (event: GridReadyEvent<T>) => void;
  onCellClicked?: (event: CellClickedEvent<T>) => void;
  onCellDoubleClicked?: (event: CellClickedEvent<T>) => void;
  onCellContextMenu?: (event: CellClickedEvent<T>) => void;
  onCellFocused?: (event: CellFocusedEvent<T>) => void;
  onCellValueChanged?: (event: CellValueChangedEvent<T>) => void;
  onCellEditingStarted?: (event: CellEditingStartedEvent<T>) => void;
  onCellEditingStopped?: (event: CellEditingStoppedEvent<T>) => void;
  onRowClicked?: (event: RowClickedEvent<T>) => void;
  onRowDoubleClicked?: (event: RowClickedEvent<T>) => void;
  onRowSelected?: (event: RowSelectedEvent<T>) => void;
  onSelectionChanged?: (event: SelectionChangedEvent<T>) => void;
  onRangeSelectionChanged?: (event: RangeSelectionChangedEvent<T>) => void;
  onFilterChanged?: (event: FilterChangedEvent<T>) => void;
  onFilterModified?: (event: FilterModifiedEvent<T>) => void;
  onSortChanged?: (event: SortChangedEvent<T>) => void;
  onRowGroupOpened?: (event: RowGroupOpenedEvent<T>) => void;
  onColumnResized?: (event: ColumnResizedEvent<T>) => void;
  onColumnMoved?: (event: ColumnMovedEvent<T>) => void;
  onColumnVisible?: (event: ColumnVisibleEvent<T>) => void;
  onColumnPinned?: (event: ColumnPinnedEvent<T>) => void;
  onColumnRowGroupChanged?: (event: ColumnRowGroupChangedEvent<T>) => void;
  onColumnValueChanged?: (event: ColumnValueChangedEvent<T>) => void;
  onColumnPivotChanged?: (event: ColumnPivotChangedEvent<T>) => void;
  onPaginationChanged?: (event: PaginationChangedEvent<T>) => void;
  onBodyScroll?: (event: BodyScrollEvent<T>) => void;
  onModelUpdated?: (event: ModelUpdatedEvent<T>) => void;
  onFirstDataRendered?: (event: FirstDataRenderedEvent<T>) => void;
  onChartCreated?: (event: ChartCreatedEvent<T>) => void;
  onChartDestroyed?: (event: ChartDestroyedEvent<T>) => void;
  onPasteStart?: (event: PasteStartEvent<T>) => void;
  onPasteEnd?: (event: PasteEndEvent<T>) => void;
  onCutStart?: (event: CutStartEvent<T>) => void;
  onCutEnd?: (event: CutEndEvent<T>) => void;
  onUndoStarted?: (event: UndoStartedEvent<T>) => void;
  onUndoEnded?: (event: UndoEndedEvent<T>) => void;
  onRedoStarted?: (event: RedoStartedEvent<T>) => void;
  onRedoEnded?: (event: RedoEndedEvent<T>) => void;
}

// ============================================================================
// Sidebar Types
// ============================================================================

export interface SideBarDef {
  toolPanels?: ToolPanelDef[];
  defaultToolPanel?: string;
  hiddenByDefault?: boolean;
  position?: 'left' | 'right';
}

export interface ToolPanelDef {
  id: string;
  labelKey?: string;
  labelDefault?: string;
  iconKey?: string;
  toolPanel?: string | React.ComponentType<ToolPanelParams>;
  toolPanelParams?: any;
  minWidth?: number;
  maxWidth?: number;
  width?: number;
}

export interface ToolPanelParams<T = any> {
  api: GridApi<T>;
  columnApi: ColumnApi;
  context: any;
}

// ============================================================================
// Event Types
// ============================================================================

export interface GridEvent<T = any> {
  type: string;
  api: GridApi<T>;
  columnApi: ColumnApi;
  context: any;
}

export interface GridReadyEvent<T = any> extends GridEvent<T> {
  type: 'gridReady';
}

export interface CellClickedEvent<T = any> extends GridEvent<T> {
  type: 'cellClicked' | 'cellDoubleClicked' | 'cellContextMenu';
  column: ColumnDef<T>;
  colDef: ColumnDef<T>;
  data: T;
  node: RowNode<T>;
  rowIndex: number;
  value: any;
  event: MouseEvent;
}

export interface CellFocusedEvent<T = any> extends GridEvent<T> {
  type: 'cellFocused';
  column: ColumnDef<T> | null;
  rowIndex: number | null;
  rowPinned: 'top' | 'bottom' | null;
  forceBrowserFocus: boolean;
}

export interface CellValueChangedEvent<T = any> extends GridEvent<T> {
  type: 'cellValueChanged';
  column: ColumnDef<T>;
  colDef: ColumnDef<T>;
  data: T;
  node: RowNode<T>;
  rowIndex: number;
  oldValue: any;
  newValue: any;
  source: string;
}

export interface CellEditingStartedEvent<T = any> extends GridEvent<T> {
  type: 'cellEditingStarted';
  column: ColumnDef<T>;
  colDef: ColumnDef<T>;
  data: T;
  node: RowNode<T>;
  rowIndex: number;
  value: any;
}

export interface CellEditingStoppedEvent<T = any> extends GridEvent<T> {
  type: 'cellEditingStopped';
  column: ColumnDef<T>;
  colDef: ColumnDef<T>;
  data: T;
  node: RowNode<T>;
  rowIndex: number;
  value: any;
  oldValue: any;
  newValue: any;
  valueChanged: boolean;
}

export interface RowClickedEvent<T = any> extends GridEvent<T> {
  type: 'rowClicked' | 'rowDoubleClicked';
  data: T;
  node: RowNode<T>;
  rowIndex: number;
  event: MouseEvent;
}

export interface RowSelectedEvent<T = any> extends GridEvent<T> {
  type: 'rowSelected';
  data: T;
  node: RowNode<T>;
  rowIndex: number;
}

export interface FilterChangedEvent<T = any> extends GridEvent<T> {
  type: 'filterChanged';
  source: string;
}

export interface FilterModifiedEvent<T = any> extends GridEvent<T> {
  type: 'filterModified';
  filterInstance: any;
  column: ColumnDef<T>;
}

export interface SortChangedEvent<T = any> extends GridEvent<T> {
  type: 'sortChanged';
  source: string;
}

export interface RowGroupOpenedEvent<T = any> extends GridEvent<T> {
  type: 'rowGroupOpened';
  data: T;
  node: RowNode<T>;
  rowIndex: number;
  expanded: boolean;
}

export interface ColumnResizedEvent<T = any> extends GridEvent<T> {
  type: 'columnResized';
  column: ColumnDef<T>;
  columns: ColumnDef<T>[];
  finished: boolean;
  source: string;
}

export interface ColumnMovedEvent<T = any> extends GridEvent<T> {
  type: 'columnMoved';
  column: ColumnDef<T>;
  columns: ColumnDef<T>[];
  toIndex: number;
  source: string;
}

export interface ColumnVisibleEvent<T = any> extends GridEvent<T> {
  type: 'columnVisible';
  column: ColumnDef<T>;
  columns: ColumnDef<T>[];
  visible: boolean;
  source: string;
}

export interface ColumnPinnedEvent<T = any> extends GridEvent<T> {
  type: 'columnPinned';
  column: ColumnDef<T>;
  columns: ColumnDef<T>[];
  pinned: 'left' | 'right' | null;
  source: string;
}

export interface ColumnRowGroupChangedEvent<T = any> extends GridEvent<T> {
  type: 'columnRowGroupChanged';
  column: ColumnDef<T>;
  columns: ColumnDef<T>[];
  source: string;
}

export interface ColumnValueChangedEvent<T = any> extends GridEvent<T> {
  type: 'columnValueChanged';
  column: ColumnDef<T>;
  columns: ColumnDef<T>[];
  source: string;
}

export interface ColumnPivotChangedEvent<T = any> extends GridEvent<T> {
  type: 'columnPivotChanged';
  column: ColumnDef<T>;
  columns: ColumnDef<T>[];
  source: string;
}

export interface PaginationChangedEvent<T = any> extends GridEvent<T> {
  type: 'paginationChanged';
  newPage: boolean;
  newPageSize: boolean;
  animate: boolean;
}

export interface BodyScrollEvent<T = any> extends GridEvent<T> {
  type: 'bodyScroll';
  direction: 'horizontal' | 'vertical';
  left: number;
  top: number;
}

export interface ModelUpdatedEvent<T = any> extends GridEvent<T> {
  type: 'modelUpdated';
  animate: boolean;
  keepRenderedRows: boolean;
  newData: boolean;
  newPage: boolean;
}

export interface FirstDataRenderedEvent<T = any> extends GridEvent<T> {
  type: 'firstDataRendered';
}

export interface ChartCreatedEvent<T = any> extends GridEvent<T> {
  type: 'chartCreated';
  chartId: string;
}

export interface ChartDestroyedEvent<T = any> extends GridEvent<T> {
  type: 'chartDestroyed';
  chartId: string;
}

export interface PasteStartEvent<T = any> extends GridEvent<T> {
  type: 'pasteStart';
  source: string;
}

export interface PasteEndEvent<T = any> extends GridEvent<T> {
  type: 'pasteEnd';
  source: string;
}

export interface CutStartEvent<T = any> extends GridEvent<T> {
  type: 'cutStart';
  source: string;
}

export interface CutEndEvent<T = any> extends GridEvent<T> {
  type: 'cutEnd';
  source: string;
}

export interface UndoStartedEvent<T = any> extends GridEvent<T> {
  type: 'undoStarted';
  source: string;
}

export interface UndoEndedEvent<T = any> extends GridEvent<T> {
  type: 'undoEnded';
  source: string;
  operationPerformed: boolean;
}

export interface RedoStartedEvent<T = any> extends GridEvent<T> {
  type: 'redoStarted';
  source: string;
}

export interface RedoEndedEvent<T = any> extends GridEvent<T> {
  type: 'redoEnded';
  source: string;
  operationPerformed: boolean;
}

// ============================================================================
// Row Params
// ============================================================================

export interface GetRowIdParams<T = any> {
  data: T;
  level: number;
  parentKeys?: string[];
}

export interface RowClassParams<T = any> {
  data: T;
  node: RowNode<T>;
  rowIndex: number;
  api: GridApi<T>;
  columnApi: ColumnApi;
  context: any;
}

export interface RowHeightParams<T = any> {
  data: T;
  node: RowNode<T>;
  api: GridApi<T>;
}

export interface PostSortRowsParams<T = any> {
  nodes: RowNode<T>[];
  api: GridApi<T>;
  columnApi: ColumnApi;
}
