// The public entry `@udixio/motion/scope`: the teardown of a section of the page and the report of its motions. The main
// entry holds neither; importing this entry is what loads them, and in development it exposes `inspect` on the page.
import { endOf } from './compose.js';
import type { MotionHandle } from './contract.js';
import {
  attachmentsOf,
  motionNamesOf,
  triggerNamesOf,
  type Attachment,
} from './attach.js';
import { attachedViewsOf } from './attached-views.js';
import { claimsOf, type ClaimView } from './claims.js';
import { stopScanning } from './connect.js';
import { definedMotions } from './define-motion.js';
import {
  gesturesModule,
  sequencesModule,
  valuesModule,
} from './feature-loader.js';
import { reservationsOf, type ReservedKind } from './slots.js';

/** A plain report of the motions under a root, for development. */
export interface MotionInspection {
  /** Whether motion is reduced, and what reduces it: the `data-motion-policy` attribute, the system setting, or nothing. */
  readonly policy: {
    readonly reduced: boolean;
    readonly source: 'document' | 'system' | 'none';
  };
  /** Each attachment under the root, the root included: made, bound or not. */
  readonly attachments: readonly MotionInspectionAttachment[];
  /** The values bound under the root, by name. */
  readonly values: readonly MotionInspectionNamed[];
  /** The gestures bound under the root, by name. */
  readonly gestures: readonly MotionInspectionNamed[];
  /** The sequences under the root: playing or idle. */
  readonly sequences: readonly MotionInspectionSequence[];
  /** The kinds a component reserves under the root (`reserveMotion`), each with the component that holds it. */
  readonly reservations: readonly MotionInspectionReservation[];
  /** The names of the defined motions, in definition order. */
  readonly definitions: readonly string[];
}

/** One attachment under the root: its triggers, whether the engine has bound it and, once it is bound, its bindings and its claims. */
export interface MotionInspectionAttachment {
  /** The element it is on, as a short CSS path. */
  readonly element: string;
  /** Whether the engine has bound it: false while its box is marked none, and before the engine binds it. */
  readonly bound: boolean;
  /** The triggers it names, built in or defined, in the order it gives them. */
  readonly triggers: readonly string[];
  /** The binding of each trigger the engine has bound, in the order of `triggers`; empty until the attachment is bound. */
  readonly bindings: readonly MotionInspectionBinding[];
  /** The claims the attachment holds, one per channel; empty until the attachment is bound. */
  readonly claims: readonly Omit<ClaimView, 'owner'>[];
}

/** The binding of one trigger of an attachment: its contract, whether it is active, and the motion it plays. */
export interface MotionInspectionBinding {
  /** The name of the trigger. */
  readonly trigger: string;
  /** The contract the trigger is written on: an event, a state or a driver. */
  readonly contract: 'event' | 'state' | 'driver';
  /** Whether the binding is active: see `Binding.active`. */
  readonly active: boolean;
  /** The motion the trigger plays: its name, or `inline` for a spec written in the call; null for a trigger that plays none. */
  readonly motion: string | null;
}

/** A value or a gesture bound on an element, by its name. */
export interface MotionInspectionNamed {
  /** The element, as a short CSS path. */
  readonly element: string;
  /** The name it is bound from. */
  readonly name: string;
  /** Always `bound`: a value or a gesture is listed while it is bound. */
  readonly state: 'bound';
}

/** A sequence on an element: whether it is playing. */
export interface MotionInspectionSequence {
  /** The element, as a short CSS path. */
  readonly element: string;
  /** Always null: a sequence has no name. */
  readonly name: null;
  /** Whether the sequence is playing. */
  readonly state: 'playing' | 'idle';
}

/** A kind a component reserves on an element (`reserveMotion`), with the component that holds it. */
export interface MotionInspectionReservation {
  /** The element, as a short CSS path. */
  readonly element: string;
  /** The kind that is held: `presence`, `layout` or `emphasis`. */
  readonly reserved: ReservedKind;
  /** The component that holds it, as development names it. */
  readonly owner: string;
}

/** Whether a handle is still within its motion: its time has not reached its end. */
function playing(handle: MotionHandle | null): boolean {
  return handle !== null && handle.currentTime < endOf(handle);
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
 * Detach every attachment under `root` and its descendants, and destroy their values, gestures and sequences. Each element is left in
 * its stylesheet state: its inline values, its phase mark (`data-motion-phase`) and `inert` are released. A kind a component reserves
 * (`reserveMotion`) stays held: only the component releases it. The connections of the page that cover `root` stop observing it; a
 * connection made afterwards binds it again.
 * @param root - The subtree whose motions are destroyed, the root included.
 */
export function revert(root: Element = document.documentElement): void {
  stopScanning(root);
  for (const el of elementsUnder(root)) {
    for (const attachment of attachmentsOf(el)) attachment.detach();
    for (const binding of valuesModule()?.valuesOf(el) ?? []) binding.destroy();
    gesturesModule()?.getGesture(el)?.destroy();
    sequencesModule()?.getSequence(el)?.destroy();
  }
}

/**
 * The report of one attachment: its triggers, and, once the engine has bound it, the binding of each trigger and the claims it holds.
 * @param el - The element the attachment is on.
 * @param element - The path of that element, as the report names it.
 * @param attachment - The attachment.
 * @returns The report.
 */
function attachmentReport(
  el: Element,
  element: string,
  attachment: Attachment,
): MotionInspectionAttachment {
  const triggers = [...triggerNamesOf(attachment)];
  const view = attachedViewsOf(el).find(
    (candidate) => candidate.attachment === attachment,
  );
  if (view === undefined)
    return { element, bound: false, triggers, bindings: [], claims: [] };
  const motions = motionNamesOf(attachment);
  const bindings = triggers.flatMap((trigger): MotionInspectionBinding[] => {
    const binding = attachment.binding(trigger);
    if (binding === undefined) return [];
    return [
      {
        trigger,
        contract: binding.contract,
        active: binding.active,
        motion: motions.get(trigger) ?? null,
      },
    ];
  });
  const claims = claimsOf(view.box)
    .claims()
    .filter((claim) => claim.owner === view.owner)
    .map(({ channel, level, source, top }) => ({
      channel,
      level,
      source,
      top,
    }));
  return { element, bound: true, triggers, bindings, claims };
}

/**
 * A plain, serialisable report of the motions under `root` (for development): the reduced-motion policy; each attachment with its
 * element, its triggers, whether the engine has bound it, the binding of each trigger and the claims per channel; the values, the
 * gestures and the sequences; the reservations, each with its owner; and the defined motions. It changes nothing on the page.
 * @param root - The subtree to report; the root is included.
 * @returns The report.
 */
export function inspect(
  root: Element = document.documentElement,
): MotionInspection {
  const attachments: MotionInspectionAttachment[] = [];
  const values: MotionInspectionNamed[] = [];
  const gestures: MotionInspectionNamed[] = [];
  const sequences: MotionInspectionSequence[] = [];
  const reservations: MotionInspectionReservation[] = [];
  for (const el of elementsUnder(root)) {
    const element = pathOf(el);
    for (const attachment of attachmentsOf(el))
      attachments.push(attachmentReport(el, element, attachment));
    for (const reservation of reservationsOf(el))
      reservations.push({
        element,
        reserved: reservation.kind,
        owner: reservation.owner,
      });
    for (const binding of valuesModule()?.valuesOf(el) ?? [])
      values.push({ element, name: binding.name, state: 'bound' });
    const gesture = gesturesModule()?.getGesture(el);
    if (gesture) gestures.push({ element, name: gesture.name, state: 'bound' });
    const sequence = sequencesModule()?.getSequence(el);
    if (sequence)
      sequences.push({
        element,
        name: null,
        state: playing(sequence.handle) ? 'playing' : 'idle',
      });
  }
  return {
    policy: policyOf(),
    attachments,
    values,
    gestures,
    sequences,
    reservations,
    definitions: [...definedMotions()],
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
