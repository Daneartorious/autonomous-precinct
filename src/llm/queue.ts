type QueueStatsListener = (inFlight: number, pending: number) => void;

interface QueuedTask<T> {
  lane: 'local' | 'cloud';
  run: () => Promise<T>;
  resolve: (value: T) => void;
  reject: (err: unknown) => void;
}

/**
 * Global async cognitive queue:
 * - Max concurrency = 2 overall (prevents API spam)
 * - Max concurrency = 1 for local Ollama lane (prevents local GPU VRAM contention)
 */
export class CognitiveQueue {
  private readonly maxGlobal: number;
  private readonly maxLocal: number;
  private activeGlobal = 0;
  private activeLocal = 0;
  private pending: QueuedTask<unknown>[] = [];
  private listeners = new Set<QueueStatsListener>();

  constructor(maxGlobal = 2, maxLocal = 1) {
    this.maxGlobal = maxGlobal;
    this.maxLocal = maxLocal;
  }

  subscribe(listener: QueueStatsListener): () => void {
    this.listeners.add(listener);
    listener(this.activeGlobal, this.pending.length);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.activeGlobal, this.pending.length);
    }
  }

  enqueue<T>(lane: 'local' | 'cloud', run: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.pending.push({
        lane,
        run,
        resolve: resolve as (v: unknown) => void,
        reject,
      });
      this.emit();
      this.drain();
    });
  }

  private drain(): void {
    while (this.activeGlobal < this.maxGlobal && this.pending.length > 0) {
      const nextIndex = this.pending.findIndex((task) => {
        if (task.lane === 'local') {
          return this.activeLocal < this.maxLocal;
        }
        return true;
      });

      if (nextIndex === -1) break;

      const [task] = this.pending.splice(nextIndex, 1);
      this.activeGlobal += 1;
      if (task.lane === 'local') this.activeLocal += 1;
      this.emit();

      task
        .run()
        .then((res) => task.resolve(res))
        .catch((err) => task.reject(err))
        .finally(() => {
          this.activeGlobal -= 1;
          if (task.lane === 'local') this.activeLocal -= 1;
          this.emit();
          this.drain();
        });
    }
  }
}

export const cognitiveQueue = new CognitiveQueue(2, 1);
