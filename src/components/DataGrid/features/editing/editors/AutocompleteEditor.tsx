// ============================================================================
// Autocomplete Editor - Async Options with Debounce
// ============================================================================

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import type { CellEditorParams } from '../../../types';

export interface AutocompleteOption {
  value: any;
  label: string;
  disabled?: boolean;
  data?: any;
}

export interface AutocompleteEditorProps extends CellEditorParams {
  /** Static options (used if fetchOptions not provided) */
  options?: AutocompleteOption[] | any[];
  /** Async function to fetch options */
  fetchOptions?: (query: string) => Promise<AutocompleteOption[]>;
  /** Debounce delay in ms for async fetch */
  debounceMs?: number;
  /** Minimum characters before search */
  minChars?: number;
  /** Allow free text (value not in options) */
  freeSolo?: boolean;
  /** Placeholder text */
  placeholder?: string;
  /** Loading text */
  loadingText?: string;
  /** No options text */
  noOptionsText?: string;
  /** Custom option renderer */
  optionRenderer?: (option: AutocompleteOption, highlighted: boolean) => React.ReactNode;
  /** Value field for simple arrays */
  valueField?: string;
  /** Label field for simple arrays */
  labelField?: string;
  /** Max results to show */
  maxResults?: number;
  /** Clear on select */
  clearOnSelect?: boolean;
  /** Max height for dropdown */
  maxHeight?: number;
}

export function AutocompleteEditor({
  value,
  onValueChange,
  stopEditing,
  options: staticOptions,
  fetchOptions,
  debounceMs = 300,
  minChars = 1,
  freeSolo = false,
  placeholder = 'Type to search...',
  loadingText = 'Loading...',
  noOptionsText = 'No options found',
  optionRenderer,
  valueField = 'value',
  labelField = 'label',
  maxResults = 50,
  clearOnSelect = false,
  maxHeight = 300,
}: AutocompleteEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const [inputValue, setInputValue] = useState(() => {
    if (value === null || value === undefined) return '';
    return String(value);
  });
  const [options, setOptions] = useState<AutocompleteOption[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(true);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [error, setError] = useState<string | null>(null);

  // Normalize static options
  const normalizedStaticOptions = useMemo((): AutocompleteOption[] => {
    if (!staticOptions) return [];
    return staticOptions.map((opt: any) => {
      if (typeof opt === 'object' && opt !== null) {
        return {
          value: opt[valueField] ?? opt.value ?? opt,
          label: opt[labelField] ?? opt.label ?? String(opt[valueField] ?? opt.value ?? opt),
          disabled: opt.disabled,
          data: opt,
        };
      }
      return {
        value: opt,
        label: String(opt),
      };
    });
  }, [staticOptions, valueField, labelField]);

  // Filter static options based on input
  const filteredStaticOptions = useMemo(() => {
    if (!inputValue || inputValue.length < minChars) return [];

    const search = inputValue.toLowerCase();
    return normalizedStaticOptions
      .filter(opt =>
        opt.label.toLowerCase().includes(search) ||
        String(opt.value).toLowerCase().includes(search)
      )
      .slice(0, maxResults);
  }, [normalizedStaticOptions, inputValue, minChars, maxResults]);

  // Fetch options when input changes (debounced)
  const fetchOptionsDebounced = useCallback((query: string) => {
    if (!fetchOptions) {
      setOptions(filteredStaticOptions);
      return;
    }

    if (query.length < minChars) {
      setOptions([]);
      setIsLoading(false);
      return;
    }

    // Clear previous timeout
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    setIsLoading(true);
    setError(null);

    debounceRef.current = setTimeout(async () => {
      try {
        const results = await fetchOptions(query);
        setOptions(results.slice(0, maxResults));
        setHighlightedIndex(results.length > 0 ? 0 : -1);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch options');
        setOptions([]);
      } finally {
        setIsLoading(false);
      }
    }, debounceMs);
  }, [fetchOptions, filteredStaticOptions, minChars, debounceMs, maxResults]);

  // Handle input change
  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setInputValue(newValue);
    setIsOpen(true);
    setHighlightedIndex(-1);
    fetchOptionsDebounced(newValue);

    if (freeSolo) {
      onValueChange(newValue || null);
    }
  }, [fetchOptionsDebounced, freeSolo, onValueChange]);

  // Handle option select
  const handleOptionSelect = useCallback((opt: AutocompleteOption) => {
    if (opt.disabled) return;

    setInputValue(clearOnSelect ? '' : opt.label);
    onValueChange(opt.value);
    setIsOpen(false);
    stopEditing();
  }, [clearOnSelect, onValueChange, stopEditing]);

  // Handle keyboard navigation
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    const displayedOptions = fetchOptions ? options : filteredStaticOptions;
    const optionCount = displayedOptions.length;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        if (!isOpen) {
          setIsOpen(true);
        } else {
          setHighlightedIndex(prev =>
            prev < optionCount - 1 ? prev + 1 : 0
          );
        }
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightedIndex(prev =>
          prev > 0 ? prev - 1 : optionCount - 1
        );
        break;
      case 'Enter':
        e.preventDefault();
        if (highlightedIndex >= 0 && displayedOptions[highlightedIndex]) {
          handleOptionSelect(displayedOptions[highlightedIndex]);
        } else if (freeSolo && inputValue) {
          onValueChange(inputValue);
          stopEditing();
        }
        break;
      case 'Escape':
        if (isOpen) {
          setIsOpen(false);
        } else {
          stopEditing(true);
        }
        break;
      case 'Tab':
        if (highlightedIndex >= 0 && displayedOptions[highlightedIndex]) {
          handleOptionSelect(displayedOptions[highlightedIndex]);
        }
        stopEditing();
        break;
    }
  }, [
    fetchOptions,
    options,
    filteredStaticOptions,
    isOpen,
    highlightedIndex,
    freeSolo,
    inputValue,
    handleOptionSelect,
    onValueChange,
    stopEditing,
  ]);

  // Scroll highlighted option into view
  useEffect(() => {
    if (listRef.current && highlightedIndex >= 0) {
      const highlighted = listRef.current.querySelector('.og-autocomplete-option-highlighted');
      if (highlighted) {
        highlighted.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [highlightedIndex]);

  // Focus input on mount and trigger initial fetch if needed
  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();

    if (inputValue && inputValue.length >= minChars) {
      fetchOptionsDebounced(inputValue);
    }
  }, []);

  // Cleanup
  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);

  // Handle click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        if (freeSolo && inputValue) {
          onValueChange(inputValue);
        }
        stopEditing();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [freeSolo, inputValue, onValueChange, stopEditing]);

  // Get displayed options
  const displayedOptions = fetchOptions ? options : filteredStaticOptions;
  const showDropdown = isOpen && (isLoading || displayedOptions.length > 0 || error || inputValue.length >= minChars);

  return (
    <div
      ref={containerRef}
      className="og-autocomplete-editor"
      onKeyDown={handleKeyDown}
    >
      <div className="og-autocomplete-input-wrapper">
        <input
          ref={inputRef}
          type="text"
          className="og-autocomplete-input"
          value={inputValue}
          onChange={handleInputChange}
          placeholder={placeholder}
          autoComplete="off"
        />
        {isLoading && (
          <span className="og-autocomplete-spinner" />
        )}
        {inputValue && !isLoading && (
          <button
            type="button"
            className="og-autocomplete-clear"
            onClick={() => {
              setInputValue('');
              setOptions([]);
              onValueChange(null);
              inputRef.current?.focus();
            }}
            tabIndex={-1}
          >
            ×
          </button>
        )}
      </div>

      {showDropdown && (
        <div
          ref={listRef}
          className="og-autocomplete-dropdown"
          style={{ maxHeight }}
        >
          {isLoading ? (
            <div className="og-autocomplete-loading">{loadingText}</div>
          ) : error ? (
            <div className="og-autocomplete-error">{error}</div>
          ) : displayedOptions.length === 0 ? (
            <div className="og-autocomplete-no-options">{noOptionsText}</div>
          ) : (
            displayedOptions.map((opt, index) => {
              const highlighted = index === highlightedIndex;

              if (optionRenderer) {
                return (
                  <div
                    key={`${opt.value}-${index}`}
                    className={`og-autocomplete-option ${highlighted ? 'og-autocomplete-option-highlighted' : ''} ${opt.disabled ? 'og-autocomplete-option-disabled' : ''}`}
                    onClick={() => handleOptionSelect(opt)}
                    onMouseEnter={() => setHighlightedIndex(index)}
                  >
                    {optionRenderer(opt, highlighted)}
                  </div>
                );
              }

              // Highlight matching text
              const label = opt.label;
              const searchLower = inputValue.toLowerCase();
              const labelLower = label.toLowerCase();
              const matchIndex = labelLower.indexOf(searchLower);

              let displayLabel: React.ReactNode = label;
              if (matchIndex >= 0 && inputValue) {
                displayLabel = (
                  <>
                    {label.slice(0, matchIndex)}
                    <strong>{label.slice(matchIndex, matchIndex + inputValue.length)}</strong>
                    {label.slice(matchIndex + inputValue.length)}
                  </>
                );
              }

              return (
                <div
                  key={`${opt.value}-${index}`}
                  className={`og-autocomplete-option ${highlighted ? 'og-autocomplete-option-highlighted' : ''} ${opt.disabled ? 'og-autocomplete-option-disabled' : ''}`}
                  onClick={() => handleOptionSelect(opt)}
                  onMouseEnter={() => setHighlightedIndex(index)}
                >
                  <span className="og-autocomplete-option-label">{displayLabel}</span>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

export default AutocompleteEditor;
