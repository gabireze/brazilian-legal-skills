# Brazilian Legal Skills

[![GitHub Release](https://img.shields.io/github/v/release/gabireze/brazilian-legal-skills?color=2563eb)](https://github.com/gabireze/brazilian-legal-skills/releases/latest)
[![Validate Skills](https://github.com/gabireze/brazilian-legal-skills/actions/workflows/validate.yml/badge.svg?branch=main)](https://github.com/gabireze/brazilian-legal-skills/actions/workflows/validate.yml)
[![Agent Skills](https://img.shields.io/badge/spec-Agent%20Skills-7c3aed)](https://agentskills.io/specification)
[![Language pt-BR](https://img.shields.io/badge/language-pt--BR-047857)](README.md)
[![150 Evals](https://img.shields.io/badge/evals-150%20scenarios-d97706)](EVALUATION.md)
[![Apache 2.0](https://img.shields.io/badge/code-Apache%202.0-1d4ed8)](LICENSE)
[![CC BY 4.0](https://img.shields.io/badge/docs-CC%20BY%204.0-1d4ed8)](LICENSE-docs)

**Six Agent Skills in Brazilian Portuguese for consumer law, privacy, and digital product compliance in Brazil.** The skills cover the Consumer Protection Code (CDC), data protection (LGPD/ANPD), internet platforms (Marco Civil), child online safety (ECA Digital), and B2C digital product audits. Built for Claude Code, Codex, Cursor, Gemini CLI, GitHub Copilot, Claude web, Gemini Apps, and Agensi.

[Portuguese README](README.md) · [Architecture](ARCHITECTURE.md) · [Evaluation](EVALUATION.md) · [Hybrid Audit](audit/README.md) · [Security](SECURITY.md) · [Compatibility](COMPATIBILITY.md) · [`llms.txt`](llms.txt)

## Included skills

| Skill | Domain |
| --- | --- |
| [`consumidor-cdc-br`](skills/consumidor-cdc-br/SKILL.md) | Multi-regime triage and B2C terms/checkout/notice review |
| [`cdc-consumo-br`](skills/cdc-consumo-br/SKILL.md) | Consumer disputes, guarantees, Pix/MED fraud, billing, SAC and complaints |
| [`lgpd-privacidade-br`](skills/lgpd-privacidade-br/SKILL.md) | Legal bases, data subject rights, cookies, ROPA/RIPD/LIA, DPO, incidents and transfers |
| [`marco-civil-plataformas-br`](skills/marco-civil-plataformas-br/SKILL.md) | Content moderation, paid ads, account suspension, access logs, IP and logical port |
| [`eca-digital-br`](skills/eca-digital-br/SKILL.md) | Child & adolescent protection (Law 15.211/2025, Decree 12.880/2026, LGPD Art. 14) |
| [`auditoria-produto-digital-br`](skills/auditoria-produto-digital-br/SKILL.md) | Authorized B2C codebase, UX, dark patterns, tracking SDKs and PII-in-logs audits |

## Highlights (`v2.3.2`)

- **35 monitored official legal sources** ([`knowledge/sources/`](knowledge/sources/)), including the Chamber of Deputies' official versions of the CDC and LGPD and the ANPD's official cookies guide PDF.
- **20 editable templates with 100% JSON Schema coverage** plus automated draft auditing (`--check-draft`) against unfilled placeholders, exposed PII/secrets, and unknown source IDs.
- **Hybrid product audit tooling** ([`audit/README.md`](audit/README.md)): 12-rule catalog, Semgrep rules (JS/TS & Python), secret-redacted Gitleaks importer, axe-core accessibility importer, and JSON + SARIF 2.1.0 export.
- **Deterministic Brazilian deadline calculator** (`scripts/calculate-deadline.mjs`) supporting calendar days, Brazilian business days with fixed national holidays, rollover extension, CDC/LGPD/ANPD presets, structured calendar metadata (`holidaysApplied`, completeness, assumptions/limitations), and explicit distinction between mathematical arithmetic and legal confirmation.
- **150-scenario evaluation suite** (16 adversarial cases) with paired control-vs-skill execution (`version: 2` report separating skill discovery/loading from comparative legal effectiveness), durable JSONL `--checkpoint`/`--resume`, shared selective retry, global budget & telemetry limits (`--max-api-calls`, `--max-tokens`, `--max-budget-usd`, `--pricing`), SHA-256 provenance (`--require-clean`), and OpenAI, Gemini, and Codex adapters.
- **Pre-transmission PII & secret minimization guard** (`scripts/lib/sensitive-data.mjs`) shared between draft auditing and the optional legal research session contract (`integrations/tool-contracts/research-session.mjs`), blocking suspicious payloads before external calls without leaking raw values.

## Quick install

```sh
npx skills add gabireze/brazilian-legal-skills
```

Or download deterministic ZIPs with SHA-256 manifests and GitHub build provenance attestations from [Releases](https://github.com/gabireze/brazilian-legal-skills/releases/latest). The release includes individual ZIPs for Claude web, Gemini Apps and Agensi, plus the six-skill Agensi pack. See the [full Portuguese installation guide](README.md#instalação-rápida) and [legal scope](LEGAL_SCOPE.md).

To verify provenance for a `v2.3.1` ZIP, use the workflow that signed it under the original repository name. Replace the ZIP name with the file you downloaded.

```sh
gh attestation verify consumidor-cdc-br-agensi.zip --owner gabireze --signer-workflow gabireze/consumidor-cdc-lgpd-marco-civil-skill/.github/workflows/release-skills.yml --source-ref refs/tags/v2.3.1
```

Each ZIP contains one skill with its instructions, references, safety policies, templates, schemas, and licenses. Run the calculator, validators, audit tools, source monitor, and evaluation runner from a repository checkout. Managed Agensi tools require configuration and testing in the target client. [Distribution capabilities](integrations/agensi/README.md#capacidades-por-distribuição)
