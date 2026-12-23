import { atom } from 'nanostores';

/**
 * The state of the home page's room control. The page shows the same panel rendered by the React, the Angular and the Svelte
 * adapters: they read one state, so that a change made in one is there in the others.
 */
export type RoomState = {
  heating: boolean;
  /** The target temperature, in degrees Celsius. */
  target: number;
};

export const ROOM_MIN = 15;
export const ROOM_MAX = 27;

/** The presets of the room: each one is a target temperature. */
export const ROOM_SCENES = [
  { label: 'Evening', target: 21 },
  { label: 'Night', target: 17 },
  { label: 'Away', target: 15 },
] as const;

export const homeRoomStore = atom<RoomState>({ heating: true, target: 21 });

export const setTarget = (target: number) =>
  homeRoomStore.set({ ...homeRoomStore.get(), target });

export const setHeating = (heating: boolean) =>
  homeRoomStore.set({ ...homeRoomStore.get(), heating });
