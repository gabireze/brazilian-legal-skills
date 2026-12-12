# Brazilian Legal Skills

[![Sponsored by GitAds](https://gitads.dev/v1/ad-serve?source=gabireze/consumidor-cdc-lgpd-marco-civil-skill@github)](https://gitads.dev/v1/ad-track?source=gabireze/consumidor-cdc-lgpd-marco-civil-skill@github)

[![GitHub Release](https://img.shields.io/github/v/release/gabireze/brazilian-legal-skills?color=2563eb)](https://github.com/gabireze/brazilian-legal-skills/releases/latest)
[![Validação das skills](https://github.com/gabireze/brazilian-legal-skills/actions/workflows/validate.yml/badge.svg?branch=main)](https://github.com/gabireze/brazilian-legal-skills/actions/workflows/validate.yml)
[![Monitoramento de fontes](https://github.com/gabireze/brazilian-legal-skills/actions/workflows/check-links.yml/badge.svg?branch=main)](https://github.com/gabireze/brazilian-legal-skills/actions/workflows/check-links.yml)
[![Agent Skills](https://img.shields.io/badge/padr%C3%A3o-Agent%20Skills-7c3aed)](https://agentskills.io/specification)
[![Idioma pt-BR](https://img.shields.io/badge/idioma-pt--BR-047857)](#qual-skill-usar)
[![6 Skills](https://img.shields.io/badge/skills-6%20aut%C3%B4nomas-0f766e)](#qual-skill-usar)
[![150 Evals](https://img.shields.io/badge/evals-150%20cen%C3%A1rios-d97706)](EVALUATION.md)
[![20 Modelos com Schema](https://img.shields.io/badge/modelos-20%20com%20JSON%20Schema-4f46e5)](#modelos-para-adaptar)
[![Apache 2.0](https://img.shields.io/badge/licen%C3%A7a%20t%C3%A9cnica-Apache%202.0-1d4ed8)](LICENSE)
[![CC BY 4.0](https://img.shields.io/badge/licen%C3%A7a%20do%20conte%C3%BAdo-CC%20BY%204.0-1d4ed8)](LICENSE-docs)

**Seis Agent Skills em português para direito do consumidor, privacidade e conformidade de produtos digitais no Brasil.** As skills são autônomas e funcionam em agentes de IA (**Claude Code, Codex, Cursor, Gemini CLI, GitHub Copilot, Claude web, Gemini Apps e Agensi**) cobrindo **CDC**, **LGPD/ANPD**, **Marco Civil da Internet**, **ECA Digital** e **auditoria técnica de produtos digitais B2C** — com catálogo monitorado de fontes oficiais, validação de evidências, auditoria híbrida (**Semgrep, Gitleaks, axe-core e SARIF**), **20 modelos com JSON Schema**, cálculo determinístico de prazos e suíte de **150 cenários de avaliação**.

[Diferenciais](#por-que-este-projeto) · [Qual skill usar](#qual-skill-usar) · [Buscar por problema](#qual-problema-você-quer-resolver) · [Instalação](#instalação-rápida) · [Ferramentas](#ferramentas-incluídas) · [Modelos (20)](#modelos-para-adaptar) · [Fontes oficiais](#fontes-oficiais) · [English](README.en.md) · [`llms.txt`](llms.txt) · [TelonLabs](https://telonlabs.com/skills-directory/#publisher-gabireze)

---

## Por que este projeto?

Em vez de reunir prompts jurídicos soltos sem rastreabilidade, o repositório aplica práticas de engenharia de software à conformidade digital brasileira:

- **Autonomia e portabilidade real:** cada uma das 6 pastas em [`skills/`](skills/) é autocontida (`SKILL.md`, referências, políticas de segurança/evidências e modelos), sem backend obrigatório, empacotada em ZIPs determinísticos com `SHA256SUMS.txt` e atestação de procedência nas releases.
- **Fontes primárias estruturadas e monitoradas:** registro central com **35 fontes oficiais** ([`knowledge/sources/`](knowledge/sources/)), incluindo os textos alternativos da Câmara para LGPD e CDC e o PDF oficial do guia de cookies da ANPD.
- **Segurança contra *prompt injection* e vazamento de dados:** políticas distribuídas em todas as skills para tratar páginas/documentos como dados não confiáveis, minimizar PII/segredos e exigir confirmação explícita antes de ações externas.
- **Auditoria híbrida de código e UX B2C:** combina sinais técnicos determinísticos (**Semgrep** em JS/TS e Python, **Gitleaks** com omissão estrita de segredos e **axe-core**) com análise contextual por IA e exportação **JSON + SARIF 2.1.0**.
- **Confiabilidade mensurável:** **150 cenários** estruturados (incluindo **16 casos adversariais**), comparação pareada (mesmo modelo com e sem skill) com cálculo de `delta` para **OpenAI, Gemini e Codex**, **20 modelos com JSON Schema** e calculadora determinística de prazos em dias corridos e úteis.

| Dimensão | Estado atual (`v2.3.2`) |
|---|---|
| Jurisdição e idioma | Brasil · português brasileiro (`pt-BR`) |
| Pacotes distribuídos | **6 skills autônomas** · **18 ZIPs individuais** e **1 pacote completo Agensi** por release, com manifestos SHA-256 |
| Registro de fontes | **35 fontes oficiais** com monitoramento automatizado, incluindo Planalto, Câmara e ANPD |
| Modelos e validação | **20 modelos editáveis** com **100% de JSON Schemas** + auditoria de minutas (`--check-draft`) |
| Auditoria técnica | **12 regras** no catálogo (`LGPD`, `CDC`, `MCI`, `ECA`), Semgrep JS/TS/Python, Gitleaks, axe-core e SARIF 2.1.0 |
| Avaliação e qualidade | **150 cenários disponíveis** (16 adversariais), runner pareado multiprovedor e testes de regressão no CI |

---

## Qual skill usar?

| Skill | Foco | Quando indicar |
|---|---|---|
| [`consumidor-cdc-br`](skills/consumidor-cdc-br/SKILL.md) | **Geral / Orquestradora** | Casos mistos que cruzam consumo, privacidade, plataformas e menores, ou revisão documental de termos, checkouts e comunicados B2C. |
| [`cdc-consumo-br`](skills/cdc-consumo-br/SKILL.md) | **Direito do consumidor (CDC)** | Compra online, oferta, garantia, vício, cobrança indevida, golpe/Pix (MED), assinaturas, SAC, superendividamento, Procon e Consumidor.gov.br. |
| [`lgpd-privacidade-br`](skills/lgpd-privacidade-br/SKILL.md) | **Privacidade e dados (LGPD/ANPD)** | Bases legais, direitos do titular, políticas de privacidade, cookies, incidentes, ROPA, RIPD, LIA, DPO, agente de pequeno porte, retenção e transferência internacional. |
| [`marco-civil-plataformas-br`](skills/marco-civil-plataformas-br/SKILL.md) | **Internet e plataformas** | Moderação, remoção de conteúdo, perfil falso, anúncio pago, conta suspensa, preservação de registros, IP, porta lógica e neutralidade. |
| [`eca-digital-br`](skills/eca-digital-br/SKILL.md) | **Menores em ambientes digitais** | ECA Digital (Lei 15.211/2025 e Decreto 12.880/2026), LGPD art. 14, aferição etária, supervisão parental, publicidade infantil, avaliação de impacto e denúncias. |
| [`auditoria-produto-digital-br`](skills/auditoria-produto-digital-br/SKILL.md) | **Auditoria de código e UX B2C** | Devs, PMs e times de segurança/compliance auditando repositórios, checkout, *dark patterns*, disparo de cookies/SDKs, logs com PII, segredos e cancelamento. |

> **Dica de economia de contexto:** para pedidos multidisciplinares, comece por `consumidor-cdc-br`; para máxima precisão e menor consumo de tokens, invoque diretamente a especialidade desejada. Para descoberta por agentes e indexadores, consulte [`llms.txt`](llms.txt).

---

## Qual problema você quer resolver?

| Problema ou busca comum | Skill recomendada | Checklist / guia direto | Modelo pronto | Base legal inicial |
|---|---|---|---|---|
| Golpe no Pix, conta invadida ou fraude no cartão | `cdc-consumo-br` | [Fraudes, Pix e MED](skills/cdc-consumo-br/references/checklists/fraudes-pix-e-pagamentos.md) | [Notificação ao fornecedor](skills/cdc-consumo-br/assets/notificacao-extrajudicial-fornecedor.md) | CDC, BCB (MED), Súmulas 297 e 479/STJ |
| Cobrança indevida, tarifa não contratada ou negativação | `cdc-consumo-br` | [Cobrança indevida](skills/cdc-consumo-br/references/checklists/cobranca-indevida.md) | [Consumidor.gov.br](skills/cdc-consumo-br/assets/reclamacao-consumidor-gov.md) · [Procon](skills/cdc-consumo-br/assets/reclamacao-procon.md) | CDC arts. 42–43, Tema 929/STJ, Súmulas 385 e 548/STJ |
| Compra online, arrependimento, vício ou defeito | `cdc-consumo-br` | [Compra online](skills/cdc-consumo-br/references/checklists/compra-online.md) · [Garantia e vício](skills/cdc-consumo-br/references/checklists/garantia-vicio-defeito.md) | [Notificação ao fornecedor](skills/cdc-consumo-br/assets/notificacao-extrajudicial-fornecedor.md) | CDC arts. 18–27 e 49, Decreto 7.962/2013 |
| Assinatura, trial, renovação automática ou SAC | `cdc-consumo-br` | [Assinaturas](skills/cdc-consumo-br/references/checklists/cancelamento-assinaturas-digitais.md) · [SAC](skills/cdc-consumo-br/references/checklists/sac-e-atendimento.md) | [Comunicado de alteração](skills/consumidor-cdc-br/assets/comunicado-alteracao-termos.md) | CDC arts. 30–31 e 51, Decreto 13.135/2026 |
| Direitos LGPD, ROPA, RIPD, LIA, DPO ou pequeno porte | `lgpd-privacidade-br` | [Guia LGPD](skills/lgpd-privacidade-br/references/lgpd-protecao-dados.md) | [Pedido do titular](skills/lgpd-privacidade-br/assets/pedido-direitos-titular.md) · [ROPA](skills/lgpd-privacidade-br/assets/registro-operacoes-ropa-simplificado.md) · [RIPD](skills/lgpd-privacidade-br/assets/relatorio-impacto.md) | LGPD arts. 7º–20 e 37, Res. ANPD 2/2022 e 18/2024 |
| Vazamento de dados ou transferência internacional | `lgpd-privacidade-br` | [Guia LGPD](skills/lgpd-privacidade-br/references/lgpd-protecao-dados.md) | [Registro de incidente](skills/lgpd-privacidade-br/assets/registro-incidente.md) · [Comunicado aos titulares](skills/lgpd-privacidade-br/assets/comunicado-incidente-titulares.md) | LGPD arts. 33 e 48, Res. ANPD 15/2024, 19/2024 e 32/2026 |
| Perfil falso, anúncio pago fraudulento ou remoção de post | `marco-civil-plataformas-br` | [Guia Marco Civil](skills/marco-civil-plataformas-br/references/marco-civil-internet.md) | [Notificação de remoção](skills/marco-civil-plataformas-br/assets/notificacao-remocao-conteudo-plataforma.md) | Lei 12.965/2014, Temas 987/533 STF, Decreto 12.975/2026 |
| Conta suspensa/banida ou pedido de logs/IP/porta lógica | `marco-civil-plataformas-br` | [Checklist plataformas](skills/marco-civil-plataformas-br/references/checklists/marco-civil-plataformas.md) | [Recurso de suspensão e registros](skills/marco-civil-plataformas-br/assets/recurso-suspensao-conta-e-registros.md) | Marco Civil arts. 10, 15 e 22, Decreto 8.771/2016 (art. 15-A) |
| App, jogo ou comunidade com crianças e adolescentes | `eca-digital-br` | [Checklist ECA Digital](skills/eca-digital-br/references/checklists/conformidade-menores-produto.md) | [Avaliação de produto](skills/eca-digital-br/assets/avaliacao-produto-menores.md) · [Notificação art. 29](skills/eca-digital-br/assets/notificacao-retirada-eca-digital.md) | Lei 15.211/2025, Decreto 12.880/2026, LGPD art. 14 |
| Auditar código, checkout, cookies, SDKs, segredos e logs | `auditoria-produto-digital-br` | [Roteiro código e UX](skills/auditoria-produto-digital-br/references/roteiro-auditoria-codigo-ux.md) · [Auditoria híbrida](skills/auditoria-produto-digital-br/references/auditoria-hibrida.md) | [Relatório de auditoria](skills/auditoria-produto-digital-br/assets/relatorio-auditoria-produto-br.md) · [Plano de correção](skills/auditoria-produto-digital-br/assets/plano-correcao.md) | CDC, Decreto 7.962/2013, LGPD/ANPD, Marco Civil, ECA Digital |

---

## Instalação rápida

### Opção 1 — 1 comando via Agent Skills CLI (`skills.sh`)

Instale todas as 6 skills no projeto (compatível com Claude Code, Cursor, Codex, Gemini CLI, GitHub Copilot e outros clientes Agent Skills):

```sh
npx skills add gabireze/brazilian-legal-skills
```

Para instalar apenas uma especialidade (adicione `-g` para instalação global):

```sh
npx skills add gabireze/brazilian-legal-skills --skill auditoria-produto-digital-br
```

### Opção 2 — Download pronto na GitHub Release

Para clientes web ou marketplaces, baixe o ZIP pronto, o manifesto `.manifest.json` e o `SHA256SUMS.txt` direto em [Releases](https://github.com/gabireze/brazilian-legal-skills/releases/latest) (com atestação de procedência gerada no GitHub Actions):

- `*-claude-web.zip` — upload em **Claude web** (`Customize → Skills`)
- `*-gemini-apps.zip` — upload em **Gemini Apps** (`Skills → Create → Upload`)
- `*-agensi.zip` — empacotamento compatível com **Agensi** ([guia de distribuição](integrations/agensi/README.md))
- `brazilian-legal-skills-agensi-pack.zip` — pacote das seis skills para publicar ou atualizar uma única listagem na Agensi

Cada ZIP contém a skill correspondente, referências, políticas, modelos, schemas e licenças. Use um checkout do repositório para executar a calculadora, os validadores, a auditoria técnica, o monitor e o benchmark. A integração com ferramentas gerenciadas depende de configuração e teste no cliente. [Capacidades por distribuição](integrations/agensi/README.md#capacidades-por-distribuição)

Para verificar a procedência de um ZIP da `v2.3.1`, use o workflow que o assinou sob o nome original do repositório. Substitua o nome do ZIP pelo arquivo baixado.

```sh
gh attestation verify consumidor-cdc-br-agensi.zip --owner gabireze --signer-workflow gabireze/consumidor-cdc-lgpd-marco-civil-skill/.github/workflows/release-skills.yml --source-ref refs/tags/v2.3.1
```

### Opção 3 — Cópia manual por plataforma

Clone o repositório e copie cada pasta desejada de [`skills/`](skills/) (preservando o nome original) para o destino do cliente:

| Cliente | Destino ou importação | Como invocar |
|---|---|---|
| **Codex** | `.agents/skills/` no projeto ou `~/.agents/skills/` global | Peça explicitamente: `Use $cdc-consumo-br para avaliar esta cobrança`. [Docs](https://learn.chatgpt.com/docs/build-skills) |
| **Claude Code** | `.claude/skills/` no projeto ou `~/.claude/skills/` global | Use `/cdc-consumo-br` ou a especialidade correspondente. [Docs](https://code.claude.com/docs/en/skills) |
| **Claude web** | Importe `*-claude-web.zip` da Release ou `dist/skills/claude-web/` | Use **Customize → Skills**. [Docs](https://support.claude.com/en/articles/12512198-how-to-create-custom-skills) |
| **Gemini CLI** | `.agents/skills/` ou `.gemini/skills/` em projeto confiável | Confirme com `gemini skills list` e mencione a skill pelo nome. [Docs](https://geminicli.com/docs/cli/skills/) |
| **Gemini Apps** | Importe `*-gemini-apps.zip` da Release ou `dist/skills/gemini-apps/` | Use **Skills → Create → Upload** quando disponível na conta. [Docs](https://support.google.com/gemini/answer/18977944) |
| **Cursor** | `.cursor/skills/` ou `.agents/skills/` no projeto | Procure a skill no menu `/` do agente. [Docs](https://cursor.com/docs/skills) |
| **GitHub Copilot** | `.github/skills/` ou `.agents/skills/` no projeto | No CLI, confirme com `copilot skill list`. [Docs](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-skills) |
| **Agensi** | Abra o [pacote gratuito](https://www.agensi.io/skills/brazilian-legal-skills) | Para publicar as seis skills juntas, gere o [ZIP completo](integrations/agensi/README.md). |
| **ChatGPT e agentes com anexos** | Cole o corpo do `SKILL.md` em **Instructions** e anexe guias/modelos em **Knowledge** | Indique a skill e as referências por nome no pedido. [Docs](https://help.openai.com/en/articles/8554397-creating-and-editing-gpts) |

> **Migrando da 1.x, 2.0 ou 2.1?** O identificador `$consumidor-cdc-br` foi preservado. Substitua as pastas antigas pelas versões atuais em [`skills/`](skills/).

### Gerar ZIPs localmente

```sh
python scripts/package-skills.py --target claude-web --target gemini-apps --target agensi
```

Gera os 18 ZIPs determinísticos e seus manifestos SHA-256 em `dist/skills/`. Para empacotar uma única skill, passe `--skill auditoria-produto-digital-br`. [Guia de compatibilidade e empacotamento](COMPATIBILITY.md)

---

## Prompts prontos para copiar

- **Consumidor (Pix/fraude):** `Use $cdc-consumo-br para orientar a contestação de dois Pix feitos sob golpe hoje, explicar prazos do MED e preparar o pedido ao banco com fontes oficiais.`
- **Dev / PM (auditoria de código):** `Use $auditoria-produto-digital-br para auditar este repositório e apontar riscos em checkout, banner de cookies, SDKs de tracking, logs com PII e fluxo de cancelamento.`
- **Empresa / DPO (LGPD):** `Use $lgpd-privacidade-br para mapear nosso cadastro no modelo de ROPA simplificado, revisar transferência internacional para nuvem na Alemanha/EUA e checar se nos enquadramos na Res. CD/ANPD 2/2022.`
- **Plataformas (remoção/anúncio pago):** `Use $marco-civil-plataformas-br para redigir uma notificação de remoção de perfil falso com anúncio pago e pedido de preservação de registros conforme Temas 987/533 e Decreto 12.975/2026.`
- **Produto com menores (ECA Digital):** `Use $eca-digital-br para revisar este app com comunidade frequentada por adolescentes sob a Lei 15.211/2025, Decreto 12.880/2026 e LGPD art. 14.`

---

## Ferramentas incluídas

Além das skills em Markdown, o repositório traz utilitários determinísticos em Node.js 22+ e Python 3.10+ (opcionais para o usuário final e executados no CI):

### 1. Auditoria híbrida com Semgrep, Gitleaks, axe-core e SARIF 2.1.0

```sh
semgrep scan --config audit/semgrep.yml --metrics off --disable-version-check --json --output /private/semgrep.json .
gitleaks detect --no-git --redact --report-format json --report-path /private/gitleaks.json
node scripts/audit-findings.mjs \
  --semgrep /private/semgrep.json \
  --gitleaks /private/gitleaks.json \
  --axe /private/axe.json --axe-target ui/checkout \
  --json dist/audit/achados.json \
  --sarif dist/audit/achados.sarif
```

Normaliza indícios técnicos contra [o catálogo de 12 regras](audit/catalog.json) omitindo trechos de código e segredos, com `status: "potential_risk"` e `requires_legal_review: true`. [Guia completo de auditoria híbrida](audit/README.md)

### 2. Cálculo determinístico de prazos (dias corridos e úteis no Brasil)

```sh
node scripts/calculate-deadline.mjs --list-presets
node scripts/calculate-deadline.mjs --preset anpd-incidente-geral --start 2026-04-02 --extra-holidays 2026-04-03
node scripts/calculate-deadline.mjs --start 2026-04-04 --days 7 --mode calendar --extend-to-business-day
```

Os presets CDC, LGPD e ANPD informam a base legal e as condições de uso. Escolha um preset para usar os parâmetros fixados ou informe `--days`, `--mode` e, se couber, `--extend-to-business-day` para um cálculo personalizado. A saída estruturada inclui identificador/versão do calendário (`br-national-fixed`), `extraHolidaysProvided`, `holidaysApplied`, completude do calendário, premissas, limitações e `calculationStatus: "mathematical_calculation_only"` (distinguindo cálculo matemático de confirmação jurídica). A contagem de dias úteis inclui fins de semana e feriados nacionais fixos, como o Dia da Consciência Negra a partir de 2024. Informe em `--extra-holidays` as datas sem expediente do calendário aplicável, como no exemplo de 3 de abril para a administração pública federal em 2026. [Lei 9.093/1995](https://www.planalto.gov.br/ccivil_03/leis/l9093.htm) · [Portaria MGI 11.460/2025](https://legis.sigepe.gov.br/sigepe-bgp-ws-legis/legis-service/download/?id=0026440285-ALPDF%2F2025)

### 3. Validação de schemas e auditoria de minutas

```sh
node scripts/validate-template.mjs --list
node scripts/validate-template.mjs reclamacao-consumidor-gov tests/fixtures/reclamacao-sintetica.json
node scripts/validate-template.mjs --check-draft caminho/minuta.md
```

Verifica campos contra os 20 JSON Schemas e audita minutas renderizadas quanto a placeholders não preenchidos, CPF/cartão em texto claro, segredos expostos e identificadores `BR-...` desconhecidos.

### 4. Benchmark pareado multi-provedor (150 cenários)

```sh
npm run eval -- --list --difficulty adversarial
npm run eval -- --adapter evals/fixtures/adapter.mjs --model synthetic --case br-original-001 --output dist/evals/smoke.json
npm run eval -- --adapter evals/runners/openai.mjs --judge evals/runners/openai.mjs --model MODELO --skill cdc-consumo-br --limit 5 --checkpoint dist/evals/openai.jsonl --max-api-calls 60 --output dist/evals/openai.json
npm run eval -- --adapter evals/runners/gemini.mjs --judge evals/runners/gemini.mjs --model MODELO --difficulty adversarial --limit 5 --checkpoint dist/evals/gemini.jsonl --max-api-calls 60 --output dist/evals/gemini.json
```

Executa o mesmo modelo **com** e **sem** as skills sob ferramentas equivalentes, gera relatório `version: 2` separando descoberta/carregamento (`summary.routing`) de eficácia jurídica comparada (`summary.effectiveness`), com checkpoint/retomada em JSONL (`--checkpoint`/`--resume`), retry seletivo, orçamento global (`--max-api-calls`, `--max-tokens`, `--max-budget-usd`, `--pricing`) e hashes SHA-256 de proveniência (`--require-clean`). [Metodologia completa de avaliação](EVALUATION.md)

---

## Modelos para adaptar

Todos os **20 modelos editáveis** em `assets/` possuem contraparte em **JSON Schema** validada no CI:

| Categoria | Modelo editável | Schema |
|---|---|---|
| **Consumo (CDC)** | [Notificação extrajudicial ao fornecedor](skills/cdc-consumo-br/assets/notificacao-extrajudicial-fornecedor.md) | [JSON Schema](skills/cdc-consumo-br/assets/notificacao-extrajudicial-fornecedor.schema.json) |
| **Consumo (CDC)** | [Reclamação no Consumidor.gov.br](skills/cdc-consumo-br/assets/reclamacao-consumidor-gov.md) | [JSON Schema](skills/cdc-consumo-br/assets/reclamacao-consumidor-gov.schema.json) |
| **Consumo (CDC)** | [Reclamação ao Procon](skills/cdc-consumo-br/assets/reclamacao-procon.md) | [JSON Schema](skills/cdc-consumo-br/assets/reclamacao-procon.schema.json) |
| **Consumo / Produto** | [Comunicado de alteração de termos, preço ou produto](skills/consumidor-cdc-br/assets/comunicado-alteracao-termos.md) | [JSON Schema](skills/consumidor-cdc-br/assets/comunicado-alteracao-termos.schema.json) |
| **Privacidade (LGPD)** | [Pedido de direitos do titular](skills/lgpd-privacidade-br/assets/pedido-direitos-titular.md) | [JSON Schema](skills/lgpd-privacidade-br/assets/pedido-direitos-titular.schema.json) |
| **Privacidade (LGPD)** | [Comunicado de incidente aos titulares](skills/lgpd-privacidade-br/assets/comunicado-incidente-titulares.md) | [JSON Schema](skills/lgpd-privacidade-br/assets/comunicado-incidente-titulares.schema.json) |
| **Privacidade (LGPD)** | [Registro de incidente de segurança](skills/lgpd-privacidade-br/assets/registro-incidente.md) | [JSON Schema](skills/lgpd-privacidade-br/assets/registro-incidente.schema.json) |
| **Privacidade (LGPD)** | [Registro simplificado de operações (ROPA)](skills/lgpd-privacidade-br/assets/registro-operacoes-ropa-simplificado.md) | [JSON Schema](skills/lgpd-privacidade-br/assets/registro-operacoes-ropa-simplificado.schema.json) |
| **Privacidade (LGPD)** | [Relatório de impacto (RIPD)](skills/lgpd-privacidade-br/assets/relatorio-impacto.md) | [JSON Schema](skills/lgpd-privacidade-br/assets/relatorio-impacto.schema.json) |
| **Privacidade (LGPD)** | [Avaliação de legítimo interesse (LIA)](skills/lgpd-privacidade-br/assets/legitimo-interesse.md) | [JSON Schema](skills/lgpd-privacidade-br/assets/legitimo-interesse.schema.json) |
| **Privacidade (LGPD)** | [Matriz de retenção de dados](skills/lgpd-privacidade-br/assets/matriz-retencao.md) | [JSON Schema](skills/lgpd-privacidade-br/assets/matriz-retencao.schema.json) |
| **Plataformas (MCI)** | [Notificação de remoção de conteúdo, perfil ou anúncio](skills/marco-civil-plataformas-br/assets/notificacao-remocao-conteudo-plataforma.md) | [JSON Schema](skills/marco-civil-plataformas-br/assets/notificacao-remocao-conteudo-plataforma.schema.json) |
| **Plataformas (MCI)** | [Recurso contra suspensão de conta e preservação de registros](skills/marco-civil-plataformas-br/assets/recurso-suspensao-conta-e-registros.md) | [JSON Schema](skills/marco-civil-plataformas-br/assets/recurso-suspensao-conta-e-registros.schema.json) |
| **Menores (ECA Digital)** | [Notificação para retirada envolvendo menor (art. 29)](skills/eca-digital-br/assets/notificacao-retirada-eca-digital.md) | [JSON Schema](skills/eca-digital-br/assets/notificacao-retirada-eca-digital.schema.json) |
| **Menores (ECA Digital)** | [Avaliação de produto para crianças e adolescentes](skills/eca-digital-br/assets/avaliacao-produto-menores.md) | [JSON Schema](skills/eca-digital-br/assets/avaliacao-produto-menores.schema.json) |
| **Auditoria B2C** | [Relatório de auditoria técnica de produto digital](skills/auditoria-produto-digital-br/assets/relatorio-auditoria-produto-br.md) | [JSON Schema](skills/auditoria-produto-digital-br/assets/relatorio-auditoria-produto-br.schema.json) |
| **Auditoria B2C** | [Checklist de lançamento de produto B2C](skills/auditoria-produto-digital-br/assets/checklist-lancamento.md) | [JSON Schema](skills/auditoria-produto-digital-br/assets/checklist-lancamento.schema.json) |
| **Auditoria B2C** | [Matriz de riscos jurídicos e técnicos](skills/auditoria-produto-digital-br/assets/matriz-riscos.md) | [JSON Schema](skills/auditoria-produto-digital-br/assets/matriz-riscos.schema.json) |
| **Auditoria B2C** | [Plano de adequação regulatória](skills/auditoria-produto-digital-br/assets/plano-adequacao.md) | [JSON Schema](skills/auditoria-produto-digital-br/assets/plano-adequacao.schema.json) |
| **Auditoria B2C** | [Plano de correção de achados](skills/auditoria-produto-digital-br/assets/plano-correcao.md) | [JSON Schema](skills/auditoria-produto-digital-br/assets/plano-correcao.schema.json) |

---

## Fontes oficiais

| Tema | Comece por |
|---|---|
| Pesquisa e enquadramento geral | [Índice oficial por domínio](skills/consumidor-cdc-br/references/fontes-oficiais.md) · [Matriz de temas](skills/consumidor-cdc-br/references/matriz-temas-e-fontes.md) · [Protocolo de pesquisa jurídica](skills/consumidor-cdc-br/references/pesquisa-e-atualizacao.md) |
| Consumidor, Pix/MED, SAC e Súmulas STJ | [Fontes de consumo e canais](skills/cdc-consumo-br/references/fontes-consumo.md) · [Artigos-chave do CDC](skills/cdc-consumo-br/references/artigos-chave-cdc.md) · [Súmulas STJ e setores](skills/cdc-consumo-br/references/sumulas-e-setores-cdc.md) |
| LGPD, ANPD e revisão de produto | [Guia operacional da LGPD](skills/lgpd-privacidade-br/references/lgpd-protecao-dados.md) · [Roteiro de revisão com evidências](skills/lgpd-privacidade-br/references/revisao-lgpd.md) |
| Marco Civil e plataformas | [Guia do Marco Civil](skills/marco-civil-plataformas-br/references/marco-civil-internet.md) · [Checklist de plataformas](skills/marco-civil-plataformas-br/references/checklists/marco-civil-plataformas.md) |
| ECA Digital e menores online | [Guia do ECA Digital](skills/eca-digital-br/references/eca-digital-guia.md) · [Checklist para produtos com menores](skills/eca-digital-br/references/checklists/conformidade-menores-produto.md) |
| Auditoria técnica de código e UX B2C | [Roteiro de código e UX](skills/auditoria-produto-digital-br/references/roteiro-auditoria-codigo-ux.md) · [Dark patterns, checkout e cookies](skills/auditoria-produto-digital-br/references/checklists/dark-patterns-checkout-e-cookies.md) |

A pesquisa parte da legislação do Planalto, de atos e guias de órgãos como ANPD, Senacon e Banco Central, de súmulas e precedentes no STF e STJ e dos canais oficiais cadastrados em [`knowledge/sources/`](knowledge/sources/). Antes de afirmar norma, tese, prazo ou procedimento, confirme a fonte e a regra vigente **na data do fato**. Se a fonte estiver indisponível, explicite o ponto pendente de verificação.

---

## Validação técnica e desenvolvimento

```sh
npm ci
npm test
python -m unittest discover -s tests -p 'test_*.py'
npm run package
npm run check:links
```

- **Requisitos de desenvolvimento:** Node.js 22+ e Python 3.10+.
- **Sincronização de arquivos gerados:** após alterar [`knowledge/`](knowledge/mappings.json), [`shared/`](shared/seguranca.md) ou [`evals/datasets/`](evals/datasets/), execute `npm run generate`. O CI falha automaticamente se houver divergência.
- **Monitoramento automatizado:** o workflow [check-links.yml](.github/workflows/check-links.yml) consulta fontes oficiais semanal e mensalmente, compara hashes por artigo e gera relatório JSON + resumo por fonte registrada.

---

## Documentação e governança

| Documento | Finalidade |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | Decisões arquiteturais (ADR-001 a ADR-005), autonomia dos pacotes e geração de referências |
| [EVALUATION.md](EVALUATION.md) | Metodologia dos 150 cenários, métricas, validação de evidências e adaptadores |
| [COMPATIBILITY.md](COMPATIBILITY.md) | Matriz de descoberta, instalação e limites por cliente |
| [SECURITY.md](SECURITY.md) | Modelo de ameaças, proteção contra *prompt injection*, SSRF e minimização de PII |
| [LEGAL_SCOPE.md](LEGAL_SCOPE.md) | Escopo jurídico, limites informativos e responsabilidades |
| [VALIDATION_REPORT.md](VALIDATION_REPORT.md) | Histórico de revisões, testes executados e evidências |
| [ROADMAP.md](ROADMAP.md) · [CHANGELOG.md](CHANGELOG.md) | Planejamento público, marcos externos pendentes e histórico de versões |
| [GOVERNANCE.md](GOVERNANCE.md) · [CONTRIBUTING.md](CONTRIBUTING.md) · [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) | Processo de manutenção, revisão jurídica e guia de contribuição |
| [audit/README.md](audit/README.md) · [integrations/agensi/README.md](integrations/agensi/README.md) · [integrations/tool-contracts/README.md](integrations/tool-contracts/README.md) | Auditoria híbrida, distribuição Agensi e contratos de ferramentas |

---

## Manutenção e licenças

Este material tem caráter informativo e de apoio técnico-jurídico; não substitui aconselhamento de advogado ou orientação oficial de autoridade competente. Ao reportar norma desatualizada, informe tema, fonte oficial, data de publicação/consulta e o ponto alterado.

- **Código, scripts, schemas, regras e modelos em `assets/`:** [Apache License 2.0](LICENSE)
- **Instruções, guias, checklists, cenários e documentação:** [CC BY 4.0](LICENSE-docs)

Inclua os avisos e as licenças aplicáveis ao redistribuir o material.

---

### English summary

**Brazilian Legal Skills** (`v2.3.2`) is an open-source suite of six standalone Portuguese-language (`pt-BR`) **Agent Skills** for Brazilian digital and consumer law: Consumer Protection Code (**CDC**), Data Protection Law (**LGPD / ANPD**), Internet Civil Framework (**Marco Civil da Internet**), Child & Adolescent Digital Protection (**ECA Digital — Law 15.211/2025**), and **B2C Digital Product Code & UX Audits** (Semgrep JS/TS & Python, Gitleaks secret-redacted import, axe-core, SARIF 2.1.0). Includes 35 monitored official legal sources, 20 JSON Schema–validated templates, a Brazilian business-day deadline calculator, and a 150-scenario paired evaluation benchmark (OpenAI, Gemini, Codex). Install via `npx skills add gabireze/brazilian-legal-skills` or read [README.en.md](README.en.md) and [llms.txt](llms.txt).

<!-- GitAds-Verify: TF15EYG6NWID86UYPY9VR79V4SFUPJGD -->
