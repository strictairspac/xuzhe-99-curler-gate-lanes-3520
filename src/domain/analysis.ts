import type { Finding, GateAttempt, GateRow, GateStatus, Item, Mark, Parameters, PlotLayout, Result, Tone } from '../core/types'
type Measured = {
  item: Item
  valid: boolean
  depth: number | null
  width: number | null
  left: number | null
  right: number | null
  release: number | null
  heading: number | null
  travel: number | null
  distance: number | null
  clearance: number | null
  reached: boolean
}
const radians = (degree: number) => degree * Math.PI / 180
const fixed = (value: number) => value.toFixed(1)
function control(value: string | number | undefined, fallback: number, min: number, max: number) {
  const input = Number(value)
  return Number.isFinite(input) ? Math.max(min, Math.min(max, input)) : fallback
}
function drawGates(rows: GateRow[]): PlotLayout {
  const width = 700
  const height = 230
  const visible = rows.slice(0, 8)
  const lane = width / visible.length
  const depth = Math.max(1, ...visible.map(row => row.depth ?? 0))
  return {width, height, paths: visible.flatMap((row, index) => {
    const center = (index + 0.5) * lane
    if (row.left === null || row.right === null || row.depth === null) return []
    const gateCenter = (row.left + row.right) / 2
    const gateWidth = row.right - row.left
    const reach = row.travel ?? 0
    const trackedDepth = Math.min(reach, row.distance ?? reach)
    const angle = radians(row.heading ?? 0)
    const end = (row.release ?? 0) + trackedDepth * Math.tan(angle)
    const maxSpan = Math.max(gateWidth / 2, Math.abs((row.release ?? 0) - gateCenter), Math.abs(end - gateCenter))
    const x = (value: number) => center + (value - gateCenter) * (lane * 0.38) / maxSpan
    const y = (value: number) => height - 20 - value * (height - 42) / depth
    return [
      {points: [[x(row.left), y(row.depth)], [x(row.right), y(row.depth)]] as [number, number][], tone: 'neutral'},
      {points: [[x(row.release ?? 0), y(0)], [x(end), y(trackedDepth)]] as [number, number][], tone: row.status === 'usable' ? 'good' : 'warn'},
    ]
  })}
}
function measure(item: Item, radius: number): Measured {
  const {gateDepth, gateAngle, halfAngle, release: releaseInput, heading, travel} = item.values
  const [depth, bearing, half, release, direction, reach] = [gateDepth, gateAngle, halfAngle, releaseInput, heading, travel]
    .map(value => value === undefined || String(value).trim() === '' ? NaN : Number(value))
  if (![depth, bearing, half, release, direction, reach].every(Number.isFinite) || depth < 15 || depth > 220
      || Math.abs(bearing) > 45 || half < 0.5 || half > 30 || Math.abs(release) > 40 || Math.abs(direction) > 60 || reach < 1 || reach > 260) {
    return {item, valid: false, depth: null, width: null, left: null, right: null, release: null, heading: null, travel: null, distance: null, clearance: null, reached: false}
  }
  const left = depth * Math.tan(radians(bearing - half))
  const right = depth * Math.tan(radians(bearing + half))
  const angle = radians(direction)
  const cos = Math.cos(angle)
  const distance = depth / cos
  const landing = release + depth * Math.tan(angle)
  const clearance = Math.min(landing - left, right - landing) * cos - radius
  return {
    item, valid: true, depth, width: right - left, left, right, release, heading: direction, travel: reach,
    distance, clearance, reached: reach + 1e-9 >= distance,
  }
}
function toAttempt(measured: Measured, adopted: boolean): GateAttempt {
  return {
    itemId: measured.item.id,
    label: measured.item.attempt || '单次',
    valid: measured.valid,
    reached: measured.reached,
    adopted,
    depth: measured.depth,
    width: measured.width,
    release: measured.release,
    heading: measured.heading,
    clearance: measured.valid && measured.reached ? measured.clearance : null,
    travel: measured.travel,
    distance: measured.distance,
    note: measured.item.note,
  }
}
/**
 * 选出一笔试推代表这个门位：
 *  1. 带班员显式标记「采用」的，以标记为准；
 *  2. 否则自动采用到门线试推中净空最小的那一笔（按最吃亏的读数把关，避免用宽松的一笔掩盖紧的一笔）；
 *  3. 都没到门线，取最后一笔读数可靠的试推，只报未到门线，不判净空。
 * 采用试推确定后，门宽、偏移和方向全部来自这一笔。
 */
function pickAdopted(attempts: Measured[]): {adopted: Measured; by: 'manual' | 'auto'} | undefined {
  const valid = attempts.filter(attempt => attempt.valid)
  const marked = valid.filter(attempt => attempt.item.adopted)
  if (marked.length) return {adopted: marked[marked.length - 1], by: 'manual'}
  if (!valid.length) return
  const reached = valid.filter(attempt => attempt.reached && attempt.clearance !== null)
  if (reached.length) {
    const tightest = reached.reduce((top, next) => next.clearance! < top.clearance! ? next : top)
    return {adopted: tightest, by: 'auto'}
  }
  return {adopted: valid[valid.length - 1], by: 'auto'}
}

const statusMeta: Record<GateStatus, {label: string; tone: Tone}> = {
  usable: {label: '门位可用', tone: 'good'},
  margin: {label: '净空不足', tone: 'warn'},
  short: {label: '试推未到门线', tone: 'warn'},
  invalid: {label: '门位待核', tone: 'warn'},
}

export function evaluate(items: Item[], parameters: Parameters): Result {
  const radius = control(parameters.stoneDiameter, 7, 0.5, 25) / 2
  const margin = control(parameters.margin, 1, 0, 20)
  const guardMargin = control(parameters.guardMargin, margin, 0, 20)
  const marks: Mark[] = []
  const groups = new Map<string, Measured[]>()
  for (const item of items) {
    const gateId = item.gateId || item.id
    const measured = measure(item, radius)
    groups.set(gateId, [...(groups.get(gateId) ?? []), measured])
  }

  let usable = 0
  let failedWidth = 0
  let short = 0
  let invalid = 0
  let guardWeak = 0
  const gates: GateRow[] = []
  const findings: Finding[] = []

  for (const [gateId, attempts] of groups) {
    const first = attempts[0]
    const chosen = pickAdopted(attempts)
    const adoptedAttempt = chosen ? toAttempt(chosen.adopted, true) : undefined
    const clearance = adoptedAttempt?.clearance ?? null
    // 带班员已指定代表试推时按那一笔判门位；尚未指定时按本门到门线试推里最吃亏的一笔判，避免默认用宽松读数掩盖风险。
    const reachedClearances = attempts.filter(attempt => attempt.valid && attempt.reached && attempt.clearance !== null).map(attempt => attempt.clearance!)
    const worstClearance = reachedClearances.length ? Math.min(...reachedClearances) : null
    const basisClearance = chosen?.by === 'manual' && clearance !== null ? clearance : worstClearance
    const uncertain = chosen?.by === 'auto' && reachedClearances.length > 1 && reachedClearances.some(value => Math.abs(value - worstClearance!) > 0.2)
    // 保护门槛照顾手劲不稳组，始终按本门最吃亏的一笔衡量。
    const guardOk = worstClearance === null ? null : worstClearance + 1e-9 >= guardMargin
    let status: GateStatus
    if (!chosen) status = 'invalid'
    else if (basisClearance === null) status = 'short'
    else if (basisClearance >= 0 && basisClearance + 1e-9 >= margin) status = 'usable'
    else status = 'margin'
    const statusText = status === 'usable' && uncertain ? '门位可用·待定笔' : statusMeta[status].label
    const row: GateRow = {
      gateId,
      name: first.item.name,
      group: first.item.group,
      status: status,
      statusLabel: statusText,
      decided: Boolean(chosen && chosen.by === 'manual'),
      uncertain,
      attempt: adoptedAttempt?.label ?? '',
      adoptedBy: chosen?.by ?? '',
      attempts: attempts.map(attempt => toAttempt(attempt, attempt === chosen?.adopted)),
      depth: adoptedAttempt?.depth ?? null,
      width: adoptedAttempt?.width ?? null,
      left: chosen?.adopted.left ?? null,
      right: chosen?.adopted.right ?? null,
      release: adoptedAttempt?.release ?? null,
      heading: adoptedAttempt?.heading ?? null,
      clearance,
      travel: adoptedAttempt?.travel ?? null,
      distance: adoptedAttempt?.distance ?? null,
      margin,
      guardMargin,
      guardOk,
      note: first.item.note,
    }
    if (status === 'usable') {
      usable += 1
      if (!guardOk) guardWeak += 1
    } else if (status === 'short') short += 1
    else if (status === 'invalid') invalid += 1
    else failedWidth += 1
    gates.push(row)

    if (status === 'usable' || status === 'margin') {
      const a = chosen!.adopted
      const geometry = `采用「${adoptedAttempt!.label}」这一笔：门线 ${fixed(a.left!)} 至 ${fixed(a.right!)} cm，门宽 ${fixed(a.width!)} cm，起推偏移 ${fixed(a.release!)} cm，方向 ${fixed(a.heading!)}°，轨迹 ${fixed(a.travel!)} cm 到门线。`
      const verdict = chosen!.by === 'manual'
        ? `沿带班员指定的「${adoptedAttempt!.label}」净空 ${fixed(a.clearance!)} cm（已扣壶半径，门槛 ${fixed(margin)} cm）。`
        : `沿最吃亏的「${adoptedAttempt!.label}」净空 ${fixed(a.clearance!)} cm（已扣壶半径，门槛 ${fixed(margin)} cm）。`
      marks.push({label: first.item.name + ' · ' + adoptedAttempt!.label, value: a.clearance!, limit: margin, group: first.item.group})
      const extra: string[] = []
      if (uncertain) extra.push('本门有两笔以上到门线试推且净空不一致，已按最吃亏的一笔暂判；请由带班员指定代表试推。')
      if (status === 'margin') extra.push('未达体验课门槛，需重摆门边。')
      if (!guardOk) extra.push(`保护间距不足：手劲不稳组要求 ${fixed(guardMargin)} cm。`)
      for (const attempt of attempts.filter(item => item !== chosen?.adopted)) {
        const label = attempt.item.attempt || '单次'
        if (!attempt.valid) extra.push(`「${label}」读数待核，未采用。`)
        else if (!attempt.reached) extra.push(`「${label}」未到门线（轨迹 ${fixed(attempt.travel!)} cm，需 ${fixed(attempt.distance!)} cm），其读数不补足本门净空。`)
        else extra.push(`「${label}」到门线净空 ${fixed(attempt.clearance!)} cm，未计入本行读数，但参与本门可否用的判断。`)
      }
      findings.push({id: gateId, title: `${first.item.name}（${gateId}）`, value: statusText + (guardOk ? '' : ' · 保护间距不足'), detail: geometry + verdict + extra.join(''), tone: statusMeta[status].tone})
    } else if (status === 'short') {
      const a = chosen!.adopted
      const geometry = `采用「${adoptedAttempt!.label}」这一笔：门线 ${fixed(a.left!)} 至 ${fixed(a.right!)} cm，门宽 ${fixed(a.width!)} cm，起推偏移 ${fixed(a.release!)} cm，方向 ${fixed(a.heading!)}°。`
      const extra = `轨迹在 ${fixed(a.travel!)} cm 截止，到门线需 ${fixed(a.distance!)} cm；本门暂不判净空，也不用其他试推补足。`
      marks.push({label: first.item.name + ' · ' + adoptedAttempt!.label, value: a.travel!, group: first.item.group})
      findings.push({id: gateId, title: `${first.item.name}（${gateId}）`, value: statusText, detail: geometry + extra, tone: 'warn'})
    } else {
      findings.push({id: gateId, title: `${first.item.name}（${gateId}）`, value: statusMeta[status].label, detail: '这一门位的试推读数缺项或超范围，请复核门深、角标、起推偏移和直线段长度。', tone: 'warn'})
    }
  }

  const total = gates.length
  return {
    headline: total ? `${usable} 门建议保留，${total - usable} 门需重摆` : '请先登记一个门位和对应的试推直线段',
    summary: '每个门位只列一行：门宽、起推偏移和方向取自该门「采用的试推」这一笔。未到门线的试推不判净空，也不借用同门其他试推的距离。',
    metrics: [
      {label: '可用门位', value: `${usable} 门`, detail: `到门线且净空达到 ${fixed(margin)} cm`},
      {label: '净空不足', value: `${failedWidth} 门`, detail: `到门线但未留出 ${fixed(margin)} cm 净空`},
      {label: '试推未到门线', value: `${short} 门`, detail: '采用的试推没有跟踪到门线'},
      {label: '门位待核', value: `${invalid} 门`, detail: '缺少门位或轨迹读数'},
      {label: '保护间距不足', value: `${guardWeak} 门`, detail: `可用但不足 ${fixed(guardMargin)} cm，手劲不稳组需重摆`},
    ],
    findings,
    plot: {title: '采用试推的门边净空与轨迹', unit: 'cm', variant: 'range', marks, ...(gates.some(gate => gate.depth !== null) ? {layout: drawGates(gates)} : {})},
    gates,
  }
}
