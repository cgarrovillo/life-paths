import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import express from "express";
import cors from "cors";
import { createServer } from "net";
import { resolveConfig } from "./services/llm.js";
import { createApiRouter } from "./routes/api.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config({ path: path.resolve(__dirname, "../.env") });

let config;
try {
  config = resolveConfig();
} catch (err) {
  const msg = err instanceof Error ? err.message : String(err);
  console.error(`\x1b[31m✗ ${msg}\x1b[0m`);
  console.error("  Configure your LLM in .env — see .env.example for options.");
  process.exit(1);
}

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json());

app.use((req, _res, next) => {
  const start = Date.now();
  _res.on("finish", () => {
    const ms = Date.now() - start;
    console.log(`${req.method} ${req.url} → ${_res.statusCode} (${ms}ms)`);
  });
  next();
});

app.use("/api", createApiRouter(config));

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

function waitForPort(port: number, retries = 10, delay = 500): Promise<void> {
  return new Promise((resolve, reject) => {
    function attempt(n: number) {
      const tester = createServer()
        .once("error", (err: NodeJS.ErrnoException) => {
          if (err.code === "EADDRINUSE" && n > 0) {
            setTimeout(() => attempt(n - 1), delay);
          } else {
            reject(err);
          }
        })
        .once("listening", () => {
          tester.close(() => resolve());
        })
        .listen(port);
    }
    attempt(retries);
  });
}

async function start() {
  await waitForPort(PORT);
  const server = app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`LLM: ${config.provider} / ${config.model}`);
    if (config.baseURL) console.log(`    base URL: ${config.baseURL}`);
  });

  function shutdown() {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 2000);
  }
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

start().catch((err) => {
  console.error("Failed to start server:", err.message);
  process.exit(1);
});
