import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { CrisisSimulatorBar } from '../components/CrisisSimulatorBar';
import { ClinicalContextSignal, ShockScenario } from '../../shared/types';

const SCENARIOS: ShockScenario[] = [
  {
    id: 'dengue_cluster',
    name: 'Dengue Surge',
    description: 'Doubles demand across antipyretics and IV fluids',
    active: false,
  },
  {
    id: 'cold_chain_offline',
    name: 'Cold-Chain Offline',
    description: 'Disables cryo corridors',
    active: true,
  },
];

const SIGNALS: ClinicalContextSignal[] = [
  {
    id: 'sig-1',
    title: 'Monsoon Ward Surge',
    rawText: 'Seasonal dengue wave',
    category: 'iv_fluid',
    facilityId: 'all',
    demandMultiplier: 1.5,
    leadTimeBufferDays: 1,
    active: true,
    source: 'system',
    rationale: 'Monsoon surge advisory',
  },
];

describe('CrisisSimulatorBar', () => {
  it('renders active simulation banner, validates short notes, and submits advisories', async () => {
    const user = userEvent.setup();
    const onToggleScenario = vi.fn();
    const onInjectClinicalNote = vi.fn().mockResolvedValue(undefined);
    const onToggleSignal = vi.fn();
    const onAdvanceDay = vi.fn().mockResolvedValue(undefined);

    render(
      <CrisisSimulatorBar
        scenarios={SCENARIOS}
        clinicalSignals={SIGNALS}
        currentSimDate="2026-12-07"
        onAdvanceDay={onAdvanceDay}
        onToggleScenario={onToggleScenario}
        onInjectClinicalNote={onInjectClinicalNote}
        onToggleSignal={onToggleSignal}
        injectingSignal={false}
      />
    );

    expect(screen.getByText('2026-12-07')).toBeInTheDocument();
    expect(screen.getByText(/Live Simulation Active:/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Dengue Surge' }));
    expect(onToggleScenario).toHaveBeenCalledWith('dengue_cluster');

    await user.click(screen.getByRole('button', { name: '+1 Day' }));
    expect(onAdvanceDay).toHaveBeenCalledTimes(1);

    const input = screen.getByLabelText('Add a clinical or operational advisory note');
    await user.type(input, 'hi');
    await user.click(screen.getByRole('button', { name: /Apply AI Signal/i }));
    expect(
      screen.getByText(/Describe an outbreak, ICU surge, or vendor delay/i)
    ).toBeInTheDocument();
    expect(onInjectClinicalNote).not.toHaveBeenCalled();

    await user.clear(input);
    await user.type(input, 'Acute monsoon ORS surge at Osmania Hospital');
    await user.click(screen.getByRole('button', { name: /Apply AI Signal/i }));
    expect(onInjectClinicalNote).toHaveBeenCalledWith(
      'Acute monsoon ORS surge at Osmania Hospital'
    );
  });
});
