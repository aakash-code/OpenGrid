// ============================================================================
// Select Editor - Dropdown with Search and Multiple Selection
// ============================================================================

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import type { CellEditorParams } from '../../../types';

export interface SelectOption {
  value: any;
  label: string;
  disabled?: boolean;
  group?: string;
  icon?: React.ReactNode;
  description?: string;
}

export interface SelectEditorProps extends CellEditorParams {
  /** Available options */
  options: SelectOption[] | any[];
  /** Allow multiple selections */
  multiple?: boolean;
  /** Enable search/filter */
  searchable?: boolean;
  /** Allow clearing selection */
  clearable?: boolean;
  /** Placeholder text */
  placeholder?: string;
  /** No options text */
  noOptionsText?: string;
  /** Custom option renderer */
  optionRenderer?: (option: SelectOption) => React.ReactNode;
  /** Value field for simple arrays */
  valueField?: string;
  /** Label field for simple arrays */
  labelField?: string;
  /** Max height for dropdown */
  maxHeight?: number;
}

export function SelectEditor({
  value,
  onValueChange,
  stopEditing,
  options: rawOptions,
  multiple = false,
  searchable = true,
  clearable = true,
  placeholder = 'Select...',
  noOptionsText = 'No options',
  optionRenderer,
  valueField = 'value',
  labelField = 'label',
  maxHeight = 300,
}: SelectEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const [isOpen, _setIsOpen] = useState(true);
  void _setIsOpen; // Available for toggling dropdown visibility
  const [searchText, setSearchText] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  // Normalize options to consistent format
  const options = useMemo((): SelectOption[] => {
    return rawOptions.map((opt: any) => {
      if (typeof opt === 'object' && opt !== null) {
        return {
          value: opt[valueField] ?? opt.value ?? opt,
          label: opt[labelField] ?? opt.label ?? String(opt[valueField] ?? opt.value ?? opt),
          disabled: opt.disabled,
          group: opt.group,
          icon: opt.icon,
          description: opt.description,
        };
      }
      return {
        value: opt,
        label: String(opt),
      };
    });
  }, [rawOptions, valueField, labelField]);

  // Parse current value to array
  const selectedValues = useMemo((): any[] => {
    if (value === null || value === undefined) return [];
    if (Array.isArray(value)) return value;
    return [value];
  }, [value]);

  // Filter options based on search
  const filteredOptions = useMemo(() => {
    if (!searchText) return options;
    const search = searchText.toLowerCase();
    return options.filter(opt =>
      opt.label.toLowerCase().includes(search) ||
      String(opt.value).toLowerCase().includes(search)
    );
  }, [options, searchText]);

  // Group options
  const groupedOptions = useMemo(() => {
    const groups = new Map<string | undefined, SelectOption[]>();

    for (const opt of filteredOptions) {
      const group = opt.group;
      if (!groups.has(group)) {
        groups.set(group, []);
      }
      groups.get(group)!.push(opt);
    }

    return groups;
  }, [filteredOptions]);

  // Check if option is selected
  const isSelected = useCallback((optValue: any) => {
    return selectedValues.some(v => v === optValue || String(v) === String(optValue));
  }, [selectedValues]);

  // Handle option click
  const handleOptionClick = useCallback((opt: SelectOption) => {
    if (opt.disabled) return;

    if (multiple) {
      let newValues: any[];
      if (isSelected(opt.value)) {
        newValues = selectedValues.filter(v => v !== opt.value && String(v) !== String(opt.value));
      } else {
        newValues = [...selectedValues, opt.value];
      }
      onValueChange(newValues.length > 0 ? newValues : null);
    } else {
      onValueChange(opt.value);
      stopEditing();
    }
  }, [multiple, isSelected, selectedValues, onValueChange, stopEditing]);

  // Handle clear
  const handleClear = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onValueChange(null);
    if (!multiple) {
      stopEditing();
    }
  }, [multiple, onValueChange, stopEditing]);

  // Handle keyboard navigation
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    const optionCount = filteredOptions.length;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setHighlightedIndex(prev => (prev + 1) % optionCount);
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightedIndex(prev => (prev - 1 + optionCount) % optionCount);
        break;
      case 'Enter':
        e.preventDefault();
        if (filteredOptions[highlightedIndex]) {
          handleOptionClick(filteredOptions[highlightedIndex]);
        }
        break;
      case 'Escape':
        stopEditing(true);
        break;
      case 'Tab':
        stopEditing();
        break;
    }
  }, [filteredOptions, highlightedIndex, handleOptionClick, stopEditing]);

  // Scroll highlighted option into view
  useEffect(() => {
    if (listRef.current && filteredOptions.length > 0) {
      const highlighted = listRef.current.querySelector('.og-select-option-highlighted');
      if (highlighted) {
        highlighted.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [highlightedIndex, filteredOptions.length]);

  // Focus input on mount
  useEffect(() => {
    if (searchable) {
      inputRef.current?.focus();
    }
  }, [searchable]);

  // Handle click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        stopEditing();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [stopEditing]);

  // Get selected labels for display
  const selectedLabels = useMemo(() => {
    return selectedValues
      .map(v => options.find(o => o.value === v || String(o.value) === String(v)))
      .filter(Boolean)
      .map(o => o!.label);
  }, [selectedValues, options]);

  // Render option
  const renderOption = (opt: SelectOption, index: number) => {
    const selected = isSelected(opt.value);
    const highlighted = index === highlightedIndex;

    if (optionRenderer) {
      return (
        <div
          key={`${opt.value}-${index}`}
          className={`og-select-option ${selected ? 'og-select-option-selected' : ''} ${highlighted ? 'og-select-option-highlighted' : ''} ${opt.disabled ? 'og-select-option-disabled' : ''}`}
          onClick={() => handleOptionClick(opt)}
          onMouseEnter={() => setHighlightedIndex(index)}
        >
          {optionRenderer(opt)}
        </div>
      );
    }

    return (
      <div
        key={`${opt.value}-${index}`}
        className={`og-select-option ${selected ? 'og-select-option-selected' : ''} ${highlighted ? 'og-select-option-highlighted' : ''} ${opt.disabled ? 'og-select-option-disabled' : ''}`}
        onClick={() => handleOptionClick(opt)}
        onMouseEnter={() => setHighlightedIndex(index)}
      >
        {multiple && (
          <input
            type="checkbox"
            checked={selected}
            readOnly
            className="og-select-checkbox"
          />
        )}
        {opt.icon && <span className="og-select-option-icon">{opt.icon}</span>}
        <span className="og-select-option-label">{opt.label}</span>
        {opt.description && (
          <span className="og-select-option-description">{opt.description}</span>
        )}
      </div>
    );
  };

  let optionIndex = 0;

  return (
    <div
      ref={containerRef}
      className="og-select-editor"
      onKeyDown={handleKeyDown}
    >
      {/* Selected value display / Search input */}
      <div className="og-select-control">
        {searchable ? (
          <input
            ref={inputRef}
            type="text"
            className="og-select-search"
            value={searchText}
            onChange={(e) => {
              setSearchText(e.target.value);
              setHighlightedIndex(0);
            }}
            placeholder={selectedLabels.length > 0 ? selectedLabels.join(', ') : placeholder}
          />
        ) : (
          <div className="og-select-value">
            {selectedLabels.length > 0 ? selectedLabels.join(', ') : placeholder}
          </div>
        )}

        {clearable && selectedValues.length > 0 && (
          <button
            type="button"
            className="og-select-clear"
            onClick={handleClear}
            tabIndex={-1}
          >
            ×
          </button>
        )}

        <span className="og-select-arrow">▼</span>
      </div>

      {/* Dropdown */}
      {isOpen && (
        <div
          ref={listRef}
          className="og-select-dropdown"
          style={{ maxHeight }}
        >
          {filteredOptions.length === 0 ? (
            <div className="og-select-no-options">{noOptionsText}</div>
          ) : (
            <>
              {/* Render grouped or flat options */}
              {Array.from(groupedOptions.entries()).map(([group, groupOptions]) => (
                <div key={group || '__ungrouped'} className="og-select-group">
                  {group && (
                    <div className="og-select-group-header">{group}</div>
                  )}
                  {groupOptions.map((opt) => {
                    const elem = renderOption(opt, optionIndex);
                    optionIndex++;
                    return elem;
                  })}
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default SelectEditor;
