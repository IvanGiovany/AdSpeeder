import { describe, expect, it, vi } from 'vitest';
import { createLogger } from '../../src/shared/logger';

function fakeSink() {
  return { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };
}

describe('createLogger', () => {
  it('prefixes every line with [AdSpeeder:<scope>]', () => {
    const sink = fakeSink();
    const log = createLogger('youtube', { sink, isDebug: () => true });
    log.debug('a', 1);
    log.error('b');
    expect(sink.debug).toHaveBeenCalledWith('[AdSpeeder:youtube]', 'a', 1);
    expect(sink.error).toHaveBeenCalledWith('[AdSpeeder:youtube]', 'b');
  });

  it('gates debug and info on isDebug(), read on every call', () => {
    const sink = fakeSink();
    let debug = false;
    const log = createLogger('netflix', { sink, isDebug: () => debug });
    log.debug('hidden');
    log.info('hidden');
    debug = true;
    log.debug('shown');
    log.info('shown');
    expect(sink.debug).toHaveBeenCalledTimes(1);
    expect(sink.info).toHaveBeenCalledTimes(1);
  });

  it('always prints warn and error', () => {
    const sink = fakeSink();
    const log = createLogger('core', { sink });
    log.warn('w');
    log.error('e');
    expect(sink.warn).toHaveBeenCalledOnce();
    expect(sink.error).toHaveBeenCalledOnce();
  });
});

describe('formatLogArg (P8)', () => {
  it('keeps error names and messages, and never throws', async () => {
    const { formatLogArg } = await import('../../src/shared/logger');
    expect(formatLogArg('text')).toBe('text');
    expect(formatLogArg(new TypeError('boom'))).toBe('TypeError: boom');
    expect(formatLogArg({ a: 1 })).toBe('{"a":1}');
    expect(formatLogArg(undefined)).toBe('undefined');
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(formatLogArg(circular)).toBe('[unserialisable value]');
  });
});
