import { Facility, RouteEdge } from '../../shared/types.ts';

/**
 * Generic Binary Min-Heap used for:
 * 1) FEFO (First-Expired, First-Out) batch prioritization
 * 2) Urgency-first stockout scheduling
 */
export class MinHeap<T> {
  private items: T[] = [];
  private readonly compare: (a: T, b: T) => number;

  constructor(compare: (a: T, b: T) => number) {
    this.compare = compare;
  }

  get size(): number {
    return this.items.length;
  }

  peek(): T | undefined {
    return this.items[0];
  }

  push(item: T): void {
    this.items.push(item);
    this.bubbleUp(this.items.length - 1);
  }

  pop(): T | undefined {
    if (this.items.length === 0) return undefined;
    const top = this.items[0];
    const last = this.items.pop()!;
    if (this.items.length > 0) {
      this.items[0] = last;
      this.sinkDown(0);
    }
    return top;
  }

  toSortedArray(): T[] {
    const clone = new MinHeap<T>(this.compare);
    clone.items = [...this.items];
    const result: T[] = [];
    while (clone.size > 0) {
      result.push(clone.pop()!);
    }
    return result;
  }

  private bubbleUp(idx: number): void {
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (this.compare(this.items[idx], this.items[parent]) < 0) {
        [this.items[idx], this.items[parent]] = [this.items[parent], this.items[idx]];
        idx = parent;
      } else {
        break;
      }
    }
  }

  private sinkDown(idx: number): void {
    const n = this.items.length;
    while (true) {
      const left = (idx << 1) + 1;
      const right = left + 1;
      let smallest = idx;

      if (left < n && this.compare(this.items[left], this.items[smallest]) < 0) {
        smallest = left;
      }
      if (right < n && this.compare(this.items[right], this.items[smallest]) < 0) {
        smallest = right;
      }
      if (smallest === idx) break;

      [this.items[idx], this.items[smallest]] = [this.items[smallest], this.items[idx]];
      idx = smallest;
    }
  }
}

export interface PathResult {
  reachable: boolean;
  pathFacilityIds: string[];
  pathFacilityNames: string[];
  edges: RouteEdge[];
  totalTransitHours: number;
  totalCostPerUnit: number;
  coldChainCompliant: boolean;
  rejectionReason?: string;
}

/**
 * Weighted Directed Graph for hospital & hub logistics network.
 * Uses Dijkstra shortest-path routing with hard constraint filtering
 * (cold-chain capability, active truck status, multi-hop support).
 */
export class SupplyGraph {
  private facilities = new Map<string, Facility>();
  private adjacency = new Map<string, RouteEdge[]>();

  constructor(facilities: Facility[], edges: RouteEdge[]) {
    for (const f of facilities) {
      this.facilities.set(f.id, f);
      this.adjacency.set(f.id, []);
    }
    for (const e of edges) {
      const list = this.adjacency.get(e.fromId);
      if (list) list.push(e);
    }
  }

  findOptimalRoute(
    fromId: string,
    toId: string,
    requiresColdChain: boolean,
    disableColdChainRoutes = false
  ): PathResult {
    if (fromId === toId) {
      const f = this.facilities.get(fromId);
      return {
        reachable: true,
        pathFacilityIds: [fromId],
        pathFacilityNames: [f?.name ?? fromId],
        edges: [],
        totalTransitHours: 0,
        totalCostPerUnit: 0,
        coldChainCompliant: true,
      };
    }

    const targetFacility = this.facilities.get(toId);
    if (requiresColdChain && targetFacility && !targetFacility.coldChainStorage) {
      return {
        reachable: false,
        pathFacilityIds: [],
        pathFacilityNames: [],
        edges: [],
        totalTransitHours: Infinity,
        totalCostPerUnit: Infinity,
        coldChainCompliant: false,
        rejectionReason: `${targetFacility.name} lacks refrigerated cold-chain storage`,
      };
    }

    const dist = new Map<string, number>();
    const prevEdge = new Map<string, RouteEdge>();
    const visited = new Set<string>();
    const pq = new MinHeap<{ nodeId: string; score: number }>((a, b) => a.score - b.score);

    for (const id of this.facilities.keys()) {
      dist.set(id, Infinity);
    }
    dist.set(fromId, 0);
    pq.push({ nodeId: fromId, score: 0 });

    let blockedByColdChain = false;

    while (pq.size > 0) {
      const curr = pq.pop()!;
      if (visited.has(curr.nodeId)) continue;
      visited.add(curr.nodeId);

      if (curr.nodeId === toId) break;

      const edges = this.adjacency.get(curr.nodeId) ?? [];
      for (const edge of edges) {
        if (!edge.active) continue;
        const edgeColdAvailable = edge.coldChainCapable && !disableColdChainRoutes;
        if (requiresColdChain && !edgeColdAvailable) {
          blockedByColdChain = true;
          continue;
        }

        // Composite weight balances transit speed (hours) and freight cost
        const edgeWeight = edge.transitHours + edge.costPerUnit * 0.25;
        const alt = curr.score + edgeWeight;
        if (alt < (dist.get(edge.toId) ?? Infinity)) {
          dist.set(edge.toId, alt);
          prevEdge.set(edge.toId, edge);
          pq.push({ nodeId: edge.toId, score: alt });
        }
      }
    }

    if (!prevEdge.has(toId)) {
      return {
        reachable: false,
        pathFacilityIds: [],
        pathFacilityNames: [],
        edges: [],
        totalTransitHours: Infinity,
        totalCostPerUnit: Infinity,
        coldChainCompliant: !blockedByColdChain,
        rejectionReason: blockedByColdChain
          ? 'All routes lack refrigerated cold-chain transit or cold-chain fleet is offline'
          : `No active transport corridor from ${fromId} to ${toId}`,
      };
    }

    const edges: RouteEdge[] = [];
    const pathIds: string[] = [toId];
    let step = toId;
    while (step !== fromId) {
      const edge = prevEdge.get(step)!;
      edges.unshift(edge);
      pathIds.unshift(edge.fromId);
      step = edge.fromId;
    }

    const totalTransitHours = edges.reduce((sum, e) => sum + e.transitHours, 0);
    const totalCostPerUnit = edges.reduce((sum, e) => sum + e.costPerUnit, 0);

    return {
      reachable: true,
      pathFacilityIds: pathIds,
      pathFacilityNames: pathIds.map((id) => this.facilities.get(id)?.name ?? id),
      edges,
      totalTransitHours,
      totalCostPerUnit,
      coldChainCompliant: true,
    };
  }
}
