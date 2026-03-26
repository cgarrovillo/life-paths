import { useTreeStore } from "../context/TreeContext";
import LoadingSpinner from "./LoadingSpinner";

const SENTIMENT_CONFIG = {
  positive: { label: "Positive", color: "text-glow-green", bg: "bg-glow-green/10", border: "border-glow-green/30" },
  negative: { label: "Negative", color: "text-glow-red", bg: "bg-glow-red/10", border: "border-glow-red/30" },
  neutral:  { label: "Neutral",  color: "text-glow-blue", bg: "bg-glow-blue/10", border: "border-glow-blue/30" },
  mixed:    { label: "Mixed",    color: "text-glow-amber", bg: "bg-glow-amber/10", border: "border-glow-amber/30" },
} as const;

const PROB_LABELS: Record<string, string> = {
  likely: "Likely",
  possible: "Possible",
  unlikely: "Unlikely",
  wildcard: "Wildcard ✦",
};

export default function NodeDetail() {
  const selectedNodeId = useTreeStore((s) => s.selectedNodeId);
  const getNode = useTreeStore((s) => s.getNode);
  const getAncestors = useTreeStore((s) => s.getAncestors);
  const expandNode = useTreeStore((s) => s.expandNode);
  const getDescendantCount = useTreeStore((s) => s.getDescendantCount);
  const setSelectedNode = useTreeStore((s) => s.setSelectedNode);

  if (!selectedNodeId) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-cosmos-500">
        <p className="text-sm">Click a node to see details</p>
      </div>
    );
  }

  const node = getNode(selectedNodeId);
  if (!node) return null;

  const ancestors = getAncestors(selectedNodeId);
  const descendants = getDescendantCount(selectedNodeId);
  const sentimentCfg = node.sentiment ? SENTIMENT_CONFIG[node.sentiment] : null;

  return (
    <div className="flex h-full flex-col overflow-y-auto p-5">
      <div className="mb-4 flex items-start justify-between">
        <h2 className="text-lg font-semibold text-cosmos-100">
          {node.summary}
        </h2>
        <button
          onClick={() => setSelectedNode(null)}
          className="ml-2 shrink-0 rounded-lg p-1 text-cosmos-500 hover:bg-cosmos-800 hover:text-cosmos-300"
          aria-label="Close"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {sentimentCfg && (
          <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${sentimentCfg.color} ${sentimentCfg.bg} ${sentimentCfg.border}`}>
            {sentimentCfg.label}
          </span>
        )}
        {node.probability && (
          <span className="rounded-full border border-cosmos-600/50 bg-cosmos-800/50 px-2.5 py-0.5 text-xs font-medium text-cosmos-300">
            {PROB_LABELS[node.probability] || node.probability}
          </span>
        )}
        {descendants > 0 && (
          <span className="rounded-full border border-cosmos-700/50 bg-cosmos-800/30 px-2.5 py-0.5 text-xs text-cosmos-400">
            {descendants} descendant{descendants !== 1 ? "s" : ""}
          </span>
        )}
      </div>

      <p className="mb-5 text-sm leading-relaxed text-cosmos-200">
        {node.content}
      </p>

      {ancestors.length > 0 && (
        <div className="mb-5">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-cosmos-500">
            Path to here
          </h3>
          <div className="space-y-1">
            {ancestors.map((a, i) => (
              <div key={i} className="flex items-start gap-2 text-xs text-cosmos-400">
                <span className="mt-0.5 shrink-0 text-cosmos-600">{"→"}</span>
                <span className="line-clamp-2">{a}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {node.error && (
        <div className="mb-4 rounded-lg border border-glow-red/30 bg-glow-red/10 px-3 py-2 text-sm text-glow-red">
          {node.error}
        </div>
      )}

      {!node.isExpanded && node.depth < 5 && (
        <button
          onClick={() => expandNode(node.id)}
          disabled={node.isLoading}
          className="mt-auto flex items-center justify-center gap-2 rounded-xl border border-glow-purple/30 bg-glow-purple/10 px-4 py-2.5 text-sm font-medium text-glow-purple transition-all hover:bg-glow-purple/20 disabled:opacity-50"
        >
          {node.isLoading ? (
            <>
              <LoadingSpinner size={14} />
              Generating…
            </>
          ) : (
            "Go Deeper →"
          )}
        </button>
      )}

      {node.depth >= 5 && (
        <p className="mt-auto text-center text-xs text-cosmos-600">
          Maximum depth reached
        </p>
      )}
    </div>
  );
}
