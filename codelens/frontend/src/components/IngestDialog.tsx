/**
 * IngestDialog Component - Modal for ingesting repositories.
 */

import React, { useState } from 'react';
import { X, Github, Upload } from 'lucide-react';
import { clsx } from '../lib/utils';
import api, { JobStatusResponse } from '../api/client';

interface IngestDialogProps {
  onClose: () => void;
  onIngestComplete: (jobId: number) => void;
}

type SourceType = 'github' | 'zip';

export function IngestDialog({ onClose, onIngestComplete }: IngestDialogProps) {
  const [sourceType, setSourceType] = useState<SourceType>('github');
  const [value, setValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<JobStatusResponse | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!value.trim()) return;

    setLoading(true);
    setError(null);

    try {
      const { job_id } = await api.ingest({ source_type: sourceType, value });

      // Start polling for job status
      pollJobStatus(job_id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to ingest');
      setLoading(false);
    }
  };

  const pollJobStatus = async (jobId: number) => {
    const poll = async () => {
      try {
        const status = await api.getJobStatus(jobId);
        setJobStatus(status);

        if (status.status === 'completed') {
          setLoading(false);
          onIngestComplete(jobId);
        } else if (status.status === 'failed') {
          setLoading(false);
          setError(status.error_message || 'Ingest failed');
        } else {
          // Continue polling
          setTimeout(poll, 1000);
        }
      } catch (err) {
        setLoading(false);
        setError(err instanceof Error ? err.message : 'Failed to check status');
      }
    };

    poll();
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={onClose}>
      <div
        className="w-full max-w-md bg-background border border-border rounded-lg shadow-xl text-foreground"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border">
          <h2 className="text-lg font-semibold">Ingest Repository</h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-md hover:bg-accent text-muted-foreground"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-4">
          {/* Source type selector */}
          <div className="flex gap-2 mb-4">
            <button
              type="button"
              onClick={() => setSourceType('github')}
              className={clsx(
                'flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-md border transition-colors',
                sourceType === 'github'
                  ? 'border-primary bg-accent text-primary'
                  : 'border-border hover:bg-accent'
              )}
            >
              <Github className="w-4 h-4" />
              GitHub
            </button>
            <button
              type="button"
              onClick={() => setSourceType('zip')}
              className={clsx(
                'flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-md border transition-colors',
                sourceType === 'zip'
                  ? 'border-primary bg-accent text-primary'
                  : 'border-border hover:bg-accent'
              )}
            >
              <Upload className="w-4 h-4" />
              ZIP Upload
            </button>
          </div>

          {/* Input field */}
          {sourceType === 'github' ? (
            <div>
              <label className="block text-sm font-medium mb-2">
                GitHub Repository URL
              </label>
              <input
                type="url"
                value={value}
                onChange={e => setValue(e.target.value)}
                placeholder="https://github.com/owner/repo"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                disabled={loading}
              />
            </div>
          ) : (
            <div>
              <label className="block text-sm font-medium mb-2">
                ZIP File Path
              </label>
              <input
                type="text"
                value={value}
                onChange={e => setValue(e.target.value)}
                placeholder="/path/to/file.zip"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                disabled={loading}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Note: ZIP upload requires the file to be extracted first.
              </p>
            </div>
          )}

          {/* Error message */}
          {error && (
            <div className="mt-3 p-2 rounded-md bg-destructive/10 text-destructive text-sm">
              {error}
            </div>
          )}

          {/* Progress */}
          {jobStatus && jobStatus.status === 'in_progress' && (
            <div className="mt-4">
              <div className="flex items-center justify-between text-sm mb-1">
                <span className="text-muted-foreground">Processing...</span>
                <span className="font-medium">{jobStatus.progress}%</span>
              </div>
              <div className="h-2 bg-accent rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary transition-all"
                  style={{ width: `${jobStatus.progress}%` }}
                />
              </div>
              {jobStatus.current_file && (
                <p className="text-xs text-muted-foreground mt-2 truncate">
                  {jobStatus.current_file}
                </p>
              )}
            </div>
          )}

          {/* Submit button */}
          <button
            type="submit"
            disabled={!value.trim() || loading}
            className="w-full mt-4 px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading && !jobStatus ? 'Starting...' : jobStatus?.status === 'completed' ? 'Complete!' : 'Ingest'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default IngestDialog;
