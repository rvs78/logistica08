// Regles logístiques del simulador. El color de referència no es mostra al TES.
import { startRef } from './triage/start.js';
import { HOSPITAL } from '../data/scenario.js';

export const CAP = 2;

export function transferReason(passengers) {
  if (passengers.length >= CAP) return 'full';
  if (passengers.some(v => v.lost || startRef(v.vit).color === 'red')) return 'urgent';
  return null;
}

export function atDock(pos) {
  return Math.hypot(pos.x - HOSPITAL.door.x, pos.z - HOSPITAL.door.z) <= HOSPITAL.r;
}

export function canUnload(car, mode, passengers) {
  return mode === 'car' && passengers.length > 0 && atDock(car) && Math.abs(car.v) < .14;
}
