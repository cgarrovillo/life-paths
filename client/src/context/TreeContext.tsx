import { create } from "zustand";
import { v4 as uuidv4 } from "uuid";
import type { ScenarioNode } from "../types";
import { generateBranches } from "../utils/api";

interface TreeState {
  root: ScenarioNode | null;
  selectedNodeId: string | null;
  hoveredNodeId: string | null;

  setSelectedNode: (id: string | null) => void;
  setHoveredNode: (id: string | null) => void;
  initTree: (scenario: string) => void;
  expandNode: (nodeId: string) => Promise<void>;
  collapseNode: (nodeId: string) => void;
  reset: () => void;
  getAncestors: (nodeId: string) => string[];
  getNode: (nodeId: string) => ScenarioNode | null;
  getDescendantCount: (nodeId: string) => number;
}

function findNode(
  node: ScenarioNode,
  id: string,
): ScenarioNode | null {
  if (node.id === id) return node;
  for (const child of node.children) {
    const found = findNode(child, id);
    if (found) return found;
  }
  return null;
}

function updateNode(
  node: ScenarioNode,
  id: string,
  updater: (n: ScenarioNode) => ScenarioNode,
): ScenarioNode {
  if (node.id === id) return updater(node);
  return {
    ...node,
    children: node.children.map((child) => updateNode(child, id, updater)),
  };
}

function collectAncestors(
  root: ScenarioNode,
  targetId: string,
  path: string[] = [],
): string[] | null {
  if (root.id === targetId) return path;
  for (const child of root.children) {
    const result = collectAncestors(child, targetId, [
      ...path,
      root.content,
    ]);
    if (result) return result;
  }
  return null;
}

function countDescendants(node: ScenarioNode): number {
  let count = node.children.length;
  for (const child of node.children) {
    count += countDescendants(child);
  }
  return count;
}

export const useTreeStore = create<TreeState>((set, get) => ({
  root: null,
  selectedNodeId: null,
  hoveredNodeId: null,

  setSelectedNode: (id) => set({ selectedNodeId: id }),
  setHoveredNode: (id) => set({ hoveredNodeId: id }),

  initTree: (scenario: string) => {
    const rootNode: ScenarioNode = {
      id: uuidv4(),
      content: scenario,
      summary: "You Are Here",
      depth: 0,
      parentId: null,
      children: [],
      isExpanded: false,
      isLoading: false,
    };
    set({ root: rootNode, selectedNodeId: rootNode.id, hoveredNodeId: null });

    setTimeout(() => get().expandNode(rootNode.id), 300);
  },

  expandNode: async (nodeId: string) => {
    const { root } = get();
    if (!root) return;

    const node = findNode(root, nodeId);
    if (!node || node.isExpanded || node.isLoading || node.depth >= 5) return;

    set({
      root: updateNode(root, nodeId, (n) => ({
        ...n,
        isLoading: true,
        error: undefined,
      })),
    });

    try {
      const ancestors = get().getAncestors(nodeId);
      const result = await generateBranches(node.content, ancestors, node.depth + 1);

      const children: ScenarioNode[] = result.branches.map((b) => ({
        id: uuidv4(),
        content: b.content,
        summary: b.summary,
        probability: b.probability,
        sentiment: b.sentiment,
        depth: node.depth + 1,
        parentId: nodeId,
        children: [],
        isExpanded: false,
        isLoading: false,
      }));

      const currentRoot = get().root;
      if (!currentRoot) return;

      set({
        root: updateNode(currentRoot, nodeId, (n) => ({
          ...n,
          children,
          isExpanded: true,
          isLoading: false,
        })),
      });
    } catch (err) {
      const currentRoot = get().root;
      if (!currentRoot) return;

      const message = err instanceof Error ? err.message : "Generation failed";
      set({
        root: updateNode(currentRoot, nodeId, (n) => ({
          ...n,
          isLoading: false,
          error: message,
        })),
      });
    }
  },

  collapseNode: (nodeId: string) => {
    const { root } = get();
    if (!root) return;

    set({
      root: updateNode(root, nodeId, (n) => ({
        ...n,
        isExpanded: !n.isExpanded,
      })),
    });
  },

  reset: () =>
    set({ root: null, selectedNodeId: null, hoveredNodeId: null }),

  getAncestors: (nodeId: string) => {
    const { root } = get();
    if (!root) return [];
    return collectAncestors(root, nodeId) || [];
  },

  getNode: (nodeId: string) => {
    const { root } = get();
    if (!root) return null;
    return findNode(root, nodeId);
  },

  getDescendantCount: (nodeId: string) => {
    const { root } = get();
    if (!root) return 0;
    const node = findNode(root, nodeId);
    return node ? countDescendants(node) : 0;
  },
}));
