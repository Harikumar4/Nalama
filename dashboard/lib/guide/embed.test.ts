import { afterEach, describe, expect, it, vi } from "vitest";
import { GuideConstant } from "@/lib/guide/constant";
import { EmbedClient, type EmbedSend } from "@/lib/guide/embed";
import { EmbedConfigError, EmbedError } from "@/lib/guide/error";
import { GuideIndexer, type GuideSaver } from "@/lib/guide/indexer";
import type { GuideClaim, GuideSavedPassage } from "@/lib/guide/type";
import { SupabaseConstant } from "@/lib/supabase/constant";
import { SampleFile } from "@/lib/test/sample";

const vector = (seed: number) => Array.from({ length: GuideConstant.VECTOR_SIZE }, (_, index) => (index === seed % GuideConstant.VECTOR_SIZE ? 1 : 0));
const reply = (texts: string[]) => Response.json({ success: true, vectors: texts.map((text) => vector(Number(text.replace(/\D/g, "")) || 0)) });
const texts = (count: number) => Array.from({ length: count }, (_, index) => `text ${index}`);

function fakeFunction(answer: (texts: string[], call: number) => Response | Promise<Response>) {
  const calls: { url: string; texts: string[]; headers: Record<string, string> }[] = [];
  const waits: number[] = [];
  const send: EmbedSend = async (url, init) => {
    const sent = JSON.parse(String(init.body)) as { texts: string[] };
    calls.push({ url, texts: sent.texts, headers: init.headers as Record<string, string> });
    return answer(sent.texts, calls.length);
  };
  const client = new EmbedClient("https://example.test/functions/v1/embed", "server-key", send, async (ms) => void waits.push(ms));
  return { client, calls, waits };
}

function fakeStore(claim: GuideClaim, bytes: Uint8Array) {
  const calls: { saved: [number, GuideSavedPassage[]][]; failed: [number, string][] } = { saved: [], failed: [] };
  const store: GuideSaver = {
    claim: async () => claim,
    download: async () => bytes,
    save: async (_id, attempt, passages) => {
      calls.saved.push([attempt, passages]);
      return true;
    },
    fail: async (_id, attempt, reason) => {
      calls.failed.push([attempt, reason]);
      return true;
    },
  };
  return { store, calls };
}

const claimed: GuideClaim = { status: "claimed", attempt: 2, hospitalId: "h", fileName: "Knee guide.pdf", storagePath: "h/hospital/a.pdf", kind: "pdf" };

afterEach(() => vi.unstubAllEnvs());

describe("the embed client", () => {
  it("sends small batches with the server key and keeps the order", async () => {
    const { client, calls } = fakeFunction(reply);
    const vectors = await client.vectors(texts(10));
    expect(calls.map((call) => call.texts.length).sort()).toEqual([2, 4, 4]);
    expect(vectors.map((item) => item.indexOf(1))).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(calls[0].headers.apikey).toBe("server-key");
    expect(calls[0].url).toContain(GuideConstant.EMBED_PATH);
  });

  it("tries a failed batch again, waiting longer each time", async () => {
    const { client, calls, waits } = fakeFunction((sent, call) => (call < 3 ? new Response("busy", { status: 546 }) : reply(sent)));
    expect(await client.vectors(texts(2))).toHaveLength(2);
    expect(calls).toHaveLength(3);
    expect(waits).toEqual([GuideConstant.EMBED_WAIT_MS, GuideConstant.EMBED_WAIT_MS * 2]);
  });

  it("gives up after three tries, and also retries a dropped connection or a broken reply", async () => {
    const down = fakeFunction(() => new Response("down", { status: 503 }));
    await expect(down.client.vectors(texts(1))).rejects.toBeInstanceOf(EmbedError);
    expect(down.calls).toHaveLength(GuideConstant.EMBED_TRIES);
    const dropped = fakeFunction(() => Promise.reject(new TypeError("fetch failed")));
    await expect(dropped.client.vectors(texts(1))).rejects.toBeInstanceOf(EmbedError);
    expect(dropped.calls).toHaveLength(GuideConstant.EMBED_TRIES);
    const short = fakeFunction(() => Response.json({ vectors: [[0.1, 0.2]] }));
    await expect(short.client.vectors(texts(1))).rejects.toBeInstanceOf(EmbedError);
  });

  it("does not retry when the function is missing or refuses the caller", async () => {
    for (const status of [404, 401, 400]) {
      const { client, calls, waits } = fakeFunction(() => new Response("no", { status }));
      await expect(client.vectors(texts(6))).rejects.toBeInstanceOf(EmbedError);
      expect(calls.length).toBeLessThanOrEqual(2);
      expect(waits).toEqual([]);
    }
  });

  it("says which setting is missing", () => {
    vi.stubEnv(SupabaseConstant.ENV_SECRET_KEY, "");
    expect(() => EmbedClient.fromEnv()).toThrow(EmbedConfigError);
  });
});

describe("making a hospital file ready for search", () => {
  it("saves every passage with its vector under the claimed try", async () => {
    const { store, calls } = fakeStore(claimed, SampleFile.pdf([SampleFile.ENGLISH, SampleFile.ENGLISH]));
    const { client } = fakeFunction(reply);
    expect(await GuideIndexer.run("doc", store, client)).toBe("ready");
    expect(calls.failed).toEqual([]);
    expect(calls.saved[0][0]).toBe(2);
    expect(calls.saved[0][1].map((passage) => passage.page)).toEqual([1, 2]);
    expect(calls.saved[0][1][0].content.startsWith("Knee guide\n")).toBe(true);
    expect(calls.saved[0][1][0].embedding).toHaveLength(GuideConstant.VECTOR_SIZE);
  });

  it("marks the file failed and saves nothing when the function is not deployed", async () => {
    const { store, calls } = fakeStore(claimed, SampleFile.pdf([SampleFile.ENGLISH]));
    const { client } = fakeFunction(() => new Response("not found", { status: 404 }));
    expect(await GuideIndexer.run("doc", store, client)).toBe("failed");
    expect(calls.saved).toEqual([]);
    expect(calls.failed).toEqual([[2, "EmbedError"]]);
  });

  it("marks the file failed when the server key is not set or the file has no text", async () => {
    vi.stubEnv(SupabaseConstant.ENV_SECRET_KEY, "");
    const missing = fakeStore(claimed, SampleFile.pdf([SampleFile.ENGLISH]));
    expect(await GuideIndexer.run("doc", missing.store)).toBe("failed");
    expect(missing.calls.failed).toEqual([[2, "EmbedConfigError"]]);
    const empty = fakeStore(claimed, SampleFile.pdf([null]));
    expect(await GuideIndexer.run("doc", empty.store, fakeFunction(reply).client)).toBe("failed");
    expect(empty.calls.failed).toEqual([[2, "GuideReadError"]]);
  });

  it("does nothing when the file can't be claimed, as for a patient's own file", async () => {
    const { store, calls } = fakeStore({ status: "refused" }, SampleFile.pdf([SampleFile.ENGLISH]));
    const { client, calls: sent } = fakeFunction(reply);
    expect(await GuideIndexer.run("doc", store, client)).toBe("refused");
    expect(sent).toEqual([]);
    expect(calls).toEqual({ saved: [], failed: [] });
  });
});
