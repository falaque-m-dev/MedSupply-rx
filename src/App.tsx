import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Compass,
  Home,
  MapPin,
  Moon,
  Navigation,
  Package,
  Pill,
  Play,
  RotateCcw,
  Search,
  ShoppingCart,
  Sparkles,
  Square,
  Sun,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  DecisionProposal,
  ExecutionPacket,
  HyderabadZone,
  NetworkSnapshot,
  OptimizationOption,
  ShockScenario,
} from '../shared/types';
import { ActionDetailModal } from './components/ActionDetailModal';
import { AgentDecisionQueue } from './components/AgentDecisionQueue';
import { CrisisSimulatorBar } from './components/CrisisSimulatorBar';
import { ExecutionPacketModal } from './components/ExecutionPacketModal';
import { ExecutionPacketsView } from './components/ExecutionPacketsView';
import { ForecastChartCard } from './components/ForecastChartCard';
import { GlassSelect } from './components/GlassSelect';
import { GuidedTourModal } from './components/GuidedTourModal';
import { InventoryLedger } from './components/InventoryLedger';
import { RecommendationsCard } from './components/RecommendationsCard';
import { SupplyCopilotDrawer } from './components/SupplyCopilotDrawer';
import {
  ComputedHyderabadRoute,
  SIMULATED_AREAS,
  computeHyderabadRoute,
  computeRoadDistanceAndDrive,
  facilityMatchesSearch,
  fetchOsrmHyderabadRoute,
  getMatchingMedicinesForFacility,
} from './utils/geo';
import { apiFetch, apiJson, jsonRequest } from './utils/api';

// Leaflet + map rendering is heavy; load it as a separate async chunk.
const FacilityOverviewCard = lazy(() =>
  import('./components/FacilityOverviewCard').then((module) => ({
    default: module.FacilityOverviewCard,
  }))
);

type NavTab =
  | 'dashboard'
  | 'inventory'
  | 'predictions'
  | 'redistribution'
  | 'procurement'
  | 'reports';

export default function App() {
  const [snapshot, setSnapshot] = useState<NetworkSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [selectedFacilityId, setSelectedFacilityId] = useState<string | null>(null);
  const [selectedZone, setSelectedZone] = useState<HyderabadZone | null>(
    'Charminar & Old City'
  );
  const [currentAreaId, setCurrentAreaId] = useState<string>('charminar');
  const [facilitySearch, setFacilitySearch] = useState('');
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [activePacket, setActivePacket] = useState<ExecutionPacket | null>(null);
  const [selectedProposal, setSelectedProposal] = useState<DecisionProposal | null>(null);
  const [activeRoute, setActiveRoute] = useState<ComputedHyderabadRoute | null>(null);
  const [injectingSignal, setInjectingSignal] = useState(false);
  const [advancingDay, setAdvancingDay] = useState(false);
  const storedThemeRef = useRef<'light' | 'dark' | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const stored = window.localStorage.getItem('medsupply_theme');
      if (stored === 'light' || stored === 'dark') {
        storedThemeRef.current = stored;
        return stored;
      }
    } catch {
      // Ignore storage errors in restricted environments
    }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
  const [tourOpen, setTourOpen] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('medsupply_tour_completed_v1') !== '1';
    } catch {
      return true;
    }
  });
  const [demoState, setDemoState] = useState<{
    active: boolean;
    step: number;
    total: number;
    label: string;
    completedPacket: ExecutionPacket | null;
  }>({
    active: false,
    step: 0,
    total: 6,
    label: '',
    completedPacket: null,
  });
  const routeSeqRef = React.useRef(0);
  const demoSeqRef = React.useRef(0);

  // Sync Tailwind dark class on <html> and persist the preference
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    if (storedThemeRef.current === null) return;
    try {
      window.localStorage.setItem('medsupply_theme', theme);
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [theme]);

  useEffect(() => {
    const mediaQuery = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mediaQuery) return;
    const handleChange = (event: MediaQueryListEvent) => {
      if (storedThemeRef.current === null) {
        setTheme(event.matches ? 'dark' : 'light');
      }
    };
    mediaQuery.addEventListener?.('change', handleChange);
    return () => mediaQuery.removeEventListener?.('change', handleChange);
  }, []);

  const loadSnapshot = useCallback(async (signal?: AbortSignal) => {
    try {
      const data = await apiJson<NetworkSnapshot>('/api/network/snapshot', { signal });
      setSnapshot(data);
      setError(null);
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadSnapshot(controller.signal);
    return () => controller.abort();
  }, [loadSnapshot]);

  const handleToggleScenario = async (id: ShockScenario['id']) => {
    try {
      setSnapshot(await apiJson<NetworkSnapshot>(`/api/scenarios/${id}/toggle`, { method: 'POST' }));
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleInjectSignal = async (rawText: string) => {
    setInjectingSignal(true);
    try {
      const json = await apiJson<{ snapshot: NetworkSnapshot }>(
        '/api/signals/parse',
        jsonRequest('POST', { rawText })
      );
      setSnapshot(json.snapshot);
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setInjectingSignal(false);
    }
  };

  const handleToggleSignal = async (id: string) => {
    try {
      setSnapshot(await apiJson<NetworkSnapshot>(`/api/signals/toggle/${id}`, { method: 'POST' }));
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleApproveProposal = async (
    proposalId: string,
    optionKind: OptimizationOption['kind'],
    vendorName?: string
  ) => {
    try {
      const json = await apiJson<{ snapshot: NetworkSnapshot; packet: ExecutionPacket }>(
        `/api/proposals/${proposalId}/approve`,
        jsonRequest('POST', { optionKind, vendorName })
      );
      setSnapshot(json.snapshot);
      setError(null);
      return json.packet;
    } catch (err) {
      setError((err as Error).message);
      return undefined;
    }
  };

  const handleRejectProposal = async (proposalId: string) => {
    try {
      setSnapshot(
        await apiJson<NetworkSnapshot>(
          `/api/proposals/${proposalId}/reject`,
          jsonRequest('POST', { reason: 'Dismissed by pharmacist' })
        )
      );
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleRequestAIExplanation = async (proposalId: string): Promise<string> => {
    const json = await apiJson<{ explanation: string }>(
      `/api/proposals/${proposalId}/explain`,
      { method: 'POST' }
    );
    return json.explanation;
  };

  const handleVerifyBatch = async (
    batchId: string,
    batchNumber: string,
    expiryDate: string
  ) => {
    const json = await apiJson<NetworkSnapshot>(
      `/api/batches/${batchId}/verify`,
      jsonRequest('POST', { batchNumber, expiryDate })
    );
    setSnapshot(json);
    setError(null);
  };

  const handleAdjustStock = async (
    facilityId: string,
    sku: string,
    deltaUnits: number,
    reason?: string
  ) => {
    try {
      const json = await apiJson<NetworkSnapshot>(
        '/api/inventory/adjust',
        jsonRequest('POST', { facilityId, sku, deltaUnits, reason })
      );
      setSnapshot(json);
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleQuarantineBatch = async (batchId: string) => {
    try {
      const json = await apiJson<NetworkSnapshot>(
        `/api/batches/${batchId}/quarantine`,
        jsonRequest('POST', {
          reason: 'Quarantined for vendor credit return before clinical expiry',
        })
      );
      setSnapshot(json);
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleAdvanceDay = async () => {
    setAdvancingDay(true);
    try {
      const json = await apiJson<NetworkSnapshot>(
        '/api/network/advance-day',
        jsonRequest('POST', { days: 1 })
      );
      setSnapshot(json);
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setAdvancingDay(false);
    }
  };

  const handleAskCopilot = async (
    question: string,
    history: Array<{ role: 'user' | 'model'; text: string }>
  ): Promise<string> => {
    const json = await apiJson<{ answer: string }>(
      '/api/copilot',
      jsonRequest('POST', { question, history })
    );
    return json.answer;
  };

  const handleCloseTour = () => {
    setTourOpen(false);
    try {
      window.localStorage.setItem('medsupply_tour_completed_v1', '1');
    } catch {
      // Ignore storage errors in restricted environments
    }
  };

  const stopLiveDemo = () => {
    demoSeqRef.current++;
    setDemoState({
      active: false,
      step: 0,
      total: 6,
      label: '',
      completedPacket: null,
    });
  };

  const handleResetNetwork = async () => {
    stopLiveDemo();
    try {
      const next = await apiJson<NetworkSnapshot>('/api/network/reset', { method: 'POST' });
      setSnapshot(next);
      setSelectedFacilityId(null);
      setFacilitySearch('');
      setActiveRoute(null);
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleSelectZone = (zone: HyderabadZone | null) => {
    setSelectedZone(zone);
    if (zone) {
      const curr = SIMULATED_AREAS.find((a) => a.id === currentAreaId);
      if (!curr || curr.zone !== zone) {
        const zoneArea = SIMULATED_AREAS.find((a) => a.zone === zone);
        if (zoneArea) setCurrentAreaId(zoneArea.id);
      }
      if (selectedFacilityId && snapshot) {
        const fac = snapshot.facilities.find((f) => f.id === selectedFacilityId);
        if (fac && fac.zone !== zone) {
          setSelectedFacilityId(null);
        }
      }
      if (activeRoute && activeRoute.destination.zone !== zone) {
        setActiveRoute(null);
      }
    }
  };

  const handleChangeArea = (areaId: string) => {
    setCurrentAreaId(areaId);
    const nextArea = SIMULATED_AREAS.find((a) => a.id === areaId);
    if (!nextArea) return;

    setSelectedZone(nextArea.zone);
    if (selectedFacilityId && snapshot) {
      const fac = snapshot.facilities.find((f) => f.id === selectedFacilityId);
      if (fac && fac.zone !== nextArea.zone) {
        setSelectedFacilityId(null);
      }
    }

    if (activeRoute) {
      if (
        activeRoute.mode === 'directions' &&
        activeRoute.destination.zone === nextArea.zone
      ) {
        const seq = ++routeSeqRef.current;
        const base = computeHyderabadRoute({
          mode: 'directions',
          title: activeRoute.title,
          subtitle: `From ${nextArea.label} · ${activeRoute.destination.zone.split(' & ')[0]}`,
          origin: {
            label: nextArea.label,
            fullAddress: nextArea.fullAddress,
            zone: nextArea.zone,
            lat: nextArea.lat,
            lng: nextArea.lng,
          },
          destination: activeRoute.destination,
        });
        setActiveRoute(base);
        fetchOsrmHyderabadRoute(base).then((refined) => {
          if (routeSeqRef.current === seq && refined.isLiveRoadRoute) {
            setActiveRoute(refined);
          }
        });
      } else {
        routeSeqRef.current++;
        setActiveRoute(null);
      }
    }
  };

  const plotTransferRouteFromSnapshot = (
    snap: NetworkSnapshot,
    proposal: DecisionProposal
  ) => {
    const transferOpt = proposal.options.find(
      (o) => o.kind === 'inter_facility_transfer' && o.feasible && o.legs && o.legs.length > 0
    );
    const leg = transferOpt?.legs?.[0];
    const targetFac = snap.facilities.find((f) => f.id === proposal.targetFacilityId);
    const fromFac = leg
      ? snap.facilities.find((f) => f.id === leg.fromFacilityId)
      : undefined;

    if (!targetFac || !fromFac || !leg) {
      setSelectedProposal(proposal);
      return;
    }

    const intermediateStops = leg.routePathNames
      .slice(1, -1)
      .map((name) => snap.facilities.find((f) => f.name === name))
      .filter((f): f is NonNullable<typeof f> => Boolean(f))
      .map((f) => ({
        label: f.name,
        fullAddress: f.fullAddress,
        zone: f.zone,
        lat: f.lat,
        lng: f.lng,
      }));

    const totalQty = transferOpt?.legs?.reduce((s, l) => s + l.quantity, 0) ?? leg.quantity;

    const seq = ++routeSeqRef.current;
    const computed = computeHyderabadRoute({
      mode: 'transfer',
      title: `Transfer: ${fromFac.name} → ${targetFac.name}`,
      subtitle: `Move ${totalQty}u of ${proposal.medicineName} (Cold-chain courier)`,
      origin: {
        label: fromFac.name,
        fullAddress: fromFac.fullAddress,
        zone: fromFac.zone,
        lat: fromFac.lat,
        lng: fromFac.lng,
      },
      destination: {
        label: targetFac.name,
        fullAddress: targetFac.fullAddress,
        zone: targetFac.zone,
        lat: targetFac.lat,
        lng: targetFac.lng,
      },
      intermediateStops,
      proposalId: proposal.id,
    });

    setSelectedProposal(null);
    setActiveTab('dashboard');
    setSelectedZone(targetFac.zone);
    setSelectedFacilityId(targetFac.id);
    setActiveRoute(computed);
    fetchOsrmHyderabadRoute(computed).then((refined) => {
      if (routeSeqRef.current === seq && refined.isLiveRoadRoute) {
        setActiveRoute(refined);
      }
    });
  };

  const handleShowTransferRoute = (proposal: DecisionProposal) => {
    if (!snapshot) return;
    plotTransferRouteFromSnapshot(snapshot, proposal);
  };

  const handleReviewProposalFromRoute = (proposalId: string) => {
    if (!snapshot) return;
    const found = snapshot.proposals.find((p) => p.id === proposalId);
    if (found) setSelectedProposal(found);
  };

  const runAutomaticLiveDemo = async () => {
    const seq = ++demoSeqRef.current;
    const pause = (ms: number) =>
      new Promise<boolean>((resolve) => {
        window.setTimeout(() => resolve(demoSeqRef.current === seq), ms);
      });

    setTourOpen(false);
    setSelectedProposal(null);
    setActivePacket(null);
    setError(null);

    try {
      // Step 1: Clean network reset + Old City dashboard scope
      setDemoState({
        active: true,
        step: 1,
        total: 6,
        label: 'Restoring baseline Hyderabad network & Old City focus…',
        completedPacket: null,
      });
      setActiveTab('dashboard');
      setSelectedZone('Charminar & Old City');
      setCurrentAreaId('charminar');
      setSelectedFacilityId(null);
      setFacilitySearch('');
      setActiveRoute(null);
      const resetRes = await apiFetch('/api/network/reset', { method: 'POST' });
      if (!resetRes.ok || demoSeqRef.current !== seq) return;
      let latestSnap = (await resetRes.json()) as NetworkSnapshot;
      setSnapshot(latestSnap);
      if (!(await pause(1100))) return;

      // Step 2: Trigger Dengue / Viral Cluster surge
      setDemoState({
        active: true,
        step: 2,
        total: 6,
        label: 'Simulating Dengue / Viral Fever Surge across Hyderabad…',
        completedPacket: null,
      });
      const shockRes = await apiFetch('/api/scenarios/dengue_cluster/toggle', {
        method: 'POST',
      });
      if (!shockRes.ok || demoSeqRef.current !== seq) return;
      latestSnap = (await shockRes.json()) as NetworkSnapshot;
      setSnapshot(latestSnap);
      if (!(await pause(1200))) return;

      // Step 3: Inject clinical advisory signal
      setDemoState({
        active: true,
        step: 3,
        total: 6,
        label: 'Applying clinical ward advisory to shortage forecasts…',
        completedPacket: null,
      });
      const sigRes = await apiFetch(
        '/api/signals/parse',
        jsonRequest('POST', {
          rawText:
            'Dengue fever cluster escalating in Charminar & Old City wards; prioritize Paracetamol and ORS replenishment for 48 hours.',
        })
      );
      if (sigRes.ok && demoSeqRef.current === seq) {
        const sigJson = (await sigRes.json()) as { snapshot: NetworkSnapshot };
        latestSnap = sigJson.snapshot;
        setSnapshot(latestSnap);
      }
      if (!(await pause(1300))) return;

      // Step 4: Plot highest-priority feasible inter-hospital transfer route on map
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

      // Step 5: Approve recommendation & issue Dispatch Manifest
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
        const appRes = await apiFetch(
          `/api/proposals/${approveTarget.id}/approve`,
          jsonRequest('POST', { optionKind: approveTarget.recommendedOptionKind })
        );
        if (appRes.ok && demoSeqRef.current === seq) {
          const appJson = (await appRes.json()) as {
            snapshot: NetworkSnapshot;
            packet: ExecutionPacket;
          };
          latestSnap = appJson.snapshot;
          issuedPacket = appJson.packet;
          setSnapshot(latestSnap);
        }
      }
      if (!(await pause(1300))) return;

      // Step 6: Advance simulation clock +1 Day to verify shelf-life & demand burn
      setDemoState({
        active: true,
        step: 6,
        total: 6,
        label: 'Advancing simulation clock +1 Day to verify impact…',
        completedPacket: issuedPacket,
      });
      const dayRes = await apiFetch(
        '/api/network/advance-day',
        jsonRequest('POST', { days: 1 })
      );
      if (dayRes.ok && demoSeqRef.current === seq) {
        latestSnap = (await dayRes.json()) as NetworkSnapshot;
        setSnapshot(latestSnap);
      }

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
        setError((err as Error).message || 'Live demo interrupted');
        setDemoState({
          active: false,
          step: 0,
          total: 6,
          label: '',
          completedPacket: null,
        });
      }
    }
  };

  const navItems: Array<{ id: NavTab; label: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: 'Dashboard', icon: <Home className="w-4 h-4" /> },
    { id: 'inventory', label: 'Inventory', icon: <Package className="w-4 h-4" /> },
    { id: 'predictions', label: 'Predictions', icon: <TrendingUp className="w-4 h-4" /> },
    { id: 'redistribution', label: 'Redistribution', icon: <ArrowLeftRight className="w-4 h-4" /> },
    { id: 'procurement', label: 'Procurement', icon: <ShoppingCart className="w-4 h-4" /> },
    { id: 'reports', label: 'Reports', icon: <BarChart3 className="w-4 h-4" /> },
  ];

  const currentArea =
    SIMULATED_AREAS.find((a) => a.id === currentAreaId) ?? SIMULATED_AREAS[0];

  const allowedFacilityIds = useMemo(
    () =>
      snapshot && selectedZone
        ? new Set(
            snapshot.facilities
              .filter((f) => f.zone === selectedZone)
              .map((f) => f.id)
          )
        : null,
    [snapshot, selectedZone]
  );

  const sidebarFacilities = snapshot
    ? snapshot.facilities
        .filter((fac) => {
          if (selectedZone && fac.zone !== selectedZone) return false;
          return facilityMatchesSearch(fac, facilitySearch, snapshot.forecasts);
        })
        .map((fac) => {
          const { distanceKm, driveMinutes } = computeRoadDistanceAndDrive(
            currentArea.lat,
            currentArea.lng,
            fac.lat,
            fac.lng
          );
          const matchedMeds = getMatchingMedicinesForFacility(
            fac.id,
            facilitySearch,
            snapshot.forecasts
          );
          return { fac, distanceKm, driveMinutes, matchedMeds };
        })
        .sort((a, b) => a.distanceKm - b.distanceKm)
    : [];

  const scopedForecasts = snapshot
    ? selectedFacilityId
      ? snapshot.forecasts.filter((f) => f.facilityId === selectedFacilityId)
      : allowedFacilityIds
        ? snapshot.forecasts.filter((f) => allowedFacilityIds.has(f.facilityId))
        : snapshot.forecasts
    : [];
  const totalTracked = scopedForecasts.length;
  const atRiskCount = scopedForecasts.filter((f) => f.daysUntilStockout <= 7).length;
  const expiringSoonCount = scopedForecasts.filter(
    (f) => f.nearExpiryUnits15to45d > 0
  ).length;
  const scopedExpiryRiskValue = scopedForecasts.reduce(
    (sum, f) => sum + (f.expiryRiskValue ?? 0),
    0
  );
  const pendingTransfersCount = snapshot
    ? snapshot.proposals.filter(
        (p) =>
          p.status === 'pending' &&
          (!selectedFacilityId || p.targetFacilityId === selectedFacilityId) &&
          (selectedFacilityId ||
            !allowedFacilityIds ||
            allowedFacilityIds.has(p.targetFacilityId))
      ).length
    : 0;

  return (
    <div className="theme-transition relative min-h-screen flex overflow-x-hidden bg-[#c5d4d0] dark:bg-[#071312] text-teal-950 dark:text-slate-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[3000] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[#0b2824] focus:text-white focus:text-sm focus:font-medium"
      >
        Skip to main content
      </a>

      {/* Blurred Atmospheric Sage-Eucalyptus Backdrop (light & dark) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-0 overflow-hidden"
      >
        <div className="absolute -top-36 -left-24 w-[520px] h-[520px] rounded-full bg-[#5a827d]/60 dark:bg-[#11423c]/60 blur-[110px]" />
        <div className="absolute top-1/4 right-0 w-[560px] h-[560px] rounded-full bg-[#eaf2ef]/75 dark:bg-[#0d332f]/55 blur-[120px]" />
        <div className="absolute -bottom-32 left-1/3 w-[600px] h-[520px] rounded-full bg-[#3f6460]/45 dark:bg-[#153b36]/55 blur-[130px]" />
      </div>

      {/* Always-visible Frosted Glass Left Sidebar */}
      <aside className="relative z-20 flex w-52 md:w-60 shrink-0 bg-white/60 dark:bg-[#0a1a18]/75 backdrop-blur-2xl border-r border-white/60 dark:border-white/10 flex-col justify-between p-4">
        <div className="space-y-6">
          <div className="px-1.5 pt-1 flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#0b2824] dark:bg-teal-500/20 border border-white/40 dark:border-teal-400/30 flex items-center justify-center shrink-0 shadow-sm">
              <svg
                viewBox="0 0 36 36"
                className="w-6 h-6"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M14 4h8v10h10v8H22v10h-8V22H4v-8h10V4z"
                  fill="#2dd4bf"
                  fillOpacity="0.25"
                  stroke="#5eead4"
                  strokeWidth="1.75"
                  strokeLinejoin="round"
                />
                <path
                  d="M7 18h6l2.5-4.5 3.5 9 2.5-4.5H29"
                  stroke="#ffffff"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="text-lg font-bold tracking-tight text-teal-950 dark:text-white font-display leading-tight">
                MedSupply
              </div>
              <div className="text-[11px] text-teal-800 dark:text-teal-300 mt-0.5 whitespace-nowrap">
                Predict · Plan · Prevent
              </div>
            </div>
          </div>

          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-xs font-medium rounded-2xl transition-all whitespace-nowrap ${
                    active
                      ? 'bg-[#0b2824] dark:bg-teal-600 text-white shadow-sm'
                      : 'text-teal-950/75 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/10 hover:text-teal-950 dark:hover:text-white'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {snapshot && (
            <div className="pt-4 border-t border-teal-950/10 dark:border-white/10 space-y-2">
              <div className="px-2 flex items-center justify-between text-[11px] font-semibold text-teal-900/65 dark:text-slate-400">
                <span>Hyderabad Network</span>
                <span className="font-mono">
                  {sidebarFacilities.length}/{snapshot.facilities.length}
                </span>
              </div>

              <div data-tour-id="tour-my-area" className="rounded-2xl">
                <GlassSelect
                  ariaLabel="Simulate My Current Area"
                  value={currentArea.id}
                  onChange={handleChangeArea}
                  icon={
                    <Navigation className="w-3.5 h-3.5 text-teal-800 dark:text-teal-300" />
                  }
                  buttonClassName="py-1.5 text-[11px] rounded-2xl"
                  options={SIMULATED_AREAS.map((area) => ({
                    value: area.id,
                    label: area.label,
                    buttonLabel: `My Area: ${area.label}`,
                    sublabel: area.zone,
                  }))}
                />
              </div>

              <div className="relative">
                <Search className="w-3 h-3 text-teal-900/50 dark:text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={facilitySearch}
                  onChange={(e) => setFacilitySearch(e.target.value)}
                  aria-label="Search hospitals, areas, or medicines"
                  placeholder="Hospital, area, or Dolo 650..."
                  className="w-full pl-7 pr-6 py-1.5 text-[11px] rounded-xl bg-white/75 dark:bg-black/25 border border-white/80 dark:border-white/15 text-teal-950 dark:text-slate-100 placeholder:text-teal-900/50 dark:placeholder:text-slate-400 focus:outline-none focus:border-teal-700 dark:focus:border-teal-400"
                />
                {facilitySearch && (
                  <button
                    type="button"
                    aria-label="Clear hospital search"
                    onClick={() => setFacilitySearch('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-teal-900/50 hover:text-teal-950 dark:text-slate-400 dark:hover:text-white"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              <div className="space-y-1 max-h-56 overflow-y-auto pr-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedFacilityId(null)}
                  className={`w-full text-left px-3 py-1.5 rounded-xl text-xs transition-colors ${
                    selectedFacilityId === null
                      ? 'bg-white/80 dark:bg-white/15 text-teal-950 dark:text-teal-300 font-semibold'
                      : 'text-teal-900/75 dark:text-slate-400 hover:bg-white/45 dark:hover:bg-white/5'
                  }`}
                >
                  {selectedZone ? `All in ${selectedZone}` : `All ${snapshot.facilities.length} Facilities`}
                </button>
                {sidebarFacilities.map(({ fac, distanceKm, driveMinutes, matchedMeds }) => (
                  <button
                    key={fac.id}
                    type="button"
                    onClick={() =>
                      setSelectedFacilityId(
                        selectedFacilityId === fac.id ? null : fac.id
                      )
                    }
                    className={`w-full text-left px-3 py-1.5 rounded-xl text-xs transition-colors ${
                      selectedFacilityId === fac.id
                        ? 'bg-white/80 dark:bg-white/15 text-teal-950 dark:text-teal-300 font-semibold'
                        : 'text-teal-900/75 dark:text-slate-400 hover:bg-white/45 dark:hover:bg-white/5'
                    }`}
                  >
                    <div className="truncate">{fac.name}</div>
                    <div className="flex items-center justify-between gap-1 text-[10px] text-teal-900/60 dark:text-slate-400 mt-0.5">
                      <span className="truncate">
                        {fac.city.replace(', Hyderabad', '')}
                        {matchedMeds.length > 0 ? ` · ${matchedMeds[0].currentStock}u` : ''}
                      </span>
                      <span className="font-mono shrink-0 text-teal-800 dark:text-teal-300">
                        {distanceKm}km · {driveMinutes}m
                      </span>
                    </div>
                  </button>
                ))}
                {sidebarFacilities.length === 0 && (
                  <div className="px-3 py-2 text-[11px] text-teal-900/65 dark:text-slate-400 space-y-1.5">
                    <div>
                      No matching hospitals
                      {selectedZone ? ` in ${selectedZone.split(' & ')[0]}` : ''}.
                    </div>
                    {selectedZone && facilitySearch.trim() && (
                      <button
                        type="button"
                        onClick={() => handleSelectZone(null)}
                        className="text-[11px] font-medium text-teal-800 dark:text-teal-300 hover:underline"
                      >
                        Search all {snapshot.facilities.length} hospitals
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-teal-950/10 dark:border-white/10 px-2 text-xs text-teal-900/75 dark:text-slate-400">
          <div className="font-semibold text-teal-950 dark:text-slate-200">
            Dr. Elena Vance
          </div>
          <div>Pharmacy Operations</div>
        </div>
      </aside>

      {/* Main Frosted Content Area */}
      <div className="relative z-10 flex-1 min-w-0 flex flex-col">
        <header className="bg-white/50 dark:bg-[#0a1a18]/65 backdrop-blur-xl border-b border-white/60 dark:border-white/10 px-6 py-2 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/70 dark:bg-white/10 border border-white/80 dark:border-white/15 text-[11px] font-medium text-teal-900 dark:text-slate-200 min-w-0 max-w-full">
            <MapPin className="w-3.5 h-3.5 text-teal-700 dark:text-teal-300 shrink-0" />
            <span className="truncate">
              Active Zone:{' '}
              <strong className="font-semibold text-teal-950 dark:text-white">
                {selectedZone ?? 'All Hyderabad Zones'}
              </strong>
              {selectedFacilityId && snapshot
                ? ` · ${
                    snapshot.facilities.find((f) => f.id === selectedFacilityId)?.name ??
                    'Selected Hospital'
                  }`
                : ' · Live Hyderabad Network'}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0 ml-auto">
            <button
              type="button"
              onClick={() => {
                setActiveTab('dashboard');
                setTourOpen(true);
              }}
              className="px-3 py-1.5 text-xs font-medium rounded-full bg-white/75 dark:bg-white/10 border border-white/80 dark:border-white/15 text-teal-950 dark:text-slate-100 hover:bg-white dark:hover:bg-white/20 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5 text-teal-800 dark:text-teal-300" />
              <span>Guide</span>
            </button>

            {/* Smooth Light / Dark Mode Toggle */}
            <button
              type="button"
              onClick={() =>
                setTheme((t) => {
                  const next = t === 'light' ? 'dark' : 'light';
                  storedThemeRef.current = next;
                  return next;
                })
              }
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              className="px-3 py-1.5 text-xs font-medium rounded-full bg-white/75 dark:bg-white/10 border border-white/80 dark:border-white/15 text-teal-950 dark:text-slate-100 hover:bg-white dark:hover:bg-white/20 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer"
            >
              {theme === 'light' ? (
                <>
                  <Moon className="w-3.5 h-3.5 text-teal-900" />
                  <span>Dark</span>
                </>
              ) : (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-300" />
                  <span>Light</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setCopilotOpen(true)}
              className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#0b2824] dark:bg-teal-600 rounded-full hover:bg-[#123d37] dark:hover:bg-teal-500 flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-sm cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Ask Assistant
            </button>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 px-6 pt-4 pb-20 max-w-[1440px] w-full mx-auto space-y-5 focus:outline-none"
        >
          {error && (
            <div
              role="alert"
              aria-live="polite"
              className="p-3.5 bg-rose-50/90 dark:bg-rose-950/70 backdrop-blur-md border border-rose-200 dark:border-rose-800 rounded-2xl text-xs text-rose-800 dark:text-rose-200 flex items-center justify-between"
            >
              <span>{error}</span>
              <button
                type="button"
                onClick={() => setError(null)}
                className="font-medium underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {loading || !snapshot ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-24 bg-white/60 dark:bg-[#0d1f1d]/60 backdrop-blur-xl border border-white/70 dark:border-white/10 rounded-3xl animate-pulse"
                />
              ))}
            </div>
          ) : (
            <>
              {/* 4 Focused Glass Metric Boxes */}
              <section
                aria-label="Key Supply Metrics"
                data-tour-id="tour-kpis"
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 rounded-3xl"
              >
                <button
                  type="button"
                  onClick={() => setActiveTab('inventory')}
                  className="text-left bg-white/75 dark:bg-[#0d1f1d]/75 backdrop-blur-xl border border-white/75 dark:border-white/10 shadow-[0_8px_28px_rgba(12,38,34,0.07)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.38)] hover:bg-white/90 dark:hover:bg-[#112926]/85 rounded-3xl p-4 flex items-center justify-between gap-4 transition-all"
                >
                  <div>
                    <div className="text-xs text-teal-900/75 dark:text-slate-400">
                      Total Medicines Tracked
                    </div>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="text-2xl font-bold text-teal-950 dark:text-white font-mono tabular-nums">
                        {totalTracked}
                      </span>
                      <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                        {selectedZone
                          ? selectedZone.split(' & ')[0]
                          : `${snapshot.facilities.length} hospitals`}
                      </span>
                    </div>
                  </div>
                  <div className="w-11 h-11 rounded-full bg-teal-900/10 dark:bg-teal-400/15 flex items-center justify-center shrink-0">
                    <Pill className="w-5 h-5 text-teal-900 dark:text-teal-300" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('predictions')}
                  className="text-left bg-white/75 dark:bg-[#0d1f1d]/75 backdrop-blur-xl border border-white/75 dark:border-white/10 shadow-[0_8px_28px_rgba(12,38,34,0.07)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.38)] hover:bg-white/90 dark:hover:bg-[#112926]/85 rounded-3xl p-4 flex items-center justify-between gap-4 transition-all"
                >
                  <div>
                    <div className="text-xs text-teal-900/75 dark:text-slate-400">
                      At Risk of Stockout (7d)
                    </div>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="text-2xl font-bold text-teal-950 dark:text-white font-mono tabular-nums">
                        {atRiskCount}
                      </span>
                      <span className="text-xs text-rose-700 dark:text-rose-400 font-medium">
                        {atRiskCount > 0 ? 'Needs action' : 'All safe'}
                      </span>
                    </div>
                  </div>
                  <div className="w-11 h-11 rounded-full bg-rose-500/15 dark:bg-rose-500/20 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('inventory')}
                  title={
                    snapshot.kpis.expiryWastageSaved > 0
                      ? `₹${snapshot.kpis.expiryWastageSaved.toLocaleString('en-IN')} already rescued via FEFO & quarantine`
                      : undefined
                  }
                  className="text-left bg-white/75 dark:bg-[#0d1f1d]/75 backdrop-blur-xl border border-white/75 dark:border-white/10 shadow-[0_8px_28px_rgba(12,38,34,0.07)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.38)] hover:bg-white/90 dark:hover:bg-[#112926]/85 rounded-3xl p-4 flex items-center justify-between gap-4 transition-all"
                >
                  <div>
                    <div className="text-xs text-teal-900/75 dark:text-slate-400">
                      Expiring Soon (15–45d)
                    </div>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="text-2xl font-bold text-teal-950 dark:text-white font-mono tabular-nums">
                        {expiringSoonCount}
                      </span>
                      <span className="text-xs text-amber-700 dark:text-amber-300 font-mono tabular-nums font-medium">
                        ₹{scopedExpiryRiskValue.toLocaleString('en-IN')} at risk
                      </span>
                    </div>
                  </div>
                  <div className="w-11 h-11 rounded-full bg-amber-500/15 dark:bg-amber-500/20 flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('redistribution')}
                  className="text-left bg-white/75 dark:bg-[#0d1f1d]/75 backdrop-blur-xl border border-white/75 dark:border-white/10 shadow-[0_8px_28px_rgba(12,38,34,0.07)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.38)] hover:bg-white/90 dark:hover:bg-[#112926]/85 rounded-3xl p-4 flex items-center justify-between gap-4 transition-all"
                >
                  <div>
                    <div className="text-xs text-teal-900/75 dark:text-slate-400">
                      Suggested Transfers
                    </div>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="text-2xl font-bold text-teal-950 dark:text-white font-mono tabular-nums">
                        {pendingTransfersCount}
                      </span>
                      <span className="text-xs text-emerald-700 dark:text-emerald-400 font-mono tabular-nums font-medium">
                        {snapshot.kpis.stockoutsPrevented} prevented
                      </span>
                    </div>
                  </div>
                  <div className="w-11 h-11 rounded-full bg-emerald-500/15 dark:bg-emerald-500/20 flex items-center justify-center shrink-0">
                    <ArrowLeftRight className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                  </div>
                </button>
              </section>

              {activeTab === 'dashboard' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
                    <div data-tour-id="tour-forecast-chart" className="xl:col-span-4 rounded-3xl h-full min-w-0">
                      <ForecastChartCard
                        forecasts={snapshot.forecasts}
                        selectedFacilityId={selectedFacilityId}
                        allowedFacilityIds={allowedFacilityIds}
                      />
                    </div>
                    <div data-tour-id="tour-network-map" className="xl:col-span-4 rounded-3xl h-full min-w-0">
                      <Suspense
                        fallback={
                          <div
                            aria-hidden="true"
                            className="h-full min-h-[360px] rounded-3xl bg-white/60 dark:bg-[#0d1f1d]/60 backdrop-blur-xl border border-white/70 dark:border-white/10 animate-pulse"
                          />
                        }
                      >
                        <FacilityOverviewCard
                          facilities={snapshot.facilities}
                          routes={snapshot.routes}
                          forecasts={snapshot.forecasts}
                          proposals={snapshot.proposals}
                          selectedFacilityId={selectedFacilityId}
                          selectedZone={selectedZone}
                          currentArea={currentArea}
                          searchQuery={facilitySearch}
                          theme={theme}
                          activeRoute={activeRoute}
                          onSelectFacility={setSelectedFacilityId}
                          onSelectZone={handleSelectZone}
                          onChangeArea={handleChangeArea}
                          onChangeSearch={setFacilitySearch}
                          onSetActiveRoute={setActiveRoute}
                          onReviewProposal={handleReviewProposalFromRoute}
                          onViewTransferRoute={handleShowTransferRoute}
                        />
                      </Suspense>
                    </div>
                    <div data-tour-id="tour-recommendations" className="xl:col-span-4 rounded-3xl h-full min-w-0">
                      <RecommendationsCard
                        proposals={snapshot.proposals}
                        scenarios={snapshot.scenarios}
                        clinicalSignals={snapshot.clinicalSignals}
                        selectedFacilityId={selectedFacilityId}
                        allowedFacilityIds={allowedFacilityIds}
                        onSelectProposal={(prop) => setSelectedProposal(prop)}
                        onViewTransferRoute={handleShowTransferRoute}
                        onViewAllDecisions={() => setActiveTab('redistribution')}
                      />
                    </div>
                  </div>

                  <CrisisSimulatorBar
                    scenarios={snapshot.scenarios}
                    clinicalSignals={snapshot.clinicalSignals}
                    currentSimDate={snapshot.currentSimDate}
                    onAdvanceDay={handleAdvanceDay}
                    advancingDay={advancingDay}
                    onToggleScenario={handleToggleScenario}
                    onInjectClinicalNote={handleInjectSignal}
                    onToggleSignal={handleToggleSignal}
                    injectingSignal={injectingSignal}
                  />
                </div>
              )}

              {activeTab === 'inventory' && (
                <InventoryLedger
                  facilities={snapshot.facilities}
                  forecasts={snapshot.forecasts}
                  batches={snapshot.batches}
                  selectedFacilityId={selectedFacilityId}
                  selectedZone={selectedZone}
                  onSelectZone={handleSelectZone}
                  allowedFacilityIds={allowedFacilityIds}
                  mode="inventory"
                  onVerifyBatch={handleVerifyBatch}
                  onAdjustStock={handleAdjustStock}
                  onQuarantineBatch={handleQuarantineBatch}
                />
              )}

              {activeTab === 'predictions' && (
                <InventoryLedger
                  facilities={snapshot.facilities}
                  forecasts={snapshot.forecasts}
                  batches={snapshot.batches}
                  selectedFacilityId={selectedFacilityId}
                  selectedZone={selectedZone}
                  onSelectZone={handleSelectZone}
                  allowedFacilityIds={allowedFacilityIds}
                  mode="predictions"
                  onVerifyBatch={handleVerifyBatch}
                  onAdjustStock={handleAdjustStock}
                  onQuarantineBatch={handleQuarantineBatch}
                />
              )}

              {activeTab === 'redistribution' && (
                <AgentDecisionQueue
                  proposals={snapshot.proposals}
                  selectedFacilityId={selectedFacilityId}
                  allowedFacilityIds={allowedFacilityIds}
                  filterMode="all"
                  onApprove={handleApproveProposal}
                  onReject={handleRejectProposal}
                  onRequestAIExplanation={handleRequestAIExplanation}
                  onOpenPacket={(pkt) => setActivePacket(pkt)}
                  onShowRouteOnMap={handleShowTransferRoute}
                />
              )}

              {activeTab === 'procurement' && (
                <AgentDecisionQueue
                  proposals={snapshot.proposals}
                  selectedFacilityId={selectedFacilityId}
                  allowedFacilityIds={allowedFacilityIds}
                  filterMode="procurement"
                  onApprove={handleApproveProposal}
                  onReject={handleRejectProposal}
                  onRequestAIExplanation={handleRequestAIExplanation}
                  onOpenPacket={(pkt) => setActivePacket(pkt)}
                  onShowRouteOnMap={handleShowTransferRoute}
                />
              )}

              {activeTab === 'reports' && (
                <ExecutionPacketsView
                  packets={snapshot.executedPackets}
                  auditLog={snapshot.auditLog}
                  kpis={snapshot.kpis}
                  onInspectPacket={(pkt) => setActivePacket(pkt)}
                />
              )}
            </>
          )}
        </main>
      </div>

      <ActionDetailModal
        proposal={selectedProposal}
        onClose={() => setSelectedProposal(null)}
        onApprove={handleApproveProposal}
        onReject={handleRejectProposal}
        onRequestAIExplanation={handleRequestAIExplanation}
        onOpenPacket={(pkt) => setActivePacket(pkt)}
        onShowRouteOnMap={handleShowTransferRoute}
      />

      <ExecutionPacketModal
        packet={activePacket}
        onClose={() => setActivePacket(null)}
      />

      <SupplyCopilotDrawer
        open={copilotOpen}
        onClose={() => setCopilotOpen(false)}
        onAsk={handleAskCopilot}
      />

      <GuidedTourModal
        open={tourOpen}
        ready={!loading && Boolean(snapshot) && activeTab === 'dashboard'}
        onClose={handleCloseTour}
        onStartLiveDemo={runAutomaticLiveDemo}
      />

      {/* Live Demo Progress / Completion Banner */}
      {(demoState.active || demoState.label) && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 right-6 z-30 max-w-sm rounded-2xl px-4 py-3 bg-white/95 dark:bg-[#0b1f1c]/95 backdrop-blur-2xl border border-teal-950/15 dark:border-white/15 shadow-[0_14px_38px_rgba(12,38,34,0.2)] dark:shadow-[0_18px_42px_rgba(0,0,0,0.6)] flex items-center gap-3"
        >
          {demoState.active ? (
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          )}
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-mono font-semibold text-teal-800 dark:text-teal-300">
              {demoState.active
                ? `LIVE DEMO · STEP ${demoState.step} OF ${demoState.total}`
                : 'LIVE DEMO COMPLETE'}
            </div>
            <div className="text-xs font-medium text-teal-950 dark:text-white truncate mt-0.5">
              {demoState.label}
            </div>
            {!demoState.active && demoState.completedPacket && (
              <button
                type="button"
                onClick={() => setActivePacket(demoState.completedPacket)}
                className="mt-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer"
              >
                Open Dispatch Manifest ({demoState.completedPacket.packetId})
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={stopLiveDemo}
            aria-label="Dismiss live demo banner"
            className="p-1 rounded-full text-teal-900/50 dark:text-slate-400 hover:text-teal-950 dark:hover:text-white hover:bg-teal-950/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Floating Bottom-Right Live Demo & Reset Controls with Hover Tooltips */}
      <div className="fixed bottom-5 right-6 z-30 flex items-center gap-2.5">
        {/* Live Demo Button */}
        <div className="relative group">
          <div
            id="live-demo-tooltip"
            role="tooltip"
            className="pointer-events-none opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0 transition-all duration-150 absolute bottom-full right-0 mb-2.5 w-64 rounded-2xl p-3 bg-white/95 dark:bg-[#0b1f1c]/95 backdrop-blur-2xl border border-teal-950/10 dark:border-white/15 shadow-[0_14px_38px_rgba(12,38,34,0.18)] dark:shadow-[0_18px_42px_rgba(0,0,0,0.6)] text-left"
          >
            <div className="text-[11.5px] font-semibold text-teal-950 dark:text-white">
              {demoState.active ? 'Stop Live Demo' : 'Automatic Live Demo'}
            </div>
            <p className="text-[11px] text-teal-900/75 dark:text-slate-300 mt-1 leading-snug">
              {demoState.active
                ? 'Cancels the automated simulation run right away.'
                : 'Runs an end-to-end walkthrough: dengue surge, clinical note, map transfer route, manifest approval, and +1 Day clock.'}
            </p>
          </div>

          <button
            type="button"
            data-tour-id="tour-live-demo"
            onClick={demoState.active ? stopLiveDemo : runAutomaticLiveDemo}
            aria-describedby="live-demo-tooltip"
            className={`px-3.5 py-2.5 text-xs font-semibold rounded-full backdrop-blur-2xl border shadow-[0_10px_30px_rgba(12,38,34,0.16)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.5)] flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-teal-700/25 dark:focus:ring-teal-400/30 ${
              demoState.active
                ? 'bg-rose-600/95 hover:bg-rose-700 text-white border-rose-400/50'
                : 'bg-[#0b2824]/95 dark:bg-teal-600/95 hover:bg-[#123d37] dark:hover:bg-teal-500 text-white border-white/25 dark:border-teal-300/30'
            }`}
          >
            {demoState.active ? (
              <>
                <Square className="w-3 h-3 fill-current" />
                <span>Stop Demo</span>
              </>
            ) : (
              <>
                <Play className="w-3 h-3 fill-current" />
                <span>Live Demo</span>
              </>
            )}
          </button>
        </div>

        {/* Reset Button */}
        <div className="relative group">
          <div
            id="reset-network-tooltip"
            role="tooltip"
            className="pointer-events-none opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0 transition-all duration-150 absolute bottom-full right-0 mb-2.5 w-64 rounded-2xl p-3 bg-white/95 dark:bg-[#0b1f1c]/95 backdrop-blur-2xl border border-teal-950/10 dark:border-white/15 shadow-[0_14px_38px_rgba(12,38,34,0.18)] dark:shadow-[0_18px_42px_rgba(0,0,0,0.6)] text-left"
          >
            <div className="text-[11.5px] font-semibold text-teal-950 dark:text-white">
              Reset Simulations &amp; Stock
            </div>
            <p className="text-[11px] text-teal-900/75 dark:text-slate-300 mt-1 leading-snug">
              Restores starting hospital stock, turns off crisis simulations and AI signals, and clears active routes and search filters.
            </p>
          </div>

          <button
            type="button"
            onClick={handleResetNetwork}
            aria-describedby="reset-network-tooltip"
            className="px-3.5 py-2.5 text-xs font-medium text-teal-950 dark:text-slate-100 bg-white/85 dark:bg-[#0d1f1d]/90 backdrop-blur-2xl border border-white/90 dark:border-white/15 rounded-full shadow-[0_10px_30px_rgba(12,38,34,0.16)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.5)] hover:bg-white dark:hover:bg-[#132c29] flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-teal-700/25 dark:focus:ring-teal-400/30"
          >
            <RotateCcw className="w-3.5 h-3.5 text-teal-800 dark:text-teal-300 transition-transform duration-300 group-hover:-rotate-45" />
            <span>Reset</span>
          </button>
        </div>
      </div>
    </div>
  );
}
