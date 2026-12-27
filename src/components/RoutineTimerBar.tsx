import { useEffect, useState } from 'react';
import {
  PRACTICE_ROUTINES,
  computeRoutineOverallPct,
  formatTimerSeconds,
  type PracticeRoutineDef,
  type RoutineTabTarget,
} from '../music/practiceRoutines';

export interface ActiveRoutineState {
  routine: PracticeRoutineDef;
  blockIndex: number;
  remainingSec: number;
  paused: boolean;
  completed: boolean;
}

interface RoutinePickerButtonProps {
  activeRoutine: ActiveRoutineState | null;
  onStartRoutine: (routine: PracticeRoutineDef) => void;
}

export function RoutinePickerButton({
  activeRoutine,
  onStartRoutine,
}: RoutinePickerButtonProps) {
  return (
    <>
      <button
        type="button"
        className="btn btn-sm btn-toggle routine-popover-trigger"
        popoverTarget="routine-picker-popover"
        aria-pressed={Boolean(activeRoutine)}
      >
        {activeRoutine && !activeRoutine.completed
          ? `⏱ ${formatTimerSeconds(activeRoutine.remainingSec)}`
          : '⏱ Routine'}
      </button>

      <div id="routine-picker-popover" className="hud-popover routine-popover" popover="auto">
        <div className="hud-popover-header">
          <span className="field-label">Guided Practice Routines</span>
          <button
            type="button"
            className="btn btn-sm"
            popoverTarget="routine-picker-popover"
            popoverTargetAction="hide"
          >
            Close
          </button>
        </div>

        <div className="section-stack" style={{ gap: '0.5rem' }}>
          {PRACTICE_ROUTINES.map((r) => (
            <div key={r.id} className="sub-card">
              <div className="controls-row" style={{ justifyContent: 'space-between' }}>
                <div>
                  <strong style={{ fontSize: '0.9rem' }}>{r.name}</strong>
                  <span className="muted" style={{ display: 'block', fontSize: '0.75rem' }}>
                    {r.blocks.map((b) => `${b.minutes}m ${b.title.split(' ')[0]}`).join(' → ')}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  popoverTarget="routine-picker-popover"
                  popoverTargetAction="hide"
                  onClick={() => onStartRoutine(r)}
                >
                  Start
                </button>
              </div>
              <p className="muted" style={{ fontSize: '0.76rem' }}>
                {r.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

interface RoutineBannerProps {
  state: ActiveRoutineState;
  activeTab: RoutineTabTarget;
  onJumpToTab: (tab: RoutineTabTarget) => void;
  onTogglePause: () => void;
  onSkipBlock: () => void;
  onEndRoutine: () => void;
}

export function RoutineBanner({
  state,
  activeTab,
  onJumpToTab,
  onTogglePause,
  onSkipBlock,
  onEndRoutine,
}: RoutineBannerProps) {
  const block = state.routine.blocks[state.blockIndex];
  const pct = state.completed
    ? 100
    : computeRoutineOverallPct(state.routine, state.blockIndex, state.remainingSec);

  if (state.completed) {
    return (
      <section className="routine-banner is-done" aria-label="Practice routine complete">
        <div className="controls-row" style={{ justifyContent: 'space-between', inlineSize: '100%' }}>
          <div>
            <span className="field-label">Session Complete · {state.routine.name}</span>
            <p style={{ fontSize: '0.88rem', fontWeight: 600 }}>
              Nice work! You finished all {state.routine.blocks.length} blocks ({state.routine.totalMinutes} min).
            </p>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={onEndRoutine}>
            Done
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="routine-banner" aria-label="Active guided practice routine">
      <div className="controls-row" style={{ justifyContent: 'space-between', inlineSize: '100%' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
          <div className="controls-row" style={{ gap: '0.5rem' }}>
            <span className="note-pill is-root">
              Block {state.blockIndex + 1}/{state.routine.blocks.length}
            </span>
            <strong style={{ fontSize: '0.9rem' }}>{block.title}</strong>
            <span className="routine-clock">{formatTimerSeconds(state.remainingSec)}</span>
          </div>
          <span className="muted" style={{ fontSize: '0.77rem' }}>
            {block.hint}
          </span>
        </div>

        <div className="controls-row">
          {activeTab !== block.targetTab && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onJumpToTab(block.targetTab)}
            >
              Open Studio →
            </button>
          )}
          <button type="button" className="btn btn-secondary btn-sm" onClick={onTogglePause}>
            {state.paused ? '▶ Resume' : '❚❚ Pause'}
          </button>
          <button type="button" className="btn btn-sm" onClick={onSkipBlock}>
            Skip →
          </button>
          <button type="button" className="btn btn-sm btn-danger" onClick={onEndRoutine}>
            End
          </button>
        </div>
      </div>

      <div
        className="progress-track"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Practice routine overall progress"
      >
        <div className="progress-fill" style={{ inlineSize: `${pct}%` }} />
      </div>
    </section>
  );
}

export function useRoutineTimer(
  onBlockTransition?: (tab: RoutineTabTarget, msg: string) => void,
) {
  const [state, setState] = useState<ActiveRoutineState | null>(null);

  useEffect(() => {
    if (!state || state.paused || state.completed) return;
    const id = window.setInterval(() => {
      setState((prev) => {
        if (!prev || prev.paused || prev.completed) return prev;
        if (prev.remainingSec > 1) {
          return { ...prev, remainingSec: prev.remainingSec - 1 };
        }
        const nextIdx = prev.blockIndex + 1;
        if (nextIdx >= prev.routine.blocks.length) {
          onBlockTransition?.(
            prev.routine.blocks[prev.blockIndex].targetTab,
            `Completed ${prev.routine.name}!`,
          );
          return { ...prev, remainingSec: 0, completed: true };
        }
        const nextBlock = prev.routine.blocks[nextIdx];
        onBlockTransition?.(
          nextBlock.targetTab,
          `Next routine block: ${nextBlock.title}`,
        );
        return {
          ...prev,
          blockIndex: nextIdx,
          remainingSec: nextBlock.minutes * 60,
        };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [onBlockTransition, state]);

  const startRoutine = (routine: PracticeRoutineDef) => {
    const first = routine.blocks[0];
    setState({
      routine,
      blockIndex: 0,
      remainingSec: first.minutes * 60,
      paused: false,
      completed: false,
    });
    onBlockTransition?.(first.targetTab, `Started ${routine.name}: ${first.title}`);
  };

  const togglePause = () => {
    setState((prev) => (prev ? { ...prev, paused: !prev.paused } : prev));
  };

  const skipBlock = () => {
    setState((prev) => {
      if (!prev) return prev;
      const nextIdx = prev.blockIndex + 1;
      if (nextIdx >= prev.routine.blocks.length) {
        return { ...prev, remainingSec: 0, completed: true };
      }
      const nextBlock = prev.routine.blocks[nextIdx];
      onBlockTransition?.(nextBlock.targetTab, `Skipped to ${nextBlock.title}`);
      return {
        ...prev,
        blockIndex: nextIdx,
        remainingSec: nextBlock.minutes * 60,
      };
    });
  };

  const endRoutine = () => setState(null);

  return { state, startRoutine, togglePause, skipBlock, endRoutine };
}
