export const BLE_MIDI_SERVICE_UUID = '03b80e5a-ede8-4b33-a751-6ce34ec4c700';
export const BLE_MIDI_CHARACTERISTIC_UUID = '7772e5db-3868-4112-a1a9-f2669d106bf3';

export interface ParsedMidiMessage {
  status: number;
  command: number;
  channel: number;
  data1: number;
  data2: number;
}

/**
 * Parses a standard BLE-MIDI packet (header + timestamp bytes + MIDI messages with running status).
 * Skips SysEx (0xF0..0xF7) and System Realtime (0xF8..0xFF) messages cleanly.
 */
export function parseBleMidiPacket(bytes: Uint8Array): ParsedMidiMessage[] {
  const messages: ParsedMidiMessage[] = [];
  if (bytes.length < 3) return messages;

  let i = 1; // Skip packet header byte (MSB=1, timestampHigh)
  let runningStatus = 0;
  let inSysEx = false;

  while (i < bytes.length) {
    const b = bytes[i];

    // System Realtime messages can appear anywhere
    if (b >= 0xf8) {
      i += 1;
      continue;
    }

    if (inSysEx) {
      if (b === 0xf7) {
        inSysEx = false;
      }
      i += 1;
      continue;
    }

    // Timestamp byte (MSB set) before a status byte or running-status message
    if ((b & 0x80) !== 0) {
      // Peek if this byte is a timestamp or a direct status byte
      const next = bytes[i + 1];
      if (next !== undefined && (next & 0x80) !== 0 && next < 0xf8) {
        // Consume timestamp byte, then status byte
        i += 1;
        const status = bytes[i];
        if (status === 0xf0) {
          inSysEx = true;
          runningStatus = 0;
          i += 1;
          continue;
        }
        if (status >= 0xf1 && status <= 0xf7) {
          runningStatus = 0;
          i += status === 0xf1 || status === 0xf3 ? 2 : status === 0xf2 ? 3 : 1;
          continue;
        }
        runningStatus = status;
        i += 1;
      } else if (b === 0xf0) {
        inSysEx = true;
        runningStatus = 0;
        i += 1;
        continue;
      } else if (b >= 0x80 && b <= 0xef && next !== undefined && (next & 0x80) === 0 && runningStatus === 0) {
        // Defensive handling when timestamp byte was omitted or status leads directly
        runningStatus = b;
        i += 1;
      } else {
        // Timestamp byte preceding running-status data byte
        i += 1;
        continue;
      }
    }

    if (runningStatus === 0 || i >= bytes.length) {
      if (i < bytes.length && (bytes[i] & 0x80) === 0) {
        i += 1;
      }
      continue;
    }

    const command = runningStatus & 0xf0;
    const channel = runningStatus & 0x0f;
    const isOneDataByte = command === 0xc0 || command === 0xd0;

    if (isOneDataByte) {
      const data1 = bytes[i];
      if (data1 === undefined || (data1 & 0x80) !== 0) continue;
      messages.push({ status: runningStatus, command, channel, data1, data2: 0 });
      i += 1;
    } else {
      const data1 = bytes[i];
      const data2 = bytes[i + 1];
      if (data1 === undefined || data2 === undefined) break;
      if ((data1 & 0x80) !== 0 || (data2 & 0x80) !== 0) {
        i += 1;
        continue;
      }
      messages.push({ status: runningStatus, command, channel, data1, data2 });
      i += 2;
    }
  }

  return messages;
}

/**
 * Encodes a single channel MIDI message into a BLE-MIDI packet with 13-bit millisecond timestamp.
 */
export function encodeBleMidiPacket(
  status: number,
  data1: number,
  data2?: number,
  timestampMs = 0,
): Uint8Array {
  const ts = Math.max(0, Math.floor(timestampMs)) & 0x1fff;
  const header = 0x80 | ((ts >> 7) & 0x3f);
  const tsLow = 0x80 | (ts & 0x7f);
  const st = status & 0xff;
  const d1 = data1 & 0x7f;

  if (data2 === undefined) {
    return new Uint8Array([header, tsLow, st, d1]);
  }
  return new Uint8Array([header, tsLow, st, d1, data2 & 0x7f]);
}

interface MinimalBluetoothCharacteristic {
  value: DataView | null;
  startNotifications(): Promise<MinimalBluetoothCharacteristic>;
  addEventListener(type: string, listener: (event: Event) => void): void;
  removeEventListener(type: string, listener: (event: Event) => void): void;
  writeValueWithoutResponse?(value: BufferSource): Promise<void>;
  writeValue(value: BufferSource): Promise<void>;
}

interface MinimalBluetoothService {
  getCharacteristic(uuid: string): Promise<MinimalBluetoothCharacteristic>;
}

interface MinimalBluetoothGATTServer {
  connected: boolean;
  connect(): Promise<MinimalBluetoothGATTServer>;
  disconnect(): void;
  getPrimaryService(uuid: string): Promise<MinimalBluetoothService>;
}

interface MinimalBluetoothDevice {
  name?: string;
  gatt?: MinimalBluetoothGATTServer;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

interface MinimalBluetoothNavigator {
  bluetooth?: {
    requestDevice(options: {
      filters: { services: string[] }[];
    }): Promise<MinimalBluetoothDevice>;
  };
}

export function isBleMidiSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof (navigator as unknown as MinimalBluetoothNavigator).bluetooth?.requestDevice === 'function'
  );
}

export class BleMidiClient {
  private device: MinimalBluetoothDevice | null = null;
  private characteristic: MinimalBluetoothCharacteristic | null = null;
  private onValueChanged: ((event: Event) => void) | null = null;
  private onDisconnectedHandler: (() => void) | null = null;

  public get deviceName(): string {
    return this.device?.name || 'Bluetooth MIDI';
  }

  public get isConnected(): boolean {
    return Boolean(this.device?.gatt?.connected && this.characteristic);
  }

  public async connect(
    onMessage: (msg: ParsedMidiMessage) => void,
    onDisconnect: () => void,
  ): Promise<string> {
    if (!isBleMidiSupported()) {
      throw new Error('Web Bluetooth is not supported in this browser.');
    }
    this.disconnect();

    const bt = (navigator as unknown as MinimalBluetoothNavigator).bluetooth!;
    const device = await bt.requestDevice({
      filters: [{ services: [BLE_MIDI_SERVICE_UUID] }],
    });

    if (!device.gatt) {
      throw new Error('Selected Bluetooth device does not expose a GATT server.');
    }

    const onDisconnectInternal = () => {
      this.cleanupListeners();
      onDisconnect();
    };

    this.device = device;
    this.onDisconnectedHandler = onDisconnectInternal;
    device.addEventListener('gattserverdisconnected', onDisconnectInternal);

    const server = await device.gatt.connect();
    const service = await server.getPrimaryService(BLE_MIDI_SERVICE_UUID);
    const char = await service.getCharacteristic(BLE_MIDI_CHARACTERISTIC_UUID);

    const onValue = (event: Event) => {
      const target = event.target as unknown as MinimalBluetoothCharacteristic | null;
      const view = target?.value;
      if (!view) return;
      const bytes = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
      const parsed = parseBleMidiPacket(bytes);
      for (const msg of parsed) {
        onMessage(msg);
      }
    };

    this.characteristic = char;
    this.onValueChanged = onValue;
    char.addEventListener('characteristicvaluechanged', onValue);
    await char.startNotifications();

    return this.deviceName;
  }

  public async send(status: number, data1: number, data2?: number): Promise<void> {
    const char = this.characteristic;
    if (!char || !this.device?.gatt?.connected) return;
    const packet = encodeBleMidiPacket(status, data1, data2, Date.now());
    try {
      if (typeof char.writeValueWithoutResponse === 'function') {
        await char.writeValueWithoutResponse(packet as unknown as BufferSource);
      } else {
        await char.writeValue(packet as unknown as BufferSource);
      }
    } catch {
      // Ignore transient GATT-busy write drops on BLE
    }
  }

  private cleanupListeners(): void {
    if (this.characteristic && this.onValueChanged) {
      this.characteristic.removeEventListener('characteristicvaluechanged', this.onValueChanged);
    }
    if (this.device && this.onDisconnectedHandler) {
      this.device.removeEventListener('gattserverdisconnected', this.onDisconnectedHandler);
    }
    this.characteristic = null;
    this.onValueChanged = null;
    this.onDisconnectedHandler = null;
  }

  public disconnect(): void {
    const dev = this.device;
    this.cleanupListeners();
    this.device = null;
    if (dev?.gatt?.connected) {
      try {
        dev.gatt.disconnect();
      } catch {
        // ignore
      }
    }
  }
}
