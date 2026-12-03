// Text in the .MAP header. The runtime's TextDecoder/TextEncoder are reached through globalThis,
// so the core needs neither DOM nor Node types (plan 0001, Decision 2).

type Decoder = { decode(input: Uint8Array): string };
type Encoder = { encode(input: string): Uint8Array };
const runtime = globalThis as unknown as { TextDecoder: new () => Decoder; TextEncoder: new () => Encoder };

export function decodeText(bytes: Uint8Array): string {
  return new runtime.TextDecoder().decode(bytes);
}

export function encodeText(text: string): Uint8Array {
  return new runtime.TextEncoder().encode(text);
}

/** A header field as the editor shows it: trailing nulls and spaces removed. */
export function trimName(text: string): string {
  return text.replace(/[\0\s]+$/, '');
}
