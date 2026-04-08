/**
 * FileTree Component - Virtualized file tree sidebar.
 * Uses react-window for handling 10k+ files without lag.
 */

import React, { useMemo } from 'react';
import { FixedSizeList as List } from 'react-window';
import { Folder, FolderOpen, File as FileIcon, ChevronRight } from 'lucide-react';
import { clsx } from 'clsx';
import { FileTreeNode } from '../api/client';
import useFileTree from '../hooks/useFileTree';

interface FileTreeProps {
  nodes: FileTreeNode[];
  onFileSelect: (node: FileTreeNode) => void;
  selectedHash?: string;
}

interface RowProps {
  index: number;
  style: React.CSSProperties;
  data: {
    flatNodes: FileTreeNode[];
    expandedNodes: Set<string>;
    toggleNode: (node: FileTreeNode) => void;
    onFileSelect: (node: FileTreeNode) => void;
    selectedHash?: string;
  };
}

const ROW_HEIGHT = 28;

function FileTreeRow({ index, style, data }: RowProps) {
  const { flatNodes, expandedNodes, toggleNode, onFileSelect, selectedHash } = data;
  const node = flatNodes[index];

  if (!node) return null;

  const isDirectory = node.type === 'directory';
  const isExpanded = isDirectory && expandedNodes.has(`${node.type}:${node.name}`);
  const isSelected = node.hash === selectedHash;

  const handleClick = () => {
    if (isDirectory) {
      toggleNode(node);
    } else {
      onFileSelect(node);
    }
  };

  return (
    <div
      style={style}
      className={clsx(
        'flex items-center gap-1 px-2 cursor-pointer hover:bg-accent transition-colors',
        isSelected && 'bg-accent'
      )}
      onClick={handleClick}
      role="treeitem"
      aria-expanded={isDirectory ? isExpanded : undefined}
      aria-selected={isSelected}
    >
      {/* Indentation based on depth */}
      <div
        className="flex items-center gap-1 flex-1 min-w-0"
        style={{ paddingLeft: `${Math.max(0, (style.left as number) - 40) / 20}px` }}
      >
        {isDirectory ? (
          <>
            <ChevronRight
              className={clsx(
                'w-4 h-4 text-muted-foreground transition-transform flex-shrink-0',
                isExpanded && 'rotate-90'
              )}
            />
            {isExpanded ? (
              <FolderOpen className="w-4 h-4 text-amber-500 flex-shrink-0" />
            ) : (
              <Folder className="w-4 h-4 text-amber-500 flex-shrink-0" />
            )}
          </>
        ) : (
          <>
            <div className="w-4 flex-shrink-0" /> {/* Spacer */}
            <FileIcon className="w-4 h-4 text-blue-500 flex-shrink-0" />
          </>
        )}

        <span
          className={clsx(
            'text-sm truncate',
            isSelected && 'font-medium text-primary'
          )}
          title={node.name}
        >
          {node.name}
        </span>

        {/* LOC badge for files */}
        {!isDirectory && node.loc !== undefined && (
          <span className="text-xs text-muted-foreground flex-shrink-0 ml-auto">
            {node.loc}
          </span>
        )}
      </div>
    </div>
  );
}

export function FileTree({ nodes, onFileSelect, selectedHash }: FileTreeProps) {
  const { expandedNodes, toggleNode, flattenTree } = useFileTree();

  const flatNodes = useMemo(() => flattenTree(nodes), [nodes, flattenTree]);

  const rowData = useMemo(
    () => ({
      flatNodes,
      expandedNodes,
      toggleNode,
      onFileSelect,
      selectedHash,
    }),
    [flatNodes, expandedNodes, toggleNode, onFileSelect, selectedHash]
  );

  if (!nodes || nodes.length === 0) {
    return (
      <div className="p-4 text-center text-muted-foreground text-sm">
        No files loaded. Ingest a repository to begin.
      </div>
    );
  }

  return (
    <div className="h-full overflow-hidden" role="tree">
      <List
        height={flatNodes.length * ROW_HEIGHT}
        itemCount={flatNodes.length}
        itemSize={ROW_HEIGHT}
        itemData={rowData}
        width="100%"
      >
        {FileTreeRow}
      </List>
    </div>
  );
}

export default FileTree;
