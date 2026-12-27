export interface VelocitySample {
  midi: number;
  velocity: number; // 0..1
}

export type HandBalanceVerdict = 'waiting' | 'melody-clear' | 'balanced' | 'lh-heavy';

export interface HandBalanceSnapshot {
  lhAvgPct: number;
  rhAvgPct: number;
  lhCount: number;
  rhCount: number;
  verdict: HandBalanceVerdict;
  feedback: string;
}

export function computeHandBalance(
  samples: readonly VelocitySample[],
  splitMidi = 60,
): HandBalanceSnapshot {
  const lh = samples.filter((s) => s.midi < splitMidi);
  const rh = samples.filter((s) => s.midi >= splitMidi);
  const avg = (arr: readonly VelocitySample[]) =>
    arr.length > 0
      ? Math.round((arr.reduce((sum, s) => sum + s.velocity, 0) / arr.length) * 100)
      : 0;

  const lhAvgPct = avg(lh);
  const rhAvgPct = avg(rh);

  if (lh.length === 0 || rh.length === 0) {
    return {
      lhAvgPct,
      rhAvgPct,
      lhCount: lh.length,
      rhCount: rh.length,
      verdict: 'waiting',
      feedback: 'Play notes below C4 (LH) and at/above C4 (RH) to measure melody balance.',
    };
  }

  const diff = rhAvgPct - lhAvgPct;
  if (diff >= 10) {
    return {
      lhAvgPct,
      rhAvgPct,
      lhCount: lh.length,
      rhCount: rh.length,
      verdict: 'melody-clear',
      feedback: `Great voicing! Right-hand melody leads by +${diff}% over your left hand.`,
    };
  }
  if (diff >= -6) {
    return {
      lhAvgPct,
      rhAvgPct,
      lhCount: lh.length,
      rhCount: rh.length,
      verdict: 'balanced',
      feedback: 'Even hands — try lightening your left hand slightly so the melody sings.',
    };
  }
  return {
    lhAvgPct,
    rhAvgPct,
    lhCount: lh.length,
    rhCount: rh.length,
    verdict: 'lh-heavy',
    feedback: `Left hand is ${Math.abs(diff)}% louder than RH — soften the accompaniment!`,
  };
}

export type SwellDirection = 'crescendo' | 'decrescendo';

export interface SwellEvaluation {
  scorePct: number;
  passed: boolean;
  dynamicSpanPct: number;
  feedback: string;
}

/**
 * Evaluates a sequence of 5+ note velocities against a smooth crescendo (pp -> ff)
 * or decrescendo (ff -> pp) phrasing curve.
 */
export function evaluateSwellCurve(
  velocities: readonly number[],
  direction: SwellDirection,
): SwellEvaluation {
  if (velocities.length < 4) {
    return {
      scorePct: 0,
      passed: false,
      dynamicSpanPct: 0,
      feedback: 'Play 5 notes in a row to complete the phrasing swell.',
    };
  }

  const pcts = velocities.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 100));
  let monotonicSteps = 0;
  const totalSteps = pcts.length - 1;
  for (let i = 0; i < totalSteps; i++) {
    const delta = pcts[i + 1] - pcts[i];
    if (direction === 'crescendo' && delta >= -2) monotonicSteps += 1;
    if (direction === 'decrescendo' && delta <= 2) monotonicSteps += 1;
  }

  const endDiff =
    direction === 'crescendo'
      ? pcts[pcts.length - 1] - pcts[0]
      : pcts[0] - pcts[pcts.length - 1];
  const dynamicSpanPct = Math.max(0, endDiff);
  const shapeScore = (monotonicSteps / totalSteps) * 60;
  const spanScore = Math.min(40, (dynamicSpanPct / 35) * 40);
  const scorePct = Math.max(0, Math.min(100, Math.round(shapeScore + spanScore)));
  const passed = scorePct >= 72 && dynamicSpanPct >= 18;

  const dirLabel = direction === 'crescendo' ? 'crescendo (pp → ff)' : 'decrescendo (ff → pp)';
  const feedback = passed
    ? `Expressive ${dirLabel}! Smooth ${dynamicSpanPct}% dynamic range (${scorePct}%).`
    : `Good start (${scorePct}%) — aim for a wider, smoother ${dirLabel} contrast.`;

  return {
    scorePct,
    passed,
    dynamicSpanPct,
    feedback,
  };
}
