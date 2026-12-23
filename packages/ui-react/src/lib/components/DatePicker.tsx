'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  addDays,
  addMonthsClamped,
  classNames,
  type ButtonVariant,
  type DatePickerInterface,
  datePickerStyle,
  type DatePickerValue,
  type DateRange,
  formatMonthLabel,
  getCalendarWeeks,
  getDaySelectionState,
  getDayTabStop,
  getStartOfWeek,
  getWeekDayLabels,
  getWeekDayNames,
  getYearRange,
  isDateDisabled,
  isWeekOutsideMonth,
  resolveDatePickerSelection,
} from '@udixio/core';
import type { ReactProps } from '../utils/react-props';
import {
  createMonthTransitionController,
  createYearsKeyboardController,
  resolveInlineKey,
} from '@udixio/core/dom';
import { useLocale } from '../locale';
import { createUseStyle } from '../utils/create-use-style';
import { useControllableState } from '../utils/use-controllable-state';
import { iKeyboardArrowDown } from '@udixio/icons-rounded-400/keyboard_arrow_down';
import { iChevronLeft } from '@udixio/icons-rounded-400/chevron_left';
import { iChevronRight } from '@udixio/icons-rounded-400/chevron_right';
import { Button } from './Button';
import { IconButton } from './IconButton';
import { Icon } from '../icon';

export type ReactDatePickerProps = ReactProps<DatePickerInterface>;

export const useDatePickerStyle = createUseStyle(datePickerStyle);

const subscribeToNothing = () => () => {};
const EMPTY_WEEK_DAY_LABELS = Array.from({ length: 7 }, () => '');
const PLACEHOLDER_WEEK_INDEXES = [0, 1, 2, 3, 4, 5];

function extractAnchorDate(value: DatePickerValue | undefined): Date | null {
  if (value instanceof Date) return value;
  if (Array.isArray(value) && value[0]) return value[0];
  return null;
}

/**
 * DatePickers let users select a date, or a range of dates.
 * @status beta
 * @category Selection
 * @devx
 * - `mode="range"` discriminates `value`/`defaultValue`/`onChange` to `DateRange` at the type level; `mode="single"` (the default) discriminates them to `Date`.
 * - `value`/`onChange` are controlled; `defaultValue` initializes uncontrolled usage.
 * - `minDate`/`maxDate`/`shouldDisableDate` are compared at day granularity: a boundary carrying a time-of-day (e.g. `new Date()`) never disables its own day.
 * @a11y
 * - The day grid uses the composite `grid`/`row`/`gridcell` pattern with one roving `tabIndex` in the visible month, whichever way it was reached; Arrow keys move focus by day/week, Home/End jump to the visible week's boundaries, PageUp/PageDown change month (Shift for year).
 * - The selected day's `gridcell` carries `aria-selected`; its focusable day button carries `aria-current="date"` when it is today. Unavailable days stay focusable with `aria-disabled` instead of the native `disabled` attribute, so keyboard users can still traverse past them.
 * - The header button opens the years, which are one tab stop: the arrows, Home and End move among them, and the focus returns to the button once a year is chosen.
 * @limitations
 * - Does not render its own text input or popup positioning; combine with `TextField`/`IconButton` and your own overlay for a popup picker.
 * - The year picker view is a plain scrollable button list without virtualization.
 */
export const DatePicker = ({
  value: valueProp,
  defaultValue,
  onChange,
  minDate,
  maxDate,
  shouldDisableDate,
  locale: localeProp,
  weekStartDay: weekStartDayProp,
  className,
  style,
  mode = 'single',
  ...restProps
}: ReactDatePickerProps) => {
  const provided = useLocale();
  const { datePicker: messages } = provided.messages;
  const locale = localeProp ?? provided.locale;
  const weekStartDay = weekStartDayProp ?? provided.weekStartDay;
  const [value, setValue] = useControllableState<DatePickerValue>({
    value: valueProp,
    defaultValue: defaultValue ?? null,
    onChange: onChange as (value: DatePickerValue) => void,
    componentName: 'DatePicker',
    stateName: 'value',
  });

  const [viewDate, setViewDate] = useState(() => {
    const anchor = extractAnchorDate(valueProp) ?? extractAnchorDate(defaultValue) ?? new Date();
    return new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  });
  const [focusedDate, setFocusedDate] = useState(
    () => extractAnchorDate(valueProp) ?? extractAnchorDate(defaultValue) ?? new Date(),
  );
  const [viewMode, setViewMode] = useState<'day' | 'year'>('day');
  // The month name, the weekday letters, the grid's name and today's marker depend on the
  // runtime's locale and clock, which a server cannot know. Until hydration they stay out of
  // the markup, unless the consumer pins both an explicit locale and a Date anchor.
  const hydrated = useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );
  const pinned =
    locale !== 'default' &&
    (extractAnchorDate(valueProp) ?? extractAnchorDate(defaultValue)) !== null;
  const showsDate = hydrated || pinned;
  const shouldFocusDayRef = useRef(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const headerButtonRef = useRef<HTMLButtonElement>(null);
  const yearsContainerRef = useRef<HTMLDivElement>(null);
  const weeksContainerRef = useRef<HTMLDivElement>(null);
  const monthTransitionRef =
    useRef<ReturnType<typeof createMonthTransitionController>>(null);
  const previousViewDateRef = useRef(viewDate);

  const weeks = useMemo(
    () => getCalendarWeeks(viewDate, weekStartDay),
    [viewDate, weekStartDay],
  );
  const weekDayLabels = useMemo(
    () => getWeekDayLabels(locale, weekStartDay),
    [locale, weekStartDay],
  );
  const weekDayNames = useMemo(
    () => getWeekDayNames(locale, weekStartDay),
    [locale, weekStartDay],
  );
  const tabStopKey = getDayTabStop(focusedDate, viewDate).toDateString();
  const monthLabel = useMemo(
    () => formatMonthLabel(viewDate, locale),
    [viewDate, locale],
  );
  const years = useMemo(() => getYearRange(new Date().getFullYear()), []);

  useEffect(() => {
    const container = yearsContainerRef.current;
    if (viewMode !== 'year' || !container) return;
    const controller = createYearsKeyboardController({
      container,
      trigger: () => headerButtonRef.current,
    });
    return () => controller.destroy();
  }, [viewMode]);

  useEffect(() => {
    if (!shouldFocusDayRef.current) return;
    shouldFocusDayRef.current = false;
    const key = focusedDate.toDateString();
    const target = gridRef.current?.querySelector<HTMLButtonElement>(
      `[data-date="${key}"]`,
    );
    target?.focus();
  }, [focusedDate, viewDate]);

  useEffect(() => {
    if (!weeksContainerRef.current) return;
    const controller = createMonthTransitionController({
      container: weeksContainerRef.current,
    });
    monthTransitionRef.current = controller;
    return () => controller.destroy();
  }, []);

  useEffect(() => {
    const previous = previousViewDateRef.current;
    previousViewDateRef.current = viewDate;
    const direction =
      viewDate.getTime() === previous.getTime()
        ? 0
        : viewDate > previous
          ? 1
          : -1;
    monthTransitionRef.current?.play(direction);
  }, [viewDate]);

  const goToDate = (next: Date) => {
    shouldFocusDayRef.current = true;
    setFocusedDate(next);
    if (
      next.getFullYear() !== viewDate.getFullYear() ||
      next.getMonth() !== viewDate.getMonth()
    ) {
      setViewDate(new Date(next.getFullYear(), next.getMonth(), 1));
    }
  };

  const handlePrevMonth = () =>
    setViewDate((d) => addMonthsClamped(d, -1));
  const handleNextMonth = () =>
    setViewDate((d) => addMonthsClamped(d, 1));

  const handleYearSelect = (year: number) => {
    setViewDate((d) => new Date(year, d.getMonth(), 1));
    setViewMode('day');
  };

  const handleDateClick = (date: Date) => {
    if (isDateDisabled(date, { minDate, maxDate, shouldDisableDate })) return;
    goToDate(date);
    setValue(resolveDatePickerSelection(mode, value, date));
  };

  const handleDayKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    date: Date,
  ) => {
    let next: Date | undefined;
    switch (resolveInlineKey(event.key, event.currentTarget)) {
      case 'ArrowLeft':
        next = addDays(date, -1);
        break;
      case 'ArrowRight':
        next = addDays(date, 1);
        break;
      case 'ArrowUp':
        next = addDays(date, -7);
        break;
      case 'ArrowDown':
        next = addDays(date, 7);
        break;
      case 'Home':
        next = getStartOfWeek(date, weekStartDay);
        break;
      case 'End':
        next = addDays(getStartOfWeek(date, weekStartDay), 6);
        break;
      case 'PageUp':
        next = addMonthsClamped(date, event.shiftKey ? -12 : -1);
        break;
      case 'PageDown':
        next = addMonthsClamped(date, event.shiftKey ? 12 : 1);
        break;
      default:
        return;
    }
    event.preventDefault();
    goToDate(next);
  };

  const isToday = (date: Date) => {
    if (!hydrated) return false;
    const today = new Date();
    return (
      date.getFullYear() === today.getFullYear() &&
      date.getMonth() === today.getMonth() &&
      date.getDate() === today.getDate()
    );
  };

  const styles = useDatePickerStyle({
    mode,
    value: valueProp,
    defaultValue,
    onChange,
    minDate,
    maxDate,
    shouldDisableDate,
    locale,
    weekStartDay,
    hasSelected: value !== null,
    className,
    // `DatePickerProps` is a mode-discriminated union so consumers can't mix
    // `mode`/`value`/`onChange` shapes; the shared style-hook signature wants
    // one flat `props & states` bag, so the merged runtime state is widened
    // back for this call only. It is never a public contract.
  } as unknown as Parameters<typeof useDatePickerStyle>[0]);

  const headerLabel =
    viewMode === 'day'
      ? showsDate
        ? monthLabel
        : ''
      : viewDate.getFullYear().toString();

  return (
    <div className={styles.datePicker} style={style} {...(restProps as object)}>
      <div className={styles.header}>
        <Button
          ref={headerButtonRef}
          variant="text"
          edgeAligned={false}
          size="small"
          onClick={() => setViewMode((m) => (m === 'day' ? 'year' : 'day'))}
          aria-live="polite"
          aria-label={
            headerLabel
              ? `${headerLabel}, ${messages.chooseYear}`
              : messages.chooseYear
          }
          aria-expanded={viewMode === 'year'}
          className={classNames(
            styles.monthLabel,
            'hover:bg-surface-container-highest',
          )}
        >
          <span className="me-2">{headerLabel}</span>
          <Icon
            icon={iKeyboardArrowDown}
            className={classNames(
              'w-3 h-3 transition-transform duration-200',
              viewMode === 'year' && 'rotate-180',
            )}
          />
        </Button>

        {viewMode === 'day' && (
          <div className={styles.monthNav}>
            <IconButton
              size="xSmall"
              shapeFeedback="none"
              onClick={handlePrevMonth}
              icon={iChevronLeft}
              className="rtl:rotate-180"
              label={messages.previousMonth}
            />
            <IconButton
              size="xSmall"
              shapeFeedback="none"
              onClick={handleNextMonth}
              icon={iChevronRight}
              className="rtl:rotate-180"
              label={messages.nextMonth}
            />
          </div>
        )}
      </div>

      {viewMode === 'year' ? (
        <div
          className="h-[280px] overflow-y-auto grid grid-cols-3 gap-2 p-2 scrollbar-hide"
          ref={yearsContainerRef}
        >
          {years.map((year) => (
            <Button
              size="small"
              key={year}
              variant={year === viewDate.getFullYear() ? 'filled' : 'text'}
              edgeAligned={false}
              onClick={() => handleYearSelect(year)}
              data-selected={year === viewDate.getFullYear()}
              className={classNames('!w-full', {
                'text-on-surface': year !== viewDate.getFullYear(),
              })}
              label={year.toString()}
            />
          ))}
        </div>
      ) : (
        <div
          role="grid"
          aria-label={showsDate ? monthLabel : undefined}
          className="flex flex-col gap-y-2"
          ref={gridRef}
        >
          <div role="row" className={styles.weekDays}>
            {(showsDate ? weekDayLabels : EMPTY_WEEK_DAY_LABELS).map((day, i) => (
              <div
                key={i}
                role="columnheader"
                aria-label={showsDate ? weekDayNames[i] : undefined}
                className={styles.weekDay}
              >
                {day}
              </div>
            ))}
          </div>

          <div role="rowgroup" ref={weeksContainerRef}>
            {!showsDate &&
              PLACEHOLDER_WEEK_INDEXES.map((weekIndex) => (
                <div
                  role="row"
                  aria-hidden="true"
                  className={styles.daysGrid}
                  key={weekIndex}
                >
                  {Array.from({ length: 7 }, (_, dayIndex) => (
                    <div key={dayIndex} className={styles.dayCell} />
                  ))}
                </div>
              ))}
            {showsDate &&
              weeks.map((week, weekIndex) => (
                <div
                  role="row"
                  aria-hidden={isWeekOutsideMonth(week) || undefined}
                  className={styles.daysGrid}
                  key={weekIndex}
                >
                  {week.map((day, dayIndex) => {
                    if (!day.isCurrentMonth) {
                      return (
                        <div
                          key={dayIndex}
                          role="gridcell"
                          aria-hidden="true"
                          className={styles.dayCell}
                        />
                      );
                    }

                    const { isSelected, isStart, isEnd, isInRange } =
                      getDaySelectionState(mode, value, day.date);
                    const isTodayDate = isToday(day.date);
                    const isDisabledDay = isDateDisabled(day.date, {
                      minDate,
                      maxDate,
                      shouldDisableDate,
                    });
                    const isFocusTarget =
                      day.date.toDateString() === tabStopKey;
                    const variant: ButtonVariant = isSelected
                      ? 'filled'
                      : isTodayDate
                        ? 'outlined'
                        : 'text';

                    return (
                      <div
                        key={dayIndex}
                        role="gridcell"
                        aria-selected={isSelected}
                        className={classNames(
                          styles.dayCell,
                          isInRange && 'bg-primary/20',
                          isStart &&
                            (value as DateRange)?.[1] &&
                            'bg-gradient-to-r rtl:bg-gradient-to-l from-transparent to-primary/20',
                          isEnd &&
                            (value as DateRange)?.[0] &&
                            'bg-gradient-to-l rtl:bg-gradient-to-r from-transparent to-primary/20',
                        )}
                      >
                        <Button
                          className={() => ({
                            button: classNames(styles.dayButton, 'p-0', {
                              'text-on-surface': !isSelected && !isTodayDate,
                              'opacity-50': isDisabledDay,
                            }),
                            stateLayer: classNames({
                              '!bg-transparent': isDisabledDay,
                            }),
                          })}
                          size="small"
                          shapeFeedback="none"
                          variant={variant}
                          label={day.date.getDate().toString()}
                          onClick={() => handleDateClick(day.date)}
                          onKeyDown={(event) =>
                            handleDayKeyDown(event, day.date)
                          }
                          data-date={day.date.toDateString()}
                          tabIndex={isFocusTarget ? 0 : -1}
                          aria-current={isTodayDate ? 'date' : undefined}
                          aria-disabled={isDisabledDay || undefined}
                        />
                      </div>
                    );
                  })}
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
};
