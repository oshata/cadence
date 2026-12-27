import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BleMidiClient, isBleMidiSupported, type ParsedMidiMessage } from './bleMidi';
import type { MidiOutputSink } from './pianoEngine';

export type MidiStatus = 'idle' | 'connected' | 'denied' | 'unsupported';
export type BleMidiStatus = 'idle' | 'connecting' | 'connected' | 'error' | 'unsupported';
export type MidiOutTarget = 'off' | 'usb' | 'ble' | 'all';

export interface MidiPortInfo {
  id: string;
  name: string;
  manufacturer: string;
}

interface MidiControllerCallbacks {
  onNoteOn: (midi: number, velocity: number) => void;
  onNoteOff: (midi: number) => void;
  onSustainChange: (down: boolean) => void;
}

interface MinimalMIDIInput {
  id: string;
  name?: string;
  manufacturer?: string;
  onmidimessage: ((event: { data: Uint8Array | null }) => void) | null;
}

interface MinimalMIDIOutput {
  id: string;
  name?: string;
  manufacturer?: string;
  send(data: number[] | Uint8Array): void;
}

interface MinimalMIDIAccess {
  inputs: Map<string, MinimalMIDIInput>;
  outputs: Map<string, MinimalMIDIOutput>;
  onstatechange: (() => void) | null;
}

export function useMidiController(callbacks: MidiControllerCallbacks) {
  const supported =
    typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
  const bleSupported = isBleMidiSupported();

  const [status, setStatus] = useState<MidiStatus>(supported ? 'idle' : 'unsupported');
  const [inputs, setInputs] = useState<MidiPortInfo[]>([]);
  const [outputs, setOutputs] = useState<MidiPortInfo[]>([]);
  const [selectedInputId, setSelectedInputId] = useState<string>('');
  const [selectedOutputId, setSelectedOutputId] = useState<string>('');

  const [bleStatus, setBleStatus] = useState<BleMidiStatus>(bleSupported ? 'idle' : 'unsupported');
  const [bleDeviceName, setBleDeviceName] = useState<string>('');
  const [bleError, setBleError] = useState<string>('');
  const [midiOutTarget, setMidiOutTarget] = useState<MidiOutTarget>('off');

  const accessRef = useRef<MinimalMIDIAccess | null>(null);
  const bleClientRef = useRef<BleMidiClient | null>(null);
  const selectedInputIdRef = useRef(selectedInputId);
  const selectedOutputIdRef = useRef(selectedOutputId);
  const midiOutTargetRef = useRef(midiOutTarget);
  const callbacksRef = useRef(callbacks);

  selectedInputIdRef.current = selectedInputId;
  selectedOutputIdRef.current = selectedOutputId;
  midiOutTargetRef.current = midiOutTarget;
  callbacksRef.current = callbacks;

  const dispatchParsedMessage = useCallback((msg: ParsedMidiMessage) => {
    if (msg.command === 0x90 && msg.data2 > 0) {
      callbacksRef.current.onNoteOn(msg.data1, msg.data2 / 127);
    } else if (msg.command === 0x80 || (msg.command === 0x90 && msg.data2 === 0)) {
      callbacksRef.current.onNoteOff(msg.data1);
    } else if (msg.command === 0xb0 && msg.data1 === 64) {
      callbacksRef.current.onSustainChange(msg.data2 >= 64);
    }
  }, []);

  const handleMidiMessage = useCallback(
    (event: { data: Uint8Array | null }) => {
      const data = event.data;
      if (!data || data.length < 2) return;
      const statusByte = data[0];
      dispatchParsedMessage({
        status: statusByte,
        command: statusByte & 0xf0,
        channel: statusByte & 0x0f,
        data1: data[1],
        data2: data.length > 2 ? data[2] : 0,
      });
    },
    [dispatchParsedMessage],
  );

  const syncPorts = useCallback(
    (access: MinimalMIDIAccess) => {
      const inList: MidiPortInfo[] = [];
      for (const input of access.inputs.values()) {
        inList.push({
          id: input.id,
          name: input.name || 'MIDI Input',
          manufacturer: input.manufacturer || '',
        });
      }
      const outList: MidiPortInfo[] = [];
      for (const output of access.outputs.values()) {
        outList.push({
          id: output.id,
          name: output.name || 'MIDI Output',
          manufacturer: output.manufacturer || '',
        });
      }

      setInputs(inList);
      setOutputs(outList);
      setStatus(inList.length > 0 || outList.length > 0 ? 'connected' : 'idle');

      const preferredIn = selectedInputIdRef.current;
      const targetInId =
        preferredIn && inList.some((i) => i.id === preferredIn) ? preferredIn : inList[0]?.id ?? '';
      setSelectedInputId(targetInId);

      const preferredOut = selectedOutputIdRef.current;
      const targetOutId =
        preferredOut && outList.some((o) => o.id === preferredOut)
          ? preferredOut
          : outList[0]?.id ?? '';
      setSelectedOutputId(targetOutId);

      for (const input of access.inputs.values()) {
        input.onmidimessage = input.id === targetInId ? handleMidiMessage : null;
      }
    },
    [handleMidiMessage],
  );

  const connect = useCallback(async () => {
    if (!supported) {
      setStatus('unsupported');
      return;
    }
    try {
      const access = (await navigator.requestMIDIAccess({
        sysex: false,
      })) as unknown as MinimalMIDIAccess;
      accessRef.current = access;
      syncPorts(access);
      access.onstatechange = () => {
        if (accessRef.current) {
          syncPorts(accessRef.current);
        }
      };
    } catch {
      setStatus('denied');
    }
  }, [supported, syncPorts]);

  const selectInput = useCallback(
    (id: string) => {
      setSelectedInputId(id);
      const access = accessRef.current;
      if (!access) return;
      for (const input of access.inputs.values()) {
        input.onmidimessage = input.id === id ? handleMidiMessage : null;
      }
    },
    [handleMidiMessage],
  );

  const selectOutput = useCallback((id: string) => {
    setSelectedOutputId(id);
  }, []);

  const connectBle = useCallback(async () => {
    if (!bleSupported) {
      setBleStatus('unsupported');
      return;
    }
    setBleError('');
    setBleStatus('connecting');
    try {
      if (!bleClientRef.current) {
        bleClientRef.current = new BleMidiClient();
      }
      const name = await bleClientRef.current.connect(dispatchParsedMessage, () => {
        setBleStatus('idle');
        setBleDeviceName('');
      });
      setBleDeviceName(name);
      setBleStatus('connected');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Bluetooth pairing canceled or failed.';
      setBleError(msg);
      setBleStatus('error');
    }
  }, [bleSupported, dispatchParsedMessage]);

  const disconnectBle = useCallback(() => {
    bleClientRef.current?.disconnect();
    setBleStatus(bleSupported ? 'idle' : 'unsupported');
    setBleDeviceName('');
    setBleError('');
  }, [bleSupported]);

  const outputSink = useMemo<MidiOutputSink>(() => {
    const sendToTargets = (statusByte: number, d1: number, d2: number) => {
      const target = midiOutTargetRef.current;
      if (target === 'off') return;

      if (target === 'usb' || target === 'all') {
        const access = accessRef.current;
        const outId = selectedOutputIdRef.current;
        const out = access && outId ? access.outputs.get(outId) : undefined;
        if (out) {
          try {
            out.send([statusByte, d1 & 0x7f, d2 & 0x7f]);
          } catch {
            // ignore unplugged port send error
          }
        }
      }

      if ((target === 'ble' || target === 'all') && bleClientRef.current?.isConnected) {
        void bleClientRef.current.send(statusByte, d1, d2);
      }
    };

    return {
      noteOn(midi: number, velocity: number) {
        const velByte = Math.max(1, Math.min(127, Math.round(velocity * 127)));
        sendToTargets(0x90, midi, velByte);
      },
      noteOff(midi: number) {
        sendToTargets(0x80, midi, 0);
      },
      allNotesOff() {
        sendToTargets(0xb0, 123, 0);
        sendToTargets(0xb0, 64, 0);
      },
    };
  }, []);

  useEffect(() => {
    return () => {
      const access = accessRef.current;
      if (access) {
        for (const input of access.inputs.values()) {
          input.onmidimessage = null;
        }
        access.onstatechange = null;
      }
      bleClientRef.current?.disconnect();
    };
  }, []);

  const anyInputConnected = inputs.length > 0 || bleStatus === 'connected';
  const anyOutputConnected =
    (midiOutTarget === 'usb' && outputs.length > 0) ||
    (midiOutTarget === 'ble' && bleStatus === 'connected') ||
    (midiOutTarget === 'all' && (outputs.length > 0 || bleStatus === 'connected'));

  return {
    supported,
    status,
    inputs,
    outputs,
    selectedInputId,
    selectedOutputId,
    connect,
    selectInput,
    selectOutput,
    bleSupported,
    bleStatus,
    bleDeviceName,
    bleError,
    connectBle,
    disconnectBle,
    midiOutTarget,
    setMidiOutTarget,
    outputSink,
    anyInputConnected,
    anyOutputConnected,
  };
}
