import { uniform } from 'three/tsl';

// Regler, die das Spiel laufend verstellt
export const REGLER = {
  glut: uniform(0),          // 0 kalt … 1 Feuer brennt
  fliesst: uniform(0),       // Stärke der Wasserstrahlen aus Hähnen und Einlauf
  dampf: uniform(0),         // Dampf über dem Becken
};
