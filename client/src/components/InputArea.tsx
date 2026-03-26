import { useState } from "react";
import { useTreeStore } from "../context/TreeContext";
import LoadingSpinner from "./LoadingSpinner";

export default function InputArea() {
  const [scenario, setScenario] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const initTree = useTreeStore((s) => s.initTree);

  const handleSubmit = () => {
    const trimmed = scenario.trim();
    if (!trimmed || isSubmitting) return;
    setIsSubmitting(true);
    initTree(trimmed);
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <div className="w-full max-w-2xl animate-fade-in-up">
        <div className="mb-10 text-center">
          <h1 className="mb-3 text-5xl font-bold tracking-tight text-cosmos-100">
            Life Paths
          </h1>
          <p className="text-lg text-cosmos-400">
            Explore branching futures. See where your decisions could lead.
          </p>
        </div>

        <div className="rounded-2xl border border-cosmos-700/50 bg-cosmos-900/80 p-6 shadow-2xl backdrop-blur-sm">
          <textarea
            value={scenario}
            onChange={(e) => setScenario(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && e.metaKey) handleSubmit();
            }}
            placeholder="Describe your current situation, decision, or scenario. Be specific — the more context you provide, the more useful the branches will be."
            className="w-full resize-none rounded-xl border border-cosmos-700/40 bg-cosmos-950/60 px-5 py-4 text-cosmos-100 placeholder-cosmos-500 outline-none transition-colors focus:border-cosmos-500 focus:ring-1 focus:ring-cosmos-500/30"
            rows={5}
            autoFocus
          />

          <div className="mt-4 flex items-center justify-between">
            <span className="text-xs text-cosmos-500">
              {"\u2318"}+Enter to submit
            </span>
            <button
              onClick={handleSubmit}
              disabled={!scenario.trim() || isSubmitting}
              className="flex items-center gap-2 rounded-xl bg-glow-purple/90 px-6 py-2.5 font-medium text-white transition-all hover:bg-glow-purple hover:shadow-lg hover:shadow-glow-purple/20 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isSubmitting ? (
                <>
                  <LoadingSpinner size={16} />
                  Generating…
                </>
              ) : (
                "Generate Futures"
              )}
            </button>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-3 gap-4 text-center text-sm text-cosmos-500">
          {["Career crossroads", "Startup pivot", "Life abroad"].map((ex) => (
            <button
              key={ex}
              onClick={() => setScenario((s) => (s ? s : ex + "…"))}
              className="rounded-lg border border-cosmos-800/40 bg-cosmos-900/40 py-2 transition-colors hover:border-cosmos-600 hover:text-cosmos-300"
            >
              {ex}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
