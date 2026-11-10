/**
 * 항목마다 task를 돌리되 동시에 limit개까지만 실행한다. 결과는 입력 순서대로 돌려준다.
 * 하나가 실패하면 아직 시작하지 않은 항목은 시작하지 않고 그 오류로 실패한다.
 * 목록의 상세처럼 같은 서버를 여러 번 부를 때 한꺼번에 몰리지 않게 하는 데 쓴다.
 */
export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  task: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  let isFailed = false;

  async function runWorker(): Promise<void> {
    while (!isFailed && nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      try {
        results[index] = await task(items[index], index);
      } catch (error) {
        isFailed = true;
        throw error;
      }
    }
  }

  const workerCount = Math.min(Math.max(limit, 1), items.length);
  await Promise.all(Array.from({ length: workerCount }, runWorker));
  return results;
}
