import { describe, expect, it } from 'vitest';
import { autoScale, effectiveScale, maxScale } from './uiScale';

describe('interface size (owner 2026-12-04: scale to each device, plus a slider)', () => {
  it('auto: normal on laptops and phones, bigger on big monitors', () => {
    expect(autoScale(1280, 800)).toBe(1);
    expect(autoScale(390, 844)).toBe(1);
    expect(autoScale(1920, 1080)).toBeCloseTo(1.256, 2);
    expect(autoScale(3840, 2160)).toBe(1.4);
  });
  it('never magnifies past what the layout has room for', () => {
    expect(effectiveScale(390, 844, 1.4)).toBe(1.08); // a phone can grow a little
    expect(effectiveScale(1280, 800, 1.4)).toBe(1.05);
    expect(effectiveScale(1920, 1080, 1.4)).toBe(1.42);
    expect(effectiveScale(1920, 1080, 1.4, true)).toBe(1.2); // the building costs card needs room under the rail
    expect(maxScale(844, 390)).toBeCloseTo(1.083, 2);
  });
  it('smaller is always allowed', () => {
    expect(effectiveScale(390, 844, 0.85)).toBe(0.85);
    expect(effectiveScale(1280, 800, 0.5)).toBe(0.85); // the slider's floor
  });
});
