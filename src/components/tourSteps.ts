export type PlacementSide = 'right' | 'left' | 'bottom' | 'top';

export interface CoachStep {
  targetId: string;
  title: string;
  description: string;
  preferredSide: PlacementSide;
  padding?: number;
  borderRadius?: number;
}

export const COACH_STEPS: CoachStep[] = [
  {
    targetId: 'tour-tabs',
    title: 'Five Simple Tabs',
    description:
      'Today, Stock, AI Recommendations, Reports and Network. Pick your area and run the simulator under Network.',
    preferredSide: 'bottom',
    padding: 6,
    borderRadius: 16,
  },
  {
    targetId: 'tour-kpis',
    title: 'Live Stock Health',
    description:
      'Check total medicines tracked, 7-day stockout risks, expiring value in ₹, and active transfers.',
    preferredSide: 'bottom',
    padding: 8,
    borderRadius: 24,
  },
  {
    targetId: 'tour-forecast-chart',
    title: 'Shortage Timeline',
    description:
      'Spot which essential medicines will run out first over the next 14 days.',
    preferredSide: 'right',
    padding: 6,
    borderRadius: 24,
  },
  {
    targetId: 'tour-network-map',
    title: 'Local Hospital Map',
    description:
      'See nearby clinics by stock status and get instant turn-by-turn road directions.',
    preferredSide: 'right',
    padding: 6,
    borderRadius: 24,
  },
  {
    targetId: 'tour-recommendations',
    title: 'Smart Action Plans',
    description:
      'Approve safe inter-hospital transfers or substitutions in one click before shelves run dry.',
    preferredSide: 'left',
    padding: 6,
    borderRadius: 24,
  },
  {
    targetId: 'tour-live-demo',
    title: 'Run the Full Simulation',
    description:
      'Tap Run Live Demo to watch an automated dengue surge, map transfer, and stock rescue in action.',
    preferredSide: 'top',
    padding: 6,
    borderRadius: 9999,
  },
];
