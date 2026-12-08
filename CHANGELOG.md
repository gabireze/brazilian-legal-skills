# Histórico de versões

## 2.2.0

- **Segurança e políticas distribuídas:** políticas contra prompt injection, exposição de dados pessoais e ações externas sem confirmação propagadas para todas as 6 skills (`shared/`).
- **Registro e monitoramento legislativo:** catálogo com 34 fontes jurídicas, verificação de conteúdo e artigos alterados, cadências semanal e mensal, cobertura por fonte lógica e relatórios JSON.
- **Avaliação e citações:** 150 cenários estruturados com `prohibited_claims`, `required_actions` e 16+ casos adversariais; execução pareada com cálculo de delta, filtros `--skill`/`--difficulty`/`--limit`, adaptadores OpenAI, Gemini e Codex, e validação rastreável de evidências.
- **Modelos e prazos determinísticos:** 20 modelos editáveis com 100% de cobertura de JSON Schemas, auditoria de minutas (`--check-draft`) contra placeholders/PII/segredos e calculadora de prazos com dias corridos, dias úteis com feriados nacionais brasileiros, prorrogação e presets CDC/LGPD/ANPD.
- **Auditoria híbrida e empacotamento:** catálogo com 12 regras, detectores Semgrep em JS/TS e Python, importadores normalizados para Semgrep, Gitleaks (com omissão estrita de segredos) e axe-core com exportação JSON e SARIF 2.1.0; target Agensi com manifestos SHA-256 e atestação em tags.

## 2.1.0

- Expansão para seis skills autônomas, com especialidades em ECA Digital e auditoria de produto B2C.
- Novas referências, modelos e cenários de seleção. [Relatório da versão](VALIDATION_REPORT.md)
