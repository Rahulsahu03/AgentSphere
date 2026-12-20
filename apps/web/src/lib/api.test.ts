import { describe, it, expect } from 'vitest';
import { getToken, getUserSession } from './api';

describe('Frontend API Helpers', () => {
  it('returns null token and empty session in SSR/Node environment', () => {
    expect(getToken()).toBeNull();
    expect(getUserSession()).toEqual({});
  });
});
