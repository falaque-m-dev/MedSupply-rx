import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DecisionProposal,
  ExecutionPacket,
  Zone,
  NetworkSnapshot,
  CityInfo,
} from '../../shared/types';
import { apiJson, apiSnapshot, getErrorMessage, jsonRequest } from '../utils/api';
import { ComputedRoute } from '../utils/geo';

export type NavTab =
  | 'dashboard'
  | 'inventory'
  | 'predictions'
  | 'redistribution'
  | 'procurement'
  | 'reports'
  | 'network';

export interface DemoState {
  active: boolean;
  step: number;
  total: number;
  label: string;
  completedPacket: ExecutionPacket | null;
}

interface UseLiveDemoParams {
  city: CityInfo;
  setSnapshot: (snap: NetworkSnapshot) => void;
  setError: (err: string | null) => void;
  setTourOpen: (open: boolean) => void;
  setSelectedProposal: (prop: DecisionProposal | null) => void;
  setActivePacket: (pkt: ExecutionPacket | null) => void;
  setActiveTab: (tab: NavTab) => void;
  setSelectedZone: (zone: Zone | null) => void;
  setCurrentAreaId: (id: string) => void;
  setSelectedFacilityId: (id: string | null) => void;
  setFacilitySearch: (q: string) => void;
  setActiveRoute: (route: ComputedRoute | null) => void;
  plotTransferRouteFromSnapshot: (
    snap: NetworkSnapshot,
    proposal: DecisionProposal
  ) => void;
}

export function useLiveDemo({
  city,
  setSnapshot,
  setError,
  setTourOpen,
  setSelectedProposal,
  setActivePacket,
  setActiveTab,
  setSelectedZone,
  setCurrentAreaId,
  setSelectedFacilityId,
  setFacilitySearch,
  setActiveRoute,
  plotTransferRouteFromSnapshot,
}: UseLiveDemoParams) {
  const [demoState, setDemoState] = useState<DemoState>({
    active: false,
    step: 0,
    total: 6,
    label: '',
    completedPacket: null,
  });
  const demoSeqRef = useRef(0);

  const stopLiveDemo = useCallback(() => {
    demoSeqRef.current++;
    setDemoState({
      active: false,
      step: 0,
      total: 6,
      label: '',
      completedPacket: null,
    });
  }, []);

  useEffect(() => {
    demoSeqRef.current++;
    setDemoState({ active: false, step: 0, total: 6, label: '', completedPacket: null });
    setSelectedProposal(null);
    setActivePacket(null);
  }, [city.id, setSelectedProposal, setActivePacket]);

  const runAutomaticLiveDemo = useCallback(async () => {
    const seq = ++demoSeqRef.current;
    const home = city.areas.find((a) => a.id === city.defaultAreaId) ?? city.areas[0];
    if (!home) return;
    const pause = (ms: number) =>
      new Promise<boolean>((resolve) => {
        window.setTimeout(() => resolve(demoSeqRef.current === seq), ms);
      });

    setTourOpen(false);
    setSelectedProposal(null);
    setActivePacket(null);
    setError(null);

    try {
      setDemoState({
        active: true,
        step: 1,
        total: 6,
        label: `Restoring baseline ${city.name} network & ${home.label} focus…`,
        completedPacket: null,
      });
      setActiveTab('dashboard');
      setSelectedZone(home.zone);
      setCurrentAreaId(home.id);
      setSelectedFacilityId(null);
      setFacilitySearch('');
      setActiveRoute(null);
      let latestSnap = await apiSnapshot('/api/network/reset', { method: 'POST' });
      if (demoSeqRef.current !== seq) return;
      setSnapshot(latestSnap);
      if (!(await pause(1100))) return;

      setDemoState({
        active: true,
        step: 2,
        total: 6,
        label: `Simulating Dengue / Viral Fever Surge across ${city.name}…`,
        completedPacket: null,
      });
      latestSnap = await apiSnapshot('/api/scenarios/dengue_cluster/toggle', {
        method: 'POST',
      });
      if (demoSeqRef.current !== seq) return;
      setSnapshot(latestSnap);
      if (!(await pause(1200))) return;

      setDemoState({
        active: true,
        step: 3,
        total: 6,
        label: 'Applying clinical ward advisory to shortage forecasts…',
        completedPacket: null,
      });
      const sigJson = await apiJson<{ snapshot: NetworkSnapshot }>(
        '/api/signals/parse',
        jsonRequest('POST', {
          rawText:
            `Dengue fever cluster escalating in ${home.zone} wards; prioritize Paracetamol and ORS replenishment for 48 hours.`,
        })
      );
      if (demoSeqRef.current !== seq) return;
      latestSnap = sigJson.snapshot;
      setSnapshot(latestSnap);
      if (!(await pause(1300))) return;

      const transferCandidate =
        latestSnap.proposals.find(
          (p) =>
            p.status === 'pending' &&
            p.options.some(
              (o) => o.kind === 'inter_facility_transfer' && o.feasible && o.legs?.length
            )
        ) ?? latestSnap.proposals.find((p) => p.status === 'pending');

      setDemoState({
        active: true,
        step: 4,
        total: 6,
        label: transferCandidate
          ? `Plotting cold-chain route for ${transferCandidate.medicineName}…`
          : 'Scanning hospital routes & safety guardrails…',
        completedPacket: null,
      });

      if (transferCandidate) {
        plotTransferRouteFromSnapshot(latestSnap, transferCandidate);
      }
      if (!(await pause(1600))) return;

      let issuedPacket: ExecutionPacket | null = null;
      const approveTarget =
        transferCandidate ?? latestSnap.proposals.find((p) => p.status === 'pending');
      if (approveTarget && approveTarget.recommendedOptionKind) {
        setDemoState({
          active: true,
          step: 5,
          total: 6,
          label: `Approving dispatch manifest for ${approveTarget.targetFacilityName}…`,
          completedPacket: null,
        });
        const appJson = await apiJson<{
          snapshot: NetworkSnapshot;
          packet: ExecutionPacket;
        }>(
          `/api/proposals/${approveTarget.id}/approve`,
          jsonRequest('POST', { optionKind: approveTarget.recommendedOptionKind })
        );
        if (demoSeqRef.current !== seq) return;
        latestSnap = appJson.snapshot;
        issuedPacket = appJson.packet;
        setSnapshot(latestSnap);
      }
      if (!(await pause(1300))) return;

      setDemoState({
        active: true,
        step: 6,
        total: 6,
        label: 'Advancing simulation clock +1 Day to verify impact…',
        completedPacket: issuedPacket,
      });
      latestSnap = await apiSnapshot(
        '/api/network/advance-day',
        jsonRequest('POST', { days: 1 })
      );
      if (demoSeqRef.current !== seq) return;
      setSnapshot(latestSnap);

      if (demoSeqRef.current === seq) {
        setDemoState({
          active: false,
          step: 6,
          total: 6,
          label: 'Live end-to-end simulation complete',
          completedPacket: issuedPacket,
        });
      }
    } catch (err) {
      if (demoSeqRef.current === seq) {
        setError(getErrorMessage(err, 'Live demo interrupted'));
        setDemoState({
          active: false,
          step: 0,
          total: 6,
          label: '',
          completedPacket: null,
        });
      }
    }
  }, [
    city,
    plotTransferRouteFromSnapshot,
    setActivePacket,
    setActiveRoute,
    setActiveTab,
    setCurrentAreaId,
    setError,
    setFacilitySearch,
    setSelectedFacilityId,
    setSelectedProposal,
    setSelectedZone,
    setSnapshot,
    setTourOpen,
  ]);

  return { demoState, runAutomaticLiveDemo, stopLiveDemo };
}
