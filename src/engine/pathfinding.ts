import { HQ_COLS, HQ_ROWS, isTileWalkable, type GridPoint } from './hqMap';

const DIRS: Array<{ dx: number; dy: number; cost: number }> = [
  { dx: 1, dy: 0, cost: 1 },
  { dx: -1, dy: 0, cost: 1 },
  { dx: 0, dy: 1, cost: 1 },
  { dx: 0, dy: -1, cost: 1 },
  { dx: 1, dy: 1, cost: 1.414 },
  { dx: 1, dy: -1, cost: 1.414 },
  { dx: -1, dy: 1, cost: 1.414 },
  { dx: -1, dy: -1, cost: 1.414 },
];

function keyOf(x: number, y: number): number {
  return y * HQ_COLS + x;
}

function heuristic(ax: number, ay: number, bx: number, by: number): number {
  const dx = Math.abs(ax - bx);
  const dy = Math.abs(ay - by);
  return dx + dy + (1.414 - 2) * Math.min(dx, dy);
}

/**
 * Deterministic A* pathfinder on the 24x16 HQ grid with corner-cutting prevention.
 */
export function findHqPath(start: GridPoint, goal: GridPoint): GridPoint[] {
  const sx = Math.max(0, Math.min(HQ_COLS - 1, Math.round(start.x)));
  const sy = Math.max(0, Math.min(HQ_ROWS - 1, Math.round(start.y)));
  let gx = Math.max(0, Math.min(HQ_COLS - 1, Math.round(goal.x)));
  let gy = Math.max(0, Math.min(HQ_ROWS - 1, Math.round(goal.y)));

  // If goal is blocked, snap to nearest walkable neighbor
  if (!isTileWalkable(gx, gy)) {
    let found = false;
    for (let r = 1; r <= 3 && !found; r++) {
      for (let dy = -r; dy <= r && !found; dy++) {
        for (let dx = -r; dx <= r && !found; dx++) {
          if (isTileWalkable(gx + dx, gy + dy)) {
            gx += dx;
            gy += dy;
            found = true;
          }
        }
      }
    }
    if (!found) return [];
  }

  if (sx === gx && sy === gy) return [];

  const total = HQ_COLS * HQ_ROWS;
  const gScore = new Float32Array(total).fill(Infinity);
  const fScore = new Float32Array(total).fill(Infinity);
  const cameFrom = new Int32Array(total).fill(-1);
  const closed = new Uint8Array(total);
  const inOpen = new Uint8Array(total);

  const startKey = keyOf(sx, sy);
  const goalKey = keyOf(gx, gy);
  gScore[startKey] = 0;
  fScore[startKey] = heuristic(sx, sy, gx, gy);

  const openList: number[] = [startKey];
  inOpen[startKey] = 1;

  while (openList.length > 0) {
    let bestIdx = 0;
    let bestF = fScore[openList[0]];
    for (let i = 1; i < openList.length; i++) {
      const f = fScore[openList[i]];
      if (f < bestF) {
        bestF = f;
        bestIdx = i;
      }
    }

    const current = openList.splice(bestIdx, 1)[0];
    inOpen[current] = 0;

    if (current === goalKey) {
      const path: GridPoint[] = [];
      let cursor = current;
      while (cursor !== -1 && cursor !== startKey) {
        path.push({ x: cursor % HQ_COLS, y: Math.floor(cursor / HQ_COLS) });
        cursor = cameFrom[cursor];
      }
      path.reverse();
      return path;
    }

    closed[current] = 1;
    const cx = current % HQ_COLS;
    const cy = Math.floor(current / HQ_COLS);

    for (const dir of DIRS) {
      const nx = cx + dir.dx;
      const ny = cy + dir.dy;
      if (!isTileWalkable(nx, ny)) continue;

      // Prevent diagonal corner clipping
      if (dir.dx !== 0 && dir.dy !== 0) {
        if (!isTileWalkable(cx + dir.dx, cy) || !isTileWalkable(cx, cy + dir.dy)) {
          continue;
        }
      }

      const nKey = keyOf(nx, ny);
      if (closed[nKey]) continue;

      const tentativeG = gScore[current] + dir.cost;
      if (tentativeG < gScore[nKey]) {
        cameFrom[nKey] = current;
        gScore[nKey] = tentativeG;
        fScore[nKey] = tentativeG + heuristic(nx, ny, gx, gy);
        if (!inOpen[nKey]) {
          openList.push(nKey);
          inOpen[nKey] = 1;
        }
      }
    }
  }

  return [];
}
