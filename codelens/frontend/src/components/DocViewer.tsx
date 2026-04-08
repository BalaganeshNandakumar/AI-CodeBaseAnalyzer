/**
 * DocViewer Component - Markdown preview with export functionality.
 */

import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Download, Copy, Check } from 'lucide-react';
import { clsx } from '../lib/utils';
import useStream from '../hooks/useStream';

interface DocViewerProps {
  fileHash: string;
  fileName: string;
}

export function DocViewer({ fileHash, fileName }: DocViewerProps) {
  const [generated, setGenerated] = useState('');
  const [copied, setCopied] = useState(false);
  const { output, streaming, error, start, clear } = useStream();

  const handleGenerate = () => {
    clear();
    setGenerated('');
    start('/api/docs/generate', {
      file_hash: fileHash,
      format: 'markdown',
    });
  };

  // Update generated content as stream progresses
  React.useEffect(() => {
    if (output && !streaming) {
      setGenerated(output);
    } else if (streaming) {
      setGenerated(output);
    }
  }, [output, streaming]);

  const handleCopy = async () => {
    if (generated) {
      await navigator.clipboard.writeText(generated);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleExport = () => {
    if (generated) {
      const blob = new Blob([generated], { type: 'text/markdown' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${fileName.replace(/\.[^.]+$/, '')}.md`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-border">
        <h3 className="font-semibold">Documentation</h3>
        <div className="flex items-center gap-2">
          {!generated ? (
            <button
              onClick={handleGenerate}
              disabled={streaming}
              className="px-3 py-1.5 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
            >
              {streaming ? 'Generating...' : 'Generate Docs'}
            </button>
          ) : (
            <>
              <button
                onClick={handleCopy}
                className="p-1.5 rounded-md hover:bg-accent text-muted-foreground"
                title="Copy to clipboard"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              </button>
              <button
                onClick={handleExport}
                className="p-1.5 rounded-md hover:bg-accent text-muted-foreground"
                title="Download as .md"
              >
                <Download className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  setGenerated('');
                  clear();
                }}
                className="px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground"
              >
                Clear
              </button>
            </>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4">
        {!generated && !streaming && (
          <div className="text-center text-muted-foreground text-sm mt-8">
            <p>Click "Generate Docs" to create Markdown documentation</p>
            <p className="mt-2 text-xs">
              Documentation includes overview, exported symbols, dependencies, and usage examples.
            </p>
          </div>
        )}

        {streaming && !generated && (
          <div className="flex items-center justify-center mt-8">
            <div className="flex gap-2">
              <span className="w-3 h-3 bg-primary rounded-full animate-bounce" />
              <span className="w-3 h-3 bg-primary rounded-full animate-bounce [animation-delay: 0.1s]" />
              <span className="w-3 h-3 bg-primary rounded-full animate-bounce [animation-delay: 0.2s]" />
            </div>
          </div>
        )}

        {generated && (
          <div className="prose prose-sm dark:prose-invert max-w-none">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {generated}
            </ReactMarkdown>
          </div>
        )}

        {error && (
          <div className="text-red-500 text-sm text-center mt-8">{error}</div>
        )}
      </div>
    </div>
  );
}

export default DocViewer;
