import { emitPhase2ObservedStage } from './product-analytics';
import type { Phase2ObservedStage } from './growth-phase2-stages';
export type ProductObservedStage = Phase2ObservedStage;
export const phase2Observe = emitPhase2ObservedStage;
