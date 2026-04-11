/**
 * Typed API client for CodeLens backend.
 */

const API_BASE = 'http://localhost:8000/api';

type RequestOptions = {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
};

async function request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, headers = {} } = options;

  const response = await fetch(`${API_BASE}${endpoint}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`API Error: ${response.status} - ${error}`);
  }

  return response.json();
}

export interface IngestRequest {
  source_type: 'github' | 'zip';
  value: string;
}

export interface IngestResponse {
  job_id: number;
}

export interface JobStatusResponse {
  job_id: number;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  progress: number;
  current_file: string | null;
  project_id: number | null;
  error_message: string | null;
}

export interface FileTreeNode {
  name: string;
  type: 'file' | 'directory';
  hash?: string;
  loc?: number;
  language?: string;
  children?: FileTreeNode[];
}

export interface FunctionMeta {
  name: string;
  signature: string;
  start_line: number;
  end_line: number;
  complexity: number;
  plain_english?: string;
  params?: Array<{ name: string; description: string }>;
  returns?: string;
  complexity_reason?: string;
  potential_issues?: string[];
}

export interface FileAnalysis {
  hash: string;
  path: string;
  language: string;
  size: number;
  loc: number;
  summary?: string;
  purpose?: string;
  patterns?: string[];
  complexity?: 'low' | 'medium' | 'high';
  functions?: FunctionMeta[];
  imports?: string[];
  classes?: Array<{ name: string; start_line: number; end_line: number }>;
}

export interface GraphNode {
  id: string;
  type: 'file' | 'function' | 'class';
  label: string;
  file_hash?: string;
}

export interface GraphEdge {
  source: string;
  target: string;
  type: 'imports' | 'calls' | 'defines';
}

export interface GraphResponse {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export const api = {
  // Ingest
  ingest: (data: IngestRequest): Promise<IngestResponse> =>
    request<IngestResponse>('/ingest', { method: 'POST', body: data }),

  getJobStatus: (jobId: number): Promise<JobStatusResponse> =>
    request<JobStatusResponse>(`/ingest/${jobId}`),

  // Files
  getProjectTree: (projectId: number): Promise<FileTreeNode[]> =>
    request<FileTreeNode[]>(`/files/projects/${projectId}/tree`),

  getFileAnalysis: (fileHash: string): Promise<FileAnalysis> =>
    request<FileAnalysis>(`/files/${fileHash}`),

  getFileContent: (fileHash: string): Promise<{ content: string; path: string; language: string }> =>
    request(`/files/${fileHash}/content`),

  // AI Endpoints (SSE - handled separately)
  explainFile: (fileHash: string, context?: string): string =>
    `/api/explain`,

  explainFunction: (fileHash: string, functionName: string): string =>
    `/api/explain/function`,

  generateDocs: (fileHash: string, format: 'markdown' | 'html' | 'json' = 'markdown'): string =>
    `/api/docs/generate`,

  chat: (fileHash: string): string =>
    `/api/chat`,

  getChatHistory: (fileHash: string): Promise<{ history: ChatMessage[] }> =>
    request(`/chat/${fileHash}/history`),

  clearChatHistory: (fileHash: string): Promise<{ message: string }> =>
    request(`/chat/${fileHash}/history`, { method: 'DELETE' }),

  // Graph
  getProjectGraph: (projectId: number): Promise<GraphResponse> =>
    request<GraphResponse>(`/graph/${projectId}`),

  getProjectSummary: (projectId: number): Promise<{
    project_id: number;
    name: string;
    total_files: number;
    total_loc: number;
    total_functions: number;
    avg_complexity: number;
    complexity_distribution: { low: number; medium: number; high: number };
    language_distribution: Record<string, number>;
  }> =>
    request(`/graph/${projectId}/summary`),
};

export default api;
