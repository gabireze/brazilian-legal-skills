# Agent Skills de Direito do Consumidor, LGPD e Marco Civil no Brasil

[![Sponsored by GitAds](https://gitads.dev/v1/ad-serve?source=gabireze/consumidor-cdc-lgpd-marco-civil-skill@github)](https://gitads.dev/v1/ad-track?source=gabireze/consumidor-cdc-lgpd-marco-civil-skill@github)

[![Versão 2.0.0](https://img.shields.io/badge/vers%C3%A3o-2.0.0-2563eb)](package.json)
[![Idioma Português do Brasil](https://img.shields.io/badge/idioma-pt--BR-047857)](#qual-skill-usar)
[![Agent Skills](https://img.shields.io/badge/formato-Agent%20Skills-7c3aed)](https://agentskills.io/specification)
[![Validação das skills](https://github.com/gabireze/consumidor-cdc-lgpd-marco-civil-skill/actions/workflows/validate.yml/badge.svg?branch=main)](https://github.com/gabireze/consumidor-cdc-lgpd-marco-civil-skill/actions/workflows/validate.yml)
[![Apache 2.0](https://img.shields.io/badge/licen%C3%A7a%20t%C3%A9cnica-Apache%202.0-1d4ed8)](LICENSE)
[![CC BY 4.0](https://img.shields.io/badge/licen%C3%A7a%20do%20conte%C3%BAdo-CC%20BY%204.0-1d4ed8)](LICENSE-docs)

**Quatro skills jurídicas em português do Brasil para agentes de IA.** Pesquise o Código de Defesa do Consumidor (CDC), a Lei Geral de Proteção de Dados (LGPD), o Marco Civil da Internet e o ECA Digital. Use os guias e modelos para triar um caso, conferir fontes oficiais, revisar um produto digital ou preparar uma minuta.

[Escolher uma skill](#qual-skill-usar) · [Instalar por plataforma](#instalação-por-plataforma) · [Consultar fontes oficiais](#fontes-oficiais) · [Abrir o índice em texto](llms.txt) · [Perfil gabireze na TelonLabs](https://telonlabs.com/skills-directory/#publisher-gabireze)

| Informação | Detalhe |
|---|---|
| Jurisdição e idioma | Brasil · português brasileiro (`pt-BR`) |
| Versão do pacote | `2.0.0` |
| Revisão das referências jurídicas centrais | 30/11/2026 |
| Atualização deste README | 30/11/2026 às 23:54 (horário de Brasília, UTC−03:00) |
| Formato e dependências | Pastas independentes com `SKILL.md`, YAML e Markdown. Node.js e Python são usados para desenvolvimento e empacotamento. |
| Avaliação | 25 cenários jurídicos documentados e testes de compatibilidade relatados por cliente. [Relatório de validação](VALIDATION_REPORT.md) · [Compatibilidade](COMPATIBILITY.md) |

## Qual skill usar?

| Skill | Quando indicar | Exemplo de pedido |
|---|---|---|
| [`consumidor-cdc-br`](skills/consumidor-cdc-br/SKILL.md) · **Geral** | Revisão de apps, SaaS, marketplaces, termos, checkouts ou casos que cruzam consumo, privacidade e plataformas. | “Revise o checkout do meu app e prepare o aviso de mudança de preço.” |
| [`cdc-consumo-br`](skills/cdc-consumo-br/SKILL.md) · **Direito do consumidor** | Compra online, oferta, garantia, vício, cobrança indevida, cancelamento, SAC, superendividamento, Procon e Consumidor.gov.br. | “Avalie uma tarifa que eu não contratei e escreva o pedido ao fornecedor.” |
| [`lgpd-privacidade-br`](skills/lgpd-privacidade-br/SKILL.md) · **Privacidade e proteção de dados** | Bases legais, direitos do titular, políticas de privacidade, cookies e SDKs, retenção, incidentes, ANPD e transferência internacional. | “Mapeie os dados do cadastro e a base legal, a finalidade e a retenção por operação.” |
| [`marco-civil-plataformas-br`](skills/marco-civil-plataformas-br/SKILL.md) · **Internet e plataformas** | Moderação, remoção de conteúdo, suspensão de conta, registros de acesso, IP, porta lógica, neutralidade e ECA Digital. | “Um perfil falso usa meu nome em anúncio pago. Como denunciar e preservar as provas?” |

A skill geral é a opção para pedidos multidisciplinares. Para uma dúvida focada, indique a especialidade e o link direto do `SKILL.md`. Use o [índice em texto](llms.txt) para consultar o mapa do pacote sem depender da apresentação visual do README.

## Instalação por plataforma

1. Baixe ou clone o repositório e abra [`skills/`](skills/).
2. Escolha uma ou mais skills e copie **cada pasta inteira**, com seu nome original, para o destino do cliente.
3. Abra uma sessão no projeto de destino e confirme se as skills aparecem na lista do agente. Use o nome indicado na tabela e inclua os fatos, as datas e o resultado que você precisa.

| Cliente | Destino ou importação | Como usar |
|---|---|---|
| **Codex** | `.agents/skills/` no projeto ou `~/.agents/skills/` para uso pessoal | Peça explicitamente, por exemplo, `Use $cdc-consumo-br para avaliar esta cobrança`. [Documentação](https://learn.chatgpt.com/docs/build-skills) |
| **Claude Code** | `.claude/skills/` no projeto ou `~/.claude/skills/` para uso pessoal | Use `/cdc-consumo-br` ou a especialidade correspondente. [Documentação](https://code.claude.com/docs/en/skills) |
| **Claude web** | Importe o ZIP individual gerado em `dist/skills/claude-web/` | Use **Customize → Skills**. [Documentação](https://support.claude.com/en/articles/12512198-how-to-create-custom-skills) |
| **Gemini CLI** | `.agents/skills/` ou `.gemini/skills/` em um projeto confiável | Confirme com `gemini skills list` e mencione a skill pelo nome no pedido. [Documentação](https://geminicli.com/docs/cli/skills/) |
| **Gemini Apps** | Importe o ZIP individual gerado em `dist/skills/gemini-apps/` | Use **Skills → Create → Upload** quando a opção estiver disponível na conta. [Documentação](https://support.google.com/gemini/answer/18977944) |
| **Cursor** | `.cursor/skills/` ou `.agents/skills/` no projeto | Procure a skill no menu `/` do agente. [Documentação](https://cursor.com/docs/skills) |
| **GitHub Copilot** | `.github/skills/` ou `.agents/skills/` no projeto | No CLI, confirme com `copilot skill list`. [Documentação](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-skills) |
| **ChatGPT e agentes com arquivos de contexto** | Forneça o corpo do `SKILL.md` como instrução e anexe os guias e modelos pertinentes | Indique a skill e as referências por nome. Em um GPT configurável, use os campos **Instructions** e **Knowledge** se a criação estiver disponível no seu workspace. [Documentação](https://help.openai.com/en/articles/8554397-creating-and-editing-gpts) |

**Vindo da versão 1.x?** Substitua a cópia antiga pela pasta [`skills/consumidor-cdc-br/`](skills/consumidor-cdc-br/). O nome da skill geral permanece o mesmo. Instale as três especialidades para ter os guias detalhados de cada área.

### Gerar ZIPs para Claude web e Gemini Apps

Com Python 3.10 ou posterior, execute na raiz do repositório:

```sh
python scripts/package-skills.py
```

São gerados quatro ZIPs para cada plataforma em `dist/skills/`, com instruções, referências, modelos e licenças aplicáveis. O Claude web recebe um ZIP com a pasta da skill. O Gemini Apps recebe um ZIP com o `SKILL.md` diretamente na raiz. [Guia de compatibilidade e empacotamento](COMPATIBILITY.md)

## Fontes oficiais

| Tema | Comece por |
|---|---|
| Pesquisa e enquadramento | [Índice oficial por domínio](skills/consumidor-cdc-br/references/fontes-oficiais.md) · [Matriz de temas](skills/consumidor-cdc-br/references/matriz-temas-e-fontes.md) · [Protocolo de pesquisa jurídica](skills/consumidor-cdc-br/references/pesquisa-e-atualizacao.md) |
| Consumidor, SAC e canais | [Fontes de consumo, jurisprudência e canais](skills/cdc-consumo-br/references/fontes-consumo.md) · [Artigos-chave do CDC](skills/cdc-consumo-br/references/artigos-chave-cdc.md) |
| LGPD, ANPD e revisão de produto | [Guia operacional da LGPD](skills/lgpd-privacidade-br/references/lgpd-protecao-dados.md) · [Roteiro de revisão com evidências](skills/lgpd-privacidade-br/references/revisao-lgpd.md) |
| Marco Civil e ECA Digital | [Guia do Marco Civil](skills/marco-civil-plataformas-br/references/marco-civil-internet.md) · [Guia do ECA Digital](skills/marco-civil-plataformas-br/references/eca-digital.md) |

A pesquisa parte da legislação do Planalto, de atos e guias de órgãos como ANPD e Senacon, de precedentes no STF e STJ e dos canais oficiais aplicáveis. Antes de afirmar uma norma, tese, prazo ou procedimento, confira a fonte e a regra vigente **na data do fato**. Se a fonte estiver indisponível, explicite o ponto que exige confirmação. Para casos urgentes, contenciosos ou regulados, procure o canal ou profissional competente.

## Modelos para adaptar

| Quero preparar | Modelo |
|---|---|
| Um pedido formal sobre compra, contrato ou cobrança | [Notificação ao fornecedor](skills/cdc-consumo-br/assets/notificacao-extrajudicial-fornecedor.md) |
| Uma reclamação administrativa | [Consumidor.gov.br](skills/cdc-consumo-br/assets/reclamacao-consumidor-gov.md) · [Procon](skills/cdc-consumo-br/assets/reclamacao-procon.md) |
| Um pedido de acesso, correção ou outro direito sob a LGPD | [Pedido do titular](skills/lgpd-privacidade-br/assets/pedido-direitos-titular.md) |
| Um aviso de alteração de assinatura, funcionalidade ou privacidade | [Comunicado ao consumidor](skills/consumidor-cdc-br/assets/comunicado-alteracao-termos.md) |

## Validação técnica

```sh
npm ci
npm test
python scripts/package-skills.py
```

Use Node.js 22 ou posterior para o validador e Python 3.10 ou posterior para gerar os ZIPs. O CI verifica metadados, referências relativas e os dois formatos de pacote. Cada skill funciona com os próprios arquivos, sem dependência das pastas irmãs.

A descoberta das quatro skills foi comprovada no Codex, Claude Code, Gemini CLI, Copilot CLI e no SDK do ecossistema Cursor. O Claude Code também leu uma referência de cada skill em teste local simulado. As verificações do editor Cursor e dos uploads web dependem de autenticação. [Matriz com versões e resultados](COMPATIBILITY.md) · [Cenários de avaliação](evals/casos-teste.md) · [Protocolo dos testes](evals/agent-readiness-validation.md)

## Manutenção e licenças

Ao reportar uma regra desatualizada, inclua o tema, a fonte oficial, a data de publicação ou consulta e o ponto que mudou. Atualize a referência principal e os modelos ou cenários afetados. [Relatório de revisão](VALIDATION_REPORT.md)

Os arquivos técnicos, configurações e modelos em `assets/` usam a [Apache License 2.0](LICENSE). As instruções, guias, checklists, cenários e demais documentos usam a [CC BY 4.0](LICENSE-docs). Inclua os avisos e as licenças aplicáveis ao redistribuir o material.

<!-- GitAds-Verify: TF15EYG6NWID86UYPY9VR79V4SFUPJGD -->
