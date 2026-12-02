# Writing a component (multi-framework standard)

Style and behaviour transitions live **once** in `@udixio/core` (pure functions and data). Each framework adds a thin binding layer. The detailed contract for interactive states is defined in [`component-behavior.md`](./component-behavior.md).

## 1. Core (`@udixio/core`), per component

```ts
// xxx.interface.ts
export interface XxxProps {           // agnostic DATA actually wired and passed through (customizable)
  variant?: ...; size?: ...; disabled?: boolean; /* simple-signature callbacks are fine */
}
export interface XxxStates { isSelected: boolean } // RESOLVED semantic state
export interface XxxInterface {
  type: 'button'; props: XxxProps; states: XxxStates; elements: ['xxx', ...];
}
// xxx.style.ts
export const xxxStyle = defaultClassNames<XxxInterface>('xxx', xxxConfig); // PURE
```

Rules:

- **`props`** = agnostic data exposed AND passed through by the component (not "what the default style reads"). A prop that is declared but not wired ("hollow") is **forbidden**: the `RequiredNullable` signature forces `declared == wired` at compile time.
- **`states`** = computed values (`isPressed`, `isSelected`, `isFocused`, `leadingIconInteractive`…). Never in `props` (otherwise they leak into the DOM via `ReactProps`).
- No **framework type** in the core (`ReactNode`, `RefObject`, signals…). No `ActionOrLink` in the style contract: link or button (`href`, `as`) is the framework layer's concern.
- **Agnostic types belong in the core, even "renderable" ones.** `Icon` (`IconDefinition | SvgImport | string`) is agnostic, so `icon?: Icon` lives in `XxxProps` (shared between frameworks). Only types that are **really** tied to a framework (`ReactNode`, `RefObject`) go to the framework layer. The `Transition` type of Motion's JavaScript API is agnostic: it lives in the core when an animation is run by `@udixio/core/dom` for all adapters.
- An icon passed as an SVG string is a **static, trusted asset**, produced by the `@udixio/icons-*` packages. Adapters must render it the same way, but must never accept SVG coming from a user or an API without prior sanitization.

## 2. React (`@udixio/ui-react`)

The React props type and the hook live **at the top of the component file** `Xxx.tsx` (no separate `.react.ts` file: redundant in a single-framework package):

```ts
// Xxx.tsx
export type ReactXxxProps = ReactProps<XxxInterface> & {
  children?: ReactNode;
  href?: string;
};
export const useXxxStyle = createUseStyle(xxxStyle);

export const Xxx = (props: ReactXxxProps) => {
  /* … */
};
```

The barrel `components/index.ts` simply exports `./Xxx`. The component assembles the full state (all props, states and `className`) and calls `useXxxStyle(state)`.

## 3. Angular (`@udixio/ui-angular`)

```ts
readonly variant = input<XxxProps['variant']>('...');   // one input per prop, real value
readonly className = input<string | ClassNameComponent<XxxInterface>>();
protected isSelected = /* controllable state primitive */;
protected styles = createStyle(xxxStyle, () => ({ /* all props, states and className */ }));
```

Content via `<ng-content>`; events via `output()`; `href`/`as` are Angular inputs. Selector prefixed with `lib-…`.

## 3 bis. Svelte (`@udixio/ui-svelte`)

Svelte 5, runes only. Two files per component in `src/lib/<xxx>/`:

```ts
// xxx.types.ts — the public contract AND the component TSDoc (docgen source)
/** Description… @status … @category … @devx … @a11y … @limitations … */
export interface SvelteXxxProps extends XxxProps {
  children?: Snippet;                                     // content = snippets, never <slot>
  class?: string;                                         // class(es) of the root element
  classes?: ElementClasses<XxxInterface> | ClassNameComponent<XxxInterface>;
  onSelectedChange?: (selected: boolean) => void;         // callbacks = names from the contract
}
```

```svelte
<!-- Xxx.svelte -->
<script lang="ts">
  let { variant = '...', selected = $bindable(), defaultSelected = false,
        class: hostClass = '', classes, children, ...rest }: SvelteXxxProps = $props();
  const selectedState = createControllableState({
    value: () => selected, defaultValue: () => defaultSelected,
    onChange: onSelectedChange, assign: (next) => (selected = next),
  });
  const styles = createStyle(xxxStyle, () => ({ /* all props and states */,
    className: mergeClassNames('xxx', classes, hostClass) }));
  $effect(() => { const c = createXxxController(...); return () => c.destroy(); });
</script>
<button {...rest} class={styles.current['xxx']}>{@render children?.()}</button>
```

- No host element: the template's root element carries the semantics, `class` and the native attributes (`...rest`, typed on the attributes common to the possible root elements).
- Controllable value = `$bindable()`. In controlled mode, an accepted transition calls the callback **and** assigns the prop. The owner refuses through a function binding (`bind:selected={() => v, (next) => { if (ok) v = next }}`): a child cannot know whether the prop is bound. `default*` initialises uncontrolled mode; the mode is fixed for the component's lifetime.
- Colocated specs `xxx.spec.ts` (vitest + `@testing-library/svelte`, jsdom); a spec that uses runes is named `xxx.spec.svelte.ts`. A `.fixture.svelte` file exercises `bind:`, the refusing function binding, and snippets.
- Gates: `nx test ui-svelte`, `nx typecheck ui-svelte` (svelte-check), `nx build ui-svelte` (svelte-package), `nx lint ui-svelte`.

## 4. Customization

`className` accepts `string | (state) => Partial<Record<element, string>>`. The function receives the full state (resolved `isSelected` plus external `variant`, …), hence the importance of the "no hollow prop" rule.

## 5. Type checking (mandatory per component)

The "declared == wired" guarantee (via `RequiredNullable`) is only worth something if the type checker runs. **`nx build`/`nx test` of `ui-react` do NOT check types** (Vite + vitest). Each converted component must therefore pass:

```
NX_IGNORE_UNSUPPORTED_TS_SETUP=true node_modules/.bin/tsc -p packages/ui-react/tsconfig.lib.json --noEmit
```

with no error **in its file** (the `useXxxStyle({...})` call must contain only the keys of `XxxProps` + `states` + `className`: no extra React binding, no omitted key). On the Angular side, `nx build ui-angular` (ng-packagr) runs a real `tsc`: the error is blocking by default. On the Svelte side, `nx typecheck ui-svelte` (svelte-check) is the typing gate; `svelte-package` emits the declarations without blocking on errors.

> **Debt / end of rollout:** `ui-react` has pre-existing `tsc` errors (components not yet converted, plus React render typing). A **CI gate `tsc --noEmit`** on `ui-react` will be **enabled at the end of the rollout**, once the 26 components are converted and type-check clean: same deadline as the removal of the React dependencies from the core.

**Known limitation of the primitives:** `createUseStyle`/`createStyle` return `Record<string,string>`, so a typo in an element key (`styles.buton`) is not detected. Improving the primitives to preserve `Record<T['elements'][number], string>` is a separate piece of work.

## 6. What a controller animates (`@udixio/motion`, step 4/8)

A controller that sets or clears a property it animates goes through `animateStyle` (`@udixio/motion/animate`), never through
`element.style`: a kept frame is an animation, and an inline write under it is not seen. The rules of its writes are these (R-a to R-g):

- **R-a**: a value set at once on an animated property is `animateStyle(el, { p: value }, { atOnce: true })`. No inline write of `p` is left
  in the controller.
- **R-b**: a property given back to the stylesheet is `animateStyle(el, { p: null }, { atOnce: true })`, where the inline write was: in the
  branch, or in the `finished.then` of the motion that ends on rest. A controller that keeps nothing on `p` in any of its states may
  instead use `atEnd: 'release'` on that motion, with no `finished.then`.
- **R-c**: a size set to `auto` at once is `animateStyle(el, { p: 'auto' }, { atOnce: true })`: it removes the kept frame of that size, and
  the stylesheet's `auto` applies.
- **R-d**: `destroy()` first gives back, as R-b does, every property the controller animated, then restores the inline values it found.
- **R-e**: a read of `el.style.p` for an animated `p` is `getComputedStyle(el)`.
- **R-f**: an inline write of a property the controller never gives to `animateStyle` is unchanged.
- **R-g**: a size that rests on `auto` in one state (R-c), but that the adapter renders inline on its first paint (a `width: 0` on a label mounted compact), is cleared once, at creation, before the controller's first R-a or R-c: `el.style.removeProperty`, after the value is recorded for R-d. It is the one inline write of an animated property that a controller keeps (`fab`, `navigation-rail-item`, `search`).

A release shows what is kept under it (`release` never removes a kept frame), so a controller that keeps a frame on `p` in one state
gives `p` back with `null` in the `finished.then` of its motion, after the motion has ended, and not before it. A value set at once
(R-a) or an `auto` size (R-c) that is written before a motion of the same property is in the same task as that motion, so no frame
shows the old value in between. What an adapter renders inline on an animated property is what lies under the kept frames: it is rendered once and never rewritten, with one exception: R-g removes, once at creation, the first-paint value of a size that rests on `auto`.
