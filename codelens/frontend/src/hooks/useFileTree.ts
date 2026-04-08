/**
 * Hook for file tree state management.
 */

import { useState, useCallback, useMemo } from 'react';
import { FileTreeNode } from '../api/client';

interface UseFileTreeReturn {
  expandedNodes: Set<string>;
  selectedNode: FileTreeNode | null;
  toggleNode: (node: FileTreeNode) => void;
  selectNode: (node: FileTreeNode) => void;
  isExpanded: (node: FileTreeNode) => boolean;
  isSelected: (node: FileTreeNode) => boolean;
  flattenTree: (nodes: FileTreeNode[]) => FileTreeNode[];
}

export function useFileTree(): UseFileTreeReturn {
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set());
  const [selectedNode, setSelectedNode] = useState<FileTreeNode | null>(null);

  const getNodeKey = useCallback((node: FileTreeNode): string => {
    return `${node.type}:${node.name}`;
  }, []);

  const toggleNode = useCallback((node: FileTreeNode) => {
    const key = getNodeKey(node);
    setExpandedNodes(prev => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }, [getNodeKey]);

  const selectNode = useCallback((node: FileTreeNode) => {
    setSelectedNode(node);
  }, []);

  const isExpanded = useCallback((node: FileTreeNode): boolean => {
    return expandedNodes.has(getNodeKey(node));
  }, [expandedNodes, getNodeKey]);

  const isSelected = useCallback((node: FileTreeNode): boolean => {
    return selectedNode === node;
  }, [selectedNode]);

  const flattenTree = useCallback((nodes: FileTreeNode[], expanded: Set<string> = expandedNodes): FileTreeNode[] => {
    const result: FileTreeNode[] = [];

    for (const node of nodes) {
      result.push(node);

      if (node.type === 'directory' && node.children) {
        const key = `${node.type}:${node.name}`;
        if (expanded.has(key)) {
          result.push(...flattenTree(node.children, expanded));
        }
      }
    }

    return result;
  }, [expandedNodes]);

  return useMemo(() => ({
    expandedNodes,
    selectedNode,
    toggleNode,
    selectNode,
    isExpanded,
    isSelected,
    flattenTree,
  }), [
    expandedNodes,
    selectedNode,
    toggleNode,
    selectNode,
    isExpanded,
    isSelected,
    flattenTree,
  ]);
}

export default useFileTree;
