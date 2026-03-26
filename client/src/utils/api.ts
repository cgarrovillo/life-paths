import type { BranchResponse } from "../types";

export async function generateBranches(
  currentScenario: string,
  ancestors: string[],
  depth: number,
): Promise<BranchResponse> {
  const res = await fetch("/api/generate-branches", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ currentScenario, ancestors, depth }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed with status ${res.status}`);
  }

  return res.json();
}
