import { Easing, LinearTransition } from 'react-native-reanimated';

/** Durations in ms. All of it stands still if the phone has animations off: reanimated looks at that by itself. */
export const PRESS_MS = 100;
export const CHANGE_MS = 250;
export const ROLL_MS = 500;
/** A sheet on its way out. */
export const SHEET_OUT_MS = 200;
/** The floating button goes and comes back. */
export const FAB_MS = 150;
/** Something new fades in at its place. */
export const APPEAR_MS = 150;
/** "Making a backup..." is shown at least this long after a tap, or it would only flash. */
export const BUSY_MS = 600;
/** The size of a row in the hand. */
export const LIFT_SCALE = 1.03;

/** Starts fast and arrives slowly. */
export const GLIDE = Easing.bezier(0.2, 0.8, 0.2, 1);
/** Goes a little too far and comes back. Only for what is touched, never for numbers. */
export const SPRING = Easing.bezier(0.3, 1.45, 0.5, 1);

/** What is below something new or gone glides to its place. One object for all, never made while drawing. */
export const GLIDE_LAYOUT = LinearTransition.duration(CHANGE_MS).easing(GLIDE);
