import { DecisionProposal } from '../../shared/types.ts';
import {
  acquireAiSlot,
  cleanMultilineText,
  getGeminiClient,
  releaseAiSlot,
  resolveGeminiModel,
} from './client.ts';
import { fallbackExplainProposal } from './fallbacks.ts';
import { createResponseCache, hashKey } from './responseCache.ts';

const explainCache = createResponseCache<string>();

export async function explainProposalWithAI(proposal: DecisionProposal): Promise<string> {
  const ai = getGeminiClient();
  if (!ai) return fallbackExplainProposal(proposal);

  const model = resolveGeminiModel();
  return explainCache.getOrCompute(hashKey('explain', model, proposal), async () => {
    const fallback = fallbackExplainProposal(proposal);
    if (!acquireAiSlot()) return { value: fallback, cache: false };

    try {
      const response = await ai.models.generateContent({
        model,
        contents: `Provide a crisp 3-sentence clinical-logistics executive explanation for why the MedSupply decision pipeline surfaced this proposal and selected "${proposal.recommendedOptionKind}":\n${JSON.stringify(
          {
            facility: proposal.targetFacilityName,
            medicine: proposal.medicineName,
            forecast: {
              currentStock: proposal.forecast.currentStock,
              effectiveDailyDemand: proposal.forecast.effectiveDailyDemand,
              trendVelocityPct: proposal.forecast.trendVelocityPct,
              daysUntilStockout: proposal.forecast.daysUntilStockout,
              confidenceScore: proposal.forecast.confidenceScore,
              imputationNotes: proposal.forecast.imputationNotes,
            },
            options: proposal.options,
            complianceChecks: proposal.complianceChecks,
          }
        )}`,
        config: {
          systemInstruction:
            'You are a clinical pharmacy operations auditor. Explain multi-agent supply decisions in plain, high-precision language highlighting FEFO savings, cold-chain rules, donor safety floors, and cost vs speed trade-offs.',
        },
      });

      return {
        value: cleanMultilineText(response.text, fallback, 1200),
        cache: Boolean(response.text?.trim()),
      };
    } catch {
      return { value: fallback, cache: false };
    } finally {
      releaseAiSlot();
    }
  });
}
