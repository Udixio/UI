// The React page of the weight comparison, "presence + hover" (docs/superpowers/reports/2026-11-29-motion-weight-comparison.md).
// scripts/page-weight.mjs bundles it against dist/. It keeps the whole motion part of the React adapter (lib/motion and the
// useMotion hooks, the files scripts/size-report.mjs lists), the engine and the states: a bundle keeps what its entry exports.
export * from '../../../ui-react/src/lib/motion/index';
export * from '../../../ui-react/src/lib/motion/Motion';
export * from '../../../ui-react/src/lib/motion/Presence';
export * from '../../../ui-react/src/lib/motion/presence-context';
export * from '../../../ui-react/src/lib/hooks/useMotion';
export * from '../../../ui-react/src/lib/hooks/useMotionGesture';
export * from '../../../ui-react/src/lib/hooks/useMotionSequence';
export * from '../../../ui-react/src/lib/hooks/useMotionValue';
export * from '@udixio/motion/engine';
export * from '@udixio/motion/states';
