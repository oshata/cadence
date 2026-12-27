export type DynamicMarking = 'pp' | 'p' | 'mp' | 'mf' | 'f' | 'ff';

export interface DynamicReading {
  marking: DynamicMarking;
  label: string;
  pct: number;
  velocity: number;
}

export function classifyVelocity(velocity01: number): DynamicReading {
  const v = Math.max(0, Math.min(1, velocity01));
  const pct = Math.round(v * 100);
  if (v <= 0.22) return { marking: 'pp', label: 'Pianissimo', pct, velocity: v };
  if (v <= 0.38) return { marking: 'p', label: 'Piano', pct, velocity: v };
  if (v <= 0.55) return { marking: 'mp', label: 'Mezzo-Piano', pct, velocity: v };
  if (v <= 0.72) return { marking: 'mf', label: 'Mezzo-Forte', pct, velocity: v };
  if (v <= 0.88) return { marking: 'f', label: 'Forte', pct, velocity: v };
  return { marking: 'ff', label: 'Fortissimo', pct, velocity: v };
}
