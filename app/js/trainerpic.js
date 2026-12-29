// Pictures of the trainers (DESIGN.md §18): the web game has none and shows their names. The boards have their own
// version of this file (device/trainerpic.js). Each says false when there is no picture, then the caller draws as before.
export const hasTrainer = () => false;
export const stand = () => false;   // (trainer, middle x, feet y, scale): all of them
export const bust = () => false;    // (trainer, x, y, radius, scale, colour behind, locked): the head in a circle
