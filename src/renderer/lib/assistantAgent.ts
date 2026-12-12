import { isHowToQuestion, type AgentActionSpec, type AgentResult } from './assistantTypes';
import { tryRunAgenticQuery as runReadQueries } from './assistantQueries';
import {
  tryRunAgenticAction,
  executeConfirmedAgentAction,
} from './assistantActions';

export type { AgentActionSpec, AgentResult };
export { executeConfirmedAgentAction };

export async function tryRunAgenticQuery(rawQuery: string): Promise<AgentResult> {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return { handled: false };

  // Let "how to ..." / "kaise ..." instructional questions fall through to .md KB
  if (isHowToQuestion(q)) {
    return { handled: false };
  }

  // 1. Run actionable commands / UI actions / guarded confirmation builders first
  const actionResult = await tryRunAgenticAction(q, rawQuery);
  if (actionResult.handled) {
    return actionResult;
  }

  // 2. Run read-only live store / database / hardware / POS queries
  const queryResult = await runReadQueries(q);
  if (queryResult.handled) {
    return queryResult;
  }

  return { handled: false };
}
