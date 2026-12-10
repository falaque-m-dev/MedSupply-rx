import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AppHeader } from '../components/layout/AppHeader';
import { AppSidebar } from '../components/layout/AppSidebar';
import { KpiStrip } from '../components/layout/KpiStrip';
import { SupplyStateStore } from '../../server/engine/stateStore';

describe('AppHeader, AppSidebar and KpiStrip', () => {
  const snapshot = new SupplyStateStore().getSnapshot();

  it('displays active zone and triggers header actions cleanly', async () => {
    const user = userEvent.setup();
    const onOpenTour = vi.fn();
    const onToggleTheme = vi.fn();
    const onOpenCopilot = vi.fn();

    render(
      <AppHeader
        selectedZone="Charminar & Old City"
        selectedFacilityId={null}
        snapshot={snapshot}
        theme="light"
        onOpenTour={onOpenTour}
        onToggleTheme={onToggleTheme}
        onOpenCopilot={onOpenCopilot}
        areaId="charminar"
        onChangeArea={() => {}}
      />
    );

    expect(screen.getByText(/Charminar & Old City/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Guide' }));
    await user.click(screen.getByRole('button', { name: 'Switch to dark mode' }));
    await user.click(screen.getByRole('button', { name: 'Ask Assistant' }));

    expect(onOpenTour).toHaveBeenCalledTimes(1);
    expect(onToggleTheme).toHaveBeenCalledTimes(1);
    expect(onOpenCopilot).toHaveBeenCalledTimes(1);
  });

  const searchProps = {
    totalFacilities: 2,
    sidebarFacilities: [
      {
        fac: snapshot.facilities[0],
        distanceKm: 1.2,
        driveMinutes: 6,
        matchedMeds: [{ medicineName: 'Dolo 650', currentStock: 40 }] as never,
      },
    ],
    facilitySearch: 'dolo',
    onChangeSearch: vi.fn(),
    selectedFacilityId: null,
    onSelectFacility: vi.fn(),
    selectedZone: null,
    onSelectZone: vi.fn(),
  };

  it('sidebar search lists hospitals with the matched medicine stock', async () => {
    const user = userEvent.setup();
    render(<AppSidebar activeTab="inventory" onSelectTab={vi.fn()} areaId="charminar" onChangeArea={() => {}} {...searchProps} />);
    expect(screen.getByLabelText('Search hospitals, areas, or medicines')).toHaveValue('dolo');
    expect(screen.getByText(/Dolo 650: 40u/)).toBeInTheDocument();
    await user.click(screen.getByText(snapshot.facilities[0].name));
    expect(searchProps.onSelectFacility).toHaveBeenCalledWith(snapshot.facilities[0].id);
  });

  it('sidebar switches tabs and marks the current one', async () => {
    const user = userEvent.setup();
    const onSelectTab = vi.fn();
    render(<AppSidebar activeTab="inventory" onSelectTab={onSelectTab} areaId="charminar" onChangeArea={() => {}} {...searchProps} />);
    expect(screen.getByRole('button', { name: 'Stock' })).toHaveAttribute('aria-current', 'page');
    await user.click(screen.getByRole('button', { name: 'AI Recommendations' }));
    expect(onSelectTab).toHaveBeenCalledWith('redistribution');
  });

  it('routes KPI clicks to matching workspace tabs', async () => {
    const user = userEvent.setup();
    const onSelectTab = vi.fn();

    render(
      <KpiStrip
        snapshot={snapshot}
        selectedZone="Charminar & Old City"
        totalTracked={16}
        atRiskCount={4}
        expiringSoonCount={3}
        scopedExpiryRiskValue={12500}
        pendingTransfersCount={5}
        onSelectTab={onSelectTab}
      />
    );

    await user.click(screen.getByRole('button', { name: /Total Medicines Tracked/i }));
    await user.click(screen.getByRole('button', { name: /At Risk of Stockout/i }));
    await user.click(screen.getByRole('button', { name: /Suggested Transfers/i }));

    expect(onSelectTab).toHaveBeenNthCalledWith(1, 'inventory');
    expect(onSelectTab).toHaveBeenNthCalledWith(2, 'predictions');
    expect(onSelectTab).toHaveBeenNthCalledWith(3, 'redistribution');
  });
});
