import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CityId,
  ExecutionPacket,
  NetworkSnapshot,
  OptimizationOption,
  ShockScenario,
} from '../../shared/types';
import { apiJson, apiSnapshot, getErrorMessage, jsonRequest } from '../utils/api';

export function useNetworkState() {
  const [snapshot, setSnapshot] = useState<NetworkSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [injectingSignal, setInjectingSignal] = useState(false);
  const [advancingDay, setAdvancingDay] = useState(false);

  const loadSnapshot = useCallback(async (signal?: AbortSignal) => {
    try {
      const data = await apiSnapshot('/api/network/snapshot', { signal });
      setSnapshot(data);
      setError(null);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadSnapshot(controller.signal);
    return () => controller.abort();
  }, [loadSnapshot]);

  const handleToggleScenario = useCallback(async (id: ShockScenario['id']) => {
    try {
      setSnapshot(await apiSnapshot(`/api/scenarios/${id}/toggle`, { method: 'POST' }));
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, []);

  const handleInjectSignal = useCallback(async (rawText: string) => {
    setInjectingSignal(true);
    try {
      const json = await apiJson<{ snapshot: NetworkSnapshot }>(
        '/api/signals/parse',
        jsonRequest('POST', { rawText })
      );
      setSnapshot(json.snapshot);
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setInjectingSignal(false);
    }
  }, []);

  const handleToggleSignal = useCallback(async (id: string) => {
    try {
      setSnapshot(await apiSnapshot(`/api/signals/toggle/${id}`, { method: 'POST' }));
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, []);

  const handleApproveProposal = useCallback(
    async (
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
        setError(getErrorMessage(err));
        return undefined;
      }
    },
    []
  );

  const handleRejectProposal = useCallback(async (proposalId: string) => {
    try {
      setSnapshot(
        await apiSnapshot(
          `/api/proposals/${proposalId}/reject`,
          jsonRequest('POST', { reason: 'Dismissed by pharmacist' })
        )
      );
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, []);

  const handleRequestAIExplanation = useCallback(async (proposalId: string) => {
    const json = await apiJson<{ explanation: string }>(
      `/api/proposals/${proposalId}/explain`,
      { method: 'POST' }
    );
    return json.explanation;
  }, []);

  const handleVerifyBatch = useCallback(
    async (batchId: string, batchNumber: string, expiryDate: string) => {
      const json = await apiSnapshot(
        `/api/batches/${batchId}/verify`,
        jsonRequest('POST', { batchNumber, expiryDate })
      );
      setSnapshot(json);
      setError(null);
    },
    []
  );

  const handleAdjustStock = useCallback(
    async (facilityId: string, sku: string, deltaUnits: number, reason?: string) => {
      try {
        const json = await apiSnapshot(
          '/api/inventory/adjust',
          jsonRequest('POST', { facilityId, sku, deltaUnits, reason })
        );
        setSnapshot(json);
        setError(null);
      } catch (err) {
        setError(getErrorMessage(err));
      }
    },
    []
  );

  const handleImportInventoryCsv = useCallback(
    async (csvText: string) => {
      const json = await apiJson<{
        snapshot: NetworkSnapshot;
        importedCount: number;
        flaggedCount: number;
      }>('/api/inventory/import-csv', jsonRequest('POST', { csvText }));
      setSnapshot(json.snapshot);
      setError(null);
      return {
        importedCount: json.importedCount,
        flaggedCount: json.flaggedCount,
      };
    },
    []
  );

  const handleQuarantineBatch = useCallback(async (batchId: string) => {
    try {
      const json = await apiSnapshot(
        `/api/batches/${batchId}/quarantine`,
        jsonRequest('POST', {
          reason: 'Quarantined for vendor credit return before clinical expiry',
        })
      );
      setSnapshot(json);
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, []);

  const handleAdvanceDay = useCallback(async () => {
    setAdvancingDay(true);
    try {
      const json = await apiSnapshot(
        '/api/network/advance-day',
        jsonRequest('POST', { days: 1 })
      );
      setSnapshot(json);
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setAdvancingDay(false);
    }
  }, []);

  const handleAskCopilot = useCallback(
    async (question: string, history: Array<{ role: 'user' | 'model'; text: string }>) => {
      const json = await apiJson<{ answer: string }>(
        '/api/copilot',
        jsonRequest('POST', { question, history })
      );
      return json.answer;
    },
    []
  );

  const resetSnapshot = useCallback(async () => {
    const next = await apiSnapshot('/api/network/reset', { method: 'POST' });
    setSnapshot(next);
    setError(null);
    return next;
  }, []);

  const citySeq = useRef(0);
  const changeCity = useCallback(async (cityId: CityId) => {
    const seq = ++citySeq.current;
    try {
      const next = await apiSnapshot('/api/network/city', jsonRequest('POST', { cityId }));
      if (seq !== citySeq.current) return;
      setSnapshot(next);
      setError(null);
    } catch (err) {
      if (seq === citySeq.current) setError(getErrorMessage(err));
    }
  }, []);

  return {
    changeCity,
    snapshot,
    setSnapshot,
    loading,
    error,
    setError,
    injectingSignal,
    advancingDay,
    handleToggleScenario,
    handleInjectSignal,
    handleToggleSignal,
    handleApproveProposal,
    handleRejectProposal,
    handleRequestAIExplanation,
    handleVerifyBatch,
    handleAdjustStock,
    handleImportInventoryCsv,
    handleQuarantineBatch,
    handleAdvanceDay,
    handleAskCopilot,
    resetSnapshot,
  };
}
