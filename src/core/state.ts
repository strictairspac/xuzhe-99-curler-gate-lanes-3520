import { fields, seedRecords } from '../domain/records'
import { controls } from '../domain/controls'
import { readState, writeState } from './storage'
import { evaluate } from '../domain/analysis'
import { validateFields } from './validation'
import type { Item, Parameters, Role, Snapshot, State } from './types'

export function createWorkspace() {
  let current: State = readState() ?? { items: structuredClone(seedRecords), runs: [], handoffs: [], role: 'operator' }
  const observers = new Set<() => void>()

  function commit(next: State) {
    const error = writeState(next)
    if (!error) {
      current = next
      for (const refresh of observers) refresh()
    }
    return error
  }

  return {
    state: () => current,
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => { observers.delete(refresh) }
    },
    role(role: Role) { return commit({ ...current, role }) },
    save(source: Item) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      const item = { ...source, gateId: (source.gateId || source.id).trim(), attempt: (source.attempt || '单次').trim(), name: source.name.trim(), group: source.group.trim(), values: { ...source.values } }
      if (!item.name || !item.group) return '请填写记录名称和分组。'
      if (!item.gateId) return '请填写门位编号，同一门位的多次试推共用一个编号。'
      if (!item.attempt) return '请填写试推标记（如甲、乙或单次）。'
      const error = validateFields(fields, item.values)
      if (error) return error
      if (!item.id) {
        const gateAttempts = current.items.filter(existing => existing.gateId === item.gateId)
        if (gateAttempts.some(existing => existing.attempt === item.attempt)) return '同一门位已有标记为「' + item.attempt + '」的试推，请换一个标记。'
        return commit({ ...current, items: [...current.items, { ...item, id: crypto.randomUUID() }] })
      }
      const others = current.items.filter(existing => existing.id !== item.id && existing.gateId === item.gateId)
      if (others.some(existing => existing.attempt === item.attempt)) return '同一门位已有标记为「' + item.attempt + '」的试推，请换一个标记。'
      // 一笔记录只能代表一个门位；显式采用本笔时撤销同门其他试推的采用标记。
      const items = current.items.map(existing => {
        if (existing.id === item.id) return item
        return item.adopted && existing.gateId === item.gateId ? { ...existing, adopted: false } : existing
      })
      return commit({ ...current, items })
    },
    adopt(gateId: string, itemId: string) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      const target = current.items.find(item => item.id === itemId)
      if (!target || target.gateId !== gateId) return '这笔试推不属于该门位。'
      const items = current.items.map(item => item.gateId === gateId ? { ...item, adopted: item.id === itemId } : item)
      return commit({ ...current, items })
    },
    remove(id: string) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      return commit({ ...current, items: current.items.filter(item => item.id !== id) })
    },
    run(parameters: Parameters, scenario: string, selected: string[]) {
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const items = current.items.filter(item => selected.includes(item.id))
      if (!items.length) return '请至少选择一条记录。'
      const error = validateFields(controls, parameters)
      if (error) return error
      try {
        const result = evaluate(items, parameters)
        const run: Snapshot = {
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          scenario,
          parameters: { ...parameters },
          inputs: items.map(item => `${item.name}（${item.gateId}）· ${item.attempt}`),
          result,
        }
        return commit({ ...current, runs: [run, ...current.runs] })
      } catch {
        return '演算未完成，请检查当前输入和参数。'
      }
    },
    sign(runId: string, note: string) {
      if (current.role !== 'reviewer') return '请切换到复核员后签发。'
      if (!note.trim()) return '请填写交接说明。'
      if (!current.runs.some(run => run.id === runId)) return '这份演算记录已经不存在。'
      if (current.handoffs.some(handoff => handoff.runId === runId)) return '这份记录已签发。'
      const handoffs = [{ runId, at: new Date().toISOString(), note: note.trim() }, ...current.handoffs]
      return commit({ ...current, handoffs })
    },
  }
}

export const workspace = createWorkspace()
