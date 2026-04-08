/**
 * AnalysisPanel Component - Main 3-tab analysis view.
 */

import React, { useState } from 'react';
import { FileCode, Brain, BookOpen } from 'lucide-react';
import { clsx } from '../lib/utils';
import { FileAnalysis, FunctionMeta } from '../api/client';
import useStream from '../hooks/useStream';

interface AnalysisPanelProps {
  file: FileAnalysis | null;
  onExplainFunction: (fn: FunctionMeta) => void;
}

type Tab = 'overview' | 'functions' | 'docs';

export function AnalysisPanel({ file, onExplainFunction }: AnalysisPanelProps) {
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const { output: explanation, streaming, start: startExplanation } = useStream();

  if (!file) {
    return (
      <div className="h-full flex items-center justify-center text-muted-foreground text-sm">
        Select a file to view analysis
      </div>
    );
  }

  const handleExplainFile = () => {
    startExplanation('/api/explain', { file_hash: file.hash });
  };

  return (
    <div className="h-full flex flex-col">
      {/* Tab headers */}
      <div className="flex border-b border-border">
        <button
          className={clsx(
            'flex items-center gap-2 px-4 py-2 text-sm font-medium transition-colors',
            activeTab === 'overview'
              ? 'text-primary border-b-2 border-primary'
              : 'text-muted-foreground hover:text-foreground'
          )}
          onClick={() => setActiveTab('overview')}
        >
          <FileCode className="w-4 h-4" />
          Overview
        </button>
        <button
          className={clsx(
            'flex items-center gap-2 px-4 py-2 text-sm font-medium transition-colors',
            activeTab === 'functions'
              ? 'text-primary border-b-2 border-primary'
              : 'text-muted-foreground hover:text-foreground'
          )}
          onClick={() => setActiveTab('functions')}
        >
          <Brain className="w-4 h-4" />
          Functions
        </button>
        <button
          className={clsx(
            'flex items-center gap-2 px-4 py-2 text-sm font-medium transition-colors',
            activeTab === 'docs'
              ? 'text-primary border-b-2 border-primary'
              : 'text-muted-foreground hover:text-foreground'
          )}
          onClick={() => setActiveTab('docs')}
        >
          <BookOpen className="w-4 h-4" />
          Docs
        </button>
      </div>

      {/* Tab content */}
      <div className="flex-1 overflow-y-auto p-4" role="tabpanel">
        {activeTab === 'overview' && (
          <div className="space-y-4">
            {/* File info */}
            <div className="rounded-lg border border-border bg-card p-4">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold text-lg">{file.path}</h3>
                  <p className="text-sm text-muted-foreground mt-1">
                    {file.language} • {file.loc} lines • {(file.size / 1024).toFixed(1)} KB
                  </p>
                </div>
                {file.complexity && <ComplexityBadge level={file.complexity} />}
              </div>

              {file.summary && (
                <p className="text-sm text-muted-foreground mt-3 leading-relaxed">
                  {file.summary}
                </p>
              )}

              {file.purpose && (
                <div className="mt-3">
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Purpose
                  </span>
                  <p className="text-sm mt-1">{file.purpose}</p>
                </div>
              )}

              {file.patterns && file.patterns.length > 0 && (
                <div className="mt-3">
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Patterns
                  </span>
                  <div className="flex flex-wrap gap-2 mt-1">
                    {file.patterns.map((pattern, i) => (
                      <span
                        key={i}
                        className="text-xs px-2 py-1 rounded-md bg-accent text-accent-foreground"
                      >
                        {pattern}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <button
                onClick={handleExplainFile}
                disabled={streaming}
                className="mt-4 text-sm text-primary hover:underline disabled:opacity-50"
              >
                {streaming ? 'Analyzing...' : 'AI Explain →'}
              </button>

              {explanation && (
                <div className="mt-4 p-3 rounded-md bg-muted text-sm whitespace-pre-wrap font-mono">
                  {explanation}
                </div>
              )}
            </div>

            {/* Imports */}
            {file.imports && file.imports.length > 0 && (
              <div className="rounded-lg border border-border bg-card p-4">
                <h4 className="font-medium mb-2">Imports</h4>
                <div className="space-y-1">
                  {file.imports.map((imp, i) => (
                    <code key={i} className="block text-sm text-muted-foreground font-mono">
                      {imp}
                    </code>
                  ))}
                </div>
              </div>
            )}

            {/* Classes */}
            {file.classes && file.classes.length > 0 && (
              <div className="rounded-lg border border-border bg-card p-4">
                <h4 className="font-medium mb-2">Classes</h4>
                <div className="space-y-2">
                  {file.classes.map((cls, i) => (
                    <div key={i} className="flex items-center justify-between">
                      <code className="text-sm font-mono text-primary">{cls.name}</code>
                      <span className="text-xs text-muted-foreground">
                        lines {cls.start_line + 1}-{cls.end_line + 1}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'functions' && (
          <div className="space-y-3">
            {file.functions && file.functions.length > 0 ? (
              file.functions.map((fn, i) => (
                <FunctionCard key={i} fn={fn} onExplain={() => onExplainFunction(fn)} />
              ))
            ) : (
              <p className="text-muted-foreground text-sm">No functions found</p>
            )}
          </div>
        )}

        {activeTab === 'docs' && (
          <div className="prose prose-sm dark:prose-invert max-w-none">
            <p className="text-muted-foreground">
              Click "Generate Docs" to create documentation for this file.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function ComplexityBadge({ level }: { level: 'low' | 'medium' | 'high' }) {
  const colors = {
    low: 'bg-green-50 text-green-800 border-green-200 dark:bg-green-900/20 dark:text-green-400 dark:border-green-800',
    medium:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-800',
    high:
      'bg-red-50 text-red-800 border-red-200 dark:bg-red-900/20 dark:text-red-400 dark:border-red-800',
  };

  return (
    <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${colors[level]}`}>
      {level.charAt(0).toUpperCase() + level.slice(1)} Complexity
    </span>
  );
}

function FunctionCard({ fn, onExplain }: { fn: FunctionMeta; onExplain: () => void }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="font-mono text-sm font-medium text-primary truncate">{fn.name}</p>
          <p className="font-mono text-xs text-muted-foreground mt-0.5 truncate">{fn.signature}</p>
        </div>
        <ComplexityBadge
          level={fn.complexity < 5 ? 'low' : fn.complexity < 10 ? 'medium' : 'high'}
        />
      </div>

      {fn.plain_english && (
        <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
          {fn.plain_english}
        </p>
      )}

      <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
        <span>Lines {fn.start_line + 1}-{fn.end_line + 1}</span>
        <span>Complexity: {fn.complexity}</span>
      </div>

      <button
        onClick={onExplain}
        className="mt-3 text-xs text-primary hover:underline"
      >
        Explain this function →
      </button>
    </div>
  );
}

export default AnalysisPanel;
