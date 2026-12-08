import { useState } from 'react';
import { defineMotion } from '@udixio/motion';
import { Button, Motion } from '@udixio/ui-react';

// A like pops the button: it grows to 135 % and comes back, on the fast spatial spring.
defineMotion('like-pop', {
  keyframes: [{ scale: 1 }, { scale: 1.35 }, { scale: 1 }],
  timing: 'spring.fast.spatial',
});

export function MotionEmphasisReact() {
  const [likes, setLikes] = useState(0);

  return (
    <div className="flex flex-col items-start gap-4">
      {/* Each new count replays the pop. */}
      <Motion
        as={Button}
        change={{ motion: 'like-pop', watch: likes }}
        size="small"
        label="Like"
        onClick={() => setLikes((count) => count + 1)}
      />
      <p className="text-body-medium text-on-surface-variant">Likes: {likes}</p>
    </div>
  );
}
