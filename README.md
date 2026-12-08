# Brazilian Legal & Compliance Skills

[![Sponsored by GitAds](https://gitads.dev/v1/ad-serve?source=gabireze/consumidor-cdc-lgpd-marco-civil-skill@github)](https://gitads.dev/v1/ad-track?source=gabireze/consumidor-cdc-lgpd-marco-civil-skill@github)

[![Versão 2.2.0](https://img.shields.io/badge/vers%C3%A3o-2.2.0-2563eb)](package.json)
[![Idioma Português do Brasil](https://img.shields.io/badge/idioma-pt--BR-047857)](#qual-skill-usar)
[![Agent Skills](https://img.shields.io/badge/formato-Agent%20Skills-7c3aed)](https://agentskills.io/specification)
[![Validação das skills](https://github.com/gabireze/consumidor-cdc-lgpd-marco-civil-skill/actions/workflows/validate.yml/badge.svg?branch=main)](https://github.com/gabireze/consumidor-cdc-lgpd-marco-civil-skill/actions/workflows/validate.yml)
[![Apache 2.0](https://img.shields.io/badge/licen%C3%A7a%20t%C3%A9cnica-Apache%202.0-1d4ed8)](LICENSE)
[![CC BY 4.0](https://img.shields.io/badge/licen%C3%A7a%20do%20conte%C3%BAdo-CC%20BY%204.0-1d4ed8)](LICENSE-docs)

**Seis Agent Skills jurídicas e técnicas em português do Brasil para agentes de IA (Claude Code, Codex, Cursor, Gemini CLI, GitHub Copilot, Claude web e Gemini Apps).** Pesquise fontes oficiais do Código de Defesa do Consumidor (CDC), LGPD e resoluções da ANPD, Marco Civil da Internet e ECA Digital, audite código e fluxos de produtos digitais B2C ou prepare minutas editáveis.

[Qual skill usar](#qual-skill-usar) · [Buscar por problema](#qual-problema-você-quer-resolver) · [Instalação rápida](#instalação-rápida) · [Prompts prontos](#prompts-prontos-para-copiar) · [Fontes oficiais](#fontes-oficiais) · [Modelos prontos](#modelos-para-adaptar) · [Índice `llms.txt`](llms.txt) · [Perfil na TelonLabs](https://telonlabs.com/skills-directory/#publisher-gabireze)

| Informação | Detalhe |
|---|---|
| Jurisdição e idioma | Brasil · português brasileiro (`pt-BR`) |
| Versão do pacote | `2.2.0` (6 skills autônomas · 20 modelos editáveis com schemas) |
| Revisão das referências jurídicas centrais | 30/11/2026 (ampliação de súmulas, Pix/MED, ANPD e novas skills em 01/12/2026) |
| Formato e dependências | Pastas independentes no padrão Agent Skills (`SKILL.md`, YAML e Markdown). Node.js e Python são usados apenas para validação e empacotamento. |
| Avaliação e compatibilidade | 150 cenários de avaliação (incluindo teste negativo fora de escopo) e matriz por cliente. [Relatório de validação](VALIDATION_REPORT.md) · [Compatibilidade](COMPATIBILITY.md) |

## Qual skill usar?

| Skill | Foco | Quando indicar |
|---|---|---|
| [`consumidor-cdc-br`](skills/consumidor-cdc-br/SKILL.md) | **Geral / Orquestradora** | Casos mistos que cruzam consumo, privacidade, plataformas e menores, ou revisão documental de termos e comunicados B2C. |
| [`cdc-consumo-br`](skills/cdc-consumo-br/SKILL.md) | **Direito do consumidor (CDC)** | Compra online, oferta, garantia, vício, cobrança indevida, golpe/Pix (MED), assinaturas, SAC, superendividamento, Procon e Consumidor.gov.br. |
| [`lgpd-privacidade-br`](skills/lgpd-privacidade-br/SKILL.md) | **Privacidade e dados (LGPD/ANPD)** | Bases legais, direitos do titular, políticas de privacidade, cookies, incidentes, ROPA, DPO, agente de pequeno porte, retenção e transferência internacional. |
| [`marco-civil-plataformas-br`](skills/marco-civil-plataformas-br/SKILL.md) | **Internet e plataformas** | Moderação, remoção de conteúdo, perfil falso, anúncio pago, conta suspensa, preservação de registros, IP, porta lógica e neutralidade. |
| [`eca-digital-br`](skills/eca-digital-br/SKILL.md) | **Menores em ambientes digitais** | ECA Digital (Lei 15.211/2025 e Decreto 12.880/2026), LGPD art. 14, aferição de idade, supervisão parental, publicidade infantil, avaliação de impacto e denúncias. |
| [`auditoria-produto-digital-br`](skills/auditoria-produto-digital-br/SKILL.md) | **Auditoria de código e UX B2C** | Devs, PMs e times técnicos auditando repositórios, checkout, *dark patterns*, disparo de cookies/SDKs, logs com PII e fluxo de cancelamento. |

Para pedidos multidisciplinares, comece por `consumidor-cdc-br`. Para máxima precisão e economia de contexto, invoque diretamente a especialidade desejada. Use [llms.txt](llms.txt) para leitura direta por agentes e indexadores.

## Qual problema você quer resolver?

| Problema ou busca comum | Skill recomendada | Checklist / guia direto | Modelo pronto | Base legal inicial |
|---|---|---|---|---|
| Golpe no Pix, conta invadida ou fraude no cartão | `cdc-consumo-br` | [Fraudes, Pix e MED](skills/cdc-consumo-br/references/checklists/fraudes-pix-e-pagamentos.md) | [Notificação ao fornecedor](skills/cdc-consumo-br/assets/notificacao-extrajudicial-fornecedor.md) | CDC, BCB (MED), Súmulas 297 e 479/STJ |
| Cobrança indevida, tarifa não contratada ou negativação | `cdc-consumo-br` | [Cobrança indevida](skills/cdc-consumo-br/references/checklists/cobranca-indevida.md) | [Consumidor.gov.br](skills/cdc-consumo-br/assets/reclamacao-consumidor-gov.md) · [Procon](skills/cdc-consumo-br/assets/reclamacao-procon.md) | CDC arts. 42–43, Tema 929/STJ, Súmulas 385 e 548/STJ |
| Compra online, arrependimento, vício ou defeito | `cdc-consumo-br` | [Compra online](skills/cdc-consumo-br/references/checklists/compra-online.md) · [Garantia e vício](skills/cdc-consumo-br/references/checklists/garantia-vicio-defeito.md) | [Notificação ao fornecedor](skills/cdc-consumo-br/assets/notificacao-extrajudicial-fornecedor.md) | CDC arts. 18–27 e 49, Decreto 7.962/2013 |
| Assinatura, trial, renovação automática ou SAC | `cdc-consumo-br` | [Assinaturas](skills/cdc-consumo-br/references/checklists/cancelamento-assinaturas-digitais.md) · [SAC](skills/cdc-consumo-br/references/checklists/sac-e-atendimento.md) | [Comunicado de alteração](skills/consumidor-cdc-br/assets/comunicado-alteracao-termos.md) | CDC arts. 30–31 e 51, Decreto 13.135/2026 |
| Exercício de direitos LGPD, ROPA, DPO ou pequeno porte | `lgpd-privacidade-br` | [Guia LGPD](skills/lgpd-privacidade-br/references/lgpd-protecao-dados.md) | [Pedido do titular](skills/lgpd-privacidade-br/assets/pedido-direitos-titular.md) · [ROPA simplificado](skills/lgpd-privacidade-br/assets/registro-operacoes-ropa-simplificado.md) | LGPD arts. 7º–20 e 37, Res. ANPD 2/2022 e 18/2024 |
| Vazamento de dados ou transferência internacional | `lgpd-privacidade-br` | [Guia LGPD](skills/lgpd-privacidade-br/references/lgpd-protecao-dados.md) | [Comunicado de incidente](skills/lgpd-privacidade-br/assets/comunicado-incidente-titulares.md) | LGPD arts. 33 e 48, Res. ANPD 15/2024, 19/2024 e 32/2026 |
| Perfil falso, anúncio pago fraudulento ou remoção de post | `marco-civil-plataformas-br` | [Guia Marco Civil](skills/marco-civil-plataformas-br/references/marco-civil-internet.md) | [Notificação de remoção](skills/marco-civil-plataformas-br/assets/notificacao-remocao-conteudo-plataforma.md) | Lei 12.965/2014, Temas 987/533 STF, Decreto 12.975/2026 |
| Conta suspensa/banida ou pedido de logs/IP/porta lógica | `marco-civil-plataformas-br` | [Checklist plataformas](skills/marco-civil-plataformas-br/references/checklists/marco-civil-plataformas.md) | [Recurso de suspensão e registros](skills/marco-civil-plataformas-br/assets/recurso-suspensao-conta-e-registros.md) | Marco Civil arts. 10, 15 e 22, Decreto 8.771/2016 (art. 15-A) |
| App, jogo ou comunidade com crianças e adolescentes | `eca-digital-br` | [Checklist ECA Digital](skills/eca-digital-br/references/checklists/conformidade-menores-produto.md) | [Notificação ECA Digital](skills/eca-digital-br/assets/notificacao-retirada-eca-digital.md) | Lei 15.211/2025, Decreto 12.880/2026, LGPD art. 14 |
| Auditar código, checkout, cookies, SDKs e logs com PII | `auditoria-produto-digital-br` | [Roteiro código e UX](skills/auditoria-produto-digital-br/references/roteiro-auditoria-codigo-ux.md) · [Dark patterns](skills/auditoria-produto-digital-br/references/checklists/dark-patterns-checkout-e-cookies.md) | [Relatório de auditoria](skills/auditoria-produto-digital-br/assets/relatorio-auditoria-produto-br.md) | CDC, Decreto 7.962/2013, LGPD/ANPD, Marco Civil, ECA Digital |

## Instalação rápida

### Opção 1 — 1 comando via Agent Skills CLI (`skills.sh`)

Para instalar todas as 6 skills diretamente no projeto (compatível com Claude Code, Cursor, Codex, Gemini CLI, GitHub Copilot e outros clientes Agent Skills):

```sh
npx skills add gabireze/consumidor-cdc-lgpd-marco-civil-skill
```

Para instalar apenas uma especialidade (ou usar `-g` para instalação global):

```sh
npx skills add gabireze/consumidor-cdc-lgpd-marco-civil-skill --skill auditoria-produto-digital-br
```

### Opção 2 — Cópia manual por plataforma

Clone o repositório e copie **cada pasta desejada** de [`skills/`](skills/) (mantendo o nome original) para o destino do seu cliente:

| Cliente | Destino ou importação | Como invocar |
|---|---|---|
| **Codex** | `.agents/skills/` no projeto ou `~/.agents/skills/` global | Peça explicitamente, por exemplo: `Use $cdc-consumo-br para avaliar esta cobrança`. [Documentação](https://learn.chatgpt.com/docs/build-skills) |
| **Claude Code** | `.claude/skills/` no projeto ou `~/.claude/skills/` global | Use `/cdc-consumo-br` ou a especialidade correspondente. [Documentação](https://code.claude.com/docs/en/skills) |
| **Claude web** | Importe o ZIP individual (`*-claude-web.zip` na GitHub Release ou `dist/skills/claude-web/`) | Use **Customize → Skills**. [Documentação](https://support.claude.com/en/articles/12512198-how-to-create-custom-skills) |
| **Gemini CLI** | `.agents/skills/` ou `.gemini/skills/` em projeto confiável | Confirme com `gemini skills list` e mencione a skill pelo nome. [Documentação](https://geminicli.com/docs/cli/skills/) |
| **Gemini Apps** | Importe o ZIP individual (`*-gemini-apps.zip` na GitHub Release ou `dist/skills/gemini-apps/`) | Use **Skills → Create → Upload** quando disponível na conta. [Documentação](https://support.google.com/gemini/answer/18977944) |
| **Cursor** | `.cursor/skills/` ou `.agents/skills/` no projeto | Procure a skill no menu `/` do agente. [Documentação](https://cursor.com/docs/skills) |
| **GitHub Copilot** | `.github/skills/` ou `.agents/skills/` no projeto | No CLI, confirme com `copilot skill list`. [Documentação](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-skills) |
| **ChatGPT e agentes com anexos** | Cole o corpo do `SKILL.md` em **Instructions** e anexe guias/modelos em **Knowledge** | Indique a skill e as referências por nome no pedido. [Documentação](https://help.openai.com/en/articles/8554397-creating-and-editing-gpts) |

**Vindo da versão 1.x ou 2.0?** O nome `$consumidor-cdc-br` foi preservado. Substitua as pastas antigas pelas versões atuais em [`skills/`](skills/) e adicione `eca-digital-br` e `auditoria-produto-digital-br` se quiser as novas especialidades.

### Gerar ZIPs localmente

Além dos ZIPs publicados nas tags de release, você pode gerá-los localmente com Python 3.10+:

```sh
python scripts/package-skills.py
```

São gerados seis ZIPs determinísticos para cada plataforma em `dist/skills/` (`claude-web/` com pasta raiz nomeada; `gemini-apps/` com `SKILL.md` na raiz). [Guia de compatibilidade e empacotamento](COMPATIBILITY.md)

Para Agensi, execute `python scripts/package-skills.py --target agensi`. Os ZIPs e seus manifestos ficam em `dist/skills/agensi/`. [Distribuição Agensi](integrations/agensi/README.md)

## Prompts prontos para copiar

- **Consumidor (Pix/fraude):** `Use $cdc-consumo-br para orientar a contestação de dois Pix feitos sob golpe hoje, explicar prazos do MED e preparar o pedido ao banco com fontes oficiais.`
- **Dev / PM (auditoria de código):** `Use $auditoria-produto-digital-br para auditar este repositório e apontar riscos em checkout, banner de cookies, SDKs de tracking, logs com PII e fluxo de cancelamento.`
- **Empresa / DPO (LGPD):** `Use $lgpd-privacidade-br para mapear nosso cadastro no modelo de ROPA simplificado, revisar transferência internacional para nuvem na Alemanha/EUA e checar se nos enquadramos na Res. CD/ANPD 2/2022.`
- **Plataformas (remoção/anúncio pago):** `Use $marco-civil-plataformas-br para redigir uma notificação de remoção de perfil falso com anúncio pago e pedido de preservação de registros conforme Temas 987/533 e Decreto 12.975/2026.`
- **Produto com menores (ECA Digital):** `Use $eca-digital-br para revisar este app com comunidade frequentada por adolescentes sob a Lei 15.211/2025, Decreto 12.880/2026 e LGPD art. 14.`

## Fontes oficiais

| Tema | Comece por |
|---|---|
| Pesquisa e enquadramento geral | [Índice oficial por domínio](skills/consumidor-cdc-br/references/fontes-oficiais.md) · [Matriz de temas](skills/consumidor-cdc-br/references/matriz-temas-e-fontes.md) · [Protocolo de pesquisa jurídica](skills/consumidor-cdc-br/references/pesquisa-e-atualizacao.md) |
| Consumidor, Pix/MED, SAC e Súmulas STJ | [Fontes de consumo e canais](skills/cdc-consumo-br/references/fontes-consumo.md) · [Artigos-chave do CDC](skills/cdc-consumo-br/references/artigos-chave-cdc.md) · [Súmulas STJ e setores](skills/cdc-consumo-br/references/sumulas-e-setores-cdc.md) |
| LGPD, ANPD e revisão de produto | [Guia operacional da LGPD](skills/lgpd-privacidade-br/references/lgpd-protecao-dados.md) · [Roteiro de revisão com evidências](skills/lgpd-privacidade-br/references/revisao-lgpd.md) |
| Marco Civil e plataformas | [Guia do Marco Civil](skills/marco-civil-plataformas-br/references/marco-civil-internet.md) · [Checklist de plataformas](skills/marco-civil-plataformas-br/references/checklists/marco-civil-plataformas.md) |
| ECA Digital e menores online | [Guia do ECA Digital](skills/eca-digital-br/references/eca-digital-guia.md) · [Checklist para produtos com menores](skills/eca-digital-br/references/checklists/conformidade-menores-produto.md) |
| Auditoria técnica de código e UX B2C | [Roteiro de código e UX](skills/auditoria-produto-digital-br/references/roteiro-auditoria-codigo-ux.md) · [Dark patterns, checkout e cookies](skills/auditoria-produto-digital-br/references/checklists/dark-patterns-checkout-e-cookies.md) |

A pesquisa parte da legislação do Planalto, de atos e guias de órgãos como ANPD, Senacon e Banco Central, de súmulas e precedentes no STF e STJ e dos canais oficiais aplicáveis. Antes de afirmar uma norma, tese, prazo ou procedimento, confira a fonte e a regra vigente **na data do fato**. Se a fonte estiver indisponível, explicite o ponto que exige confirmação. Para casos urgentes, contenciosos ou regulados, procure o canal ou profissional competente.

## Modelos para adaptar

| Quero preparar | Modelo |
|---|---|
| Um pedido formal ao fornecedor sobre compra, golpe, contrato ou cobrança | [Notificação extrajudicial ao fornecedor](skills/cdc-consumo-br/assets/notificacao-extrajudicial-fornecedor.md) |
| Uma reclamação administrativa de consumo | [Consumidor.gov.br](skills/cdc-consumo-br/assets/reclamacao-consumidor-gov.md) · [Procon](skills/cdc-consumo-br/assets/reclamacao-procon.md) |
| Um pedido de acesso, correção ou outro direito sob a LGPD | [Pedido de direitos do titular](skills/lgpd-privacidade-br/assets/pedido-direitos-titular.md) |
| Um aviso de incidente de segurança aos titulares (LGPD art. 48) | [Comunicado de incidente aos titulares](skills/lgpd-privacidade-br/assets/comunicado-incidente-titulares.md) |
| Um mapeamento inicial de tratamento de dados (LGPD art. 37) | [ROPA simplificado](skills/lgpd-privacidade-br/assets/registro-operacoes-ropa-simplificado.md) |
| Um pedido de remoção de conteúdo, perfil falso ou anúncio pago | [Notificação de remoção em plataforma](skills/marco-civil-plataformas-br/assets/notificacao-remocao-conteudo-plataforma.md) |
| Um recurso contra suspensão de conta e preservação de logs/IP | [Recurso de suspensão e registros](skills/marco-civil-plataformas-br/assets/recurso-suspensao-conta-e-registros.md) |
| Uma comunicação de retirada envolvendo criança ou adolescente | [Notificação ECA Digital (art. 29)](skills/eca-digital-br/assets/notificacao-retirada-eca-digital.md) |
| Um aviso de alteração de preço, assinatura, termos ou privacidade | [Comunicado ao consumidor](skills/consumidor-cdc-br/assets/comunicado-alteracao-termos.md) |
| Um relatório técnico de auditoria de código e UX B2C | [Relatório de auditoria de produto](skills/auditoria-produto-digital-br/assets/relatorio-auditoria-produto-br.md) |

## Validação técnica

```sh
npm ci
npm test
npm run package
npm run check:links
```

Use Node.js 22+ e Python 3.10+. O CI valida arquivos gerados, schemas, referências, segurança do monitor e pacotes. O benchmark remoto usa um workflow manual. [Avaliação](EVALUATION.md) · [Compatibilidade](COMPATIBILITY.md) · [Arquitetura](ARCHITECTURE.md)

O [registro de fontes](knowledge/sources/) alimenta os catálogos distribuídos. Para atualizar as cópias e os cenários, execute `npm run generate`. O [monitor](.github/workflows/check-links.yml) consulta fontes semanal ou mensalmente e registra alterações para revisão.

Para importar indícios técnicos de um produto autorizado, consulte a [auditoria híbrida](audit/README.md).

## Manutenção e licenças

Ao reportar uma regra desatualizada, inclua o tema, a fonte oficial, a data de publicação ou consulta e o ponto que mudou. Atualize a referência principal e os modelos ou cenários afetados. [Relatório de revisão](VALIDATION_REPORT.md)

Os arquivos técnicos, configurações e modelos em `assets/` usam a [Apache License 2.0](LICENSE). As instruções, guias, checklists, cenários e demais documentos usam a [CC BY 4.0](LICENSE-docs). Inclua os avisos e as licenças aplicáveis ao redistribuir o material.

---

[English README](README.en.md) · [Contribuição](CONTRIBUTING.md) · [Segurança](SECURITY.md) · [Escopo jurídico](LEGAL_SCOPE.md) · [Governança](GOVERNANCE.md) · [Roadmap](ROADMAP.md) · [Histórico](CHANGELOG.md) · [Código de conduta](CODE_OF_CONDUCT.md)

### English summary

Six Portuguese-language (`pt-BR`) **Agent Skills** for **Brazilian digital and consumer law**: Consumer Protection Code (**CDC**), Data Protection Law (**LGPD / ANPD**), Internet Civil Framework (**Marco Civil da Internet**), Child & Adolescent Digital Protection (**ECA Digital — Law 15.211/2025**), and **B2C Digital Product Code & UX Audits** (checkout, dark patterns, cookies/SDKs, PII in logs). Designed for Claude Code, Codex, Cursor, Gemini CLI, GitHub Copilot, Claude web, and Gemini Apps following the [Agent Skills specification](https://agentskills.io/specification). Install with `npx skills add gabireze/consumidor-cdc-lgpd-marco-civil-skill` or browse [llms.txt](llms.txt).

<!-- GitAds-Verify: TF15EYG6NWID86UYPY9VR79V4SFUPJGD -->
