<script setup lang="ts">
import { computed, ref } from 'vue'
import { meta } from '../core/workspace'
import { controls, scenarios } from '../domain/controls'
import { gateIds } from '../core/records'
import { useWorkspace, workspace } from '../store'
import FieldInput from '../components/FieldInput.vue'
import GateSheet from '../components/GateSheet.vue'
import ResultPanel from '../components/ResultPanel.vue'
import ScenarioPicker from '../components/ScenarioPicker.vue'
import SectionHead from '../components/SectionHead.vue'

const app = useWorkspace()
const scenarioIndex = ref(0)
const values = ref({ ...scenarios[0].values })
const excluded = ref<string[]>([])
const error = ref('')
const run = computed(() => app.state.runs[0])
const gates = computed(() => gateIds(app.state.items))
function choose(index: number) {
  scenarioIndex.value = index
  values.value = { ...scenarios[index].values }
  error.value = ''
}
function toggle(id: string) {
  excluded.value = excluded.value.includes(id) ? excluded.value.filter(value => value !== id) : [...excluded.value, id]
}
function includeGate(gateId: string) {
  const ids = app.state.items.filter(item => item.gateId === gateId).map(item => item.id)
  const off = ids.every(id => excluded.value.includes(id))
  excluded.value = off ? excluded.value.filter(id => !ids.includes(id)) : [...new Set([...excluded.value, ...ids])]
}
function gateOn(gateId: string) {
  return app.state.items.some(item => item.gateId === gateId && !excluded.value.includes(item.id))
}
function adopt(gateId: string, itemId: string) {
  error.value = workspace.adopt(gateId, itemId)
}
function submit() {
  const selected = app.state.items.filter(item => !excluded.value.includes(item.id)).map(item => item.id)
  error.value = workspace.run(values.value, scenarios[scenarioIndex.value].name, selected)
}
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[2]" hint="选择方案与门位，每个门位采用一笔试推，生成可以复核的清单。" />
    <div class="work-grid">
      <form class="panel" novalidate @submit.prevent="submit">
        <h2>演算方案</h2><ScenarioPicker :active="scenarioIndex" @choose="choose" />
        <div class="form-grid compact">
          <FieldInput v-for="field in controls" :key="field.key" :field="field" :value="values[field.key] ?? ''"
            @change="values[field.key] = $event" />
        </div>
        <fieldset class="checklist gate-checklist"><legend>门位与试推</legend>
          <div v-for="gateId in gates" :key="gateId" class="gate-choice">
            <label class="gate-head"><input type="checkbox" :checked="gateOn(gateId)" @change="includeGate(gateId)" />
              <strong>{{ app.state.items.find(item => item.gateId === gateId)?.name }}</strong><small>{{ gateId }}</small></label>
            <div class="attempt-list">
              <button v-for="item in app.state.items.filter(item => item.gateId === gateId)" :key="item.id" type="button"
                class="attempt-chip" :aria-pressed="Boolean(item.adopted)" :disabled="app.state.role !== 'operator'"
                @click="adopt(gateId, item.id)">
                <span>{{ item.attempt }}</span><small>偏移 {{ item.values.release }} · 方向 {{ item.values.heading }}°</small>
              </button>
            </div>
          </div>
        </fieldset>
        <small class="muted">点选某一笔试推即标记「采用」；未指定时自动采用到门线试推里净空最小的一笔（最吃亏的一笔），并提示带班员复核。</small>
        <div class="actions"><AppButton primary type="submit" :disabled="app.state.role === 'reader'">{{ meta.action }}</AppButton>
          <RouterLink v-if="app.state.runs.length >= 2" class="app-link" to="/compare">{{ meta.modules[4] }}</RouterLink>
          <RouterLink v-if="run" class="app-link" to="/handoff">转到{{ meta.modules[3] }}</RouterLink>
        </div>
        <p v-if="error" class="feedback" role="alert">{{ error }}</p>
      </form>
      <template v-if="run">
        <ResultPanel :result="run.result" />
        <GateSheet :gates="run.result.gates ?? []" />
      </template>
      <section v-else class="panel"><h2>等待演算</h2><p>{{ meta.method }}</p></section>
    </div>
  </main>
</template>
