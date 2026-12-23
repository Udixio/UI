import { HTMLElements } from './component-helper';

export interface LinkInterface<Props> {
  type: 'a';
  props: Props & { href?: string };
}

export interface ActionInterface<Props> {
  type: 'button';
  props: Props & { href?: never };
}

export type ActionOrLink<Props> = LinkInterface<Props> | ActionInterface<Props>;

export interface ComponentInterface {
  type: keyof HTMLElements;
  props?: object;
  states?: object;
  elements: string[];
}
