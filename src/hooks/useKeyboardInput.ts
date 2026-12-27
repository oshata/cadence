import { useEffect, useRef } from 'react';

export interface KeyBinding {
  key: string;
  label: string;
  semitoneOffset: number;
}

export const KEYBOARD_BINDINGS: readonly KeyBinding[] = [
  { key: 'a', label: 'A', semitoneOffset: 0 },
  { key: 'w', label: 'W', semitoneOffset: 1 },
  { key: 's', label: 'S', semitoneOffset: 2 },
  { key: 'e', label: 'E', semitoneOffset: 3 },
  { key: 'd', label: 'D', semitoneOffset: 4 },
  { key: 'f', label: 'F', semitoneOffset: 5 },
  { key: 't', label: 'T', semitoneOffset: 6 },
  { key: 'g', label: 'G', semitoneOffset: 7 },
  { key: 'y', label: 'Y', semitoneOffset: 8 },
  { key: 'h', label: 'H', semitoneOffset: 9 },
  { key: 'u', label: 'U', semitoneOffset: 10 },
  { key: 'j', label: 'J', semitoneOffset: 11 },
  { key: 'k', label: 'K', semitoneOffset: 12 },
  { key: 'o', label: 'O', semitoneOffset: 13 },
  { key: 'l', label: 'L', semitoneOffset: 14 },
  { key: 'p', label: 'P', semitoneOffset: 15 },
  { key: ';', label: ';', semitoneOffset: 16 },
  { key: "'", label: "'", semitoneOffset: 17 },
];

const KEY_TO_OFFSET = new Map<string, number>(
  KEYBOARD_BINDINGS.map((b) => [b.key, b.semitoneOffset]),
);

export function getKeyLabelForMidi(midi: number, typingBaseMidi: number): string | undefined {
  const offset = midi - typingBaseMidi;
  const binding = KEYBOARD_BINDINGS.find((b) => b.semitoneOffset === offset);
  return binding?.label;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

interface UseKeyboardInputOptions {
  enabled: boolean;
  typingBaseMidi: number;
  onNoteOn: (midi: number) => void;
  onNoteOff: (midi: number) => void;
  onSustainChange: (down: boolean) => void;
  onShiftOctave: (delta: number) => void;
}

export function useKeyboardInput(options: UseKeyboardInputOptions): void {
  const optsRef = useRef(options);
  optsRef.current = options;
  const heldKeysRef = useRef<Map<string, number>>(new Map());
  const spaceHeldRef = useRef(false);

  useEffect(() => {
    const releaseAllHeld = () => {
      for (const midi of heldKeysRef.current.values()) {
        optsRef.current.onNoteOff(midi);
      }
      heldKeysRef.current.clear();
      if (spaceHeldRef.current) {
        spaceHeldRef.current = false;
        optsRef.current.onSustainChange(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const opts = optsRef.current;
      if (!opts.enabled) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.repeat) return;
      if (document.querySelector('dialog[open]')) return;
      if (isEditableTarget(e.target)) return;

      const key = e.key.toLowerCase();

      if (key === 'z') {
        opts.onShiftOctave(-12);
        return;
      }
      if (key === 'x') {
        opts.onShiftOctave(12);
        return;
      }

      if (e.code === 'Space') {
        const target = e.target;
        // Let buttons/links handle Space normally when focused
        if (target instanceof HTMLElement && (target.tagName === 'BUTTON' || target.tagName === 'A')) {
          return;
        }
        e.preventDefault();
        if (!spaceHeldRef.current) {
          spaceHeldRef.current = true;
          opts.onSustainChange(true);
        }
        return;
      }

      const offset = KEY_TO_OFFSET.get(key);
      if (offset === undefined) return;
      if (heldKeysRef.current.has(key)) return;

      const midi = opts.typingBaseMidi + offset;
      heldKeysRef.current.set(key, midi);
      opts.onNoteOn(midi);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && spaceHeldRef.current) {
        spaceHeldRef.current = false;
        optsRef.current.onSustainChange(false);
        return;
      }
      const key = e.key.toLowerCase();
      const midi = heldKeysRef.current.get(key);
      if (midi !== undefined) {
        heldKeysRef.current.delete(key);
        optsRef.current.onNoteOff(midi);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', releaseAllHeld);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', releaseAllHeld);
      releaseAllHeld();
    };
  }, []);
}
