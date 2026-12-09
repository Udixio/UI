// The public entry `@udixio/motion/scope`: the teardown of a section of the page and the report of its motions. The main
// entry holds neither; importing this entry is what loads them, and in development it exposes `inspect` on the page.
import { getMotions, nameOf, type MotionBinding } from './bind.js';
import { endOf } from './compose.js';
import type { MotionHandle } from './contract.js';
import {
  definedMotions,
  type MotionKind,
  type LegacySpec,
} from './define-motion.js';
import { attachmentsOf, triggerNamesOf } from './attach.js';
import { stopScanning } from './connect.js';
import {
  gesturesModule,
  sequencesModule,
  valuesModule,
} from './feature-loader.js';
import { attachedViewsOf } from './attached-views.js';
import { claimsOf, type ClaimView } from './claims.js';

/** A plain report of the motions under a root, for development. */
export interface MotionInspection {
  /** Whether motion is reduced, and what reduces it: the `data-motion-policy` attribute, the system setting, or nothing. */
  readonly policy: {
    readonly reduced: boolean;
    readonly source: 'document' | 'system' | 'none';
  };
  /** Each binding under the root, the root included. */
  readonly bindings: readonly MotionInspectionBinding[];
  /** The names of the defined motions, in definition order. */
  readonly definitions: readonly string[];
  /** Each attachment under the root, bound or not: its triggers and, once it is bound, its claims. */
  readonly attachments: readonly MotionInspectionAttachment[];
}

/** One attachment under the root: its triggers, whether it is bound, and its claims per channel. */
export interface MotionInspectionAttachment {
  /** The element it is on, as a short CSS path. */
  readonly element: string;
  /** Whether the engine has bound it: false while its box is marked none. */
  readonly bound: boolean;
  /** The triggers it names, built in or defined, in the order it gives them. */
  readonly triggers: readonly string[];
  /** Its claims, one per channel, with their level and whether each is the top: the claims whose owner is this attachment. None until it is bound. */
  readonly claims: readonly Omit<ClaimView, 'owner'>[];
}

/** One binding under the root: the element it is on, as a short CSS path, and its state. */
export interface MotionInspectionBinding {
  /** The element, as a short CSS path. */
  readonly element: string;
  /** A motion kind, or `value`, `gesture` or `sequence`. */
  readonly kind: MotionKind | 'value' | 'gesture' | 'sequence';
  /** The name the binding was made from, or null when it was made from a raw definition. */
  readonly name: string | null;
  /** The verb of a motion; null for a value, a gesture, a sequence, or a kind a component reserves. */
  readonly verb: LegacySpec['verb'] | null;
  /** The component that reserves the kind for its own animations (`reserveMotion`); absent for a motion. */
  readonly owner?: string;
  /**
   * `present` or `absent` for a presence, `playing` or `paused` for a loop, `playing` or `idle` for another motion or a sequence,
   * `bound` for a value or a gesture, `reserved` for a kind a component holds.
   */
  readonly state:
    'present' | 'absent' | 'playing' | 'idle' | 'paused' | 'bound' | 'reserved';
}

/** Whether a handle is still within its motion: its time has not reached its end. */
function playing(handle: MotionHandle | null): boolean {
  return handle !== null && handle.currentTime < endOf(handle);
}

function stateOf(binding: MotionBinding): MotionInspectionBinding['state'] {
  if (binding.owner !== undefined) return 'reserved';
  if (binding.kind === 'presence' || binding.verb === 'reveal')
    return binding.present ? 'present' : 'absent';
  if (binding.kind === 'loop') return binding.paused ? 'paused' : 'playing';
  return playing(binding.handle) ? 'playing' : 'idle';
}

/** A short CSS path to an element: from the nearest ancestor with an id, else from the root, by position among siblings. */
function pathOf(el: Element): string {
  const parts: string[] = [];
  for (let node: Element | null = el; node; node = node.parentElement) {
    if (node.id) {
      parts.unshift(`${node.localName}#${node.id}`);
      break;
    }
    const parent = node.parentElement;
    parts.unshift(
      parent
        ? `${node.localName}:nth-child(${[...parent.children].indexOf(node) + 1})`
        : node.localName,
    );
  }
  return parts.join(' > ');
}

/** The root and every element under it, the root first. */
function elementsUnder(root: Element): Element[] {
  return [root, ...root.querySelectorAll('*')];
}

/** The reduced-motion policy the page applies: `<html data-motion-policy="reduce">` (the document), else the system setting. */
function policyOf(): MotionInspection['policy'] {
  const attribute = document.documentElement.dataset.motionPolicy === 'reduce';
  const system =
    !attribute &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return {
    reduced: attribute || system,
    source: attribute ? 'document' : system ? 'system' : 'none',
  };
}

/**
 * Destroy every motion binding under `root` and its descendants (presence, emphasis, layout, reveal, scrub, loop, values,
 * gestures, sequences and the attachments of the engine). Each element is left in its stylesheet state: inline values, the presence marks (`data-motion-phase` and `data-motion-presence`) and `inert` are
 * released. A kind a component reserves (`reserveMotion`) stays held: only the component releases it. The connections of the page that cover `root` stop observing it; a connection made afterwards binds it again.
 * @param root - The subtree whose motions are destroyed, the root included.
 */
export function revert(root: Element = document.documentElement): void {
  stopScanning(root);
  for (const el of elementsUnder(root)) {
    for (const attachment of attachmentsOf(el)) attachment.detach();
    for (const binding of getMotions(el)) binding.destroy();
    for (const binding of valuesModule()?.valuesOf(el) ?? []) binding.destroy();
    gesturesModule()?.getGesture(el)?.destroy();
    sequencesModule()?.getSequence(el)?.destroy();
  }
}

/**
 * A plain, serialisable report of the motions under `root` (for development): the reduced-motion policy, each binding with
 * its element, kind, name, verb and state, the defined motions, and each attachment with its triggers, whether the engine has bound it, and its claims.
 * It changes nothing on the page.
 * @param root - The subtree to report; the root is included.
 * @returns A plain report: the policy, each binding, the defined motions, each attachment.
 */
export function inspect(
  root: Element = document.documentElement,
): MotionInspection {
  const bindings: MotionInspectionBinding[] = [];
  const attachments: MotionInspectionAttachment[] = [];
  for (const el of elementsUnder(root)) {
    const element = pathOf(el);
    for (const binding of getMotions(el)) {
      bindings.push({
        element,
        kind: binding.kind,
        name: nameOf(binding) ?? null,
        verb: binding.verb,
        ...(binding.owner !== undefined && { owner: binding.owner }),
        state: stateOf(binding),
      });
    }
    for (const binding of valuesModule()?.valuesOf(el) ?? [])
      bindings.push({
        element,
        kind: 'value',
        name: binding.name,
        verb: null,
        state: 'bound',
      });
    const gesture = gesturesModule()?.getGesture(el);
    if (gesture)
      bindings.push({
        element,
        kind: 'gesture',
        name: gesture.name,
        verb: null,
        state: 'bound',
      });
    const sequence = sequencesModule()?.getSequence(el);
    if (sequence)
      bindings.push({
        element,
        kind: 'sequence',
        name: null,
        verb: null,
        state: playing(sequence.handle) ? 'playing' : 'idle',
      });
    const views = attachedViewsOf(el);
    for (const attachment of attachmentsOf(el)) {
      const view = views.find(
        (candidate) => candidate.attachment === attachment,
      );
      if (view === undefined) {
        attachments.push({
          element,
          bound: false,
          triggers: [...triggerNamesOf(attachment)],
          claims: [],
        });
        continue;
      }
      const claims = claimsOf(view.box).claims();
      attachments.push({
        element,
        bound: true,
        triggers: [...view.triggers],
        claims: claims
          .filter((claim) => claim.owner === view.owner)
          .map(({ channel, level, source, top }) => ({
            channel,
            level,
            source,
            top,
          })),
      });
    }
  }
  return {
    policy: policyOf(),
    bindings,
    definitions: [...definedMotions()],
    attachments,
  };
}

// In development, `inspect` is also on the page, as `udixio.motion.inspect()`.
if (__MOTION_CHECKS__) {
  const host = globalThis as unknown as {
    udixio?: { motion?: { inspect?: typeof inspect } };
  };
  host.udixio ??= {};
  host.udixio.motion ??= {};
  host.udixio.motion.inspect = inspect;
}
