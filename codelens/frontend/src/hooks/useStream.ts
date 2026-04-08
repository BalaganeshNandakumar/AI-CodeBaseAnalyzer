/**
 * Hook for handling SSE streaming from the backend.
 */

import { useState, useCallback, useRef } from 'react';

interface UseStreamReturn {
  output: string;
  streaming: boolean;
  error: string | null;
  start: (url: string, body: unknown) => Promise<void>;
  stop: () => void;
  clear: () => void;
}

export function useStream(): UseStreamReturn {
  const [output, setOutput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const start = useCallback(async (url: string, body: unknown) => {
    // Cancel any existing stream
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    setOutput('');
    setStreaming(true);
    setError(null);

    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: abortController.signal,
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('ReadableStream not supported');
      }

      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          break;
        }

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);

            if (data === '[DONE]') {
              setStreaming(false);
              return;
            }

            if (data.startsWith('[ERROR]')) {
              setError(data.slice(9));
              setStreaming(false);
              return;
            }

            setOutput(prev => prev + data);
          }
        }
      }

      setStreaming(false);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        // Stream was manually cancelled
        setStreaming(false);
      } else {
        setError(err instanceof Error ? err.message : 'Unknown error');
        setStreaming(false);
      }
    } finally {
      abortControllerRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  const clear = useCallback(() => {
    setOutput('');
    setError(null);
  }, []);

  return {
    output,
    streaming,
    error,
    start,
    stop,
    clear,
  };
}

export default useStream;
