import type { Field, Scenario } from '../core/types'
export const controls: Field[] = [
  {key: 'stoneDiameter', label: '桌上壶外径', type: 'number', unit: 'cm', min: 0.5, max: 25, step: 0.1},
  {key: 'margin', label: '门边最低净空', type: 'number', unit: 'cm', min: 0, max: 20, step: 0.1},
  {key: 'guardMargin', label: '手劲小组保护门槛', type: 'number', unit: 'cm', min: 0, max: 20, step: 0.1},
]
export const scenarios: Scenario[] = [
  {name: '体验课门位', description: '用 7 cm 壶复核，门边另留 1 cm 净空；保护门槛 0 cm。', values: {stoneDiameter: 7, margin: 1, guardMargin: 0}},
  {name: '手劲不稳组', description: '用相同的壶，把离门边的净空提高到 4 cm；保护门槛同为 4 cm。', values: {stoneDiameter: 7, margin: 4, guardMargin: 4}},
  {name: '小壶复用', description: '改用 5 cm 壶，从两门边另留 1.5 cm；保护门槛 1.5 cm。', values: {stoneDiameter: 5, margin: 1.5, guardMargin: 1.5}},
]
