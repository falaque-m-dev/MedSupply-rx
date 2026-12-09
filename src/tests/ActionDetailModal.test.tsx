import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ActionDetailModal } from '../components/ActionDetailModal';
import { DecisionProposal } from '../../shared/types';

const SAMPLE_PROPOSAL: DecisionProposal = {
  id: 'PROP-HYD-F-MED-ORS-2026-12-07',
  createdAt: '2026-12-07T08:00:00Z',
  targetFacilityId: 'fac-f',
  targetFacilityName: 'Osmania General Hospital',
  sku: 'MED-ORS',
  medicineName: 'Electral ORS Sachet',
  triggerType: 'stockout_risk',
  urgencyScore: 88,
  status: 'pending',
  recommendedOptionKind: 'inter_facility_transfer',
  forecast: {
    facilityId: 'fac-f',
    facilityName: 'Osmania General Hospital',
    sku: 'MED-ORS',
    medicineName: 'Electral ORS Sachet',
    category: 'iv_fluid',
    coldChainRequired: false,
    currentStock: 40,
    baselineAvgDaily: 12,
    effectiveDailyDemand: 18,
    holtLinearLevel: 15,
    holtLinearTrend: 3,
    trendVelocityPct: 20,
    forecastHorizon7d: 126,
    confidenceInterval95: [110, 142],
    daysUntilStockout: 2.2,
    confidenceScore: 0.96,
    riskLevel: 'critical',
    contextSignalsApplied: [],
    imputationNotes: [],
    nearExpiryUnits15to45d: 0,
    expiryRiskValue: 0,
  },
  options: [
    {
      kind: 'inter_facility_transfer',
      title: 'Direct FEFO Inter-Facility Transfer',
      score: 91,
      estimatedCost: 420,
      fulfillmentHours: 3,
      wasteSavedValue: 1800,
      feasible: true,
      rejectionReasons: [],
      legs: [
        {
          fromFacilityId: 'fac-a',
          fromFacilityName: 'Apollo Hospitals Jubilee Hills',
          toFacilityId: 'fac-f',
          toFacilityName: 'Osmania General Hospital',
          routePathNames: ['Apollo Hospitals Jubilee Hills', 'Osmania General Hospital'],
          batchId: 'bat-1',
          batchNumber: 'ORS-2026-A',
          quantity: 180,
          daysToExpiry: 26,
          transitHours: 3,
          hopCount: 1,
          coldChainCapable: true,
          donorRemainingDaysAfter: 12.5,
          freightCost: 420,
        },
      ],
    },
    {
      kind: 'emergency_procurement',
      title: 'Emergency Vendor PO (FDC Pharma)',
      score: 64,
      estimatedCost: 3900,
      fulfillmentHours: 24,
      wasteSavedValue: 0,
      feasible: true,
      rejectionReasons: [],
      procurementDetail: {
        vendorName: 'FDC Pharma',
        leadTimeDays: 1,
        leadTimeBufferDays: 0,
        recommendedOrderQty: 260,
        unitCost: 15,
        vendorQuotes: [
          {
            vendorName: 'FDC Pharma',
            tier: 'contract',
            leadTimeDays: 1,
            leadTimeBufferDays: 0,
            unitCost: 15,
            totalCost: 3900,
            reliabilityPct: 96,
          },
          {
            vendorName: 'Telangana Rapid Pharma Express',
            tier: 'expedited',
            leadTimeDays: 1,
            leadTimeBufferDays: 0,
            unitCost: 17,
            totalCost: 4420,
            reliabilityPct: 99,
          },
        ],
      },
    },
  ],
  complianceChecks: [
    {
      rule: 'COLD_CHAIN_COMPATIBILITY',
      passed: true,
      detail: 'Ambient storage compatible (15–25°C)',
    },
    {
      rule: 'DONOR_SAFETY_FLOOR',
      passed: true,
      detail: 'All donor facilities retain >= 7 days critical safety stock',
    },
  ],
  agentTrace: [
    {
      agent: 'Forecaster Agent',
      summary: 'Detected +20% demand surge',
      findings: ['2.2 days left'],
      confidence: 0.96,
    },
  ],
};

describe('ActionDetailModal', () => {
  it('supports AI explanation request, closing with Escape, and option approval', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onApprove = vi.fn().mockResolvedValue({ packetId: 'PKT-TRF-1' });
    const onReject = vi.fn().mockResolvedValue(undefined);
    const onRequestAIExplanation = vi
      .fn()
      .mockResolvedValue('FEFO transfer saves ₹1,800 while keeping donor reserve above 12 days.');
    const onOpenPacket = vi.fn();

    render(
      <ActionDetailModal
        proposal={SAMPLE_PROPOSAL}
        onClose={onClose}
        onApprove={onApprove}
        onReject={onReject}
        onRequestAIExplanation={onRequestAIExplanation}
        onOpenPacket={onOpenPacket}
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/Osmania General Hospital/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Explain/i }));
    expect(onRequestAIExplanation).toHaveBeenCalledWith(SAMPLE_PROPOSAL.id);
    expect(await screen.findByText(/FEFO transfer saves ₹1,800/i)).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();

    const approveBtn = screen.getByRole('button', { name: /Approve/i });
    await user.click(approveBtn);
    expect(onApprove).toHaveBeenCalledWith(
      SAMPLE_PROPOSAL.id,
      'inter_facility_transfer',
      undefined
    );
  });
});
