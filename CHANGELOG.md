# Histórico de versões

## 2.3.2

- O projeto passou a se chamar **Brazilian Legal Skills**. O repositório `gabireze/consumidor-cdc-lgpd-marco-civil-skill` foi renomeado para [`gabireze/brazilian-legal-skills`](https://github.com/gabireze/brazilian-legal-skills). Os seis identificadores de instalação continuam válidos. A tag `v2.3.1` segue como referência experimental.
- O registro oferece as versões oficiais da Câmara para a LGPD e o CDC, o PDF direto do guia de cookies e a orientação da ANPD sobre direitos dos titulares. As seis skills aplicam o mesmo procedimento de consulta, leitura e citação.
- O monitor sinaliza texto com caracteres de substituição e confere a identidade das versões alternativas. O validador impede que um trecho ilegível seja marcado como evidência verificada.
- A release inclui o ZIP completo das seis skills para atualização da listagem gratuita na Agensi, com manifesto SHA-256.

## 2.3.1

- OpenAI e Gemini contabilizam o consumo observado antes de cada nova tentativa. A reserva estima o custo do histórico e dos arquivos enviados, da saída com raciocínio e de múltiplas consultas de pesquisa.
- O checkpoint deduplica registros equivalentes, rejeita divergências na telemetria e recupera o consumo por tentativa sem somá-lo novamente ao consolidar a etapa. Tentativas sem desfecho persistido sinalizam consumo incerto e bloqueiam novas chamadas sob limites de tokens ou custo, salvo `--allow-estimated-budget`. O limite de chamadas continua ativo.
- A CLI e o schema do relatório `version: 2` preservam seus contratos. A retomada de checkpoints experimentais da v2.3.0 exige a versão que os criou. A v2.3.1 rejeita esses arquivos pela divergência de proveniência e preserva seu conteúdo. [Retomada de avaliações](EVALUATION.md#persistência-incremental-retomada-e-semântica-at-least-once)

## 2.3.0

- **Contrato experimental e decisão SemVer:** o runner de avaliações (`evals/runners/compare.mjs`) e o formato do seu relatório JSON são contratos experimentais de pesquisa, sem garantia de estabilidade de API pública anterior à consolidação do primeiro benchmark real. A versão `2.3.0` incorpora novas capacidades retrocompatíveis na CLI, na calculadora e no contrato de pesquisa, preservando 100% de compatibilidade nas seis skills e nos 18 pacotes distribuídos, enquanto evolui o relatório experimental de `version: 1` para `version: 2` (guia de migração em [EVALUATION.md](EVALUATION.md#migração-do-relatório-v1-para-v2)).
- **Relatório de benchmark `version: 2` e separação de métricas (`evals/runners/compare.mjs`, `knowledge/schemas/eval-report.schema.json`):** descoberta, seleção declarada e carregamento observado de skills (`summary.routing`, separado em `inScope` e `outOfScope`) desacoplados da eficácia jurídica comparada (`summary.effectiveness`) e do custo/latência operacional (`summary.operational`). `correctRouting` foi removido de `paired` e `delta` para eliminar viés estrutural.
- **Persistência incremental e retomada (`evals/runners/lib/checkpoint.mjs`):** checkpoints duráveis em JSONL por etapa individual (execução e juiz) com `--checkpoint`, `--resume`, lock exclusivo com recuperação atômica de locks abandonados (mesmo host + PID encerrado), validação de compatibilidade antes de qualquer escrita/truncamento, recuperação de linha final truncada, rejeição de registros duplicados conflitantes e documentação explícita da semântica *at-least-once*.
- **Retry seletivo compartilhado (`evals/runners/lib/retry.mjs`):** backoff exponencial com jitter, respeito ao `Retry-After`, limites de tentativas/duração total e rejeição imediata de erros permanentes aplicado aos adaptadores OpenAI e Gemini.
- **Orçamento e telemetria global (`evals/runners/lib/budget.mjs`):** limites `--max-api-calls`, `--max-tokens`, `--max-budget-usd`, política explícita `--pricing` (rejeitando tarifas zeradas sem `allowZeroRate: true` e contabilizando `webSearchPerCallUsd`/`webSearchCalls`), reserva preventiva baseada em `maxOutputTokens`, classificação explícita `limitGuarantees` (garantido vs. estimado/pós-resposta) e `--allow-estimated-budget`; separação entre custos reservados, estimados, reportados pelo provedor e desconhecidos (nunca tratados como zero), além de tokens de cache/raciocínio sem dupla contagem e modelo efetivamente reportado pelo provedor.
- **Proveniência e privacidade do ciclo de vida (`evals/runners/lib/provenance.mjs`, `scripts/lib/sensitive-data.mjs`):** hashes SHA-256 determinísticos de cenários, rubricas, manifesto das skills e componentes do runner/adaptadores (`adapterConfig`), `runId`, `--require-clean`, redação automática de segredos em erros/respostas/justificativas persistidas (`summary.privacyAudit`), retenção de 14 dias nos artefatos do workflow `eval-model.yml` e guarda conservadora pré-transmissão em `integrations/tool-contracts/research-session.mjs` (reutilizada em `scripts/validate-template.mjs`) com fronteira de confiança documentada.
- **Calculadora de prazos (`scripts/calculate-deadline.mjs`):** metadados estruturados de calendário (`id`, `version`, `completeness`, `extraHolidaysProvided`, `holidaysApplied`), `legalRule`, premissas, limitações e distinção explícita `calculationStatus: "mathematical_calculation_only"`.

## 2.2.1

- Presets de prazo com parâmetros fixos e condições de aplicação. O calendário-base usa feriados nacionais fixos e aceita datas adicionais do procedimento.
- Compatibilidade das CLIs em toda a linha Node.js 22, matriz Windows/Linux/macOS e regressão dos detectores Semgrep.
- Verificação de citação por identidade documental, conteúdo, data e revisão externa, com reserva e cobrança informada registradas separadamente.
- Preferência pelo sandbox MXC no piloto nativo do Codex em Windows e resultados de benchmark com metadados e intervalos pareados por cenário.

## 2.2.0

- **Segurança e políticas distribuídas:** políticas contra prompt injection, exposição de dados pessoais e ações externas sem confirmação propagadas para todas as 6 skills (`shared/`).
- **Registro e monitoramento legislativo:** catálogo com 34 fontes jurídicas, verificação de conteúdo e artigos alterados, cadências semanal e mensal, cobertura por fonte lógica e relatórios JSON.
- **Avaliação e citações:** 150 cenários estruturados com `prohibited_claims`, `required_actions` e 16+ casos adversariais; execução pareada com cálculo de delta, filtros `--skill`/`--difficulty`/`--limit`, adaptadores OpenAI, Gemini e Codex, e validação rastreável de evidências.
- **Modelos e prazos determinísticos:** 20 modelos editáveis com 100% de cobertura de JSON Schemas, auditoria de minutas (`--check-draft`) contra placeholders/PII/segredos e calculadora de prazos com dias corridos, dias úteis com feriados nacionais brasileiros, prorrogação e presets CDC/LGPD/ANPD.
- **Auditoria híbrida e empacotamento:** catálogo com 12 regras, detectores Semgrep em JS/TS e Python, importadores normalizados para Semgrep, Gitleaks (com omissão estrita de segredos) e axe-core com exportação JSON e SARIF 2.1.0; target Agensi com manifestos SHA-256 e atestação em tags.

## 2.1.0

- Expansão para seis skills autônomas, com especialidades em ECA Digital e auditoria de produto B2C.
- Novas referências, modelos e cenários de seleção. [Relatório da versão](VALIDATION_REPORT.md)
