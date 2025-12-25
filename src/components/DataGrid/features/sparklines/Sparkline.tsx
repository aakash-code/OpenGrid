import { useRef, useEffect, useMemo } from 'react';
import type { SparklineOptions, RowNode, ColumnDef } from '../../types';

interface SparklineProps {
  data: number[];
  options: SparklineOptions;
  width?: number;
  height?: number;
}

export function Sparkline({ data, options, width = 100, height = 30 }: SparklineProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || data.length === 0) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Calculate dimensions with padding
    const padding = options.padding || { top: 2, right: 2, bottom: 2, left: 2 };
    const chartWidth = width - padding.left! - padding.right!;
    const chartHeight = height - padding.top! - padding.bottom!;

    // Calculate data range
    const minValue = Math.min(...data);
    const maxValue = Math.max(...data);
    const range = maxValue - minValue || 1;

    // Calculate point positions
    const points = data.map((value, index) => ({
      x: padding.left! + (index / (data.length - 1)) * chartWidth,
      y: padding.top! + chartHeight - ((value - minValue) / range) * chartHeight,
      value,
    }));

    // Draw based on type
    switch (options.type) {
      case 'line':
        drawLineSparkline(ctx, points, options, chartWidth, chartHeight, padding);
        break;
      case 'bar':
      case 'column':
        drawBarSparkline(ctx, data, options, chartWidth, chartHeight, padding, minValue, range);
        break;
      case 'area':
        drawAreaSparkline(ctx, points, options, chartWidth, chartHeight, padding);
        break;
      default:
        drawLineSparkline(ctx, points, options, chartWidth, chartHeight, padding);
    }

    // Draw axis if specified
    if (options.axis) {
      drawAxis(ctx, options.axis, chartWidth, chartHeight, padding);
    }
  }, [data, options, width, height]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className="og-sparkline"
      style={{ display: 'block' }}
    />
  );
}

// ============================================================================
// Line Sparkline
// ============================================================================

function drawLineSparkline(
  ctx: CanvasRenderingContext2D,
  points: { x: number; y: number; value: number }[],
  options: SparklineOptions,
  _chartWidth: number,
  _chartHeight: number,
  _padding: any
) {
  if (points.length < 2) return;

  const lineOptions = options.line || {};
  const markerOptions = options.marker || {};

  // Draw line
  ctx.beginPath();
  ctx.strokeStyle = lineOptions.stroke || options.stroke || '#2196F3';
  ctx.lineWidth = lineOptions.strokeWidth || options.strokeWidth || 1;
  ctx.moveTo(points[0].x, points[0].y);

  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.stroke();

  // Draw markers
  if (markerOptions.enabled !== false) {
    const markerSize = markerOptions.size || 3;
    const markerFill = markerOptions.fill || options.fill || '#2196F3';
    const markerStroke = markerOptions.stroke || '#ffffff';

    points.forEach((point, index) => {
      // Highlight first, last, min, max
      const isFirst = index === 0;
      const isLast = index === points.length - 1;
      const isMin = point.value === Math.min(...points.map(p => p.value));
      const isMax = point.value === Math.max(...points.map(p => p.value));

      if (isFirst || isLast || isMin || isMax) {
        ctx.beginPath();
        ctx.arc(point.x, point.y, markerSize, 0, Math.PI * 2);
        ctx.fillStyle = isMax ? '#4CAF50' : isMin ? '#F44336' : markerFill;
        ctx.fill();
        ctx.strokeStyle = markerStroke;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    });
  }

  // Apply highlight style
  if (options.highlightStyle) {
    const lastPoint = points[points.length - 1];
    ctx.beginPath();
    ctx.arc(lastPoint.x, lastPoint.y, options.highlightStyle.size || 4, 0, Math.PI * 2);
    ctx.fillStyle = options.highlightStyle.fill || '#FF5722';
    ctx.fill();
  }
}

// ============================================================================
// Bar/Column Sparkline
// ============================================================================

function drawBarSparkline(
  ctx: CanvasRenderingContext2D,
  data: number[],
  options: SparklineOptions,
  chartWidth: number,
  chartHeight: number,
  padding: any,
  minValue: number,
  range: number
) {
  const barOptions = options.bar || {};
  const paddingInner = barOptions.paddingInner || 0.1;
  const paddingOuter = barOptions.paddingOuter || 0.05;

  const totalBars = data.length;
  const availableWidth = chartWidth * (1 - 2 * paddingOuter);
  const barWidth = availableWidth / totalBars * (1 - paddingInner);
  const barGap = availableWidth / totalBars * paddingInner;

  const zeroY = padding.top + chartHeight - ((0 - minValue) / range) * chartHeight;

  data.forEach((value, index) => {
    const x = padding.left + chartWidth * paddingOuter + index * (barWidth + barGap);
    const barHeight = (value / range) * chartHeight;
    const y = value >= 0 ? zeroY - barHeight : zeroY;

    ctx.fillStyle = value >= 0 ? (barOptions.fill || options.fill || '#2196F3') : '#F44336';
    ctx.fillRect(x, y, barWidth, Math.abs(barHeight));

    if (barOptions.stroke) {
      ctx.strokeStyle = barOptions.stroke;
      ctx.lineWidth = barOptions.strokeWidth || 1;
      ctx.strokeRect(x, y, barWidth, Math.abs(barHeight));
    }
  });
}

// ============================================================================
// Area Sparkline
// ============================================================================

function drawAreaSparkline(
  ctx: CanvasRenderingContext2D,
  points: { x: number; y: number; value: number }[],
  options: SparklineOptions,
  _chartWidth: number,
  chartHeight: number,
  padding: any
) {
  if (points.length < 2) return;

  // Draw filled area
  ctx.beginPath();
  ctx.moveTo(points[0].x, padding.top + chartHeight);
  ctx.lineTo(points[0].x, points[0].y);

  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }

  ctx.lineTo(points[points.length - 1].x, padding.top + chartHeight);
  ctx.closePath();

  // Create gradient
  const gradient = ctx.createLinearGradient(0, padding.top, 0, padding.top + chartHeight);
  const fillColor = options.fill || '#2196F3';
  gradient.addColorStop(0, fillColor);
  gradient.addColorStop(1, fillColor.replace('0.8', '0.1').replace(')', ', 0.1)'));

  ctx.fillStyle = gradient;
  ctx.fill();

  // Draw line on top
  ctx.beginPath();
  ctx.strokeStyle = options.stroke || '#2196F3';
  ctx.lineWidth = options.strokeWidth || 1;
  ctx.moveTo(points[0].x, points[0].y);

  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.stroke();
}

// ============================================================================
// Axis
// ============================================================================

function drawAxis(
  ctx: CanvasRenderingContext2D,
  axisOptions: any,
  chartWidth: number,
  chartHeight: number,
  padding: any
) {
  ctx.beginPath();
  ctx.strokeStyle = axisOptions.stroke || '#E0E0E0';
  ctx.lineWidth = axisOptions.strokeWidth || 1;

  // X axis
  ctx.moveTo(padding.left, padding.top + chartHeight);
  ctx.lineTo(padding.left + chartWidth, padding.top + chartHeight);

  // Y axis
  ctx.moveTo(padding.left, padding.top);
  ctx.lineTo(padding.left, padding.top + chartHeight);

  ctx.stroke();
}

// ============================================================================
// Sparkline Cell Renderer
// ============================================================================

interface SparklineCellRendererProps<T = any> {
  value: number[];
  data: T;
  node: RowNode<T>;
  column: ColumnDef<T>;
  sparklineOptions: SparklineOptions;
}

export function SparklineCellRenderer<T = any>({
  value,
  data,
  node,
  column,
  sparklineOptions,
}: SparklineCellRendererProps<T>) {
  // Get data from valueGetter if provided
  const sparklineData = useMemo(() => {
    if (sparklineOptions.valueGetter) {
      return sparklineOptions.valueGetter({
        data,
        node,
        column,
        colDef: column,
        api: null as any,
        columnApi: null as any,
        context: {},
        getValue: (field) => data[field as keyof T],
      });
    }
    return Array.isArray(value) ? value : [];
  }, [value, data, node, column, sparklineOptions]);

  if (!sparklineData || sparklineData.length === 0) {
    return <span className="og-sparkline-empty">-</span>;
  }

  return (
    <div className="og-sparkline-cell">
      <Sparkline data={sparklineData} options={sparklineOptions} />
    </div>
  );
}

// ============================================================================
// Win/Loss Sparkline
// ============================================================================

interface WinLossSparklineProps {
  data: number[];
  width?: number;
  height?: number;
  winColor?: string;
  lossColor?: string;
  tieColor?: string;
}

export function WinLossSparkline({
  data,
  width = 100,
  height = 20,
  winColor = '#4CAF50',
  lossColor = '#F44336',
  tieColor = '#9E9E9E',
}: WinLossSparklineProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || data.length === 0) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, width, height);

    const barWidth = width / data.length - 1;
    const halfHeight = height / 2;
    const barHeight = halfHeight - 2;

    data.forEach((value, index) => {
      const x = index * (barWidth + 1);

      if (value > 0) {
        ctx.fillStyle = winColor;
        ctx.fillRect(x, 2, barWidth, barHeight);
      } else if (value < 0) {
        ctx.fillStyle = lossColor;
        ctx.fillRect(x, halfHeight, barWidth, barHeight);
      } else {
        ctx.fillStyle = tieColor;
        ctx.fillRect(x, halfHeight - 1, barWidth, 2);
      }
    });
  }, [data, width, height, winColor, lossColor, tieColor]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className="og-sparkline og-sparkline-winloss"
    />
  );
}

// ============================================================================
// Bullet Sparkline
// ============================================================================

interface BulletSparklineProps {
  value: number;
  target?: number;
  ranges?: number[];
  width?: number;
  height?: number;
  valueColor?: string;
  targetColor?: string;
  rangeColors?: string[];
}

export function BulletSparkline({
  value,
  target,
  ranges = [100],
  width = 100,
  height = 20,
  valueColor = '#2196F3',
  targetColor = '#F44336',
  rangeColors = ['#E0E0E0', '#BDBDBD', '#9E9E9E'],
}: BulletSparklineProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, width, height);

    const maxRange = Math.max(...ranges, value, target || 0);

    // Draw ranges (background)
    ranges.forEach((range, index) => {
      ctx.fillStyle = rangeColors[index % rangeColors.length];
      ctx.fillRect(0, 0, (range / maxRange) * width, height);
    });

    // Draw value bar
    const barHeight = height * 0.4;
    ctx.fillStyle = valueColor;
    ctx.fillRect(0, (height - barHeight) / 2, (value / maxRange) * width, barHeight);

    // Draw target marker
    if (target !== undefined) {
      const targetX = (target / maxRange) * width;
      ctx.strokeStyle = targetColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(targetX, 2);
      ctx.lineTo(targetX, height - 2);
      ctx.stroke();
    }
  }, [value, target, ranges, width, height, valueColor, targetColor, rangeColors]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className="og-sparkline og-sparkline-bullet"
    />
  );
}
