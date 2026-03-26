export interface ScenarioNode {
  id: string;
  content: string;
  summary: string;
  probability?: "likely" | "possible" | "unlikely" | "wildcard";
  sentiment?: "positive" | "negative" | "neutral" | "mixed";
  depth: number;
  parentId: string | null;
  children: ScenarioNode[];
  isExpanded: boolean;
  isLoading: boolean;
  error?: string;
}

export interface BranchResponse {
  branches: {
    summary: string;
    content: string;
    probability: "likely" | "possible" | "unlikely" | "wildcard";
    sentiment: "positive" | "negative" | "neutral" | "mixed";
  }[];
}
