# Roadmap

## Base implementada (`v2.3.1`)

- Catálogo com 34 fontes oficiais, políticas compartilhadas (`shared/`) e pacotes autônomos com manifestos SHA-256 e alvo Agensi.
- Monitor de conteúdo com relatório JSON, cadências semanal/mensal, comparação de artigos alterados e cobertura por fonte registrada.
- Dataset de 150 cenários enriquecidos (incluindo casos adversariais de segurança/privacidade), runner pareado com relatório `version: 2` (roteamento separado de eficácia comparada), checkpoints duráveis em JSONL (`--checkpoint`/`--resume`), retry seletivo compartilhado, orçamento e telemetria global (`--max-api-calls`, `--max-tokens`, `--max-budget-usd`, `--pricing`), proveniência SHA-256 (`--require-clean`) e adaptadores OpenAI, Gemini e Codex.
- 20 modelos editáveis com 100% de cobertura de JSON Schemas, auditoria de minutas (`--check-draft`) com módulo compartilhado de detecção de PII/segredos, guarda pré-transmissão na sessão de pesquisa e calculadora determinística de prazos com metadados estruturados de calendário e `holidaysApplied`.
- Auditoria híbrida com catálogo de 12 regras, detectores Semgrep (JS/TS e Python), importadores Gitleaks (sem exposição de segredos) e axe-core, com saída JSON e SARIF 2.1.0.

## Marcos externos pendentes

- Executar piloto remoto de 5 cenários (OpenAI e/ou Gemini) com checkpoint e limites configurados para validar adaptadores, juiz semântico, telemetria e custos reais.
- Executar a [rodada de 30 cenários](EVALUATION.md#rodada-inicial-com-30-cenários) com dois modelos, três repetições e juiz semântico, publicar os resultados revisados (incluindo eventuais falhas) em [VALIDATION_REPORT.md](VALIDATION_REPORT.md) e usar a evidência para decidir a expansão aos 150 cenários.
- Revisar juridicamente o registro de 34 fontes (`status: pending`) e os critérios de avaliação com profissional habilitado, registrando escopo, data e responsável.
- Revalidar descoberta, carregamento progressivo e importação real dos 18 ZIPs em cada cliente (Claude web, Gemini Apps, Cursor, Copilot, Codex, Gemini CLI) e validar o piloto comercial ponta a ponta na Agensi.
- Avaliar evolução de auditoria avançada (Semgrep Taint Mode, Playwright) ou servidor MCP jurídico opcional somente após comprovar eficácia experimental e demanda prática.

A numeração de releases acompanha a aprovação das entregas conforme SemVer.
