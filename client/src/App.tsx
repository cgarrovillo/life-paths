import { useTreeStore } from "./context/TreeContext";
import InputArea from "./components/InputArea";
import TreeView from "./components/TreeView";
import NodeDetail from "./components/NodeDetail";

export default function App() {
  const root = useTreeStore((s) => s.root);
  const reset = useTreeStore((s) => s.reset);
  const selectedNodeId = useTreeStore((s) => s.selectedNodeId);

  if (!root) {
    return <InputArea />;
  }

  return (
    <div className="flex h-screen flex-col bg-cosmos-950">
      <header className="flex items-center justify-between border-b border-cosmos-800/50 bg-cosmos-900/60 px-5 py-3 backdrop-blur-sm">
        <h1 className="text-lg font-semibold tracking-tight text-cosmos-200">
          Life Paths
        </h1>
        <button
          onClick={reset}
          className="rounded-lg border border-cosmos-700/50 bg-cosmos-800/40 px-3 py-1.5 text-xs font-medium text-cosmos-400 transition-colors hover:border-cosmos-600 hover:text-cosmos-200"
        >
          Start Over
        </button>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <div className="flex-1 overflow-hidden">
          <TreeView />
        </div>

        {selectedNodeId && (
          <aside className="w-80 shrink-0 border-l border-cosmos-800/50 bg-cosmos-900/80 backdrop-blur-sm">
            <NodeDetail />
          </aside>
        )}
      </div>
    </div>
  );
}
