/**
 * MetricsRail Component - Right-side stats and action buttons.
 */

import React from 'react';
import {
  FolderOpen,
  Download,
  FileText,
  MessageSquare,
  Trash2,
  RefreshCw,
} from 'lucide-react';
import { clsx } from '../lib/utils';

interface MetricsRailProps {
  projectStats?: {
    totalFiles: number;
    totalLoc: number;
    totalFunctions: number;
    avgComplexity: number;
  };
  fileStats?: {
    loc: number;
    functions: number;
    complexity: string;
  };
  onIngest: () => void;
  onGenerateDocs: () => void;
  onOpenChat: () => void;
  onClearCache: () => void;
  isLoading?: boolean;
}

export function MetricsRail({
  projectStats,
  fileStats,
  onIngest,
  onGenerateDocs,
  onOpenChat,
  onClearCache,
  isLoading,
}: MetricsRailProps) {
  return (
    <div className="h-full flex flex-col border-l border-border bg-background">
      {/* Project Stats */}
      {projectStats && (
        <div className="p-4 border-b border-border">
          <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-3">
            Project Stats
          </h3>
          <div className="space-y-3">
            <StatRow label="Files" value={projectStats.totalFiles} />
            <StatRow label="Lines of Code" value={projectStats.totalLoc.toLocaleString()} />
            <StatRow label="Functions" value={projectStats.totalFunctions} />
            <StatRow label="Avg Complexity" value={projectStats.avgComplexity.toFixed(1)} />
          </div>
        </div>
      )}

      {/* File Stats */}
      {fileStats && (
        <div className="p-4 border-b border-border">
          <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-3">
            File Stats
          </h3>
          <div className="space-y-3">
            <StatRow label="Lines" value={fileStats.loc} />
            <StatRow label="Functions" value={fileStats.functions} />
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Complexity</span>
              <span
                className={clsx(
                  'text-sm font-medium',
                  fileStats.complexity === 'low' && 'text-green-600',
                  fileStats.complexity === 'medium' && 'text-amber-600',
                  fileStats.complexity === 'high' && 'text-red-600'
                )}
              >
                {fileStats.complexity}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="p-4 flex-1">
        <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-3">
          Actions
        </h3>
        <div className="space-y-2">
          <ActionButton
            icon={<FolderOpen className="w-4 h-4" />}
            label="Ingest Repository"
            onClick={onIngest}
            disabled={isLoading}
          />
          <ActionButton
            icon={<FileText className="w-4 h-4" />}
            label="Generate Docs"
            onClick={onGenerateDocs}
            disabled={!fileStats || isLoading}
          />
          <ActionButton
            icon={<MessageSquare className="w-4 h-4" />}
            label="Chat About File"
            onClick={onOpenChat}
            disabled={!fileStats || isLoading}
          />
          <ActionButton
            icon={<RefreshCw className="w-4 h-4" />}
            label="Refresh Analysis"
            onClick={() => window.location.reload()}
            disabled={isLoading}
          />
          <ActionButton
            icon={<Trash2 className="w-4 h-4" />}
            label="Clear Cache"
            onClick={onClearCache}
            variant="danger"
            disabled={isLoading}
          />
        </div>
      </div>
    </div>
  );
}

function StatRow({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-medium">{value}</span>
    </div>
  );
}

function ActionButton({
  icon,
  label,
  onClick,
  disabled,
  variant = 'default',
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  variant?: 'default' | 'danger';
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={clsx(
        'w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm transition-colors',
        variant === 'default' &&
          'bg-accent text-accent-foreground hover:bg-accent/80 disabled:opacity-50',
        variant === 'danger' &&
          'bg-destructive/10 text-destructive hover:bg-destructive/20 disabled:opacity-50'
      )}
    >
      {icon}
      {label}
    </button>
  );
}

export default MetricsRail;
