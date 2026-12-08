import type { Field, Item } from '../core/types'
export const fields: Field[] = [
  {key: 'gateDepth', label: '发壶线至门线', type: 'number', unit: 'cm', min: 15, max: 220, step: 1},
  {key: 'gateAngle', label: '门中心方位角', type: 'number', unit: '°', min: -45, max: 45, step: 0.1},
  {key: 'halfAngle', label: '门位半张角', type: 'number', unit: '°', min: 0.5, max: 30, step: 0.1},
  {key: 'release', label: '发壶点左右偏移', type: 'number', unit: 'cm', min: -40, max: 40, step: 0.1},
  {key: 'heading', label: '试推方向角', type: 'number', unit: '°', min: -60, max: 60, step: 0.1},
  {key: 'travel', label: '已跟踪的直线长度', type: 'number', unit: 'cm', min: 1, max: 260, step: 0.1},
]
function attempt(id: string, gateId: string, label: string, name: string, group: string,
  gateDepth: number, gateAngle: number, halfAngle: number,
  release: number, heading: number, travel: number, note: string, adopted = false): Item {
  return {id, gateId, attempt: label, name, group, note, adopted, values: {gateDepth, gateAngle, halfAngle, release, heading, travel}}
}
// 旧版 7 条单次试推原样保留（id 同时作为门位编号），另为中央热身门补录甲、乙两笔。
// 同一门位的多次试推共享 gateId，每一笔自带完整的门宽、起推偏移和方向读数。
export const seedRecords: Item[] = [
  attempt('C1', 'C1', '单次', '中央热身门', '初学门位', 65, 0, 7, 0, 0.8, 85, '旧记录：中央有双条胶带，记录贴内侧。'),
  attempt('C1-A', 'C1', '甲', '中央热身门', '初学门位', 65, 0, 7, 0, 3.4, 85, '补录甲：从中央起推，到门线净空约 0.6 cm。'),
  attempt('C1-B', 'C1', '乙', '中央热身门', '初学门位', 65, 0, 7, -1.4, 3.92, 86, '补录乙：起推点偏左 1.4 cm，到门线净空约 1.4 cm。'),
  attempt('C2', 'C2', '单次', '右侧方向门', '初学门位', 82, 12, 5, 1, 11.5, 97, '右侧位置比中央门略远。'),
  attempt('C3', 'C3', '单次', '左侧窄门', '进阶门位', 90, -15, 3, -0.8, -14.2, 110, '两边胶带的内沿靠近。'),
  attempt('C4', 'C4', '单次', '右斜擦门', '进阶门位', 72, 14, 4, -1, 18, 90, '试推时已靠近右门边。'),
  attempt('C5', 'C5', '单次', '深门早停', '进阶门位', 120, 3, 5, 0.2, 3, 96, '直线段末端距深门尚有一截。'),
  attempt('C6', 'C6', '单次', '斜出扇角', '进阶门位', 98, -11, 4, 4, -3, 120, '轨迹偏右，目测没有过门。'),
  attempt('C7', 'C7', '单次', '短桌练习门', '初学门位', 55, -5, 6, -0.5, -5.2, 72, '短桌用同一批练习壶。'),
]
