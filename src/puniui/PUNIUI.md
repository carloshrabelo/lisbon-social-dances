# PuniUI

Tema e componentes da [PuniUI](https://github.com/carloshrabelo/puniui), copiados para cá como no shadcn/ui: o app
usa os arquivos do repositório da PuniUI **sem alterações**, na mesma estrutura de pastas (`components/ui`, `hooks`,
`lib`, `styles`), para que os imports relativos entre eles continuem valendo.

- O commit de origem está em `VERSION`.
- Não edite estes arquivos: uma mudança vai para a PuniUI e volta com a sincronização. Ajustes do app (tokens próprios,
  paleta Açúcar, trecho claro dentro do escuro) ficam em `src/index.css`.
- Para saber que componentes existem e como usá-los: [llms.txt](https://carloshrabelo.dev/puniui/llms.txt), o índice da
  documentação para ferramentas de IA (uma linha por página, com os componentes e o link).
- Formatação, lint e knip ignoram esta pasta (são feitos na PuniUI).

## Sincronizar

```sh
pnpm sync:puniui ../puniui   # caminho de um checkout da PuniUI
pnpm exec tsc -b && pnpm test
```

O script (`scripts/sync-puniui.ts`) copia os arquivos de `ENTRIES` e tudo o que eles importam. Para usar um componente
novo da PuniUI, acrescente o arquivo a `ENTRIES` e sincronize.
