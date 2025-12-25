import { useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Bar, Line, Pie, Doughnut, Scatter } from 'react-chartjs-2';
import { useGrid } from '../context/GridContext';
import type { ChartType, CellRange, AggregationType } from '../types';
import { v4 as uuidv4 } from 'uuid';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

// ============================================================================
// Chart Manager
// ============================================================================

interface ChartManagerProps {
  onClose?: () => void;
}

export function ChartManager({ onClose: _onClose }: ChartManagerProps) {
  const { state, dispatch } = useGrid();
  const charts = Array.from(state.charts.entries());

  if (charts.length === 0) {
    return null;
  }

  return (
    <div className="og-chart-manager">
      {charts.map(([id, chart]) => (
        <ChartPanel
          key={id}
          chartId={id}
          chart={chart}
          onClose={() => dispatch({ type: 'REMOVE_CHART', payload: id })}
        />
      ))}
    </div>
  );
}

// ============================================================================
// Chart Panel Component
// ============================================================================

interface ChartPanelProps {
  chartId: string;
  chart: any;
  onClose: () => void;
}

function ChartPanel({ chartId, chart, onClose }: ChartPanelProps) {
  const [chartType, setChartType] = useState<ChartType>(chart.type);
  const [, setIsDragging] = useState(false);
  const [position, setPosition] = useState({ x: 100, y: 100 });
  const [size, setSize] = useState({ width: 500, height: 400 });

  const handleDragStart = (e: React.MouseEvent) => {
    setIsDragging(true);
    const startX = e.clientX - position.x;
    const startY = e.clientY - position.y;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      setPosition({
        x: moveEvent.clientX - startX,
        y: moveEvent.clientY - startY,
      });
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  const handleDownload = () => {
    const canvas = document.querySelector(`#chart-${chartId} canvas`) as HTMLCanvasElement;
    if (canvas) {
      const link = document.createElement('a');
      link.download = `chart-${chartId}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    }
  };

  return (
    <div
      className="og-chart-panel"
      style={{
        position: 'fixed',
        left: position.x,
        top: position.y,
        width: size.width,
        height: size.height,
        zIndex: 1000,
      }}
    >
      <div
        className="og-chart-header"
        onMouseDown={handleDragStart}
        style={{ cursor: 'move' }}
      >
        <span className="og-chart-title">Chart</span>
        <div className="og-chart-toolbar">
          <select
            value={chartType}
            onChange={(e) => setChartType(e.target.value as ChartType)}
            className="og-chart-type-select"
          >
            <option value="bar">Bar</option>
            <option value="stackedBar">Stacked Bar</option>
            <option value="line">Line</option>
            <option value="pie">Pie</option>
            <option value="doughnut">Doughnut</option>
            <option value="area">Area</option>
            <option value="scatter">Scatter</option>
          </select>
          <button onClick={handleDownload} title="Download">📥</button>
          <button onClick={onClose} title="Close">✕</button>
        </div>
      </div>
      <div id={`chart-${chartId}`} className="og-chart-content">
        <RangeChart
          data={chart.data}
          chartType={chartType}
          options={chart.options}
        />
      </div>
      <div
        className="og-chart-resize-handle"
        onMouseDown={(e) => {
          e.preventDefault();
          const startWidth = size.width;
          const startHeight = size.height;
          const startX = e.clientX;
          const startY = e.clientY;

          const handleMouseMove = (moveEvent: MouseEvent) => {
            setSize({
              width: Math.max(300, startWidth + (moveEvent.clientX - startX)),
              height: Math.max(200, startHeight + (moveEvent.clientY - startY)),
            });
          };

          const handleMouseUp = () => {
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('mouseup', handleMouseUp);
          };

          document.addEventListener('mousemove', handleMouseMove);
          document.addEventListener('mouseup', handleMouseUp);
        }}
      />
    </div>
  );
}

// ============================================================================
// Range Chart Component
// ============================================================================

interface RangeChartProps {
  data: {
    labels: string[];
    datasets: {
      label: string;
      data: number[];
      backgroundColor?: string | string[];
      borderColor?: string | string[];
    }[];
  };
  chartType: ChartType;
  options?: any;
}

function RangeChart({ data, chartType, options: customOptions }: RangeChartProps) {
  const defaultOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top' as const,
      },
      title: {
        display: false,
      },
    },
  };

  const options = { ...defaultOptions, ...customOptions };

  switch (chartType) {
    case 'bar':
    case 'column':
      return <Bar data={data} options={options} />;

    case 'stackedBar':
    case 'stackedColumn':
      return (
        <Bar
          data={data}
          options={{
            ...options,
            scales: {
              x: { stacked: true },
              y: { stacked: true },
            },
          }}
        />
      );

    case 'line':
      return <Line data={data} options={options} />;

    case 'area':
    case 'stackedArea':
      return (
        <Line
          data={{
            ...data,
            datasets: data.datasets.map(ds => ({ ...ds, fill: true })),
          }}
          options={options}
        />
      );

    case 'pie':
      return <Pie data={data} options={options} />;

    case 'doughnut':
      return <Doughnut data={data} options={options} />;

    case 'scatter':
      return (
        <Scatter
          data={{
            datasets: data.datasets.map(ds => ({
              ...ds,
              data: ds.data.map((y, i) => ({ x: i, y })),
            })),
          }}
          options={options}
        />
      );

    default:
      return <Bar data={data} options={options} />;
  }
}

// ============================================================================
// Create Chart from Range
// ============================================================================

interface CreateChartFromRangeParams {
  cellRange: CellRange;
  chartType: ChartType;
  displayedRows: any[];
  displayedColumns: any[];
  aggFunc?: AggregationType;
}

export function createChartFromRange({
  cellRange,
  chartType,
  displayedRows,
  displayedColumns: _displayedColumns,
  aggFunc: _aggFunc = 'sum',
}: CreateChartFromRangeParams): {
  id: string;
  type: ChartType;
  data: any;
  options: any;
} {
  const chartId = uuidv4();
  const minRow = Math.min(cellRange.startRow.rowIndex, cellRange.endRow.rowIndex);
  const maxRow = Math.max(cellRange.startRow.rowIndex, cellRange.endRow.rowIndex);

  // Get labels from first column or row indices
  const labels: string[] = [];
  for (let i = minRow; i <= maxRow; i++) {
    const node = displayedRows[i];
    if (node) {
      const firstCol = cellRange.columns[0];
      labels.push(String(node.data[firstCol.field] ?? `Row ${i + 1}`));
    }
  }

  // Get datasets from remaining columns
  const colors = generateChartColors(cellRange.columns.length - 1);
  const datasets = cellRange.columns.slice(1).map((col, index) => {
    const values: number[] = [];
    for (let i = minRow; i <= maxRow; i++) {
      const node = displayedRows[i];
      if (node) {
        const value = node.data[col.field];
        values.push(typeof value === 'number' ? value : parseFloat(value) || 0);
      }
    }

    return {
      label: col.headerName,
      data: values,
      backgroundColor: colors[index],
      borderColor: colors[index],
      borderWidth: 1,
    };
  });

  // For pie/doughnut, use single dataset with multiple colors
  if (chartType === 'pie' || chartType === 'doughnut') {
    const singleDataset = {
      label: cellRange.columns[1]?.headerName || 'Values',
      data: datasets[0]?.data || [],
      backgroundColor: generateChartColors(labels.length),
      borderColor: '#ffffff',
      borderWidth: 2,
    };

    return {
      id: chartId,
      type: chartType,
      data: { labels, datasets: [singleDataset] },
      options: {},
    };
  }

  return {
    id: chartId,
    type: chartType,
    data: { labels, datasets },
    options: {},
  };
}

// ============================================================================
// Chart Colors
// ============================================================================

const CHART_COLORS = [
  'rgba(54, 162, 235, 0.8)',   // Blue
  'rgba(255, 99, 132, 0.8)',   // Red
  'rgba(75, 192, 192, 0.8)',   // Teal
  'rgba(255, 206, 86, 0.8)',   // Yellow
  'rgba(153, 102, 255, 0.8)',  // Purple
  'rgba(255, 159, 64, 0.8)',   // Orange
  'rgba(199, 199, 199, 0.8)',  // Grey
  'rgba(83, 102, 255, 0.8)',   // Indigo
  'rgba(255, 99, 255, 0.8)',   // Pink
  'rgba(99, 255, 132, 0.8)',   // Green
];

function generateChartColors(count: number): string[] {
  const colors: string[] = [];
  for (let i = 0; i < count; i++) {
    colors.push(CHART_COLORS[i % CHART_COLORS.length]);
  }
  return colors;
}

// ============================================================================
// Chart Toolbar Items
// ============================================================================

export function getChartToolbarItems(): string[] {
  return ['chartSettings', 'chartData', 'chartFormat', 'chartDownload'];
}

// ============================================================================
// Quick Chart Dialog
// ============================================================================

interface QuickChartDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateChart: (type: ChartType) => void;
}

export function QuickChartDialog({ isOpen, onClose, onCreateChart }: QuickChartDialogProps) {
  if (!isOpen) return null;

  const chartTypes: { type: ChartType; label: string; icon: string }[] = [
    { type: 'column', label: 'Column', icon: '📊' },
    { type: 'bar', label: 'Bar', icon: '📊' },
    { type: 'line', label: 'Line', icon: '📈' },
    { type: 'area', label: 'Area', icon: '📉' },
    { type: 'pie', label: 'Pie', icon: '🥧' },
    { type: 'doughnut', label: 'Doughnut', icon: '🍩' },
    { type: 'scatter', label: 'Scatter', icon: '⚬' },
  ];

  return (
    <div className="og-chart-dialog-overlay" onClick={onClose}>
      <div className="og-chart-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="og-chart-dialog-header">
          <h3>Select Chart Type</h3>
          <button onClick={onClose}>✕</button>
        </div>
        <div className="og-chart-dialog-content">
          {chartTypes.map(({ type, label, icon }) => (
            <button
              key={type}
              className="og-chart-type-button"
              onClick={() => {
                onCreateChart(type);
                onClose();
              }}
            >
              <span className="og-chart-type-icon">{icon}</span>
              <span className="og-chart-type-label">{label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
