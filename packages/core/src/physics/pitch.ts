/**
 * Pitch frame in metres: origin on the centre spot, x along the pitch, y to the left
 * when facing +x, z up. Positions of the ball are positions of its centre.
 */
export const PITCH_LENGTH = 105;
export const PITCH_WIDTH = 68;
export const GOAL_LINE = PITCH_LENGTH / 2;
export const GOAL_WIDTH = 7.32;
export const GOAL_HEIGHT = 2.44;
export const POST_RADIUS = 0.06;
export const GOAL_DEPTH = 2;

/** Axes of the posts and the bar. The opening between them is exactly 7.32 x 2.44 m. */
export const POST_Y = GOAL_WIDTH / 2 + POST_RADIUS;
export const BAR_Z = GOAL_HEIGHT + POST_RADIUS;

/** Which end a goal stands at: its nets are on this side of the goal line. */
export type GoalEnd = -1 | 1;
