// Atualiza os arquivos de pessoas e locais com o histórico do calendário, consultando a Google Calendar API
// mês a mês: roda o promoters:update e o venues:check com --desde/--ate/--calendario.
//
// Uso: pnpm history:backfill [desde AAAA-MM-DD] [até AAAA-MM-DD] [calendário]
//   padrão: de 2024-01-01 até o fim do próximo ano, só o pasdedeux (o calendário do @ateterca).
//   Ex.: pnpm history:backfill 2025-06-01 2026-01-01 tangolx
//
// Só acrescenta: eventos, locais e estilos já gravados ficam; pessoas novas entram (revise os nomes sem @).

import { spawnSync } from 'node:child_process'

const nextYear = new Date().getFullYear() + 1
const [since = '2024-01-01', until = `${nextYear + 1}-01-01`, source = 'pasdedeux'] = process.argv.slice(2)
const history = ['--desde', since, '--ate', until, '--calendario', source]
console.log(`Histórico de ${since} a ${until} (exclusivo), calendário ${source}.`)

for (const [label, script, extra] of [
  ['Pessoas', 'scripts/promoters-update.ts', []],
  ['Locais', 'scripts/venues-check.ts', ['90']],
] as const) {
  console.log(`\n== ${label} ==`)
  const run = spawnSync(process.execPath, [script, ...extra, ...history], { stdio: 'inherit' })
  // venues:check sai com 2 quando há locais sem coordenadas nos próximos dias (não é erro do histórico).
  if (run.status !== 0 && !(script.includes('venues') && run.status === 2)) process.exit(run.status ?? 1)
}
