<script lang="ts">
  import {
    addDays,
    addMonthsClamped,
    buttonStyle,
    classNames,
    datePickerStyle,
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
    mergeClassNames,
    resolveDatePickerSelection,
    type ButtonVariant,
    type DatePickerInterface,
    type DatePickerValue,
    type DateRange,
  } from '@udixio/core';
  import { createMonthTransitionController, createYearsKeyboardController, resolveInlineKey, type MonthTransitionController } from '@udixio/core/dom';
  import { iChevronLeft } from '@udixio/icons-rounded-400/chevron_left';
  import { iChevronRight } from '@udixio/icons-rounded-400/chevron_right';
  import { iKeyboardArrowDown } from '@udixio/icons-rounded-400/keyboard_arrow_down';
  import Button from '../button/Button.svelte';
  import Icon from '../icon/Icon.svelte';
  import IconButton from '../icon-button/IconButton.svelte';
  import { createControllableState } from '../utils/create-controllable-state.svelte';
  import { getLocale } from '../locale/locale-context.svelte';
  import { createStyle } from '../utils/create-style.svelte';
  import { flushSync, onMount, untrack } from 'svelte';
  import type { SvelteDatePickerProps } from './date-picker.types';

  const extractAnchorDate = (value: DatePickerValue | undefined): Date | null => {
    if (value instanceof Date) return value;
    if (Array.isArray(value) && value[0]) return value[0];
    return null;
  };
  // Month names, weekday letters, the grid's name and today's marker depend on the runtime's
  // locale and clock, which a server cannot know. Until the component is mounted they stay out
  // of the markup, unless the consumer pins both an explicit locale and a Date anchor.
  let hydrated = $state(false);
  onMount(() => {
    hydrated = true;
  });
  const emptyWeekDayLabels = Array.from({ length: 7 }, () => '');
  const placeholderWeeks = [0, 1, 2, 3, 4, 5];
  const placeholderDays = [0, 1, 2, 3, 4, 5, 6];
  const today = (date: Date) => {
    if (!hydrated) return false;
    const now = new Date();
    return now.getFullYear() === date.getFullYear() && now.getMonth() === date.getMonth() && now.getDate() === date.getDate();
  };

  let {
    mode = 'single',
    value = $bindable(),
    defaultValue = null,
    minDate,
    maxDate,
    shouldDisableDate,
    locale: localeProp,
    weekStartDay: weekStartDayProp,
    onChange,
    class: hostClass = '',
    style: hostStyle,
    classes,
    ...rest
  }: SvelteDatePickerProps = $props();

  const provided = getLocale();
  const locale = $derived(localeProp ?? provided.current.locale);
  const weekStartDay = $derived(weekStartDayProp ?? provided.current.weekStartDay);
  const messages = $derived(provided.current.messages.datePicker);

  const anchor = extractAnchorDate(untrack(() => value)) ?? extractAnchorDate(untrack(() => defaultValue)) ?? new Date();
  let viewDate = $state(new Date(anchor.getFullYear(), anchor.getMonth(), 1));
  let focusedDate = $state(anchor);
  let viewMode = $state<'day' | 'year'>('day');
  let grid: HTMLDivElement | undefined = $state();
  let header: HTMLDivElement | undefined = $state();
  let yearsContainer: HTMLDivElement | undefined = $state();
  let weeksContainer: HTMLDivElement | undefined = $state();
  let monthController: MonthTransitionController | undefined;
  // Not reactive: the effect that plays the month writes it, and would run again for the same month and stop the slide it has just started.
  let previousViewDate: Date | undefined;

  const valueState = createControllableState<DatePickerValue>({
    value: () => value,
    defaultValue: () => defaultValue,
    onChange: (next) => onChange?.(next),
    assign: (next) => (value = next),
    componentName: 'DatePicker',
    stateName: 'value',
  });
  const resolvedValue = $derived(valueState.current);
  const hasSelected = $derived(resolvedValue !== null);
  const weeks = $derived(getCalendarWeeks(viewDate, weekStartDay));
  const weekDayLabels = $derived(getWeekDayLabels(locale, weekStartDay));
  const weekDayNames = $derived(getWeekDayNames(locale, weekStartDay));
  const tabStopKey = $derived(getDayTabStop(focusedDate, viewDate).toDateString());
  const monthLabel = $derived(formatMonthLabel(viewDate, locale));
  const pinned = $derived(
    locale !== 'default' && (extractAnchorDate(value) ?? extractAnchorDate(defaultValue)) !== null,
  );
  const showsDate = $derived(hydrated || pinned);
  const headerLabel = $derived(viewMode === 'year' ? String(viewDate.getFullYear()) : showsDate ? monthLabel : '');
  const years = getYearRange(new Date().getFullYear());
  const styles = createStyle(datePickerStyle, () => ({
    mode,
    value,
    defaultValue,
    minDate,
    maxDate,
    shouldDisableDate,
    locale,
    weekStartDay,
    hasSelected,
    className: mergeClassNames<DatePickerInterface>('datePicker', classes, hostClass),
  }) as Parameters<typeof datePickerStyle>[0]);

  $effect(() => {
    if (!weeksContainer) return;
    const created = createMonthTransitionController({ container: weeksContainer });
    monthController = created;
    return () => {
      created.destroy();
      if (monthController === created) monthController = undefined;
    };
  });

  $effect(() => {
    const previous = previousViewDate;
    previousViewDate = viewDate;
    const direction = !previous || viewDate.getTime() === previous.getTime() ? 0 : (viewDate > previous ? 1 : -1);
    monthController?.play(direction);
  });

  $effect(() => {
    if (viewMode !== 'year' || !yearsContainer) return;
    const controller = createYearsKeyboardController({
      container: yearsContainer,
      trigger: () => header?.querySelector<HTMLElement>('button'),
    });
    return () => controller.destroy();
  });

  $effect(() => () => monthController?.destroy());

  /**
   * Moves the focus to a day, in the task of the key or the click that asks for it: a focus moved at a later frame would be taken back
   * from someone who has already gone on, with Tab for instance, and a second arrow pressed before it would start from the old day.
   */
  const goToDate = (next: Date) => {
    focusedDate = next;
    if (next.getFullYear() !== viewDate.getFullYear() || next.getMonth() !== viewDate.getMonth()) {
      viewDate = new Date(next.getFullYear(), next.getMonth(), 1);
    }
    // The buttons of another month are not there before the pending changes are flushed.
    flushSync();
    grid?.querySelector<HTMLButtonElement>(`[data-date="${next.toDateString()}"]`)?.focus();
  };
  const selectDate = (date: Date) => {
    if (isDateDisabled(date, { minDate, maxDate, shouldDisableDate })) return;
    goToDate(date);
    valueState.set(resolveDatePickerSelection(mode, resolvedValue, date));
  };
  const dayKeydown = (event: KeyboardEvent, date: Date) => {
    let next: Date | undefined;
    const key = resolveInlineKey(event.key, event.currentTarget as HTMLElement);
    if (key === 'ArrowLeft') next = addDays(date, -1);
    else if (key === 'ArrowRight') next = addDays(date, 1);
    else if (key === 'ArrowUp') next = addDays(date, -7);
    else if (key === 'ArrowDown') next = addDays(date, 7);
    else if (key === 'Home') next = getStartOfWeek(date, weekStartDay);
    else if (key === 'End') next = addDays(getStartOfWeek(date, weekStartDay), 6);
    else if (key === 'PageUp') next = addMonthsClamped(date, event.shiftKey ? -12 : -1);
    else if (key === 'PageDown') next = addMonthsClamped(date, event.shiftKey ? 12 : 1);
    else return;
    event.preventDefault();
    goToDate(next);
  };
  const dayClasses = (date: Date, selected: boolean, inRange: boolean, start: boolean, end: boolean) => {
    const range = resolvedValue as DateRange | null;
    return classNames(
      styles.current['dayCell'],
      inRange && 'bg-primary/20',
      start && range?.[1] && 'bg-gradient-to-r rtl:bg-gradient-to-l from-transparent to-primary/20',
      end && range?.[0] && 'bg-gradient-to-l rtl:bg-gradient-to-r from-transparent to-primary/20',
    );
  };
  const dayButtonClasses = (date: Date, selected: boolean, isTodayDate: boolean, disabledDay: boolean) => {
    const variant: ButtonVariant = selected ? 'filled' : isTodayDate ? 'outlined' : 'text';
    return buttonStyle({
      type: 'button', variant, size: 'small', icon: undefined, iconPosition: 'start', disabled: false,
      edgeAligned: true, loading: false, shape: 'rounded', shapeFeedback: 'none', stateColor: undefined,
      motion: undefined, toggleable: false, pressed: undefined, defaultPressed: false,
      label: String(date.getDate()), isPressed: false,
      className: () => ({
        button: classNames(styles.current['dayButton'], 'p-0', { 'text-on-surface': !selected && !isTodayDate, 'opacity-50': disabledDay }),
        stateLayer: classNames({ '!bg-transparent': disabledDay }),
      }),
    });
  };
</script>

<div {...rest} class={styles.current['datePicker']} style={hostStyle}>
  <div bind:this={header} class={styles.current['header']}>
    <Button variant="text" size="small" class={classNames(styles.current['monthLabel'], 'hover:bg-surface-container-highest')} aria-live="polite" aria-label={headerLabel ? `${headerLabel}, ${messages.chooseYear}` : messages.chooseYear} aria-expanded={viewMode === 'year'} onclick={() => { viewMode = viewMode === 'day' ? 'year' : 'day'; }}>
      <span class="me-2">{headerLabel}</span><Icon icon={iKeyboardArrowDown} class={`w-3 h-3 transition-transform duration-200 ${viewMode === 'year' ? 'rotate-180' : ''}`} />
    </Button>
    {#if viewMode === 'day'}
      <div class={styles.current['monthNav']}>
        <IconButton size="xSmall" shapeFeedback="none" onclick={() => { viewDate = addMonthsClamped(viewDate, -1); }} icon={iChevronLeft} class="rtl:rotate-180" label={messages.previousMonth} />
        <IconButton size="xSmall" shapeFeedback="none" onclick={() => { viewDate = addMonthsClamped(viewDate, 1); }} icon={iChevronRight} class="rtl:rotate-180" label={messages.nextMonth} />
      </div>
    {/if}
  </div>

  {#if viewMode === 'year'}
    <div bind:this={yearsContainer} class="h-[280px] overflow-y-auto grid grid-cols-3 gap-2 p-2 scrollbar-hide">
      {#each years as year (year)}
        <Button
          size="small"
          variant={year === viewDate.getFullYear() ? 'filled' : 'text'}
          data-selected={year === viewDate.getFullYear()}
          class={classNames('!w-full', { 'text-on-surface': year !== viewDate.getFullYear() })}
          label={String(year)}
          onclick={() => { viewDate = new Date(year, viewDate.getMonth(), 1); viewMode = 'day'; }}
        />
      {/each}
    </div>
  {:else}
    <div bind:this={grid} role="grid" aria-label={showsDate ? monthLabel : undefined} class="flex flex-col gap-y-2">
      <div role="row" class={styles.current['weekDays']}>
        {#each showsDate ? weekDayLabels : emptyWeekDayLabels as day, index (index)}<div role="columnheader" aria-label={showsDate ? weekDayNames[index] : undefined} class={styles.current['weekDay']}>{day}</div>{/each}
      </div>
      <div role="rowgroup" bind:this={weeksContainer}>
        {#if showsDate}
        {#each weeks as week, weekIndex (weekIndex)}
            <div role="row" aria-hidden={isWeekOutsideMonth(week) || undefined} class={styles.current['daysGrid']}>
              {#each week as day (day.date.getTime())}
                {#if !day.isCurrentMonth}
                  <div role="gridcell" aria-hidden="true" class={styles.current['dayCell']}></div>
                {:else}
                  {@const selection = getDaySelectionState(mode, resolvedValue, day.date)}
                  {@const isTodayDate = today(day.date)}
                  {@const disabledDay = isDateDisabled(day.date, { minDate, maxDate, shouldDisableDate })}
                  {@const focusTarget = day.date.toDateString() === tabStopKey}
                  <div role="gridcell" aria-selected={selection.isSelected} class={dayClasses(day.date, selection.isSelected, selection.isInRange, selection.isStart, selection.isEnd)}>
                    <Button
                      classes={dayButtonClasses(day.date, selection.isSelected, isTodayDate, disabledDay)}
                      size="small"
                      shapeFeedback="none"
                      variant={selection.isSelected ? 'filled' : isTodayDate ? 'outlined' : 'text'}
                      label={String(day.date.getDate())}
                      data-date={day.date.toDateString()}
                      tabindex={focusTarget ? 0 : -1}
                      aria-current={isTodayDate ? 'date' : undefined}
                      aria-disabled={disabledDay || undefined}
                      onclick={() => selectDate(day.date)}
                      onkeydown={(event: KeyboardEvent) => dayKeydown(event, day.date)}
                    />
                  </div>
                {/if}
              {/each}
            </div>
        {/each}
        {:else}
          {#each placeholderWeeks as index (index)}
            <div role="row" aria-hidden="true" class={styles.current['daysGrid']}>
              {#each placeholderDays as cell (cell)}
                <div class={styles.current['dayCell']}></div>
              {/each}
            </div>
          {/each}
        {/if}
      </div>
    </div>
  {/if}
</div>
