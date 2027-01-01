import path from "node:path";
import { createServer } from "vite";
import type { GuideIndexer } from "../lib/guide/indexer";
import type { GuideStore } from "../lib/guide/store";

class IndexGuidesConstant {
  static readonly ROOT = path.resolve(import.meta.dirname, "..");
  static readonly ENV = ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SECRET_KEY"];
}

class IndexGuidesConfigError extends Error {
  constructor(name: string) {
    super(`${name} is not set. Run with --env-file=.env.local.`);
    this.name = "IndexGuidesConfigError";
  }
}

class IndexGuides {
  static async run(): Promise<void> {
    for (const name of IndexGuidesConstant.ENV) if (!process.env[name]) throw new IndexGuidesConfigError(name);
    const server = await createServer({
      root: IndexGuidesConstant.ROOT,
      configFile: false,
      logLevel: "error",
      appType: "custom",
      server: { middlewareMode: true, ws: false, hmr: false },
      optimizeDeps: { noDiscovery: true },
      resolve: { alias: { "@": IndexGuidesConstant.ROOT } },
    });
    try {
      const { GuideStore: Store } = (await server.ssrLoadModule("/lib/guide/store.ts")) as { GuideStore: typeof GuideStore };
      const { GuideIndexer: Indexer } = (await server.ssrLoadModule("/lib/guide/indexer.ts")) as { GuideIndexer: typeof GuideIndexer };
      const store = Store.admin();
      const waiting = await store.waiting();
      console.log(`hospital files to make ready for search: ${waiting.length}`);
      let failed = 0;
      for (const file of waiting) {
        const status = await Indexer.run(file.id, store);
        if (status !== "ready") failed += 1;
        console.log(`${status.padEnd(8)} ${file.fileName}`);
      }
      if (failed > 0) {
        console.error(`${failed} not ready. Run this again in ten minutes, or use Try again on the Documents screen.`);
        process.exitCode = 1;
      }
    } finally {
      await server.close();
    }
  }
}

IndexGuides.run().catch((error: unknown) => {
  if (error instanceof IndexGuidesConfigError) {
    console.error(error.message);
  } else if (error instanceof Error) {
    console.error(`indexing failed | ${error.name}${"code" in error ? ` | code=${String(error.code)}` : ""}`);
  } else {
    console.error("indexing failed");
  }
  process.exitCode = 1;
});
