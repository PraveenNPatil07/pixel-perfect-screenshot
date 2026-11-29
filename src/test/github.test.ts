import { QueryClient } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { repositoryQuery, validateSearch } from '@/lib/github';

afterEach(() => vi.unstubAllGlobals());

describe('GitHub route search validation', () => {
  it('preserves comparison repository names', () => {
    expect(validateSearch({ left: 'facebook/react', right: 'vuejs/core' })).toEqual({ left: 'facebook/react', right: 'vuejs/core' });
  });

  it('coerces URL page parameters and preserves discovery filters', () => {
    expect(validateSearch({ q: 'test', page: '2', language: 'TypeScript', label: 'help wanted', repo: 'facebook/react' })).toEqual({ q: 'test', page: 2, language: 'TypeScript', label: 'help wanted', repo: 'facebook/react' });
  });
});

describe('GitHub result discrimination', () => {
  it('returns successful data with a null error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ full_name: 'facebook/react' }), { status: 200 })));
    const result = await new QueryClient().fetchQuery(repositoryQuery('facebook/react'));
    expect(result.error).toBeNull();
    expect(result.data?.full_name).toBe('facebook/react');
  });

  it('returns missing repository failures without data', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 })));
    const result = await new QueryClient().fetchQuery(repositoryQuery('missing/repository'));
    expect(result.error).toBe('Not found on GitHub. Check the name and try again.');
    expect(result.data).toBeNull();
  });
});