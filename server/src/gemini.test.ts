import { afterEach, expect, it, vi } from 'vitest';
import { geminiModel, textOf } from './gemini.js';

afterEach(() => vi.unstubAllGlobals());

const ask = () => geminiModel('key')({ system: '', contents: [] });
const ok = () => Response.json({ candidates: [{ content: { parts: [{ text: 'hi' }] } }] });

it('asks again when Gemini is busy or does not answer', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(new Response('', { status: 503 })).mockRejectedValueOnce(new Error('timeout')).mockImplementation(async () => ok());
  vi.stubGlobal('fetch', fetch);
  expect(textOf(await ask())).toBe('hi');
  expect(fetch).toHaveBeenCalledTimes(3);
});

it('switches to the backup model over the free limit', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(new Response('', { status: 429 })).mockImplementation(async () => ok());
  vi.stubGlobal('fetch', fetch);
  expect(textOf(await ask())).toBe('hi');
  expect(fetch.mock.calls.map(([url]) => /models\/(.*):/.exec(url)![1])).toEqual(['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']);
});

it('stops when both models are over the free limit, and after three busy answers', async () => {
  const limit = vi.fn().mockImplementation(async () => new Response('', { status: 429 }));
  vi.stubGlobal('fetch', limit);
  await expect(ask()).rejects.toMatchObject({ status: 429 });
  expect(limit).toHaveBeenCalledTimes(2);

  const busy = vi.fn().mockImplementation(async () => new Response('', { status: 503 }));
  vi.stubGlobal('fetch', busy);
  await expect(ask()).rejects.toThrow('very busy');
  expect(busy).toHaveBeenCalledTimes(3);
});
