export const methods = {
  input_output: ['Input–Output', 'One direct strategy and one measured attempt.'],
  cot: ['Chain of Thought', 'Structured decision stages guide a single attempt.'],
  few_shot: ['Few-Shot CoT', 'Three measured examples inform the strategy.'],
  self_consistency: ['CoT + Self-Consistency', 'Independent proposals are grouped by agreement.'],
  tree_of_thought: ['Tree of Thought', 'Measured branches compete for selection.'],
  react: ['ReAct', 'Each measured result informs the next action.'],
  react_reflection: ['ReAct + Reflection', 'Independent criticism helps revise a measured failure.'],
} as const
export type Method = keyof typeof methods

export const agents = {
  analysis: { name: 'Image Analysis', short: 'Analysis', color: '#3A7099', role: 'Profiles the original and retrieves relevant experience.', tools: ['Inspect image', 'Analyze complexity'] },
  compression: { name: 'Compression', short: 'Compression', color: '#555F98', role: 'Validates encoding parameters and creates candidate files.', tools: ['Encode JPEG', 'Encode PNG', 'Encode WebP'] },
  quality: { name: 'Quality Evaluation', short: 'Quality', color: '#397A67', role: 'Measures decoded images and checks user constraints.', tools: ['Measure SSIM', 'Measure PSNR', 'Verify transparency'] },
  optimization: { name: 'Optimization', short: 'Optimization', color: '#946E36', role: 'Selects actions, compares candidates and updates strategy.', tools: ['Plan strategy', 'Rank candidates'] },
  reflection: { name: 'Reflection', short: 'Reflection', color: '#78649A', role: 'Diagnoses measured weaknesses and recommends corrections.', tools: ['Review failure'] },
} as const
export type AgentId = keyof typeof agents
export const agentIds = Object.keys(agents) as AgentId[]

export type Budget = { max_attempts: number; max_llm_calls: number; max_tools: number; timeout_seconds: number }
export const defaultBudget: Budget = { max_attempts: 5, max_llm_calls: 12, max_tools: 40, timeout_seconds: 180 }
export type Objective = {
  goal: 'max_quality' | 'min_size'; target_bytes: number | null; minimum_ssim: number;
  output_format: 'AUTO' | 'JPEG' | 'PNG' | 'WEBP'; preserve_resolution: boolean;
  preserve_transparency: boolean; episodic_memory: boolean; method: Method; budget: Budget;
}
export const defaults: Objective = {
  goal: 'max_quality', target_bytes: null, minimum_ssim: 0.90, output_format: 'AUTO',
  preserve_resolution: true, preserve_transparency: true, episodic_memory: true,
  method: 'react_reflection', budget: defaultBudget,
}
export type Profile = { name: string; format: string; bytes: number; width: number; height: number; transparent: boolean; entropy?: number; edge_density?: number; category?: string; sha256?: string }
export type ImageRecord = { id: string; role: 'original' | 'candidate'; profile: Profile }
export type Strategy = { format: string; quality: number; scale_percent: number; lossless: boolean; effort: number; progressive?: boolean }
export type Quality = {
  bytes: number; ssim: number; psnr: number | null; psnr_infinite: boolean; width: number; height: number;
  format: string; alpha_preserved: boolean; retention: number; reduction_pct: number; ratio: number;
  checks: Record<string, boolean>; valid: boolean; safe: boolean; failed_constraints: string[];
}
export type Attempt = { image_id: string; strategy: Strategy; metrics: Quality; iteration: number }
export type RunResult = {
  candidate: Attempt | null; reason: string; status: string; error?: string | null; model?: string;
  correct: boolean; duration_ms: number; tool_calls: number; llm_calls: number; reasoning_steps: number;
  attempt_count: number; candidate_count: number; branch_count: number; reflection_count: number;
  adaptation_count: number; total_tokens: number | null; source: string;
}
export type Session = {
  id: string; status: string; created_at: string; objective: Objective | null; result: RunResult | null;
  images: ImageRecord[]; source: string;
}
export type EventRow = {
  id: string; session_id: string; sequence: number; timestamp: string; type: string;
  agent_id: AgentId | null; iteration: number | null; correlation_id: string | null;
  source: string; summary: string; payload: Record<string, unknown>;
}
export type Dataset = { id: string; label: string; split: string; provenance: string; profile: Profile; objective: Objective }
export type Experience = {
  id: string; session_id: string | null; created_at: string;
  data: { profile: Profile; strategy: Strategy; measurements: Quality; lesson: string; successful: boolean };
}
export type Comparison = {
  method: Method; label: string; runs: number; correctness: number | null; consistency: number | null;
  duration_ms: number | null; reasoning_steps: number | null; llm_calls: number | null; tool_calls: number | null;
  total_tokens: number | null; attempt_count: number | null; branch_count: number | null; candidate_count: number | null;
  reflection_count: number | null; adaptation_count: number | null; strategy_agreement: number | null;
  size_sd: number | null; ssim_sd: number | null;
}
export type Trial = { id: string; case_id: string; method: Method; repetition: number; session_id: string | null; result: RunResult | null }
export type Evaluation = { id: string; created_at: string; status: string; config: { name: string; model: string; source: string; case_ids: string[]; methods: Method[]; repetitions: number }; finished: number; total: number; comparison: Comparison[]; trials: Trial[] }
export type Settings = {
  configured: boolean; model: string; storage_bytes: number; default_ssim: number; source: string;
  memory_enabled: boolean; reduced_motion: boolean; default_budget: Budget;
}

export const terminal = new Set(['SUCCEEDED', 'UNMET_CONSTRAINTS', 'FAILED', 'CANCELLED'])
export const running = new Set(['RUNNING', 'QUEUED'])
export const labels: Record<string, string> = { SUCCEEDED: 'Succeeded', UNMET_CONSTRAINTS: 'Objective unmet', CANCELLED: 'Cancelled', FAILED: 'Failed', READY: 'Ready', CREATED: 'Draft', QUEUED: 'Queued', RUNNING: 'Running', COMPLETED: 'Completed', INTERRUPTED: 'Interrupted' }
export const errorText = (error: unknown) => error instanceof Error ? error.message : String(error)
export const titleCase = (value: string) => value.replaceAll('_', ' ').toLowerCase().replace(/^./, (letter) => letter.toUpperCase())
export function formatBytes(size?: number) {
  if (size === undefined) return '—'
  if (size < 1024) return `${size} B`
  if (size < 1024 ** 2) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / 1024 ** 2).toFixed(2)} MB`
}
export const compactNumber = (value?: number | null, digits = 2) => value == null ? '—' : value.toFixed(digits)
export const percent = (value?: number | null) => value == null ? '—' : `${value.toFixed(1)}%`
export const duration = (ms?: number | null) => ms == null ? '—' : ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${Math.round(ms)} ms`
export const date = (value: string) => new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
export const clock = (value: string) => new Date(value).toLocaleTimeString(undefined, { hour12: false })
