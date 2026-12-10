import type { RouteEdge } from '../../../shared/types.ts';
import { SEED_ROUTES_PART_1 } from './routesPart1.ts';
import { SEED_ROUTES_PART_2 } from './routesPart2.ts';

export const SEED_ROUTES: RouteEdge[] = [...SEED_ROUTES_PART_1, ...SEED_ROUTES_PART_2];
