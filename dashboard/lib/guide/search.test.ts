import { describe, expect, it } from "vitest";
import type { DocumentItem } from "@/lib/document/type";
import { GuideConstant } from "@/lib/guide/constant";
import type { GuideEmbedder } from "@/lib/guide/indexer";
import { GuideSearch, type GuideFinder } from "@/lib/guide/search";
import type { GuideFound, GuideSearchInput } from "@/lib/guide/type";
import { GuideUtil } from "@/lib/guide/util";

const file = (id: string, topicId: string): DocumentItem => ({ id, fileName: `${id}.pdf`, createdAt: "", uploaderName: null, topicId, guide: "ready" });
const input = (over: Partial<GuideSearchInput> = {}): GuideSearchInput => ({
  hospitalId: "hospital",
  surgery: { id: "knee", name: "Knee replacement" },
  conditions: [{ id: "diabetes", name: "Diabetes" }, { id: "bp", name: "High blood pressure" }, { id: "asthma", name: "Asthma" }],
  general: { id: "general" },
  files: [file("a", "knee"), file("b", "diabetes"), file("c", "bp"), file("d", "asthma"), file("e", "general")],
  day: 3,
  problems: ["Leaking wound"],
  ...over,
});

function fakes(perSearch = 20) {
  const texts: string[] = [];
  const searches: { hospitalId: string; topicIds: string[]; query: number; count: number }[] = [];
  const embedder: GuideEmbedder = {
    vectors: async (given) => {
      texts.push(...given);
      return given.map((_, index) => [index]);
    },
  };
  const store: GuideFinder = {
    search: async (hospitalId, topicIds, vector, count) => {
      searches.push({ hospitalId, topicIds, query: vector[0], count });
      return Array.from({ length: Math.min(perSearch, count) }, (_, rank): GuideFound => ({ chunkId: `${topicIds[0]}-${(rank + vector[0]) % 9}`, documentId: "doc", topicId: topicIds[0], fileName: "f.pdf", page: rank + 1, content: "text", distance: 0.1 * rank + 0.01 * vector[0] }));
    },
  };
  return { texts, searches, embedder, store };
}

describe("searching the hospital's guides", () => {
  it("takes up to 6 for the surgery, 3 for each condition and 10 in all, with no passage twice", async () => {
    const { store, embedder } = fakes();
    const found = await GuideSearch.find(input(), store, embedder);
    const count = (topic: string) => found.filter((passage) => passage.topicId === topic).length;
    expect(found).toHaveLength(GuideConstant.TOTAL_LIMIT);
    expect(count("knee")).toBe(GuideConstant.SURGERY_LIMIT);
    expect([count("diabetes"), count("bp"), count("asthma")]).toEqual([2, 1, 1]);
    expect(new Set(found.map((passage) => passage.chunkId)).size).toBe(found.length);
    expect(found.slice(0, 6).every((passage) => passage.topicId === "knee")).toBe(true);
    const two = await GuideSearch.find(input({ conditions: [{ id: "diabetes", name: "Diabetes" }] }), store, embedder);
    expect(two.filter((passage) => passage.topicId === "diabetes")).toHaveLength(GuideConstant.CONDITION_LIMIT);
    expect(two).toHaveLength(9);
  });

  it("searches each topic on its own, always inside the one hospital", async () => {
    const { store, embedder, searches } = fakes();
    await GuideSearch.find(input(), store, embedder);
    expect(searches.every((search) => search.hospitalId === "hospital" && search.topicIds.length === 1)).toBe(true);
    expect(searches.map((search) => `${search.topicIds[0]}:${search.count}`)).toEqual(["knee:6", "knee:6", "knee:6", "diabetes:3", "bp:3", "asthma:3"]);
  });

  it("builds the search texts from fixed templates", async () => {
    const { store, embedder, texts } = fakes();
    await GuideSearch.find(input({ problems: ["Leaking wound", "Chest pain", "a", "b", "c", "d"] }), store, embedder);
    expect(texts.slice(0, 4)).toEqual(["Knee replacement: day 3 at home", "Knee replacement: what is common and what to watch for", "Knee replacement: Leaking wound", "Knee replacement: Chest pain"]);
    expect(texts.slice(-3)).toEqual(["Diabetes after surgery", "High blood pressure after surgery", "Asthma after surgery"]);
    expect(texts).toHaveLength(2 + GuideConstant.MAX_PROBLEMS + 3);
  });

  it("uses General when the surgery has no file, and never another surgery's files", () => {
    const files = [file("e", "general"), file("x", "hip"), file("b", "diabetes")];
    expect(GuideSearch.plans(input({ files })).map((plan) => plan.topicId)).toEqual(["general", "diabetes"]);
    expect(GuideSearch.plans(input()).map((plan) => plan.topicId)).toEqual(["knee", "diabetes", "bp", "asthma"]);
  });

  it("searches nothing when no topic has a file", async () => {
    const { store, embedder, texts, searches } = fakes();
    expect(await GuideSearch.find(input({ files: [file("x", "hip")], general: null }), store, embedder)).toEqual([]);
    expect(texts).toEqual([]);
    expect(searches).toEqual([]);
  });

  it("calls a file stuck only when it has been getting ready for too long", () => {
    const now = Date.parse("2026-01-01T10:00:00Z");
    expect(GuideUtil.state("processing", "2026-01-01T09:55:00Z", now)).toBe("processing");
    expect(GuideUtil.state("processing", "2026-01-01T09:40:00Z", now)).toBe("stuck");
    expect(GuideUtil.state("failed", "2026-01-01T09:59:00Z", now)).toBe("failed");
    expect(GuideUtil.state("ready", "2025-01-01T00:00:00Z", now)).toBe("ready");
  });
});
