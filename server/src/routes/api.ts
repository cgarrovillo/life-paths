import { Router, type Request, type Response } from "express";
import { generateBranches, type LLMConfig } from "../services/llm.js";

export function createApiRouter(config: LLMConfig) {
  const router = Router();

  interface GenerateRequest {
    currentScenario: string;
    ancestors: string[];
    depth: number;
  }

  router.post(
    "/generate-branches",
    async (req: Request<object, object, GenerateRequest>, res: Response) => {
      const { currentScenario, ancestors = [], depth = 1 } = req.body;

      if (!currentScenario || typeof currentScenario !== "string") {
        res.status(400).json({ error: "currentScenario is required" });
        return;
      }

      if (depth > 5) {
        res.status(400).json({ error: "Maximum depth of 5 exceeded" });
        return;
      }

      try {
        console.log(`\n── generate-branches ──`);
        console.log(`  depth=${depth} ancestors=${ancestors.length}`);
        console.log(`  scenario: "${currentScenario.slice(0, 100)}${currentScenario.length > 100 ? "…" : ""}"`);
        const start = Date.now();
        const result = await generateBranches(config, currentScenario, ancestors, depth);
        console.log(`  ✓ ${result.branches.length} branches in ${Date.now() - start}ms`);
        res.json(result);
      } catch (err) {
        console.error(`  ✗ failed:`, err instanceof Error ? err.message : err);
        if (err instanceof Error && err.stack) {
          console.error(err.stack.split("\n").slice(0, 4).join("\n"));
        }
        const message = err instanceof Error ? err.message : "Unknown error";
        res.status(500).json({ error: `Failed to generate branches: ${message}` });
      }
    },
  );

  return router;
}
