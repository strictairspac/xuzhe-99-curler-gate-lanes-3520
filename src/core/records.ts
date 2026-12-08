import type { Item } from './types'

export function groupNames(items: Item[]): string[] {
  return [...new Set(items.map(item => item.group))].sort((a, b) => a.localeCompare(b, 'zh-CN'))
}

export function gateIds(items: Item[]): string[] {
  return [...new Set(items.map(item => item.gateId || item.id))]
}

export function attemptsOf(items: Item[], gateId: string): Item[] {
  return items.filter(item => (item.gateId || item.id) === gateId)
}

export function matchingRecords(items: Item[], query: string, group: string) {
  const term = query.trim().toLocaleLowerCase()
  return items.filter(item => {
    const content = [item.id, item.gateId, item.attempt, item.name, item.group, item.note, ...Object.values(item.values)]
    return (!group || item.group === group) && content.some(value => String(value).toLocaleLowerCase().includes(term))
  })
}

/** 旧记录没有 gateId/attempt，读取时按 id 归门并标成「单次」，保证旧数据不丢。 */
export function normalizeItems(items: Item[]): Item[] {
  return items.map(item => ({
    ...item,
    gateId: item.gateId || item.id,
    attempt: item.attempt || '单次',
    adopted: Boolean(item.adopted),
  }))
}
