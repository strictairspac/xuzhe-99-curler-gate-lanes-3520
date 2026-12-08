export type InputValue = string | number
export type Field = { key: string; label: string; type: 'number' | 'text' | 'select'; unit?: string; min?: number; max?: number; step?: number; options?: string[] }
/**
 * 一条 Item 是一笔试推记录，不是一整个门位。
 * 同一门位下的多笔试推共享 gateId；attempt 保存这一笔的标记（甲、乙、单次…）。
 * 旧版数据只有 id、没有 gateId/attempt，读取时按 id 归并为门位并标记为「单次」。
 */
export type Item = { id: string; gateId: string; attempt: string; name: string; group: string; values: Record<string, InputValue>; note: string; adopted?: boolean }
export type Scenario = { name: string; description: string; values: Record<string, InputValue> }
export type Tone = 'good' | 'warn' | 'neutral'
export type Finding = { id: string; title: string; detail: string; value: string; tone: Tone }
export type Metric = { label: string; value: string; detail: string }
export type Mark = { label: string; value: number; limit?: number; group?: string }
export type PlotBlock = { x: number; y: number; width: number; height: number; label?: string; tone?: Tone }
export type PlotPath = { points: [number, number][]; tone?: Tone; color?: string; filled?: boolean }
export type PlotLayout = { width: number; height: number; blocks?: PlotBlock[]; paths?: PlotPath[] }
export type Plot = { title: string; unit: string; marks: Mark[]; variant: 'bars' | 'line' | 'range' | 'matrix' | 'stack'; layout?: PlotLayout }
export type GateStatus = 'usable' | 'margin' | 'short' | 'invalid'
/** 一笔试推的读数；clearance 只在直线段确实到达门线时给出，绝不借用其他试推的距离补足。 */
export type GateAttempt = {
  itemId: string
  label: string
  valid: boolean
  reached: boolean
  adopted: boolean
  depth: number | null
  width: number | null
  release: number | null
  heading: number | null
  clearance: number | null
  travel: number | null
  distance: number | null
  note: string
}
/** 每个门位一行的清单；门宽、偏移和方向都取自同一笔「采用试推」。 */
export type GateRow = {
  gateId: string
  name: string
  group: string
  status: GateStatus
  statusLabel: string
  /** 本门是否已有带班员指定的代表试推 */
  decided: boolean
  /** 尚未指定，且本门多笔试推读数不一致，需带班员定笔 */
  uncertain: boolean
  attempt: string
  adoptedBy: 'manual' | 'auto' | ''
  attempts: GateAttempt[]
  depth: number | null
  width: number | null
  left: number | null
  right: number | null
  release: number | null
  heading: number | null
  clearance: number | null
  travel: number | null
  distance: number | null
  margin: number
  guardMargin: number
  guardOk: boolean | null
  note: string
}
export type Result = { headline: string; summary: string; metrics: Metric[]; findings: Finding[]; plot: Plot; gates?: GateRow[] }
export type Parameters = Record<string, InputValue>

export type Role = 'operator' | 'reviewer' | 'reader'
export type Snapshot = { id: string; at: string; scenario: string; parameters: Parameters; inputs: string[]; result: Result }
export type Handoff = { runId: string; at: string; note: string }
export type State = { items: Item[]; runs: Snapshot[]; handoffs: Handoff[]; role: Role }
