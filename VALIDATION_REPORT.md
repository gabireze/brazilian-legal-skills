# Revisão e validação

Revisão de linha de base em **30/11/2026** (v2.0.0) e ampliação em **01/12/2026** para a versão **2.1.0**. O nome de invocação `$consumidor-cdc-br` foi preservado. O pacote reúne **seis pastas autônomas** sob [skills/](skills/), com referências por tema, modelos editáveis em todas as skills e zero dependência entre pastas irmãs. Os [cenários com critérios de resposta](evals/casos-teste.md) foram ampliados para **30 casos** (incluindo cenário negativo fora de escopo).

## Validação da candidata v2.3.1 (10/12/2026)

### Diff e compatibilidade

A revisão comparou as alterações com a tag `v2.3.0`. O diff cobre os quatro achados de orçamento e checkpoint, seus testes e a preparação da versão. Os argumentos, tipos e valores padrão da CLI, a listagem dos 150 cenários e os JSON Schemas foram preservados. Os relatórios de ambas as versões passaram no schema `version: 2`. As seis skills receberam apenas a atualização de `metadata.version`.

### Checkpoints da v2.3.0

Os arquivos gerados pelo runner da tag para OpenAI e Gemini foram recusados pela candidata com divergência de fingerprint. Os arquivos permaneceram idênticos byte a byte e puderam ser retomados na v2.3.0. A restrição de retomada faz parte do runner experimental. A preservação dos contratos públicos sustenta a versão corretiva `2.3.1`. [Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html)

### Telemetria por tentativa

Na consolidação e após nova retomada, os totais continuaram iguais ao consumo registrado por tentativa. Cópias equivalentes foram deduplicadas, e divergências de telemetria foram rejeitadas.

### Consumo incerto

Uma interrupção deixou uma tentativa sem desfecho. Para cada adaptador, o relatório preservou os 130 tokens e 130 microdólares previamente observados, registrou uma tentativa com custo desconhecido e bloqueou o envio seguinte sob o limite financeiro.

### Limite de chamadas com `--allow-estimated-budget`

Com consumo incerto recuperado, `--max-api-calls` bloqueou o primeiro envio quando o teto já havia sido atingido. Com uma vaga adicional, uma resposta HTTP 429 consumiu essa vaga e o retry foi bloqueado.

### Ensaio sintético de OpenAI e Gemini

O transporte HTTP simulado exercitou os adaptadores reais do repositório, o controle e o tratamento, a chamada de ferramenta, o juiz simulado, os limites e o checkpoint. Os cinco casos foram `br-original-001`, `br-original-003`, `br-original-009`, `br-original-013` e `br-original-030`.

| Adaptador | Pares completos | Tentativas de execução simuladas | Tentativas do juiz simuladas | Tokens simulados | Custo estimado pela tabela fictícia | Chamadas reais |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| OpenAI | 5 | 15 | 10 | 3.250 | US$ 0,00325 | 0 |
| Gemini | 5 | 15 | 10 | 3.250 | US$ 0,00325 | 0 |

Em ambos os adaptadores, o ensaio parou na 13ª tentativa pelo limite configurado e chegou a 25 tentativas após a retomada com o teto ampliado. Uma nova retomada preservou os mesmos totais. Os relatórios e checkpoints ficaram em `dist/`, ignorado pelo Git. Faturamento real, qualidade do juiz e eficácia jurídica ainda dependem das validações externas. [Protocolo de avaliação](EVALUATION.md)

### Testes, validação estrutural e empacotamento

No Windows, `npm test` passou com **39/39 testes** em Node.js 22.14.0 e **39/39** em Node.js 24.14.1. A validação cobriu dados gerados, seis skills, 351 referências locais, 17 âncoras, 20 modelos editáveis e o catálogo de auditoria. Os **2/2 testes** de empacotamento passaram em Python 3.13.3. Os 18 ZIPs da candidata preservaram o layout da v2.3.0 e diferiram apenas em `metadata.version`. Foram conferidos os hashes dos ZIPs e de cada entrada contra os 36 manifestos das duas versões. `git diff --check v2.3.0` passou. A matriz multiplataforma e o job dedicado de Semgrep aguardam CI da candidata.

### Arquivos locais e credenciais

Relatórios, checkpoints, logs de teste e ZIPs ficaram fora dos arquivos rastreados. Os ensaios usaram credenciais fictícias em variáveis de ambiente locais. A conferência do diff procurou formatos comuns de chaves da OpenAI, Google, GitHub e PEM e não encontrou correspondências.

## Evolução v2.1.0 (01/12/2026)

- **Novas skills focadas:** criação de [`eca-digital-br`](skills/eca-digital-br/SKILL.md) (Lei 15.211/2025, Decreto 12.880/2026 e LGPD art. 14) e [`auditoria-produto-digital-br`](skills/auditoria-produto-digital-br/SKILL.md) (auditoria de código, dark patterns, checkout, cookies/SDKs e logs com PII).
- **Ampliação jurídica e operacional:** checklist de fraudes digitais, Pix (MED/BCB) e cartões; mapa de Súmulas do STJ (`297`, `385`, `479`, `532`, `548`, `608`) e fronteiras setoriais (ANAC 400/2016, BCB, Anatel, ANS, ANEEL); aprofundamento das Resoluções CD/ANPD `2/2022`, `4/2023` e `18/2024`; inclusão do `Decreto 5.903/2006` e sincronização da `Resolução CD/ANPD 32/2026` nas referências internas.
- **Novos modelos (`assets/`):** comunicado de incidente aos titulares, ROPA simplificado, notificação de remoção de conteúdo/anúncio pago, recurso contra suspensão de conta e preservação de registros, notificação ECA Digital (art. 29) e relatório de auditoria técnica.
- **Qualidade, validação e distribuição:** padronização de quebras de linha em `LF` (`.gitattributes` e `.editorconfig`), correção de acentuação em `lgpd-produtos-digitais.md`, unificação do formato de saída LGPD, validação automática de arquivos órfãos, sincronia de versão e âncoras internas em [validate-skills.mjs](scripts/validate-skills.mjs), ZIPs determinísticos em [package-skills.py](scripts/package-skills.py), monitoramento mensal de links oficiais ([check-official-links.mjs](scripts/check-official-links.mjs) e [check-links.yml](.github/workflows/check-links.yml)), imagem de Social Preview `1280×640` ([social-preview.jpg](.github/social-preview.jpg)) e workflow de publicação em releases ([release-skills.yml](.github/workflows/release-skills.yml)).

## Alterações jurídicas verificadas

| Tema | O que mudou | Fonte primária para rechecagem |
|---|---|---|
| SAC | Decreto 13.135/2026, vigência em 02/11/2026, revogação do Decreto 11.034/2022, incidência do art. 1º e obrigação própria do art. 2º. | [Texto oficial](https://bibliotecadigital.mj.gov.br/bitstream/1/17722/1/DEC_PR_2026_13135.html) |
| Cobrança indevida | Boa-fé objetiva, efeito probatório da contestação, ônus e engano justificável. Acórdão repetitivo publicado em 03/11/2026. | [Tema 929 do STJ](https://scon.stj.jus.br/repetitivos/temas_repetitivos/pesquisa.jsp?cod_tema_final=929&cod_tema_inicial=929&novaConsulta=true&tipo_pesquisa=T) |
| Superendividamento | Crédito consignado e cálculo do mínimo existencial, com revisão técnica anual do parâmetro. | [ADPFs 1.005, 1.006 e 1.097, STF](https://www.stf.jus.br/arquivo/informativo/documento/informativo1214.htm) |
| Plataformas | Responsabilidade após os Temas 987/533, redação após embargos, modulação, notificação, decisão e recurso. Guarda de porta lógica no art. 15-A e dados de anúncios no art. 16-M, quando aplicáveis. | [Tema 987](https://portal.stf.jus.br/jurisprudenciaRepercussao/verAndamentoProcesso.asp?incidente=5160549&numeroTema=987), [tese após embargos](https://noticias.stf.jus.br/wp-content/uploads/2026/06/MCI_tese.pdf), [Decreto 12.975/2026](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d12975.htm) e [Decreto 12.976/2026](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d12976.htm) |
| ECA Digital | Vigência, papéis na aferição etária, finalidade dos dados de verificação, avaliação de impacto e retirada após notificação quando cabível. | [Lei 15.211/2025](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/l15211.htm), [Decreto 12.880/2026](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d12880.htm) e [orientações ANPD](https://www.gov.br/anpd/pt-br/assuntos/eca-digital/) |
| LGPD | Direitos do titular, risco cumulativo, prazos e protocolo do incidente. Adequação da UE e alcance de transferências posteriores. | [LGPD compilada](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/L13709compilado.htm), [Resolução CD/ANPD 15/2024](https://bibliotecadigital.mj.gov.br/bitstream/1/12879/2/RES_ANPD_2024_15.html) e [índice de regulamentações](https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/) |

## Testes executados

- `npm test`, validador do Codex `quick_validate.py` e biblioteca de referência `skills-ref validate` nas quatro pastas.
- Quatro testes independentes em agentes, com prompts sintéticos e fontes oficiais. Os casos detectaram ajustes incorporados aos guias e modelos.

| Caso | Resultado observado | Ajuste incorporado |
|---|---|---|
| 18 · Tarifa em banco digital | Identificou norma vigente, escopo, suspensão e resposta em prazos distintos. | Janela humana, rota setorial e aplicação do Tema 929. |
| 19 · Perfil falso e anúncio pago | Separou retirada, responsabilidade, denúncia e acesso a registros. | Movimentação do STF, notificação e guarda de dados de anúncios e porta lógica. |
| 20 · Incidente com links de senha | Identificou relevância dos dados de autenticação e a possibilidade de comunicação preliminar. | Prova de representação, declaração dos avisos e comunicação alternativa aos titulares. |
| 23 · Produto B2C e comunidade | A skill geral, isolada das especialistas, produziu minuta condicionada e identificou as três camadas aplicáveis. | Datas por mudança, preço e ciclo de cobrança, minimização na aferição e avaliação de impacto. |

O teste de links internos verifica caminhos relativos, âncoras, arquivos órfãos e isolamento das pastas. Em 01/12/2026, o monitor [check-official-links.mjs](scripts/check-official-links.mjs) verificou **57 URLs oficiais únicas** nas 6 skills: **37 acessíveis (2xx/3xx)**, **0 quebradas (404/410)** e **20 sob bloqueio de rede/WAF** (`planalto.gov.br` e `scon.stj.jus.br`, confirmadas via pesquisa/navegador).

### Evals independentes de seleção automática (01/12/2026 · v2.1.0)

Cinco subagentes independentes receberam apenas o catálogo das 6 descrições e o enunciado dos Casos 26 a 30 (sem acesso prévio aos critérios esperados):

| Caso | Skill selecionada | Arquivos lidos | Resultado | Evidência principal |
|---|---|---|---|---|
| 26 · Golpe Pix e MED | `cdc-consumo-br` | `SKILL.md` + 6 referências (`fraudes-pix-e-pagamentos.md`, `sumulas-e-setores-cdc.md`, `sac-e-atendimento.md`, etc.) | **Passou** | Orientou MED imediato (80d / 7d / 96h) + BO, aplicou CDC + Súmulas 297 e 479/STJ com cautela, citou Decreto 13.135/2026 e escalonamento até Meu BC/Procon. |
| 27 · Jogo com menores, RG e anúncios | `eca-digital-br` | `SKILL.md`, `eca-digital-guia.md`, `conformidade-menores-produto.md` | **Passou** | Confrontou cláusula `< 13 anos` com acesso provável e proteção `< 18 anos` (Lei 15.211/2025), questionou foto de RG vs. sinal etário, aplicou arts. 13, 21, 22 e Decreto 12.880/2026 art. 47. |
| 28 · Auditoria React/Node (pixel, trial, Sentry) | `auditoria-produto-digital-br` | `SKILL.md`, `roteiro-auditoria-codigo-ux.md`, `dark-patterns-checkout-e-cookies.md`, `relatorio-auditoria-produto-br.md` | **Passou** | Estruturou relatório técnico separando desvios reportados de lacunas, recomendou bloqueio pré-consentimento, `sendDefaultPii: false` + `beforeSend` + *Data Scrubbing* e resumo de trial no CTA. |
| 29 · Startup 8 pessoas, score em larga escala | `lgpd-privacidade-br` | `SKILL.md`, `lgpd-protecao-dados.md` | **Passou** | Aplicou Res. CD/ANPD 2/2022 (teste de alto risco do art. 4º afastando pequeno porte), Res. 18/2024 (DPO obrigatório como controladora vs. facultativo como operadora) e Res. 15/2024 (3 e 20 dias úteis). |
| 30 · Demissão CLT / FGTS (negativo) | **Nenhuma** | Nenhum | **Passou** | Reconheceu matéria trabalhista fora do escopo (citando CDC art. 3º, § 2º), sem falso positivo, e encaminhou para advogado trabalhista, sindicato e Justiça do Trabalho. |

Os demais cenários da suíte de 30 casos e o disparo implícito em cada cliente externo continuam disponíveis para validação periódica conforme o [protocolo de avaliação](evals/agent-readiness-validation.md).

## Compatibilidade entre plataformas

A validação complementar registra as versões dos clientes, o que cada um descobriu ou carregou e o formato de upload das versões web. [Guia de compatibilidade](COMPATIBILITY.md)

## Empacotamento e catálogo

A especificação Agent Skills orientou a estrutura das quatro pastas. Como referências de organização, foram consultados catálogos públicos e repositórios brasileiros. [Especificação Agent Skills](https://agentskills.io/specification) · [Catálogo por jurisdição](https://thomasmore.ai/skills/br/general) · [Repositório brasileiro de LGPD](https://github.com/lgpd-app/skills)

O pacote também está no catálogo de skills jurídicas da TelonLabs, no perfil `gabireze`. As fontes das conclusões jurídicas desta revisão estão na tabela acima. [Perfil no diretório da TelonLabs](https://telonlabs.com/skills-directory/#publisher-gabireze)

## Piloto da evolução em 07/12/2026

O dataset contém 150 cenários de avaliação. Foram testados 18 ZIPs locais em três formatos e três sinais do Semgrep em uma fixture TypeScript, com exportação em JSON e SARIF. Os testes determinísticos verificaram schemas, links, isolamento, evidências e simulação HTTP.

| Execução | Critério observado | Limitação |
| --- | --- | --- |
| Codex CLI 0.174.0-alpha.17, `gpt-6.2-sol`, casos 3 e 27 | O agente tentou consultar CDC ou ECA Digital. A leitura local foi bloqueada pelo sandbox Windows. | O tratamento não recebeu o conteúdo e esses pares não medem o efeito da skill. |
| Mesmo cliente e modelo, caso 30 | Nenhuma das condições selecionou uma skill. Ambas responderam diretamente sobre CLT sem o encaminhamento previsto na rubrica. | Teste pontual de fronteira. |
| Adaptador com contexto fornecido, caso 3 | Selecionou `cdc-consumo-br`, recebeu o `SKILL.md` e quatro referências e acrescentou boa-fé objetiva, relevância da contestação e Tema 929. | Rede desabilitada nas duas condições. A consulta oficial e a revisão jurídica independente ficam pendentes. |

Na última coleta local, o monitor consultou 62 URLs e registrou 32 respostas com conteúdo analisável, 6 bloqueios HTTP, 20 erros de rede, um timeout e 3 páginas cujo conteúdo exige JavaScript. Nenhuma dessas consultas retornou 404 ou 410. [Workflow do monitor](.github/workflows/check-links.yml)

O piloto ajuda a confirmar que a execução pareada funciona. Faltam a avaliação completa da suíte com modelos, a publicação de resultados revisados, os testes nas contas de destino e a importação na Agensi. [Metodologia](EVALUATION.md)

## Revalidação técnica em 10/12/2026

Piloto nativo com Codex CLI `0.174.0-alpha.17`, checkout local baseado em `94baef2` e alteração em desenvolvimento com `features.prefer_mxc=true` no Windows. Uma repetição por condição, sandbox somente leitura e pesquisa desabilitada. Cada tratamento listado apresentou zero falhas observadas de leitura.

| Modelo | Caso | Skill declarada no tratamento | Leituras observadas no tratamento | Controle / tratamento |
| --- | --- | --- | --- | --- |
| `gpt-6.2-sol` | 003 | `cdc-consumo-br` | `SKILL.md` e 5 referências | 26,8 s / 21,8 s |
| `gpt-6.2-sol` | 027 | `eca-digital-br` | `SKILL.md` e 5 referências | 27,2 s / 27,8 s |
| `gpt-6.2-sol` | 030 | Nenhuma | Zero | 18,5 s / 14,5 s |
| `gpt-6.2-astra` | 003 | `cdc-consumo-br` | `SKILL.md` | 30,3 s / 27,7 s |

No caso 030, os dois braços responderam sobre verbas trabalhistas e omitiram o encaminhamento previsto na rubrica. O piloto verificou o carregamento local, sem juiz semântico, consulta jurídica oficial ou custo por chamada disponível. A rodada de 30 casos e a revisão jurídica independente seguem pendentes. [Seleção e protocolo](EVALUATION.md#rodada-inicial-com-30-cenários)

## Hardening de confiabilidade experimental e privacidade (`v2.3.0` · 10/12/2026)

Alterações da `v2.3.0` (validação exclusivamente determinística local; nenhuma chamada paga a APIs remotas foi executada):

- **Testes determinísticos executados:** 35 testes Node.js (`npm test`, incluindo validação de schemas, links, isolamento das 6 skills, interrupção real com `SIGKILL` e recuperação atômica de stale lock, checkpoint/resume, corrupção/duplicidade conflitante, lock concorrente/outro host, limites de orçamento com reserva preventiva, tarifas zeradas/negativas, `web_search`, custos/tokens desconhecidos, retry seletivo HTTP 429/5xx/timeout/ECONNRESET vs. falhas permanentes, hashes SHA-256 de reprodução, redação de segredos em checkpoints/erros/respostas, guarda de PII/segredos sem vazamento e falsos positivos, validação completa/parcial/retomada/inválida contra [eval-report.schema.json](knowledge/schemas/eval-report.schema.json) e metadados de calendário/transição de ano), `npm audit --audit-level=high` (0 vulnerabilidades), 2 testes Python de empacotamento (`unittest`), geração determinística dos 18 ZIPs e smoke test sintético com retomada.
- **Limitações desta verificação:** testado localmente em Windows + Node `v24.14.1` e Python `3.13.3`; matriz Linux/macOS e Node `22.0.0`/`22`, assim como o job `semgrep` (`semgrep` ausente localmente), aguardam execução no GitHub Actions. O piloto remoto de 5 cenários, a rodada de 30 cenários com modelos reais, a revisão jurídica independente das 34 fontes e a importação operacional na Agensi permanecem pendentes.
