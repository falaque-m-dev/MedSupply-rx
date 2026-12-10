import type { InventoryBatch } from '../../../shared/types.ts';
import { SEED_BATCHES_PART_1 } from './batchesPart1.ts';
import { SEED_BATCHES_PART_2 } from './batchesPart2.ts';
import { SEED_BATCHES_PART_3 } from './batchesPart3.ts';

export const SEED_BATCHES: InventoryBatch[] = [...SEED_BATCHES_PART_1, ...SEED_BATCHES_PART_2, ...SEED_BATCHES_PART_3];
