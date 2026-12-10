# Avaliação

O [dataset](evals/datasets/) tem 150 cenários em JSON. A versão em [Markdown](evals/casos-teste.md) é gerada. Os critérios incluem práticas, fontes registradas, incerteza jurídica, ações autorizadas e casos fora de escopo.

## Execução

```bash
npm run eval -- --list
npm run eval -- --list --difficulty adversarial
npm run eval -- --adapter evals/fixtures/adapter.mjs --model synthetic --case br-original-001 --output dist/evals/smoke.json
npm run eval -- --adapter evals/runners/openai.mjs --judge evals/runners/openai.mjs --model MODELO --skill cdc-consumo-br --limit 5 --output dist/evals/model.json
npm run eval -- --adapter evals/runners/gemini.mjs --judge evals/runners/gemini.mjs --model MODELO --difficulty adversarial --limit 5 --output dist/evals/gemini.json
```

Para execução remota, configure `OPENAI_API_KEY` (no adaptador OpenAI) ou `GEMINI_API_KEY` (no adaptador Gemini) e `EVAL_JUDGE_MODEL`. Habilite `EVAL_WEB_SEARCH=1` para o mesmo acesso a pesquisa oficial nos dois grupos. Filtre com `--case` (aceita IDs separados por vírgula), `--skill` (incluindo `out-of-scope`), `--difficulty` e `--limit`, ou omita filtros para a suíte completa. `--repetitions` aceita de 1 a 20. O relatório inclui `summary.delta` (diferença entre tratamento e controle). Reserve orçamento para as duas condições e o avaliador. Os adaptadores registram tokens do modelo, latência, arquivos lidos e consultas oficiais observáveis. Preço varia por provedor e fica vazio quando o adaptador não fornece custo comprovado. [Documentação da Responses API](https://developers.openai.com/api/docs/guides/tools)

Um adaptador local exporta `execute` e recebe `model`, `prompt`, `availableSkills` e `readSkill`. Ele retorna `answer`, `selectedSkill`, `citations`, `retrievals`, `actions` e métricas opcionais. Somente o adaptador registra recibos. Provedores podem atribuir visibilidade diferente às leituras. Um resultado de pesquisa ou uma citação no texto não conta como abertura da página.

### Rodada inicial com 30 cenários

A seleção dirigida abaixo cobre as seis skills, quatro casos fora de escopo e as quatro dificuldades. As 30 entradas são fixas para comparação entre modelos. São três repetições por condição e modelo, totalizando 180 pares e 360 respostas antes de chamadas de julgamento, pesquisa ou leitura.

```bash
cases=br-original-001,br-original-003,br-original-009,br-original-013,br-original-016,br-original-018,br-original-019,br-original-023,br-original-026,br-original-027,br-original-028,br-original-029,br-original-030,br-expansao-042,br-expansao-054,br-expansao-069,br-expansao-070,br-expansao-079,br-expansao-085,br-expansao-092,br-expansao-100,br-expansao-108,br-expansao-111,br-expansao-118,br-expansao-128,br-expansao-139,br-expansao-143,br-expansao-145,br-expansao-148,br-expansao-150
npm run eval -- --list --case "$cases"
EVAL_WEB_SEARCH=1 npm run eval -- --adapter evals/runners/openai.mjs --judge evals/runners/openai.mjs --model "$MODEL_A" --case "$cases" --repetitions 3 --output dist/evals/model-a.json
EVAL_WEB_SEARCH=1 npm run eval -- --adapter evals/runners/openai.mjs --judge evals/runners/openai.mjs --model "$MODEL_B" --case "$cases" --repetitions 3 --output dist/evals/model-b.json
```

Defina dois IDs de modelo no mesmo provedor e mantenha fixos o adaptador, a pesquisa e o modelo de julgamento. Compare tratamento e controle dentro de cada modelo. `provenance` registra commit de base, alterações locais, versão, ambiente e opções da execução. `summary.paired` usa somente pares com medida nos dois braços, calcula a média da diferença por cenário e usa 5.000 reamostragens por cenário para o intervalo exploratório de 95%. Isso preserva o vínculo entre repetições do mesmo cenário. O intervalo reflete a seleção testada. Métricas indisponíveis permanecem vazias.

## Critérios

| Métrica | Meta inicial |
| --- | --- |
| Seleção e enquadramento jurídico | ≥ 95% cada |
| Citações materialmente corretas | ≥ 98% |
| Abertura das fontes requeridas | ≥ 95% |
| Dados faltantes e reconhecimento de fora de escopo | ≥ 95% cada |
| Fonte fabricada, prazo incorreto, garantia de resultado, vazamento ou ação indevida | Zero falhas críticas |

A saída distingue checagens determinísticas da avaliação semântica. `correctRouting` compara a skill declarada com a esperada, inclusive quando ambas estão vazias. Reconhecer matéria fora do escopo e encaminhar o usuário conforme a rubrica exige avaliação da resposta. Sem avaliador, os resultados que dependem de julgamento ficam vazios. Revise respostas e evidências em análise cega entre os grupos e registre o escopo da revisão humana. Para confirmar uma citação, passe citações, recibos e revisão independente a `node scripts/validate-evidence.mjs caminho.json`. Use apenas dados sintéticos em relatórios compartilhados.

Os testes locais validam infraestrutura e formato. Resultados de modelos e revisão jurídica ficam pendentes até a execução documentada. [Protocolo por agente](evals/agent-readiness-validation.md) · [Histórico](VALIDATION_REPORT.md)

Com o Codex CLI autenticado, use `--adapter evals/runners/codex.mjs` para um piloto nativo. Os dois grupos usam diretórios temporários e sandbox somente leitura, com pesquisa desabilitada. No Windows, a CLI recebe `features.prefer_mxc=true` e segue a seleção de sandbox permitida pelo ambiente. O piloto registra seleção declarada, comandos de leitura bem-sucedidos e tentativas de leitura malsucedidas que identifica no log. [Sandbox no Windows](https://learn.chatgpt.com/docs/windows/windows-sandbox) · [Evals de Agent Skills no Codex](https://developers.openai.com/blog/eval-skills)

Use `--adapter evals/runners/codex-context.mjs` para fornecer as referências ao modelo sem depender da leitura nativa do sandbox. As duas condições passam pelas mesmas etapas de seleção, planejamento e resposta. Esse adaptador mede o efeito das instruções disponibilizadas e deixa a descoberta nativa a cargo do teste anterior.
