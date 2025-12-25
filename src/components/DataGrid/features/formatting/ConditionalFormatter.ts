// ============================================================================
// Conditional Formatter - Rule-Based Cell Styling
// ============================================================================

import type { RowNode, ColumnDef, GridApi, ColumnApi } from '../../types';

// ============================================================================
// Types
// ============================================================================

export type FormatRuleType =
  | 'value'
  | 'expression'
  | 'colorScale'
  | 'dataBar'
  | 'iconSet'
  | 'duplicates'
  | 'unique'
  | 'topN'
  | 'bottomN'
  | 'aboveAverage'
  | 'belowAverage'
  | 'custom';

export type ComparisonOperator =
  | 'equals'
  | 'notEquals'
  | 'greaterThan'
  | 'greaterThanOrEqual'
  | 'lessThan'
  | 'lessThanOrEqual'
  | 'between'
  | 'notBetween'
  | 'contains'
  | 'notContains'
  | 'startsWith'
  | 'endsWith'
  | 'blank'
  | 'notBlank';

export interface FormatRule {
  id: string;
  type: FormatRuleType;
  fields?: string[];
  priority?: number;
  stopIfTrue?: boolean;
  condition?: FormatCondition;
  style: FormatStyle;
  enabled?: boolean;
}

export interface FormatCondition {
  operator: ComparisonOperator;
  value?: any;
  value2?: any;
  evaluate?: (params: FormatEvalParams) => boolean;
}

export interface FormatEvalParams {
  value: any;
  data: any;
  node: RowNode;
  column: ColumnDef;
  field: string;
  rowIndex: number;
  api: GridApi;
  columnApi: ColumnApi;
  allValues?: any[];
}

export interface FormatStyle {
  backgroundColor?: string;
  color?: string;
  fontWeight?: 'normal' | 'bold' | number;
  fontStyle?: 'normal' | 'italic';
  textDecoration?: string;
  border?: string;
  borderRadius?: string;
  padding?: string;
  custom?: React.CSSProperties;
}

export interface ColorScaleConfig {
  min?: number;
  max?: number;
  minColor: string;
  midColor?: string;
  maxColor: string;
  midValue?: number;
}

export interface DataBarConfig {
  min?: number;
  max?: number;
  barColor: string;
  negativeBarColor?: string;
  barBorder?: string;
  showValue?: boolean;
  fillType?: 'solid' | 'gradient';
  direction?: 'ltr' | 'rtl';
}

export interface ConditionalFormatterConfig {
  rules?: FormatRule[];
  enabled?: boolean;
  cacheStyles?: boolean;
}

// ============================================================================
// Conditional Formatter Class
// ============================================================================

export class ConditionalFormatter {
  private rules: Map<string, FormatRule> = new Map();
  private styleCache: Map<string, FormatStyle> = new Map();
  private columnValuesCache: Map<string, any[]> = new Map();
  private config: Required<ConditionalFormatterConfig>;
  private idCounter = 0;

  constructor(config: ConditionalFormatterConfig = {}) {
    this.config = {
      rules: [],
      enabled: true,
      cacheStyles: true,
      ...config,
    };

    for (const rule of this.config.rules) {
      this.addRule(rule);
    }
  }

  addRule(rule: Omit<FormatRule, 'id'> & { id?: string }): string {
    const id = rule.id || `rule_${++this.idCounter}`;
    this.rules.set(id, { ...rule, id, enabled: rule.enabled !== false });
    this.clearCache();
    return id;
  }

  removeRule(ruleId: string): boolean {
    const removed = this.rules.delete(ruleId);
    if (removed) this.clearCache();
    return removed;
  }

  updateRule(ruleId: string, updates: Partial<FormatRule>): boolean {
    const rule = this.rules.get(ruleId);
    if (!rule) return false;
    this.rules.set(ruleId, { ...rule, ...updates });
    this.clearCache();
    return true;
  }

  getRules(): FormatRule[] {
    return Array.from(this.rules.values())
      .sort((a, b) => (a.priority || 0) - (b.priority || 0));
  }

  toggleRule(ruleId: string, enabled: boolean): void {
    const rule = this.rules.get(ruleId);
    if (rule) {
      rule.enabled = enabled;
      this.clearCache();
    }
  }

  clearCache(): void {
    this.styleCache.clear();
    this.columnValuesCache.clear();
  }

  updateColumnValues(field: string, values: any[]): void {
    this.columnValuesCache.set(field, values);
  }

  getCellStyle(params: FormatEvalParams): React.CSSProperties {
    if (!this.config.enabled) return {};

    const cacheKey = `${params.node.id}_${params.field}_${JSON.stringify(params.value)}`;

    if (this.config.cacheStyles && this.styleCache.has(cacheKey)) {
      return this.formatStyleToCss(this.styleCache.get(cacheKey)!);
    }

    const allValues = this.columnValuesCache.get(params.field) || [];
    const evalParams = { ...params, allValues };
    const sortedRules = this.getRules();
    let mergedStyle: FormatStyle = {};

    for (const rule of sortedRules) {
      if (!rule.enabled) continue;
      if (rule.fields && rule.fields.length > 0 && !rule.fields.includes(params.field)) {
        continue;
      }

      if (this.evaluateRule(rule, evalParams)) {
        mergedStyle = { ...mergedStyle, ...rule.style };
        if (rule.stopIfTrue) break;
      }
    }

    if (this.config.cacheStyles) {
      this.styleCache.set(cacheKey, mergedStyle);
    }

    return this.formatStyleToCss(mergedStyle);
  }

  private evaluateRule(rule: FormatRule, params: FormatEvalParams): boolean {
    const { value, allValues } = params;

    switch (rule.type) {
      case 'value':
        return this.evaluateCondition(rule.condition!, value);
      case 'expression':
        return rule.condition?.evaluate?.(params) ?? false;
      case 'duplicates':
        return this.isDuplicate(value, allValues!);
      case 'unique':
        return this.isUnique(value, allValues!);
      case 'topN':
        return this.isTopN(value, allValues!, rule.condition?.value || 10);
      case 'bottomN':
        return this.isBottomN(value, allValues!, rule.condition?.value || 10);
      case 'aboveAverage':
        return this.isAboveAverage(value, allValues!);
      case 'belowAverage':
        return this.isBelowAverage(value, allValues!);
      case 'custom':
        return rule.condition?.evaluate?.(params) ?? false;
      default:
        return false;
    }
  }

  private evaluateCondition(condition: FormatCondition, value: any): boolean {
    const { operator, value: compareValue, value2 } = condition;

    if (operator === 'blank') {
      return value === null || value === undefined || value === '';
    }
    if (operator === 'notBlank') {
      return value !== null && value !== undefined && value !== '';
    }

    const strValue = String(value ?? '').toLowerCase();
    const strCompare = String(compareValue ?? '').toLowerCase();

    switch (operator) {
      case 'equals':
        return value == compareValue;
      case 'notEquals':
        return value != compareValue;
      case 'greaterThan':
        return Number(value) > Number(compareValue);
      case 'greaterThanOrEqual':
        return Number(value) >= Number(compareValue);
      case 'lessThan':
        return Number(value) < Number(compareValue);
      case 'lessThanOrEqual':
        return Number(value) <= Number(compareValue);
      case 'between':
        const numVal = Number(value);
        return numVal >= Number(compareValue) && numVal <= Number(value2);
      case 'notBetween':
        const numVal2 = Number(value);
        return numVal2 < Number(compareValue) || numVal2 > Number(value2);
      case 'contains':
        return strValue.includes(strCompare);
      case 'notContains':
        return !strValue.includes(strCompare);
      case 'startsWith':
        return strValue.startsWith(strCompare);
      case 'endsWith':
        return strValue.endsWith(strCompare);
      default:
        return false;
    }
  }

  private isDuplicate(value: any, allValues: any[]): boolean {
    if (value === null || value === undefined) return false;
    return allValues.filter(v => v === value).length > 1;
  }

  private isUnique(value: any, allValues: any[]): boolean {
    if (value === null || value === undefined) return false;
    return allValues.filter(v => v === value).length === 1;
  }

  private isTopN(value: any, allValues: any[], n: number): boolean {
    const numValue = Number(value);
    if (isNaN(numValue)) return false;
    const sorted = allValues.map(v => Number(v)).filter(v => !isNaN(v)).sort((a, b) => b - a);
    const threshold = sorted[Math.min(n - 1, sorted.length - 1)];
    return numValue >= threshold;
  }

  private isBottomN(value: any, allValues: any[], n: number): boolean {
    const numValue = Number(value);
    if (isNaN(numValue)) return false;
    const sorted = allValues.map(v => Number(v)).filter(v => !isNaN(v)).sort((a, b) => a - b);
    const threshold = sorted[Math.min(n - 1, sorted.length - 1)];
    return numValue <= threshold;
  }

  private isAboveAverage(value: any, allValues: any[]): boolean {
    const numValue = Number(value);
    if (isNaN(numValue)) return false;
    const nums = allValues.map(v => Number(v)).filter(v => !isNaN(v));
    if (nums.length === 0) return false;
    const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
    return numValue > avg;
  }

  private isBelowAverage(value: any, allValues: any[]): boolean {
    const numValue = Number(value);
    if (isNaN(numValue)) return false;
    const nums = allValues.map(v => Number(v)).filter(v => !isNaN(v));
    if (nums.length === 0) return false;
    const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
    return numValue < avg;
  }

  private formatStyleToCss(style: FormatStyle): React.CSSProperties {
    const css: React.CSSProperties = {};
    if (style.backgroundColor) css.backgroundColor = style.backgroundColor;
    if (style.color) css.color = style.color;
    if (style.fontWeight) css.fontWeight = style.fontWeight;
    if (style.fontStyle) css.fontStyle = style.fontStyle;
    if (style.textDecoration) css.textDecoration = style.textDecoration;
    if (style.border) css.border = style.border;
    if (style.borderRadius) css.borderRadius = style.borderRadius;
    if (style.padding) css.padding = style.padding;
    if (style.custom) Object.assign(css, style.custom);
    return css;
  }

  getColorScaleStyle(value: any, config: ColorScaleConfig, allValues: any[]): React.CSSProperties {
    const numValue = Number(value);
    if (isNaN(numValue)) return {};

    const nums = allValues.map(v => Number(v)).filter(v => !isNaN(v));
    const min = config.min ?? Math.min(...nums);
    const max = config.max ?? Math.max(...nums);
    const mid = config.midValue ?? (min + max) / 2;
    const percentage = (numValue - min) / (max - min);

    let color: string;
    if (config.midColor && numValue <= mid) {
      const midPercentage = (numValue - min) / (mid - min);
      color = this.interpolateColor(config.minColor, config.midColor, midPercentage);
    } else if (config.midColor) {
      const midPercentage = (numValue - mid) / (max - mid);
      color = this.interpolateColor(config.midColor, config.maxColor, midPercentage);
    } else {
      color = this.interpolateColor(config.minColor, config.maxColor, percentage);
    }

    return { backgroundColor: color };
  }

  private interpolateColor(color1: string, color2: string, percentage: number): string {
    const rgb1 = this.hexToRgb(color1);
    const rgb2 = this.hexToRgb(color2);
    if (!rgb1 || !rgb2) return color1;

    const r = Math.round(rgb1.r + (rgb2.r - rgb1.r) * percentage);
    const g = Math.round(rgb1.g + (rgb2.g - rgb1.g) * percentage);
    const b = Math.round(rgb1.b + (rgb2.b - rgb1.b) * percentage);

    return `rgb(${r}, ${g}, ${b})`;
  }

  private hexToRgb(hex: string): { r: number; g: number; b: number } | null {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
      r: parseInt(result[1], 16),
      g: parseInt(result[2], 16),
      b: parseInt(result[3], 16),
    } : null;
  }

  getDataBarStyle(value: any, config: DataBarConfig, allValues: any[]): React.CSSProperties {
    const numValue = Number(value);
    if (isNaN(numValue)) return {};

    const nums = allValues.map(v => Number(v)).filter(v => !isNaN(v));
    const min = config.min ?? Math.min(...nums, 0);
    const max = config.max ?? Math.max(...nums, 0);
    const range = max - min;
    if (range === 0) return {};

    const percentage = Math.abs(numValue - (min < 0 ? 0 : min)) / range * 100;
    const isNegative = numValue < 0;
    const barColor = isNegative && config.negativeBarColor ? config.negativeBarColor : config.barColor;
    const dir = config.direction === 'rtl' ? 'to left' : 'to right';

    return {
      background: `linear-gradient(${dir}, ${barColor} ${percentage}%, transparent ${percentage}%)`,
      backgroundRepeat: 'no-repeat',
    };
  }

  destroy(): void {
    this.rules.clear();
    this.clearCache();
  }
}

// React Hook
import { useRef, useCallback, useEffect } from 'react';

export function useConditionalFormatter(config?: ConditionalFormatterConfig) {
  const formatterRef = useRef<ConditionalFormatter | null>(null);

  useEffect(() => {
    formatterRef.current = new ConditionalFormatter(config);
    return () => { formatterRef.current?.destroy(); };
  }, []);

  const getCellStyle = useCallback((params: FormatEvalParams) => {
    return formatterRef.current?.getCellStyle(params) ?? {};
  }, []);

  const addRule = useCallback((rule: Omit<FormatRule, 'id'>) => {
    return formatterRef.current?.addRule(rule) ?? '';
  }, []);

  const removeRule = useCallback((ruleId: string) => {
    return formatterRef.current?.removeRule(ruleId) ?? false;
  }, []);

  const updateColumnValues = useCallback((field: string, values: any[]) => {
    formatterRef.current?.updateColumnValues(field, values);
  }, []);

  return { getCellStyle, addRule, removeRule, updateColumnValues, formatter: formatterRef.current };
}

export default ConditionalFormatter;
