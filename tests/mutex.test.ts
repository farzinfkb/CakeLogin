import { describe, it, expect } from 'vitest';
import { createMutex } from '../src/lib/mutex';

describe('createMutex', () => {
  it('serialises tasks (the second waits for the first)', async () => {
    const run = createMutex();
    const order: number[] = [];
    let release!: () => void;

    const p1 = run(
      () =>
        new Promise<void>((resolve) => {
          release = () => {
            order.push(1);
            resolve();
          };
        }),
    );
    const p2 = run(async () => {
      order.push(2);
    });

    await Promise.resolve();
    expect(order).toEqual([]); // p1 is still blocking, p2 hasn't run

    release();
    await Promise.all([p1, p2]);
    expect(order).toEqual([1, 2]);
  });

  it('keeps the chain alive after a rejection', async () => {
    const run = createMutex();
    await expect(run(() => Promise.reject(new Error('boom')))).rejects.toThrow('boom');
    await expect(run(async () => 'ok')).resolves.toBe('ok');
  });
});
