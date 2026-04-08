/**
 * CodeLens App - Main application layout.
 */

import React, { useState, useCallback } from 'react';
import { FolderOpen, Search, Command } from 'lucide-react';
import { clsx } from './lib/utils';
import { FileTreeNode, FileAnalysis } from './api/client';
import { useAnalysis } from './hooks/useAnalysis';
import FileTree from './components/FileTree';
import AnalysisPanel from './components/AnalysisPanel';
import MetricsRail from './components/MetricsRail';
import AiChat from './components/AiChat';
import DocViewer from './components/DocViewer';
import IngestDialog from './components/IngestDialog';

// Temporary: Use a hardcoded project ID for now
const DEFAULT_PROJECT_ID = 1;

export default function App() {
  const [selectedFile, setSelectedFile] = useState<FileTreeNode | null>(null);
  const [showIngest, setShowIngest] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [showDocViewer, setShowDocViewer] = useState(false);
  const [projectId, setProjectId] = useState<number | undefined>(undefined);

  const { projectTree, fileAnalysis } = useAnalysis(
    projectId,
    selectedFile?.hash
  );

  const handleFileSelect = useCallback((node: FileTreeNode) => {
    if (node.type === 'file') {
      setSelectedFile(node);
    }
  }, []);

  const handleIngestComplete = useCallback((jobId: number) => {
    console.log('Ingest complete:', jobId);
    setShowIngest(false);
    // For now, just refresh - in production we'd get the project_id from the job
    setProjectId(DEFAULT_PROJECT_ID);
  }, []);

  const handleExplainFunction = useCallback((fn: { name: string }) => {
    console.log('Explain function:', fn.name);
    // Would trigger SSE stream for function explanation
  }, []);

  // Keyboard shortcuts
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Cmd+P: Fuzzy search (not implemented yet)
      if ((e.metaKey || e.ctrlKey) && e.key === 'p') {
        e.preventDefault();
        // Open fuzzy search modal
        console.log('Open fuzzy search');
      }

      // Cmd+K: Command palette (not implemented yet)
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        // Open command palette
        console.log('Open command palette');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className={clsx('h-screen flex flex-col bg-background')}>
      {/* Top bar */}
      <header className="h-12 border-b border-border flex items-center justify-between px-4 flex-shrink-0">
        <div className="flex items-center gap-4">
          <h1 className="font-semibold text-lg">CodeLens</h1>
          <button
            onClick={() => setShowIngest(true)}
            className="flex items-center gap-2 px-3 py-1.5 text-sm rounded-md bg-accent text-accent-foreground hover:bg-accent/80 transition-colors"
          >
            <FolderOpen className="w-4 h-4" />
            Ingest
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            className="flex items-center gap-2 px-3 py-1.5 text-sm rounded-md border border-border hover:bg-accent transition-colors"
            title="Search files (Cmd+P)"
          >
            <Search className="w-4 h-4 text-muted-foreground" />
            <span className="text-muted-foreground">Search...</span>
            <kbd className="ml-2 px-1.5 py-0.5 text-xs bg-background rounded border">
              ⌘P
            </kbd>
          </button>
          <button
            className="flex items-center gap-2 px-3 py-1.5 text-sm rounded-md border border-border hover:bg-accent transition-colors"
            title="Command palette (Cmd+K)"
          >
            <Command className="w-4 h-4 text-muted-foreground" />
            <kbd className="px-1.5 py-0.5 text-xs bg-background rounded border">
              ⌘K
            </kbd>
          </button>
        </div>
      </header>

      {/* Main content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left sidebar - File tree */}
        <aside className="w-64 border-r border-border flex flex-col flex-shrink-0">
          <div className="p-3 border-b border-border">
            <h2 className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              Files
            </h2>
          </div>
          <div className="flex-1 overflow-y-auto">
            {projectTree.data ? (
              <FileTree
                nodes={projectTree.data}
                onFileSelect={handleFileSelect}
                selectedHash={selectedFile?.hash}
              />
            ) : (
              <div className="p-4 text-center text-muted-foreground text-sm">
                {projectId ? 'Loading files...' : 'No project loaded'}
              </div>
            )}
          </div>
        </aside>

        {/* Main panel - Analysis */}
        <main className="flex-1 flex flex-col min-w-0">
          {selectedFile ? (
            <AnalysisPanel
              file={fileAnalysis.data}
              onExplainFunction={handleExplainFunction}
            />
          ) : (
            <div className="h-full flex items-center justify-center text-muted-foreground">
              <div className="text-center">
                <FolderOpen className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p className="text-sm">Select a file to view analysis</p>
                <p className="text-xs mt-1">
                  Or ingest a repository to get started
                </p>
              </div>
            </div>
          )}
        </main>

        {/* Right rail - Metrics & Actions */}
        <aside className="w-56 flex-shrink-0">
          <MetricsRail
            projectStats={
              projectId
                ? {
                    totalFiles: 0,
                    totalLoc: 0,
                    totalFunctions: 0,
                    avgComplexity: 0,
                  }
                : undefined
            }
            fileStats={
              fileAnalysis.data
                ? {
                    loc: fileAnalysis.data.loc,
                    functions: fileAnalysis.data.functions?.length || 0,
                    complexity: fileAnalysis.data.complexity || 'low',
                  }
                : undefined
            }
            onIngest={() => setShowIngest(true)}
            onGenerateDocs={() => setShowDocViewer(true)}
            onOpenChat={() => setShowChat(true)}
            onClearCache={() => {
              localStorage.clear();
              window.location.reload();
            }}
            isLoading={projectTree.isLoading || fileAnalysis.isLoading}
          />
        </aside>
      </div>

      {/* Modals */}
      {showIngest && (
        <IngestDialog
          onClose={() => setShowIngest(false)}
          onIngestComplete={handleIngestComplete}
        />
      )}

      {showChat && selectedFile && (
        <AiChat
          fileHash={selectedFile.hash!}
          onClose={() => setShowChat(false)}
        />
      )}

      {showDocViewer && selectedFile && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
          onClick={() => setShowDocViewer(false)}
        >
          <div
            className="w-full max-w-4xl h-[80vh] bg-background border border-border rounded-lg shadow-xl overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            <DocViewer
              fileHash={selectedFile.hash!}
              fileName={selectedFile.name}
            />
          </div>
        </div>
      )}
    </div>
  );
}
