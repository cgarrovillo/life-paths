import { useEffect, useRef, useCallback } from "react";
import * as d3 from "d3";
import type { ScenarioNode } from "../types";
import { useTreeStore } from "../context/TreeContext";

const NODE_WIDTH = 180;
const NODE_HEIGHT = 56;
const NODE_RX = 14;

const SENTIMENT_COLORS: Record<string, { fill: string; stroke: string; glow: string }> = {
  positive: { fill: "#064e3b", stroke: "#34d399", glow: "#34d39940" },
  negative: { fill: "#450a0a", stroke: "#f87171", glow: "#f8717140" },
  neutral:  { fill: "#172554", stroke: "#60a5fa", glow: "#60a5fa40" },
  mixed:    { fill: "#451a03", stroke: "#fbbf24", glow: "#fbbf2440" },
};

const DEFAULT_COLORS = { fill: "#1e274a", stroke: "#5a6d9a", glow: "#5a6d9a30" };
const ROOT_COLORS = { fill: "#2e1065", stroke: "#a78bfa", glow: "#a78bfa50" };
const LOADING_COLORS = { fill: "#1e274a", stroke: "#8494b8", glow: "#8494b860" };

const PROB_SYMBOLS: Record<string, string> = {
  likely: "●",
  possible: "◐",
  unlikely: "○",
  wildcard: "✦",
};

interface TreeDatum {
  node: ScenarioNode;
  x: number;
  y: number;
  parent: TreeDatum | null;
}

function flatten(
  node: ScenarioNode,
  parent: TreeDatum | null,
  depth: number,
  yOffset: number,
  spacing: { x: number; y: number },
): { nodes: TreeDatum[]; totalHeight: number } {
  const visibleChildren =
    node.isExpanded ? node.children : [];

  if (visibleChildren.length === 0) {
    const datum: TreeDatum = {
      node,
      x: depth * spacing.x,
      y: yOffset,
      parent,
    };
    return { nodes: [datum], totalHeight: spacing.y };
  }

  let accumulatedHeight = 0;
  const childData: TreeDatum[] = [];
  const childResults: { nodes: TreeDatum[]; totalHeight: number }[] = [];

  for (const child of visibleChildren) {
    const result = flatten(child, null as unknown as TreeDatum, depth + 1, yOffset + accumulatedHeight, spacing);
    childResults.push(result);
    childData.push(...result.nodes);
    accumulatedHeight += result.totalHeight;
  }

  const totalHeight = Math.max(accumulatedHeight, spacing.y);
  const centerY = yOffset + totalHeight / 2 - NODE_HEIGHT / 2;

  const datum: TreeDatum = {
    node,
    x: depth * spacing.x,
    y: centerY,
    parent,
  };

  for (const result of childResults) {
    for (const n of result.nodes) {
      if (n.node.parentId === node.id) {
        n.parent = datum;
      }
    }
  }

  return { nodes: [datum, ...childData], totalHeight };
}

export default function TreeView() {
  const svgRef = useRef<SVGSVGElement>(null);
  const gRef = useRef<SVGGElement | null>(null);
  const zoomRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const hasInitialZoom = useRef(false);

  const root = useTreeStore((s) => s.root);
  const selectedNodeId = useTreeStore((s) => s.selectedNodeId);
  const hoveredNodeId = useTreeStore((s) => s.hoveredNodeId);
  const setSelectedNode = useTreeStore((s) => s.setSelectedNode);
  const setHoveredNode = useTreeStore((s) => s.setHoveredNode);
  const expandNode = useTreeStore((s) => s.expandNode);
  const collapseNode = useTreeStore((s) => s.collapseNode);
  const getAncestors = useTreeStore((s) => s.getAncestors);
  const getDescendantCount = useTreeStore((s) => s.getDescendantCount);

  const getHighlightedPath = useCallback((): Set<string> => {
    const id = hoveredNodeId || selectedNodeId;
    if (!id || !root) return new Set();
    const ancestors = getAncestors(id);
    const pathIds = new Set<string>();
    pathIds.add(id);

    let current = root;
    for (const ancestorContent of ancestors) {
      if (current.content === ancestorContent) {
        pathIds.add(current.id);
      }
      for (const child of current.children) {
        if (child.content === ancestorContent || child.id === id) {
          pathIds.add(child.id);
        }
      }
    }

    function walkUp(nodeId: string) {
      pathIds.add(nodeId);
      function find(n: ScenarioNode): ScenarioNode | null {
        if (n.id === nodeId) return n;
        for (const c of n.children) {
          const f = find(c);
          if (f) return f;
        }
        return null;
      }
      const node = find(root!);
      if (node?.parentId) walkUp(node.parentId);
    }
    walkUp(id);

    return pathIds;
  }, [hoveredNodeId, selectedNodeId, root, getAncestors]);

  useEffect(() => {
    if (!svgRef.current) return;

    const svg = d3.select(svgRef.current);

    if (!gRef.current) {
      svg.selectAll("*").remove();

      const defs = svg.append("defs");
      const filter = defs.append("filter").attr("id", "glow");
      filter
        .append("feGaussianBlur")
        .attr("stdDeviation", "4")
        .attr("result", "coloredBlur");
      const merge = filter.append("feMerge");
      merge.append("feMergeNode").attr("in", "coloredBlur");
      merge.append("feMergeNode").attr("in", "SourceGraphic");

      gRef.current = svg.append("g").node();

      const zoom = d3.zoom<SVGSVGElement, unknown>()
        .scaleExtent([0.15, 2.5])
        .on("zoom", (event) => {
          d3.select(gRef.current).attr("transform", event.transform);
        });

      zoomRef.current = zoom;
      svg.call(zoom);
    }

    if (!root) return;

    const spacing = { x: NODE_WIDTH + 80, y: NODE_HEIGHT + 30 };
    const { nodes } = flatten(root, null, 0, 0, spacing);
    const highlightedPath = getHighlightedPath();

    const g = d3.select(gRef.current);

    const links = nodes.filter((d) => d.parent);
    const linkSelection = g
      .selectAll<SVGPathElement, TreeDatum>("path.link")
      .data(links, (d) => d.node.id);

    linkSelection.exit().transition().duration(300).attr("opacity", 0).remove();

    const linkEnter = linkSelection
      .enter()
      .append("path")
      .attr("class", "link")
      .attr("fill", "none")
      .attr("opacity", 0);

    linkEnter.merge(linkSelection).transition().duration(500)
      .attr("d", (d) => {
        if (!d.parent) return "";
        const x0 = d.parent.x + NODE_WIDTH;
        const y0 = d.parent.y + NODE_HEIGHT / 2;
        const x1 = d.x;
        const y1 = d.y + NODE_HEIGHT / 2;
        const mx = (x0 + x1) / 2;
        return `M${x0},${y0} C${mx},${y0} ${mx},${y1} ${x1},${y1}`;
      })
      .attr("stroke", (d) =>
        highlightedPath.has(d.node.id)
          ? "#a78bfa"
          : "#2a3560"
      )
      .attr("stroke-width", (d) =>
        highlightedPath.has(d.node.id) ? 2.5 : 1.5
      )
      .attr("opacity", (d) =>
        highlightedPath.has(d.node.id) ? 1 : 0.5
      );

    const nodeGroups = g
      .selectAll<SVGGElement, TreeDatum>("g.node")
      .data(nodes, (d) => d.node.id);

    nodeGroups.exit().transition().duration(300)
      .attr("opacity", 0)
      .attr("transform", (d) => `translate(${d.x},${d.y}) scale(0.5)`)
      .remove();

    const nodeEnter = nodeGroups
      .enter()
      .append("g")
      .attr("class", "node")
      .attr("cursor", "pointer")
      .attr("opacity", 0)
      .attr("transform", (d) =>
        d.parent
          ? `translate(${d.parent.x + NODE_WIDTH},${d.parent.y + NODE_HEIGHT / 2})`
          : `translate(${d.x},${d.y})`
      );

    nodeEnter.append("rect")
      .attr("class", "node-bg")
      .attr("width", NODE_WIDTH)
      .attr("height", NODE_HEIGHT)
      .attr("rx", NODE_RX);

    nodeEnter.append("rect")
      .attr("class", "node-glow")
      .attr("width", NODE_WIDTH + 8)
      .attr("height", NODE_HEIGHT + 8)
      .attr("x", -4)
      .attr("y", -4)
      .attr("rx", NODE_RX + 2)
      .attr("fill", "none")
      .attr("filter", "url(#glow)");

    nodeEnter.append("text")
      .attr("class", "node-label")
      .attr("x", NODE_WIDTH / 2)
      .attr("y", NODE_HEIGHT / 2 - 2)
      .attr("text-anchor", "middle")
      .attr("dominant-baseline", "middle")
      .attr("fill", "#d8dfed")
      .attr("font-size", "12px")
      .attr("font-weight", "500");

    nodeEnter.append("text")
      .attr("class", "node-prob")
      .attr("x", NODE_WIDTH - 10)
      .attr("y", 14)
      .attr("text-anchor", "end")
      .attr("font-size", "10px");

    nodeEnter.append("text")
      .attr("class", "node-badge")
      .attr("x", NODE_WIDTH / 2)
      .attr("y", NODE_HEIGHT / 2 + 14)
      .attr("text-anchor", "middle")
      .attr("font-size", "9px")
      .attr("fill", "#5a6d9a");

    nodeEnter.append("g").attr("class", "loading-indicator")
      .attr("transform", `translate(${NODE_WIDTH / 2}, ${NODE_HEIGHT / 2})`);

    const allNodes = nodeEnter.merge(nodeGroups);

    allNodes
      .on("click", (_event, d) => {
        if (d.node.isExpanded) {
          collapseNode(d.node.id);
        } else if (d.node.depth < 5 && !d.node.isLoading) {
          expandNode(d.node.id);
        }
        setSelectedNode(d.node.id);
      })
      .on("mouseenter", (_event, d) => setHoveredNode(d.node.id))
      .on("mouseleave", () => setHoveredNode(null));

    allNodes.transition().duration(500)
      .attr("opacity", 1)
      .attr("transform", (d) => `translate(${d.x},${d.y})`);

    allNodes.select<SVGRectElement>("rect.node-bg").transition().duration(300)
      .attr("fill", (d) => {
        if (d.node.isLoading) return LOADING_COLORS.fill;
        if (d.node.depth === 0) return ROOT_COLORS.fill;
        const sc = d.node.sentiment ? SENTIMENT_COLORS[d.node.sentiment] : null;
        return sc ? sc.fill : DEFAULT_COLORS.fill;
      })
      .attr("stroke", (d) => {
        const isHighlighted = highlightedPath.has(d.node.id);
        const isSelected = d.node.id === selectedNodeId;
        if (isSelected) return "#a78bfa";
        if (d.node.isLoading) return LOADING_COLORS.stroke;
        if (d.node.depth === 0) return ROOT_COLORS.stroke;
        const sc = d.node.sentiment ? SENTIMENT_COLORS[d.node.sentiment] : null;
        const base = sc ? sc.stroke : DEFAULT_COLORS.stroke;
        return isHighlighted ? "#a78bfa" : base;
      })
      .attr("stroke-width", (d) =>
        d.node.id === selectedNodeId || highlightedPath.has(d.node.id) ? 2 : 1.5
      );

    allNodes.select<SVGRectElement>("rect.node-glow").transition().duration(300)
      .attr("stroke", (d) => {
        if (d.node.isLoading) return LOADING_COLORS.glow;
        if (d.node.depth === 0) return ROOT_COLORS.glow;
        const sc = d.node.sentiment ? SENTIMENT_COLORS[d.node.sentiment] : null;
        return sc ? sc.glow : DEFAULT_COLORS.glow;
      })
      .attr("stroke-width", (d) =>
        d.node.id === selectedNodeId ? 3 : 1.5
      );

    allNodes.select<SVGTextElement>("text.node-label")
      .text((d) => {
        const txt = d.node.summary;
        return txt.length > 22 ? txt.slice(0, 20) + "…" : txt;
      });

    allNodes.select<SVGTextElement>("text.node-prob")
      .text((d) => {
        if (!d.node.probability) return "";
        return PROB_SYMBOLS[d.node.probability] || "";
      })
      .attr("fill", (d) => {
        if (!d.node.sentiment) return "#5a6d9a";
        const sc = SENTIMENT_COLORS[d.node.sentiment];
        return sc ? sc.stroke : "#5a6d9a";
      });

    allNodes.select<SVGTextElement>("text.node-badge")
      .text((d) => {
        const count = getDescendantCount(d.node.id);
        if (count === 0) return "";
        return `${count} branch${count !== 1 ? "es" : ""}`;
      });

    const loadingGroups = allNodes.select<SVGGElement>("g.loading-indicator");
    loadingGroups.selectAll("*").remove();
    loadingGroups.filter((d) => d.node.isLoading).each(function () {
      const lg = d3.select(this);
      lg.append("circle")
        .attr("r", 8)
        .attr("fill", "none")
        .attr("stroke", "#8494b8")
        .attr("stroke-width", 2)
        .attr("stroke-dasharray", "12 12")
        .attr("opacity", 0.7);

      const animate = lg.select("circle");
      function spin() {
        animate.attr("transform", "rotate(0)")
          .transition().duration(1000).ease(d3.easeLinear)
          .attr("transform", "rotate(360)")
          .on("end", spin);
      }
      spin();
    });

    if (!hasInitialZoom.current && nodes.length > 0 && zoomRef.current) {
      hasInitialZoom.current = true;
      const svgEl = svgRef.current!;
      const bounds = svgEl.getBoundingClientRect();
      const minX = Math.min(...nodes.map(n => n.x)) - 60;
      const minY = Math.min(...nodes.map(n => n.y)) - 60;
      const maxX = Math.max(...nodes.map(n => n.x + NODE_WIDTH)) + 60;
      const maxY = Math.max(...nodes.map(n => n.y + NODE_HEIGHT)) + 60;
      const treeW = maxX - minX;
      const treeH = maxY - minY;
      const scale = Math.min(bounds.width / treeW, bounds.height / treeH, 1);
      const tx = (bounds.width - treeW * scale) / 2 - minX * scale;
      const ty = (bounds.height - treeH * scale) / 2 - minY * scale;

      svg.transition().duration(600).call(
        zoomRef.current.transform,
        d3.zoomIdentity.translate(tx, ty).scale(scale),
      );
    }
  }, [
    root,
    selectedNodeId,
    hoveredNodeId,
    expandNode,
    collapseNode,
    setSelectedNode,
    setHoveredNode,
    getHighlightedPath,
    getDescendantCount,
  ]);

  return (
    <svg
      ref={svgRef}
      className="h-full w-full"
      style={{ background: "transparent" }}
    />
  );
}
