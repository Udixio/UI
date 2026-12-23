'use client';

import { useEffect, useRef, useState } from 'react';
import {
  clampProgressValue,
  isDeterminateVariant,
  type ProgressIndicatorInterface,
  progressIndicatorStyle,
} from '@udixio/core';
import type { ReactProps } from '../utils/react-props';

import {
  createCircularProgressController,
  createLinearIndeterminateController,
  createProgressVisibilityController,
  PROGRESS_VALUE_EASING,
} from '@udixio/core/dom';
import { createUseStyle } from '../utils/create-use-style';

export type ReactProgressIndicatorProps =
  ReactProps<ProgressIndicatorInterface>;

export const useProgressIndicatorStyle = createUseStyle(progressIndicatorStyle);

/**
 * Progress indicators express an unspecified wait time or display the length
 * of a process.
 *
 * @status beta
 * @category Communication
 * @devx
 * - `value` is clamped to 0–100; indeterminate variants ignore it.
 * @a11y
 * - Renders `role="progressbar"` with `aria-valuemin`/`aria-valuemax`; determinate
 *   variants also expose `aria-valuenow`.
 * - Provide `aria-label` or `aria-labelledby`; this component does not infer an
 *   accessible name.
 * @limitations
 * - Determinate visibility auto-hides at 100% (no controlled open prop).
 * - Indeterminate indicators render a static frame before hydration. Under reduced
 *   motion they stay in place and pulse gently in opacity; animation resumes when
 *   the shared policy permits it.
 * - Custom styles or classes that replace the geometry or add animation can
 *   override this behavior. The policy observes the global document.
 */
export const ProgressIndicator = ({
  variant = 'linear-determinate',
  value = 0,
  transitionDuration = 1000,
  minHeight,
  className,
  ...restProps
}: ReactProgressIndicatorProps): any => {
  const completedPercentage = clampProgressValue(value);
  const indeterminateSvgRef = useRef<SVGSVGElement>(null);
  const indeterminateCircleRef = useRef<SVGCircleElement>(null);
  const leadingBarRef = useRef<HTMLDivElement>(null);
  const gapTrackRef = useRef<HTMLDivElement>(null);
  const trailingBarRef = useRef<HTMLDivElement>(null);

  const [isVisible, setIsVisible] = useState(() => completedPercentage < 100);

  useEffect(
    () =>
      isDeterminateVariant(variant)
        ? createProgressVisibilityController({
            completedPercentage,
            transitionDuration,
            onVisibilityChange: setIsVisible,
          })
        : undefined,
    [completedPercentage, transitionDuration, variant],
  );

  useEffect(() => {
    if (
      variant !== 'circular-indeterminate' ||
      !indeterminateSvgRef.current ||
      !indeterminateCircleRef.current
    ) {
      return;
    }

    return createCircularProgressController({
      svg: indeterminateSvgRef.current,
      circle: indeterminateCircleRef.current,
    });
  }, [variant]);

  useEffect(() => {
    if (
      variant !== 'linear-indeterminate' ||
      !leadingBarRef.current ||
      !gapTrackRef.current ||
      !trailingBarRef.current
    ) {
      return;
    }

    return createLinearIndeterminateController({
      leadingBar: leadingBarRef.current,
      gapTrack: gapTrackRef.current,
      trailingBar: trailingBarRef.current,
    });
  }, [variant]);

  const styles = useProgressIndicatorStyle({
    className,
    variant,
    value,
    transitionDuration,
    minHeight,
    isVisible: !isDeterminateVariant(variant) || isVisible,
  });

  const circularRadius = isVisible ? 22 : 24;
  const circumference = 2 * Math.PI * circularRadius;
  const strokeDashoffset = circumference * (1 - completedPercentage / 100);

  const progressBarProps = {
    role: 'progressbar' as const,
    'aria-valuemin': 0,
    'aria-valuemax': 100,
    'aria-valuenow': isDeterminateVariant(variant)
      ? completedPercentage
      : undefined,
  };

  return (
    <>
      {variant === 'linear-indeterminate' && (
        <div
          className={styles.progressIndicator}
          {...progressBarProps}
          {...restProps}
          aria-valuenow={undefined}
        >
          <div
            ref={leadingBarRef}
            style={{ flexShrink: 0, width: '20%' }}
            className={styles.activeIndicator}
          />
          <div
            ref={gapTrackRef}
            style={{ flexShrink: 0, width: '20%' }}
            className={styles.firstTrack}
          />
          <div
            ref={trailingBarRef}
            style={{ flexShrink: 0, width: '20%', marginInlineStart: '6px' }}
            className={styles.activeIndicator}
          />
          <div
            style={{ marginInlineStart: '6px' }}
            className={styles.lastTrack}
          />
        </div>
      )}
      {variant === 'linear-determinate' && (
        <div
          className={styles.progressIndicator}
          {...progressBarProps}
          {...restProps}
        >
          <div
            style={{
              width: `${completedPercentage}%`,
              transition: `width ${transitionDuration}ms ${PROGRESS_VALUE_EASING} ${completedPercentage == 100 ? ', max-height 200ms 0.5s ease-in-out' : ''}`,
            }}
            className={styles.activeIndicator}
          ></div>
          <div
            style={{
              marginInlineStart: completedPercentage != 100 ? '6px' : '0px',
              transition: `width ${transitionDuration}ms ${PROGRESS_VALUE_EASING} ${completedPercentage == 100 ? `, max-height 200ms 0.5s ease-in-out, margin-inline-start ${transitionDuration}ms ${transitionDuration / 1.5}ms` : ''}`,
            }}
            className={styles.lastTrack}
          ></div>
          <div
            style={{
              width: `4px`,
              transition: `width ${transitionDuration}ms ${PROGRESS_VALUE_EASING}, max-height 200ms 0.5s ease-in-out`,
            }}
            className={styles.stop}
          ></div>
        </div>
      )}
      {variant === 'circular-indeterminate' && (
        <svg
          ref={indeterminateSvgRef}
          width="48"
          height="48"
          viewBox="0 0 48 48"
          className={styles.progressIndicator}
          {...progressBarProps}
          {...(restProps as any)}
          aria-valuenow={undefined}
          style={{
            transform: 'rotate(-90deg)',
            ...((restProps as any).style ?? {}),
          }}
        >
          <circle
            ref={indeterminateCircleRef}
            cx="50%"
            cy="50%"
            r="22"
            pathLength={1}
            style={{ strokeLinecap: 'round', strokeDasharray: '0.25 1' }}
            className={styles.activeIndicator}
          />
        </svg>
      )}
      {variant === 'circular-determinate' && (
        <svg
          width="48"
          height="48"
          viewBox="0 0 48 48"
          style={{ transform: 'rotate(-90deg)' }}
          className={styles.progressIndicator}
          {...progressBarProps}
          {...(restProps as any)}
        >
          <circle
            cx="50%"
            cy="50%"
            r={circularRadius}
            style={{
              strokeLinecap: 'round',
              strokeDasharray: circumference,
              strokeDashoffset,
              transition: `stroke-dashoffset ${transitionDuration}ms ${PROGRESS_VALUE_EASING}`,
            }}
            className={styles.activeIndicator}
          />
        </svg>
      )}
    </>
  );
};
