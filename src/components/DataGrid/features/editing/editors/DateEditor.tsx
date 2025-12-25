// ============================================================================
// Date Editor - Calendar Popup with Date Picker
// ============================================================================

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import type { CellEditorParams } from '../../../types';

export interface DateEditorProps extends CellEditorParams {
  /** Date format for display (default: YYYY-MM-DD) */
  format?: string;
  /** Minimum selectable date */
  minDate?: Date | string;
  /** Maximum selectable date */
  maxDate?: Date | string;
  /** Show time picker */
  showTime?: boolean;
  /** First day of week (0 = Sunday, 1 = Monday) */
  firstDayOfWeek?: 0 | 1;
  /** Placeholder text */
  placeholder?: string;
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export function DateEditor({
  value,
  onValueChange,
  stopEditing,
  minDate,
  maxDate,
  showTime = false,
  firstDayOfWeek = 0,
  placeholder = 'Select date...',
}: DateEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Parse initial value
  const parseDate = (val: any): Date | null => {
    if (!val) return null;
    if (val instanceof Date) return val;
    const parsed = new Date(val);
    return isNaN(parsed.getTime()) ? null : parsed;
  };

  const [selectedDate, setSelectedDate] = useState<Date | null>(() => parseDate(value));
  const [viewDate, setViewDate] = useState<Date>(() => selectedDate || new Date());
  const [showCalendar, _setShowCalendar] = useState(true);
  void _setShowCalendar; // Available for toggling calendar visibility
  const [inputValue, setInputValue] = useState(() => {
    if (selectedDate) {
      return formatDate(selectedDate);
    }
    return '';
  });

  // Parse min/max dates
  const minDateObj = useMemo(() => parseDate(minDate), [minDate]);
  const maxDateObj = useMemo(() => parseDate(maxDate), [maxDate]);

  // Format date for display
  function formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    if (showTime) {
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      return `${year}-${month}-${day} ${hours}:${minutes}`;
    }

    return `${year}-${month}-${day}`;
  }

  // Check if date is within range
  const isDateDisabled = useCallback((date: Date): boolean => {
    if (minDateObj && date < minDateObj) return true;
    if (maxDateObj && date > maxDateObj) return true;
    return false;
  }, [minDateObj, maxDateObj]);

  // Get days in month
  const getDaysInMonth = (year: number, month: number): number => {
    return new Date(year, month + 1, 0).getDate();
  };

  // Get first day of month (adjusted for firstDayOfWeek)
  const getFirstDayOfMonth = (year: number, month: number): number => {
    const day = new Date(year, month, 1).getDay();
    return (day - firstDayOfWeek + 7) % 7;
  };

  // Generate calendar days
  const calendarDays = useMemo(() => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const daysInMonth = getDaysInMonth(year, month);
    const firstDay = getFirstDayOfMonth(year, month);
    const daysInPrevMonth = getDaysInMonth(year, month - 1);

    const days: Array<{ date: Date; isCurrentMonth: boolean; isToday: boolean; isSelected: boolean; isDisabled: boolean }> = [];

    // Previous month days
    for (let i = firstDay - 1; i >= 0; i--) {
      const date = new Date(year, month - 1, daysInPrevMonth - i);
      days.push({
        date,
        isCurrentMonth: false,
        isToday: false,
        isSelected: false,
        isDisabled: isDateDisabled(date),
      });
    }

    // Current month days
    const today = new Date();
    for (let i = 1; i <= daysInMonth; i++) {
      const date = new Date(year, month, i);
      const isToday = date.toDateString() === today.toDateString();
      const isSelected = selectedDate ? date.toDateString() === selectedDate.toDateString() : false;

      days.push({
        date,
        isCurrentMonth: true,
        isToday,
        isSelected,
        isDisabled: isDateDisabled(date),
      });
    }

    // Next month days (fill to 42 days = 6 weeks)
    const remaining = 42 - days.length;
    for (let i = 1; i <= remaining; i++) {
      const date = new Date(year, month + 1, i);
      days.push({
        date,
        isCurrentMonth: false,
        isToday: false,
        isSelected: false,
        isDisabled: isDateDisabled(date),
      });
    }

    return days;
  }, [viewDate, selectedDate, isDateDisabled, firstDayOfWeek]);

  // Day labels adjusted for firstDayOfWeek
  const dayLabels = useMemo(() => {
    const labels = [...DAYS];
    if (firstDayOfWeek === 1) {
      labels.push(labels.shift()!);
    }
    return labels;
  }, [firstDayOfWeek]);

  // Handle date selection
  const handleDateClick = useCallback((date: Date) => {
    if (isDateDisabled(date)) return;

    // Preserve time if editing existing date
    if (selectedDate && showTime) {
      date.setHours(selectedDate.getHours());
      date.setMinutes(selectedDate.getMinutes());
    }

    setSelectedDate(date);
    setInputValue(formatDate(date));
    onValueChange(date.toISOString());

    if (!showTime) {
      stopEditing();
    }
  }, [isDateDisabled, selectedDate, showTime, onValueChange, stopEditing]);

  // Handle month navigation
  const goToPrevMonth = useCallback(() => {
    setViewDate(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  }, []);

  const goToNextMonth = useCallback(() => {
    setViewDate(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  }, []);

  const goToPrevYear = useCallback(() => {
    setViewDate(prev => new Date(prev.getFullYear() - 1, prev.getMonth(), 1));
  }, []);

  const goToNextYear = useCallback(() => {
    setViewDate(prev => new Date(prev.getFullYear() + 1, prev.getMonth(), 1));
  }, []);

  // Handle manual input
  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setInputValue(val);

    const parsed = parseDate(val);
    if (parsed && !isDateDisabled(parsed)) {
      setSelectedDate(parsed);
      setViewDate(parsed);
      onValueChange(parsed.toISOString());
    }
  }, [isDateDisabled, onValueChange]);

  // Handle time change
  const handleTimeChange = useCallback((type: 'hours' | 'minutes', value: number) => {
    if (!selectedDate) return;

    const newDate = new Date(selectedDate);
    if (type === 'hours') {
      newDate.setHours(value);
    } else {
      newDate.setMinutes(value);
    }

    setSelectedDate(newDate);
    setInputValue(formatDate(newDate));
    onValueChange(newDate.toISOString());
  }, [selectedDate, onValueChange]);

  // Handle keyboard
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      stopEditing(true);
    } else if (e.key === 'Enter') {
      stopEditing();
    } else if (e.key === 'Tab') {
      stopEditing();
    }
  }, [stopEditing]);

  // Focus input on mount
  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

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

  return (
    <div
      ref={containerRef}
      className="og-date-editor"
      onKeyDown={handleKeyDown}
    >
      <input
        ref={inputRef}
        type="text"
        className="og-date-editor-input"
        value={inputValue}
        onChange={handleInputChange}
        placeholder={placeholder}
      />

      {showCalendar && (
        <div className="og-date-editor-calendar">
          {/* Header */}
          <div className="og-calendar-header">
            <button type="button" onClick={goToPrevYear} className="og-calendar-nav">
              ««
            </button>
            <button type="button" onClick={goToPrevMonth} className="og-calendar-nav">
              «
            </button>
            <span className="og-calendar-title">
              {MONTHS[viewDate.getMonth()]} {viewDate.getFullYear()}
            </span>
            <button type="button" onClick={goToNextMonth} className="og-calendar-nav">
              »
            </button>
            <button type="button" onClick={goToNextYear} className="og-calendar-nav">
              »»
            </button>
          </div>

          {/* Day labels */}
          <div className="og-calendar-days-header">
            {dayLabels.map(day => (
              <span key={day} className="og-calendar-day-label">{day}</span>
            ))}
          </div>

          {/* Days grid */}
          <div className="og-calendar-days">
            {calendarDays.map((day, idx) => (
              <button
                key={idx}
                type="button"
                className={`og-calendar-day ${day.isCurrentMonth ? '' : 'og-calendar-day-other'} ${day.isToday ? 'og-calendar-day-today' : ''} ${day.isSelected ? 'og-calendar-day-selected' : ''} ${day.isDisabled ? 'og-calendar-day-disabled' : ''}`}
                onClick={() => handleDateClick(day.date)}
                disabled={day.isDisabled}
              >
                {day.date.getDate()}
              </button>
            ))}
          </div>

          {/* Time picker */}
          {showTime && (
            <div className="og-calendar-time">
              <select
                value={selectedDate?.getHours() || 0}
                onChange={(e) => handleTimeChange('hours', parseInt(e.target.value))}
                className="og-time-select"
              >
                {Array.from({ length: 24 }, (_, i) => (
                  <option key={i} value={i}>{String(i).padStart(2, '0')}</option>
                ))}
              </select>
              <span>:</span>
              <select
                value={selectedDate?.getMinutes() || 0}
                onChange={(e) => handleTimeChange('minutes', parseInt(e.target.value))}
                className="og-time-select"
              >
                {Array.from({ length: 60 }, (_, i) => (
                  <option key={i} value={i}>{String(i).padStart(2, '0')}</option>
                ))}
              </select>
            </div>
          )}

          {/* Footer */}
          <div className="og-calendar-footer">
            <button
              type="button"
              className="og-calendar-today-btn"
              onClick={() => {
                const today = new Date();
                if (!isDateDisabled(today)) {
                  handleDateClick(today);
                }
              }}
            >
              Today
            </button>
            <button
              type="button"
              className="og-calendar-clear-btn"
              onClick={() => {
                setSelectedDate(null);
                setInputValue('');
                onValueChange(null);
              }}
            >
              Clear
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default DateEditor;
