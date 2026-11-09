import { describe, expect, it } from 'vitest';
import { mapWithConcurrency } from './mapWithConcurrency';

function deferred() {
  let resolve: () => void = () => {};
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('ROC-48 mapWithConcurrency', () => {
  it('결과를 입력 순서대로 돌려준다', async () => {
    const result = await mapWithConcurrency([30, 10, 20], 2, async (ms) => {
      await new Promise((resolve) => setTimeout(resolve, ms));
      return ms * 2;
    });

    expect(result).toEqual([60, 20, 40]);
  });

  it('동시에 실행하는 수를 제한한다', async () => {
    let running = 0;
    let maxRunning = 0;
    const gates = Array.from({ length: 6 }, deferred);

    const done = mapWithConcurrency(gates, 3, async (gate) => {
      running += 1;
      maxRunning = Math.max(maxRunning, running);
      await gate.promise;
      running -= 1;
    });
    // 처음에는 3개만 시작한다.
    await Promise.resolve();
    expect(running).toBe(3);
    for (const gate of gates) {
      gate.resolve();
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    await done;

    expect(maxRunning).toBe(3);
  });

  it('빈 목록은 바로 빈 목록을 돌려준다', async () => {
    expect(await mapWithConcurrency([], 4, () => Promise.resolve(1))).toEqual([]);
  });

  it('하나가 실패하면 그 오류로 실패한다', async () => {
    await expect(
      mapWithConcurrency([1, 2, 3], 2, (value) =>
        value === 2 ? Promise.reject(new Error('boom')) : Promise.resolve(value),
      ),
    ).rejects.toThrow('boom');
  });
});
