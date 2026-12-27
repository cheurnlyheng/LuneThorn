export const rate = 16000;
export function header(frames: number) {
  const bytes = new ArrayBuffer(44);
  const view = new DataView(bytes);
  const label = (offset: number, s: string) =>
    new Uint8Array(bytes, offset, s.length).set(new TextEncoder().encode(s));
  label(0, "RIFF");
  view.setUint32(4, frames * 2 + 36, true);
  label(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  label(36, "data");
  view.setUint32(40, frames * 2, true);
  return bytes;
}
