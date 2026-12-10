# Roadmap

## Base implementada (v2.2.0)

- Catálogo com 34 fontes oficiais, políticas compartilhadas (`shared/`) e pacotes autônomos com manifestos SHA-256 e alvo Agensi.
- Monitor de conteúdo com relatório JSON, cadências semanal/mensal, comparação de artigos alterados e cobertura por fonte registrada.
- Dataset de 150 cenários enriquecidos (incluindo casos adversariais de segurança/privacidade), execução pareada com cálculo de delta, filtros por skill/dificuldade e adaptadores OpenAI, Gemini e Codex.
- 20 modelos editáveis com 100% de cobertura de JSON Schemas, auditoria de minutas (`--check-draft`) e calculadora determinística de prazos em dias corridos e úteis (com feriados nacionais brasileiros e presets CDC/LGPD/ANPD).
- Auditoria híbrida com catálogo de 12 regras, detectores Semgrep (JS/TS e Python), importadores Gitleaks (sem exposição de segredos) e axe-core, com saída JSON e SARIF 2.1.0.

## Marcos externos pendentes

- Revisar juridicamente o registro de 34 fontes (`status: pending`) e os critérios de avaliação com profissional habilitado, registrando escopo, data e responsável.
- Executar a [rodada de 30 cenários](EVALUATION.md#rodada-inicial-com-30-cenários) com dois modelos e juiz semântico, publicar os resultados revisados em [VALIDATION_REPORT.md](VALIDATION_REPORT.md) e usar a evidência para ampliar a execução aos 150 cenários.
- Revalidar descoberta, carregamento progressivo e importação real dos 18 ZIPs em cada cliente (Claude web, Gemini Apps, Cursor, Copilot, Codex, Gemini CLI) e publicar o piloto comercial na Agensi.
- Avaliar servidor MCP jurídico opcional somente após comprovar demanda prática e capacidade de manutenção contínua.

A numeração de releases acompanha a aprovação das entregas conforme SemVer.
