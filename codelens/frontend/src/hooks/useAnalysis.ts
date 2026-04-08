/**
 * SWR-based hook for fetching and caching analysis data.
 */

import useSWR, { mutate as mutateSWR } from 'swr';
import api, { FileAnalysis, FileTreeNode } from '../api/client';

interface UseAnalysisReturn {
  // File tree
  projectTree: {
    data: FileTreeNode[] | null;
    isLoading: boolean;
    error: Error | null;
    mutate: () => void;
  };

  // File analysis
  fileAnalysis: {
    data: FileAnalysis | null;
    isLoading: boolean;
    error: Error | null;
    mutate: () => void;
  };

  // Project summary
  projectSummary: {
    data: unknown | null;
    isLoading: boolean;
    error: Error | null;
  };
}

export function useAnalysis(projectId?: number, fileHash?: string): UseAnalysisReturn {
  // Fetch project tree
  const {
    data: projectTreeData,
    isLoading: isTreeLoading,
    error: treeError,
    mutate: mutateTree,
  } = useSWR(
    projectId ? `/projects/${projectId}/tree` : null,
    () => api.getProjectTree(projectId!),
    {
      revalidateOnFocus: false,
      dedupingInterval: 5000,
    }
  );

  // Fetch file analysis
  const {
    data: fileAnalysisData,
    isLoading: isAnalysisLoading,
    error: analysisError,
    mutate: mutateAnalysis,
  } = useSWR(
    fileHash ? `/files/${fileHash}` : null,
    () => api.getFileAnalysis(fileHash!),
    {
      revalidateOnFocus: false,
      dedupingInterval: 30000, // Cache for 30 seconds
    }
  );

  // Fetch project summary
  const {
    data: projectSummaryData,
    isLoading: isSummaryLoading,
    error: summaryError,
  } = useSWR(
    projectId ? `/graph/${projectId}/summary` : null,
    () => api.getProjectSummary(projectId!),
    {
      revalidateOnFocus: false,
      dedupingInterval: 60000, // Cache for 1 minute
    }
  );

  return {
    projectTree: {
      data: projectTreeData || null,
      isLoading: isTreeLoading,
      error: treeError,
      mutate: mutateTree,
    },
    fileAnalysis: {
      data: fileAnalysisData || null,
      isLoading: isAnalysisLoading,
      error: analysisError,
      mutate: mutateAnalysis,
    },
    projectSummary: {
      data: projectSummaryData || null,
      isLoading: isSummaryLoading,
      error: summaryError,
    },
  };
}

/**
 * Hook for managing chat history.
 */
export function useChatHistory(fileHash?: string) {
  const { data, isLoading, error, mutate } = useSWR(
    fileHash ? `/chat/${fileHash}/history` : null,
    () => api.getChatHistory(fileHash!),
    {
      dedupingInterval: 1000,
    }
  );

  const clearHistory = async () => {
    if (fileHash) {
      await api.clearChatHistory(fileHash);
      mutate({ history: [] });
    }
  };

  return {
    history: data?.history || [],
    isLoading,
    error,
    clearHistory,
    mutate,
  };
}

export default useAnalysis;
