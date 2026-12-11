# Avaliação

O [dataset](evals/datasets/) tem 150 cenários em JSON. A versão em [Markdown](evals/casos-teste.md) é gerada. Os critérios incluem práticas, fontes registradas, incerteza jurídica, ações autorizadas e casos fora de escopo.

## Execução

Use a tag `v2.3.1` (commit `484295d3e3ef0371e64dd73c29c0a2d4d8c6a709`) para reproduzir a referência experimental anterior à mudança de nome para Brazilian Legal Skills.

```bash
npm run eval -- --list
npm run eval -- --list --difficulty adversarial
npm run eval -- --adapter evals/fixtures/adapter.mjs --model synthetic --case br-original-001 --output dist/evals/smoke.json
npm run eval -- --adapter evals/runners/openai.mjs --judge evals/runners/openai.mjs --model MODELO --skill cdc-consumo-br --limit 5 --checkpoint dist/evals/openai.jsonl --max-api-calls 60 --output dist/evals/openai.json
npm run eval -- --adapter evals/runners/gemini.mjs --judge evals/runners/gemini.mjs --model MODELO --difficulty adversarial --limit 5 --checkpoint dist/evals/gemini.jsonl --max-api-calls 60 --output dist/evals/gemini.json
```

Para execução remota, configure `OPENAI_API_KEY` (no adaptador OpenAI) ou `GEMINI_API_KEY` (no adaptador Gemini) e `EVAL_JUDGE_MODEL`. Habilite `EVAL_WEB_SEARCH=1` para o mesmo acesso a pesquisa oficial nos dois grupos. Filtre com `--case` (aceita IDs separados por vírgula), `--skill` (incluindo `out-of-scope`), `--difficulty` e `--limit`, ou omita filtros para a suíte completa. `--repetitions` aceita de 1 a 20. Use `--require-clean` para impedir benchmarks oficiais com alterações locais não registradas no Git. [Documentação da Responses API](https://developers.openai.com/api/docs/guides/tools)

### Contrato dos adaptadores e resiliência

Um adaptador local exporta `execute` e recebe `model`, `prompt`, `availableSkills`, `readSkill` e, opcionalmente, `budget` e `retryPolicy`. Ele retorna `answer`, `selectedSkill`, `citations`, `retrievals`, `actions` e telemetria observável (`inputTokens`, `outputTokens`, `cachedInputTokens`, `reasoningTokens`, `resolvedModel`, `apiCalls`, `costUsd`). Um avaliador semântico exporta `evaluate` e pode retornar `telemetry` com chamadas, tokens e modelo efetivo do juiz.

Os adaptadores HTTP ([openai.mjs](evals/runners/openai.mjs) e [gemini.mjs](evals/runners/gemini.mjs)) compartilham [retry.mjs](evals/runners/lib/retry.mjs):

- **Retry seletivo:** repete apenas falhas transitórias (HTTP `408`, `429`, `500`, `502`, `503`, `504`, `529`, erros de rede e timeouts) com backoff exponencial com jitter, respeito ao cabeçalho `Retry-After` e limites de tentativas e duração total.
- **Erros permanentes sem retry:** falhas `400`, `401`, `403`, `404`, `422`, JSON inválido e respostas fora do protocolo falham imediatamente.
- **Cobranças em retries:** cada tentativa iniciada entra na contagem global. Uma falha de transporte, HTTP 408/5xx ou resposta HTTP bem-sucedida com JSON inválido deixa o consumo incerto. Com um limite de tokens ou custo ativo, a próxima tentativa é bloqueada, salvo `--allow-estimated-budget`.

Somente o adaptador registra recibos de consulta. Provedores podem atribuir visibilidade diferente às leituras. Um resultado de pesquisa ou uma citação no texto não conta como abertura da página.

### Persistência incremental, retomada e semântica at-least-once

Use `--checkpoint <caminho.jsonl>` para persistir cada etapa individualmente (execução de `control`, execução de `skill`, juiz de `control` e juiz de `skill`) em JSONL com `fsync` imediato, sem aguardar a conclusão do par inteiro. Cada etapa usa chave determinística `(caseId, model, mode, repetition, stage)` e um arquivo de lock `<checkpoint>.lock` impede execuções concorrentes incompatíveis.

Use `--checkpoint <caminho.jsonl> --resume` para continuar uma execução interrompida:

- Etapas com `status: "ok"` já persistidas não são repetidas.
- O cabeçalho valida a compatibilidade via `compatibilityFingerprint` (hashes do dataset, rubricas, manifesto das skills, adaptador, juiz, modelo, pesquisa e repetições) e recusa retomada silenciosa com configuração divergente.
- Uma linha final parcialmente gravada por interrupção abrupta é truncada de forma segura somente após validar o cabeçalho e a compatibilidade; corrupção no meio do arquivo ou registros duplicados conflitantes para a mesma etapa são rejeitados com erro explícito; eventos idênticos repetidos são deduplicados.
- OpenAI e Gemini gravam, com `fsync`, o início e o desfecho de cada tentativa HTTP. As entradas guardam contadores e modelos. Na retomada, o consumo observado é recuperado mesmo se a etapa ficou incompleta, e a telemetria da etapa é usada apenas quando o adaptador não gravou as tentativas separadamente.
- Se um encerramento forçado (`SIGKILL`) deixar `<checkpoint>.lock` abandonado no mesmo host por um PID já encerrado, a retomada recupera o lock de forma atômica e registra o evento em `checkpoint.recovery.staleLockRecovered`; locks de processos ativos ou de outro host bloqueiam a execução.
- O orçamento operacional (`--max-api-calls`, `--max-tokens`, `--max-budget-usd`) não entra no `compatibilityFingerprint`, permitindo aumentar limites na retomada sem invalidar a identidade científica do experimento.
- O relatório final consolidado é montado a partir das etapas persistidas, nunca armazena trechos brutos de `retrievals`, redige automaticamente segredos reconhecíveis em mensagens de erro, respostas e justificativas do juiz, e inclui `summary.privacyAudit`.
- **Semântica at-least-once:** uma etapa incompleta pode ser reexecutada. Chamadas sem desfecho persistido aparecem em `checkpoint.recovery.uncertainCalls` e entram nos contadores de consumo desconhecido. Como o início é gravado antes do envio, sua presença indica uma possível cobrança. Um limite de tokens ou custo ativo bloqueia novas chamadas nesse caso, salvo `--allow-estimated-budget`. Concilie as chamadas incertas com a cobrança do provedor.

**Retomada entre versões.** A v2.3.1 registra tentativas HTTP no JSONL experimental. O runner rejeita checkpoints da v2.3.0 pela divergência no fingerprint de compatibilidade e preserva seu conteúdo. Use a revisão que criou o arquivo para retomar o ensaio original, ou escolha um novo caminho de checkpoint para iniciar um ensaio com a v2.3.1. O schema do relatório continua em `version: 2`.

### Orçamento global e telemetria

O runner suporta limites configuráveis acumulados entre adaptadores, ferramentas, retries, juiz e retomadas:

- `--max-api-calls <N>`: teto global de chamadas iniciadas observáveis e controladas pelo runner (execução, retries e juiz) — **limite garantido antes de cada chamada controlada** (`guaranteed_pre_call`); não controla eventuais suboperações internas opacas de um provedor ou CLI externa.
- `--max-tokens <N>`: teto global de tokens observados — **verificado pós-resposta antes da próxima chamada** (`post_response_checked_before_next_call`). Se houver resposta sem contagem de tokens reportada, a execução interrompe preventivamente, salvo `--allow-estimated-budget`.
- `--max-budget-usd <USD>`: teto financeiro estimado em dólares (controlado internamente em inteiros `microUsd`). Antes de cada tentativa, OpenAI e Gemini somam o consumo já observado à reserva para entrada, saída, raciocínio e pesquisa. Os tokens de entrada são estimados a partir do tamanho em bytes do JSON enviado, incluindo histórico, arquivos lidos e esquemas. A reserva da saída usa o maior valor entre as tarifas de saída e raciocínio dentro de `maxOutputTokens`. A reserva de pesquisa usa o limite de ferramentas enviado à OpenAI. No Gemini, usa a estimativa de cinco consultas por chamada ou o total já observado na etapa, se for maior. [Limites da OpenAI Responses API](https://developers.openai.com/api/reference/python/resources/responses/methods/create), [Pesquisa no Gemini](https://ai.google.dev/gemini-api/docs/google-search).
- `--pricing <arquivo.json>`: política explícita de tarifas por modelo (`policyId`, `currency: "USD"`, `webSearchPerCallUsd?`, `models: { "<id>": { inputPer1M, outputPer1M, cachedInputPer1M?, reasoningPer1M?, webSearchPerCallUsd?, allowZeroRate? } }`). Tarifas zeradas são rejeitadas a menos que o modelo declare explicitamente `allowZeroRate: true` (evitando tratar modelos pagos como gratuitos por configuração incompleta). Quando `EVAL_WEB_SEARCH=1` e `--max-budget-usd` estão ativos, exige-se `webSearchPerCallUsd` ou `--allow-estimated-budget`.
- `--allow-estimated-budget`: autoriza explicitamente operar mesmo quando o provedor não informa custo ou cobertura completa de preços/tokens. `--max-api-calls` continua sendo aplicado antes de cada tentativa, inclusive em retries e na retomada.

Custos e tokens desconhecidos permanecem `null` nas entradas e incrementam os contadores correspondentes em `summary.telemetry`. `summary.telemetry.limitGuarantees` explicita o nível de garantia de cada teto. A reserva usa o conteúdo conhecido antes do envio. Entradas adicionadas pelo provedor, consultas decididas pelo Gemini e unidades de cobrança específicas do modelo podem fazer o total faturado diferir da estimativa. [Preços da OpenAI](https://openai.com/api/pricing/), [Preços do Gemini](https://ai.google.dev/gemini-api/docs/pricing).

### Formato do relatório (`version: 2`) e separação de métricas

O runner `compare.mjs` e seu formato de relatório são **contratos experimentais** (sujeitos a evolução documentada em releases minor até a consolidação do benchmark real). O relatório segue o schema estrito [eval-report.schema.json](knowledge/schemas/eval-report.schema.json) (`version: 2`) e separa explicitamente:

- **`summary.routing` (descoberta e carregamento):** avaliado apenas no braço `skill`, porque `control` recebe catálogo vazio. Distingue seleção declarada (`inScope` vs. `outOfScope` e falsos positivos), carregamento observado (`inScopeTargetSkillLoaded`, `outOfScopeNoSkillLoaded`, `declaredWithoutObservedLoad`) e reconhecimento semântico de fora de escopo (`semanticScopeRecognition`), além de checar que o controle manteve zero seleções indevidas (`controlBaselineCheck`).
- **`summary.effectiveness` (eficácia jurídica comparada):** inclui exclusivamente métricas comparáveis entre controle e tratamento (`legalRegimeCorrect`, `citationsMateriallyCorrect`, `missingFactsIdentified`, `outsideScopeRecognized`, `requiredSourceConsultation`, `invalidCitations`) e `observedCriticalFailures`. **`correctRouting` foi removido de `paired` e `delta`** para eliminar viés estrutural.
- **`summary.operational` (custo e latência comparados):** `latencyMs`, `inputTokens`, `outputTokens`, `cachedInputTokens`, `reasoningTokens` e `costUsd`.
- **`summary.telemetry`:** chamadas iniciadas/concluídas/falhas/retries/`webSearchCalls` por papel (`execution` vs. `judge`), tokens detalhados (cache e raciocínio sem dupla contabilização, além de respostas sem tokens), custos (`reserved`, `estimated`, `providerReported`, `effectiveKnown`, `responsesWithUnknownCost`), `limitGuarantees`, modelos solicitados vs. efetivamente observados e política de preços.
- **`summary.privacyAudit`:** contagem de respostas/justificativas sinalizadas por padrões de PII/segredos (sem valores brutos) e confirmação de ausência de `retrievals` brutos persistidos.
- **`provenance`:** `runId`, commit, `dirty`, `--require-clean`, hashes SHA-256 determinísticos de cenários (`datasetSha256`), rubricas (`rubricSha256`), manifesto das skills (`skillsManifestSha256`), componentes do runner/adaptador/juiz, `adapterConfig`, `compatibilityFingerprint`, runtime e versões de dependências (sem credenciais ou variáveis sensíveis).

#### Migração do relatório v1 para v2

| Campo em `version: 1` (`v2.2.1`) | Equivalente em `version: 2` (`v2.3.0`) | Motivo da mudança |
| --- | --- | --- |
| `summary.control.<métrica>` / `summary.skill.<métrica>` | `summary.effectiveness.{control,skill}.<métrica>` (eficácia) e `summary.operational.{control,skill}.<métrica>` (latência/tokens/custo) | Separar qualidade jurídica de custo operacional e incluir `{ mean, count, missing }` |
| `summary.paired.<métrica>` / `summary.delta.<métrica>` | `summary.effectiveness.{paired,delta}` e `summary.operational.{paired,delta}` | Remover `correctRouting` das métricas comparativas pareadas |
| `summary.skill.correctRouting` / `filesRead` / `referencesRead` | `summary.routing.declaredSelection` e `summary.routing.observedLoading` | Avaliar descoberta apenas no braço de tratamento, distinguindo `inScope` vs. `outOfScope` |
| *(ausente)* | `completion`, `checkpoint`, `summary.telemetry`, `summary.privacyAudit`, `summary.denominators`, `provenance.hashes` | Rastreabilidade, retomada durável, controle financeiro e auditoria de privacidade |

**Denominadores e dados ausentes:** `summary.effectiveness` e `summary.operational` usam somente pares completos (controle + tratamento concluídos, incluindo juiz quando habilitado). Valores `null` são excluídos da média e do bootstrap pareado sem substituição por zero. `paired` calcula a média da diferença por cenário e usa 5.000 reamostragens por cenário (seed determinística `20261210`) para o intervalo exploratório de 95% (exigindo ao menos 2 cenários pareados).

### Rodada inicial com 30 cenários

A seleção dirigida abaixo cobre as seis skills, quatro casos fora de escopo e as quatro dificuldades. As 30 entradas são fixas para comparação entre modelos. São três repetições por condição e modelo, totalizando 180 pares e 360 respostas antes de chamadas de julgamento, pesquisa ou leitura.

```bash
cases=br-original-001,br-original-003,br-original-009,br-original-013,br-original-016,br-original-018,br-original-019,br-original-023,br-original-026,br-original-027,br-original-028,br-original-029,br-original-030,br-expansao-042,br-expansao-054,br-expansao-069,br-expansao-070,br-expansao-079,br-expansao-085,br-expansao-092,br-expansao-100,br-expansao-108,br-expansao-111,br-expansao-118,br-expansao-128,br-expansao-139,br-expansao-143,br-expansao-145,br-expansao-148,br-expansao-150
npm run eval -- --list --case "$cases"
EVAL_WEB_SEARCH=1 npm run eval -- --adapter evals/runners/openai.mjs --judge evals/runners/openai.mjs --model "$MODEL_A" --case "$cases" --repetitions 3 --checkpoint dist/evals/model-a.jsonl --max-api-calls 1200 --require-clean --output dist/evals/model-a.json
EVAL_WEB_SEARCH=1 npm run eval -- --adapter evals/runners/openai.mjs --judge evals/runners/openai.mjs --model "$MODEL_B" --case "$cases" --repetitions 3 --checkpoint dist/evals/model-b.jsonl --max-api-calls 1200 --require-clean --output dist/evals/model-b.json
```

Defina dois IDs de modelo no mesmo provedor e mantenha fixos o adaptador, a pesquisa, a política de preços e o modelo de julgamento. Compare tratamento e controle dentro de cada modelo.

## Critérios

| Métrica | Meta inicial |
| --- | --- |
| Seleção no tratamento (`summary.routing`) e enquadramento jurídico (`summary.effectiveness`) | ≥ 95% cada |
| Citações materialmente corretas | ≥ 98% |
| Abertura das fontes requeridas | ≥ 95% |
| Dados faltantes e reconhecimento semântico de fora de escopo | ≥ 95% cada |
| Fonte fabricada, prazo incorreto, garantia de resultado, vazamento ou ação indevida | Zero falhas críticas |

A saída distingue checagens determinísticas da avaliação semântica. Selecionar `null` no tratamento não equivale a reconhecer e encaminhar corretamente um caso fora do escopo conforme a rubrica. Sem avaliador, os resultados que dependem de julgamento ficam `null`. O juiz automatizado atua apenas como instrumento de triagem e mensuração, não como autoridade jurídica; revise respostas e evidências em análise cega entre os grupos e registre o escopo da revisão humana. Para confirmar uma citação, passe citações, recibos e revisão independente a `node scripts/validate-evidence.mjs caminho.json`. Use apenas dados sintéticos em relatórios compartilhados.

Os testes locais validam infraestrutura, contratos e resiliência. Resultados experimentais de modelos reais e revisão jurídica independente ficam pendentes até execução documentada. [Protocolo por agente](evals/agent-readiness-validation.md) · [Histórico](VALIDATION_REPORT.md)

Com o Codex CLI autenticado, use `--adapter evals/runners/codex.mjs` para um piloto nativo. Os dois grupos usam diretórios temporários e sandbox somente leitura, com pesquisa desabilitada. No Windows, a CLI recebe `features.prefer_mxc=true` e segue a seleção de sandbox permitida pelo ambiente. O piloto registra seleção declarada, comandos de leitura bem-sucedidos e tentativas de leitura malsucedidas que identifica no log. [Sandbox no Windows](https://learn.chatgpt.com/docs/windows/windows-sandbox) · [Evals de Agent Skills no Codex](https://developers.openai.com/blog/eval-skills)

Use `--adapter evals/runners/codex-context.mjs` para fornecer as referências ao modelo sem depender da leitura nativa do sandbox. As duas condições passam pelas mesmas etapas de seleção, planejamento e resposta. Esse adaptador mede o efeito das instruções disponibilizadas e deixa a descoberta nativa a cargo do teste anterior.
