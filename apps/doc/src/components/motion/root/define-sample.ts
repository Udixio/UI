import { defineMotion } from '@udixio/motion';

defineMotion('card-enter', {
  keyframes: [
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0 },
  ],
  timing: 'spring.default.spatial',
});
