// ============================================================================
// Editor Registry - Central Editor Registration and Management
// ============================================================================

import React from 'react';
import type { CellEditorParams } from '../../../types';

// Import built-in editors
import { DateEditor, type DateEditorProps } from './DateEditor';
import { SelectEditor, type SelectEditorProps } from './SelectEditor';
import { AutocompleteEditor, type AutocompleteEditorProps } from './AutocompleteEditor';
import { NumericEditor, type NumericEditorProps } from './NumericEditor';

// ============================================================================
// Types
// ============================================================================

export type EditorComponent = React.ComponentType<CellEditorParams & Record<string, any>>;

export interface EditorConfig {
  component: EditorComponent;
  /** Default props passed to the editor */
  defaultProps?: Record<string, any>;
  /** Editor category for organization */
  category?: 'text' | 'number' | 'date' | 'select' | 'custom';
  /** Description for documentation */
  description?: string;
}

export interface RegisteredEditor {
  name: string;
  config: EditorConfig;
}

// ============================================================================
// Editor Registry Class
// ============================================================================

class EditorRegistryClass {
  private editors: Map<string, EditorConfig> = new Map();
  private aliases: Map<string, string> = new Map();

  constructor() {
    // Register built-in editors
    this.registerBuiltInEditors();
  }

  /**
   * Register built-in editors
   */
  private registerBuiltInEditors(): void {
    // Text editor (default)
    this.register('text', {
      component: TextEditor,
      category: 'text',
      description: 'Simple text input editor',
    });

    // Large text editor
    this.register('largeText', {
      component: LargeTextEditor,
      category: 'text',
      description: 'Multi-line text editor with larger input area',
    });

    // Numeric editor
    this.register('numeric', {
      component: NumericEditor as EditorComponent,
      category: 'number',
      description: 'Number input with formatting and validation',
    });

    // Date editor
    this.register('date', {
      component: DateEditor as EditorComponent,
      category: 'date',
      description: 'Date picker with calendar popup',
    });

    // Date-time editor
    this.register('dateTime', {
      component: DateEditor as EditorComponent,
      defaultProps: { showTime: true },
      category: 'date',
      description: 'Date and time picker',
    });

    // Select editor
    this.register('select', {
      component: SelectEditor as EditorComponent,
      category: 'select',
      description: 'Dropdown select with search',
    });

    // Multi-select editor
    this.register('multiSelect', {
      component: SelectEditor as EditorComponent,
      defaultProps: { multiple: true },
      category: 'select',
      description: 'Multi-selection dropdown',
    });

    // Autocomplete editor
    this.register('autocomplete', {
      component: AutocompleteEditor as EditorComponent,
      category: 'select',
      description: 'Async autocomplete with debounce',
    });

    // Boolean/checkbox editor
    this.register('boolean', {
      component: BooleanEditor,
      category: 'custom',
      description: 'Checkbox toggle editor',
    });

    // Set up aliases
    this.alias('string', 'text');
    this.alias('number', 'numeric');
    this.alias('integer', 'numeric');
    this.alias('float', 'numeric');
    this.alias('dropdown', 'select');
    this.alias('combo', 'autocomplete');
    this.alias('checkbox', 'boolean');
    this.alias('datetime', 'dateTime');
  }

  /**
   * Register a new editor
   */
  register(name: string, config: EditorConfig): void {
    this.editors.set(name, config);
  }

  /**
   * Create an alias for an existing editor
   */
  alias(aliasName: string, targetName: string): void {
    this.aliases.set(aliasName, targetName);
  }

  /**
   * Get an editor by name
   */
  get(name: string): EditorConfig | undefined {
    // Check aliases first
    const resolvedName = this.aliases.get(name) || name;
    return this.editors.get(resolvedName);
  }

  /**
   * Check if an editor exists
   */
  has(name: string): boolean {
    const resolvedName = this.aliases.get(name) || name;
    return this.editors.has(resolvedName);
  }

  /**
   * Get all registered editors
   */
  getAll(): RegisteredEditor[] {
    return Array.from(this.editors.entries()).map(([name, config]) => ({
      name,
      config,
    }));
  }

  /**
   * Get editors by category
   */
  getByCategory(category: string): RegisteredEditor[] {
    return this.getAll().filter(e => e.config.category === category);
  }

  /**
   * Unregister an editor
   */
  unregister(name: string): boolean {
    return this.editors.delete(name);
  }

  /**
   * Create editor component with merged props
   */
  createEditor(
    name: string,
    props: CellEditorParams & Record<string, any>
  ): React.ReactElement | null {
    const config = this.get(name);
    if (!config) {
      console.warn(`Editor "${name}" not found in registry`);
      return null;
    }

    const { component: Component, defaultProps } = config;
    const mergedProps = { ...defaultProps, ...props };

    return React.createElement(Component, mergedProps);
  }
}

// ============================================================================
// Built-in Simple Editors
// ============================================================================

/**
 * Simple text editor
 */
function TextEditor({
  value,
  onValueChange,
  stopEditing,
  maxLength,
  placeholder = '',
}: CellEditorParams & { maxLength?: number; placeholder?: string }) {
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      stopEditing();
    } else if (e.key === 'Escape') {
      stopEditing(true);
    } else if (e.key === 'Tab') {
      stopEditing();
    }
  };

  return React.createElement('input', {
    ref: inputRef,
    type: 'text',
    className: 'og-text-editor',
    defaultValue: value ?? '',
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => onValueChange(e.target.value),
    onKeyDown: handleKeyDown,
    onBlur: () => stopEditing(),
    maxLength,
    placeholder,
  });
}

/**
 * Large text (textarea) editor
 */
function LargeTextEditor({
  value,
  onValueChange,
  stopEditing,
  maxLength,
  rows = 4,
  placeholder = '',
}: CellEditorParams & { maxLength?: number; rows?: number; placeholder?: string }) {
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    textareaRef.current?.focus();
    textareaRef.current?.select();
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      stopEditing(true);
    } else if (e.key === 'Tab') {
      stopEditing();
    }
    // Enter creates new line, Ctrl+Enter to save
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      stopEditing();
    }
  };

  return React.createElement('textarea', {
    ref: textareaRef,
    className: 'og-large-text-editor',
    defaultValue: value ?? '',
    onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => onValueChange(e.target.value),
    onKeyDown: handleKeyDown,
    maxLength,
    rows,
    placeholder,
  });
}

/**
 * Boolean/checkbox editor
 */
function BooleanEditor({
  value,
  onValueChange,
  stopEditing,
}: CellEditorParams) {
  const checkboxRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    checkboxRef.current?.focus();
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onValueChange(e.target.checked);
    stopEditing();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      stopEditing(true);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onValueChange(!value);
      stopEditing();
    }
  };

  return React.createElement('div', { className: 'og-boolean-editor' },
    React.createElement('input', {
      ref: checkboxRef,
      type: 'checkbox',
      checked: Boolean(value),
      onChange: handleChange,
      onKeyDown: handleKeyDown,
    }),
    React.createElement('span', { className: 'og-boolean-label' },
      value ? 'Yes' : 'No'
    )
  );
}

// ============================================================================
// Export Singleton and Types
// ============================================================================

export const EditorRegistry = new EditorRegistryClass();

// Export individual editors for direct use
export { DateEditor, SelectEditor, AutocompleteEditor, NumericEditor };
export type { DateEditorProps, SelectEditorProps, AutocompleteEditorProps, NumericEditorProps };

// Re-export types
export type { CellEditorParams };

export default EditorRegistry;
