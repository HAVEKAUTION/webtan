import { describe, expect, it } from 'vitest';
import { regionOf } from './activity';

describe('region from time zone', () => {
  it('maps time zones to broad regions', () => {
    expect(regionOf('Australia/Adelaide')).toBe('oce');
    expect(regionOf('Pacific/Auckland')).toBe('oce');
    expect(regionOf('Asia/Tokyo')).toBe('asia');
    expect(regionOf('Europe/London')).toBe('eu');
    expect(regionOf('America/New_York')).toBe('na');
    expect(regionOf('America/Sao_Paulo')).toBe('sa');
    expect(regionOf('America/Argentina/Buenos_Aires')).toBe('sa');
    expect(regionOf('Africa/Lagos')).toBe('africa');
    expect(regionOf('UTC')).toBe('eu');
  });
});
