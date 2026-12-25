/**
 * A stand-in for a Web Audio context that only notes what is done to it, so that
 * soundPlayer.ts can be tested without a browser. It makes no sound and its
 * clock stands at 0. As in a browser, its state changes on `resume`, `suspend`
 * and `close`.
 */
import { vi } from 'vitest';

/** A node's setting, noting the ramps asked of it. */
function createParam() {
  return {
    value: 0,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(),
  };
}

/** Any kind of node; it carries every setting any kind has. */
function createNode(kind: string) {
  return {
    kind,
    type: '',
    loop: false,
    buffer: null as unknown,
    onended: null as (() => void) | null,
    gain: createParam(),
    frequency: createParam(),
    pan: createParam(),
    threshold: createParam(),
    knee: createParam(),
    ratio: createParam(),
    attack: createParam(),
    release: createParam(),
    connectedTo: null as unknown,
    connect: vi.fn(function (this: { connectedTo: unknown }, to: unknown) {
      this.connectedTo = to;
      return to;
    }),
    disconnect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
  };
}

export type FakeNode = ReturnType<typeof createNode>;

/** A new context, asleep until resumed, with every node it makes in `nodes`. */
export function createFakeContext() {
  const nodes: FakeNode[] = [];
  /** Makes a node and keeps it. */
  const make = (kind: string): FakeNode => {
    const node = createNode(kind);
    nodes.push(node);
    return node;
  };
  const context = {
    state: 'suspended' as AudioContextState,
    currentTime: 0,
    sampleRate: 100,
    destination: createNode('destination'),
    nodes,
    /** The nodes that make a signal: one for each layer of each sound. */
    sources: () => nodes.filter(({ kind }) => kind === 'oscillator' || kind === 'noise'),
    /** The gain at the end of the chain, which muting turns down. */
    master: () => nodes.find((node) => node.connectedTo === context.destination)!,
    resume: vi.fn(async () => {
      context.state = 'running';
    }),
    suspend: vi.fn(async () => {
      context.state = 'suspended';
    }),
    close: vi.fn(async () => {
      context.state = 'closed';
    }),
    createGain: () => make('gain'),
    createBiquadFilter: () => make('filter'),
    createDynamicsCompressor: () => make('compressor'),
    createStereoPanner: () => make('panner'),
    createOscillator: () => make('oscillator'),
    createBufferSource: () => make('noise'),
    createBuffer: (_channels: number, length: number) => {
      const samples = new Float32Array(length);
      return { getChannelData: () => samples };
    },
  };

  return context;
}

export type FakeContext = ReturnType<typeof createFakeContext>;
