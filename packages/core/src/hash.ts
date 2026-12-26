/**
 * Hash of plain JSON-like state. Two states share a hash only if every number is
 * equal bit for bit, which is how determinism is checked across engines.
 */
export function hashState(value: unknown): string {
  const view = new DataView(new ArrayBuffer(8));
  let a = 0x811c9dc5 | 0;
  let b = 0x9e3779b9 | 0;

  const mix = (word: number): void => {
    a = Math.imul(a ^ word, 0x01000193);
    a ^= a >>> 15;
    b = Math.imul(b ^ word, 0x85ebca6b);
    b ^= b >>> 13;
  };
  const mixText = (text: string): void => {
    mix(text.length);
    for (let i = 0; i < text.length; i++) mix(text.charCodeAt(i));
  };
  const visit = (node: unknown, path: string): void => {
    if (node === null) {
      mix(1);
    } else if (typeof node === 'boolean') {
      mix(node ? 3 : 2);
    } else if (typeof node === 'number') {
      if (!Number.isFinite(node)) throw new RangeError(`${path} is ${node}`);
      mix(4);
      view.setFloat64(0, node);
      mix(view.getUint32(0));
      mix(view.getUint32(4));
    } else if (typeof node === 'string') {
      mix(5);
      mixText(node);
    } else if (Array.isArray(node)) {
      mix(6);
      mix(node.length);
      node.forEach((item, index) => visit(item, `${path}[${index}]`));
    } else if (typeof node === 'object' && Object.getPrototypeOf(node) === Object.prototype) {
      const record = node as Record<string, unknown>;
      const keys = Object.keys(record).sort();
      mix(7);
      mix(keys.length);
      for (const key of keys) {
        mixText(key);
        visit(record[key], `${path}.${key}`);
      }
    } else {
      throw new TypeError(`${path} is not plain data`);
    }
  };

  visit(value, 'state');
  const hex = (word: number): string => (word >>> 0).toString(16).padStart(8, '0');
  return hex(a) + hex(b);
}
