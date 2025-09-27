import { describe, it, expect } from 'vitest';
import { transformForHume, transformFromHume, transformForSamba, transformFromSamba } from './model';

describe('Gateway Model', () => {
  it('should transform data for Hume', () => {
    const data = { text: 'hello' };
    const transformed = transformForHume(data);
    expect(transformed).toEqual(data); // Simple pass-through for now
  });

  it('should transform data from Hume', () => {
    const data = { text: 'world' };
    const transformed = transformFromHume(data);
    expect(transformed).toEqual(data); // Simple pass-through for now
  });

  it('should transform data for Samba', () => {
    const data = { text: 'foo' };
    const transformed = transformForSamba(data);
    expect(transformed).toEqual(data); // Simple pass-through for now
  });

  it('should transform data from Samba', () => {
    const data = { text: 'bar' };
    const transformed = transformFromSamba(data);
    expect(transformed).toEqual(data); // Simple pass-through for now
  });
});
