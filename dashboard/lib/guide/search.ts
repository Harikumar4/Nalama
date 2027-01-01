import { DocumentSelection } from "@/lib/document/selection";
import { GuideConstant, GuideTemplate } from "@/lib/guide/constant";
import { EmbedClient } from "@/lib/guide/embed";
import type { GuideEmbedder } from "@/lib/guide/indexer";
import { GuideStore } from "@/lib/guide/store";
import type { GuideFound, GuideSearchInput, GuideSearchPlan } from "@/lib/guide/type";

export type GuideFinder = Pick<GuideStore, "search">;

export class GuideSearch {
  static plans(input: GuideSearchInput): GuideSearchPlan[] {
    const chosen = DocumentSelection.choose(input.surgery, input.conditions, input.files, input.general);
    const plans: GuideSearchPlan[] = [];
    const surgeryTopic = chosen.surgery.files[0]?.topicId;
    if (surgeryTopic) plans.push({ topicId: surgeryTopic, limit: GuideConstant.SURGERY_LIMIT, texts: GuideTemplate.surgery(input.surgery.name, input.day, input.problems) });
    chosen.conditions.forEach((condition, index) => {
      const topicId = input.conditions[index].id;
      if (condition.files.length > 0 && !plans.some((plan) => plan.topicId === topicId)) plans.push({ topicId, limit: GuideConstant.CONDITION_LIMIT, texts: [GuideTemplate.condition(condition.name)] });
    });
    return plans;
  }

  static best(found: GuideFound[][], limit: number): GuideFound[] {
    const byChunk = new Map<string, GuideFound>();
    for (const passage of found.flat()) {
      const kept = byChunk.get(passage.chunkId);
      if (!kept || passage.distance < kept.distance) byChunk.set(passage.chunkId, passage);
    }
    return [...byChunk.values()].sort((a, b) => a.distance - b.distance).slice(0, limit);
  }

  static together(perPlan: GuideFound[][], surgeryFirst: boolean): GuideFound[] {
    const out = surgeryFirst ? [...(perPlan[0] ?? [])] : [];
    const rest = surgeryFirst ? perPlan.slice(1) : perPlan;
    for (let rank = 0; rank < GuideConstant.CONDITION_LIMIT; rank++) for (const list of rest) if (list[rank]) out.push(list[rank]);
    return out.slice(0, GuideConstant.TOTAL_LIMIT);
  }

  static async find(input: GuideSearchInput, store: GuideFinder = GuideStore.admin(), embedder?: GuideEmbedder): Promise<GuideFound[]> {
    const plans = GuideSearch.plans(input);
    if (plans.length === 0) return [];
    const vectors = await (embedder ?? EmbedClient.fromEnv()).vectors(plans.flatMap((plan) => plan.texts));
    let at = 0;
    const perPlan: GuideFound[][] = [];
    for (const plan of plans) {
      const mine = vectors.slice(at, at + plan.texts.length);
      at += plan.texts.length;
      const found = await Promise.all(mine.map((vector) => store.search(input.hospitalId, [plan.topicId], vector, plan.limit)));
      perPlan.push(GuideSearch.best(found, plan.limit));
    }
    return GuideSearch.together(perPlan, plans[0].limit === GuideConstant.SURGERY_LIMIT);
  }
}
