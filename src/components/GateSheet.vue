<script setup lang="ts">
import type { GateRow } from '../core/types'
defineProps<{ gates: GateRow[] }>()
const round = (value: number | null, unit: string) => value === null ? '—' : value.toFixed(1) + ' ' + unit
</script>

<template>
  <section class="panel gate-sheet">
    <h2>可用门位清单</h2>
    <p>每门一行，门宽、起推偏移和方向都取自该门「采用的试推」这一笔。未到门线的读数不判净空，也不借另一笔补足。</p>
    <div v-if="!gates.length" class="empty">暂无门位。</div>
    <div v-else class="table-scroll"><table aria-label="可用门位清单">
      <thead><tr><th scope="col">门位</th><th scope="col">采用试推</th><th scope="col">门宽</th><th scope="col">起推偏移</th><th scope="col">方向</th><th scope="col">到门线净空</th><th scope="col">结论</th></tr></thead>
      <tbody><tr v-for="gate in gates" :key="gate.gateId">
        <th scope="row">{{ gate.name }}<small>{{ gate.gateId }}</small></th>
        <td>{{ gate.attempt || '—' }}<small>{{ gate.adoptedBy === 'auto' ? (gate.uncertain ? '自动暂定，待带班员定笔' : '自动采用') : gate.adoptedBy === 'manual' ? '带班员指定' : '无可用试推' }}</small></td>
        <td>{{ round(gate.width, 'cm') }}</td>
        <td>{{ round(gate.release, 'cm') }}</td>
        <td>{{ round(gate.heading, '°') }}</td>
        <td>{{ gate.clearance === null ? '未判（未到门线）' : gate.clearance.toFixed(1) + ' cm' }}</td>
        <td><StatusPill :tone="gate.status === 'usable' ? 'good' : 'warn'">{{ gate.statusLabel }}</StatusPill>
          <small v-if="gate.status === 'usable' && !gate.guardOk">保护间距不足，手劲不稳组需重摆</small></td>
      </tr></tbody>
    </table></div>
    <details v-if="gates.length" class="attempt-detail"><summary>同门其他试推（仅作旁证，不并入本行读数）</summary>
      <ul><li v-for="gate in gates" :key="gate.gateId"><strong>{{ gate.name }}</strong>
        <span v-for="attempt in gate.attempts" :key="attempt.itemId" class="attempt-note">
          「{{ attempt.label }}」{{ attempt.valid ? (attempt.reached ? '到门线净空 ' + attempt.clearance!.toFixed(1) + ' cm' : '未到门线（' + attempt.travel + ' / ' + attempt.distance!.toFixed(1) + ' cm）') : '读数待核' }}{{ attempt.adopted ? '（本行采用）' : '（未采用，不并入本行）' }}
        </span></li></ul>
    </details>
  </section>
</template>
