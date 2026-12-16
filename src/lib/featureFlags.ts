import { applyAcucarPalette } from '../theme/palette'
import { readText, writeText } from './storage'

// Feature flags no localStorage (chave `ff:<nome>`, valor "1"): recursos extras só para quem mantém o
// calendário, escondidos do público. Começam desligadas em qualquer ambiente; liga e desliga pelo
// switch de cada uma no /lab (FeatureFlagsPanel). Lidas a cada render de quem usa (isFeatureEnabled).

/** As flags e o que cada uma mostra (texto do switch no /lab, sem i18n). */
export const FEATURE_FLAGS = {
  editor:
    'Mostra no header o link "Criar evento" (o formulário em /new) e, nos detalhes do evento, um botão que abre o evento no Google Agenda, para corrigir ou ajustar alguma informação direto no calendário.',
  classes:
    'Mostra no card e nos detalhes a tag "Aula antes" quando a descrição tem aula ou workshop com horário (ou abrindo a noite). Os casos duvidosos ficam em /review/classes.',
  lab: 'Mostra o Lab no menu, em qualquer página, para chegar às ferramentas internas sem precisar do link.',
  acucar:
    'Paleta Açúcar FM: laranja, rosa-magenta e roxo da rádio (acucarfm.com) no lugar do roxo do app, e títulos em Anton, em maiúsculas. Vale nos temas claro e escuro.',
} as const
export type FeatureFlag = keyof typeof FEATURE_FLAGS

const storageKey = (flag: FeatureFlag) => `ff:${flag}`

/** Fundo amarelo pontilhado e borda tracejada: marca na tela o que vem de flag. */
export const FEATURE_FLAG_SURFACE =
  'rounded-2xl border-2 border-dashed border-amber-400 bg-amber-400/10 bg-[radial-gradient(circle,var(--color-amber-400)_1px,transparent_1.5px)] bg-size-[10px_10px]'

/** A flag está ligada neste aparelho? */
export const isFeatureEnabled = (flag: FeatureFlag) => readText(storageKey(flag)) === '1'

/** Liga ou desliga neste aparelho (desligar apaga a chave). */
export const setFeatureEnabled = (flag: FeatureFlag, enabled: boolean) => {
  writeText(storageKey(flag), enabled ? '1' : null)
  // A paleta muda a página inteira (<html data-palette>): aplica na hora, sem recarregar.
  if (flag === 'acucar') applyAcucarPalette(enabled)
}
