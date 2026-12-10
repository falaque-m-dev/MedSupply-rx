import type { Facility, RouteEdge } from '../../../shared/types.ts';
import type { CitySpec } from './cityPack.ts';

const EARTH_KM = 6371;

function haversineKm(a: Facility, b: Facility): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(h));
}

function suffix(f: Facility): string {
  return f.id.replace('fac-', '');
}

function pairKey(a: Facility, b: Facility): string {
  return a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`;
}

function linkNearest(nodes: Facility[], k: number, pairs: Map<string, [Facility, Facility]>): void {
  for (const node of nodes) {
    const nearest = nodes
      .filter((o) => o.id !== node.id)
      .sort((x, y) => haversineKm(node, x) - haversineKm(node, y) || x.id.localeCompare(y.id))
      .slice(0, k);
    for (const other of nearest) pairs.set(pairKey(node, other), [node, other]);
  }
}

function linkComponents(nodes: Facility[], pairs: Map<string, [Facility, Facility]>): void {
  const parent = new Map(nodes.map((n) => [n.id, n.id]));
  const find = (id: string): string => {
    let cur = id;
    while (parent.get(cur) !== cur) cur = parent.get(cur)!;
    return cur;
  };
  for (const [a, b] of pairs.values()) {
    if (parent.has(a.id) && parent.has(b.id)) parent.set(find(a.id), find(b.id));
  }
  const candidates: Array<[Facility, Facility]> = [];
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) candidates.push([nodes[i], nodes[j]]);
  }
  candidates.sort((p, q) => haversineKm(p[0], p[1]) - haversineKm(q[0], q[1]));
  for (const [a, b] of candidates) {
    if (find(a.id) === find(b.id)) continue;
    pairs.set(pairKey(a, b), [a, b]);
    parent.set(find(a.id), find(b.id));
  }
}

function edge(from: Facility, to: Facility, spec: CitySpec, index: number): RouteEdge {
  const km = Number((haversineKm(from, to) * 1.3).toFixed(1));
  const cold = from.coldChainStorage && to.coldChainStorage;
  const pool = cold && index % 3 !== 2 ? spec.carriers.cold : spec.carriers.ambient;
  const label = pool[index % pool.length];
  return {
    id: `rt-${suffix(from)}-${suffix(to)}`,
    fromId: from.id,
    toId: to.id,
    transitHours: Math.max(0.5, Number((km / 28 + 0.4).toFixed(1))),
    distanceKm: km,
    coldChainCapable: cold,
    active: true,
    costPerUnit: Math.round(5 + km * 0.6 + (cold ? 4 : 0)),
    carrierLabel: label,
  };
}

export function buildRoutes(facilities: Facility[], spec: CitySpec): RouteEdge[] {
  const pairs = new Map<string, [Facility, Facility]>();
  linkNearest(facilities, 3, pairs);
  linkComponents(facilities, pairs);
  const coldNodes = facilities.filter((f) => f.coldChainStorage);
  linkNearest(coldNodes, 2, pairs);
  linkComponents(coldNodes, pairs);
  const routes: RouteEdge[] = [];
  let index = 0;
  for (const [a, b] of [...pairs.values()].sort((p, q) => pairKey(...p).localeCompare(pairKey(...q)))) {
    routes.push(edge(a, b, spec, index), edge(b, a, spec, index + 1));
    index += 2;
  }
  return routes;
}
