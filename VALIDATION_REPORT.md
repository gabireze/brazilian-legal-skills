# Revisão e validação

Revisão de linha de base em **30/11/2026** (v2.0.0) e ampliação em **01/12/2026** para a versão **2.1.0**. O nome de invocação `$consumidor-cdc-br` foi preservado. O pacote reúne **seis pastas autônomas** sob [skills/](skills/), com referências por tema, modelos editáveis em todas as skills e zero dependência entre pastas irmãs. Os [cenários com critérios de resposta](evals/casos-teste.md) foram ampliados para **30 casos** (incluindo cenário negativo fora de escopo).

## Evolução v2.1.0 (01/12/2026)

- **Novas skills focadas:** criação de [`eca-digital-br`](skills/eca-digital-br/SKILL.md) (Lei 15.211/2025, Decreto 12.880/2026 e LGPD art. 14) e [`auditoria-produto-digital-br`](skills/auditoria-produto-digital-br/SKILL.md) (auditoria de código, dark patterns, checkout, cookies/SDKs e logs com PII).
- **Ampliação jurídica e operacional:** checklist de fraudes digitais, Pix (MED/BCB) e cartões; mapa de Súmulas do STJ (`297`, `385`, `479`, `532`, `548`, `608`) e fronteiras setoriais (ANAC 400/2016, BCB, Anatel, ANS, ANEEL); aprofundamento das Resoluções CD/ANPD `2/2022`, `4/2023` e `18/2024`; inclusão do `Decreto 5.903/2006` e sincronização da `Resolução CD/ANPD 32/2026` nas referências internas.
- **Novos modelos (`assets/`):** comunicado de incidente aos titulares, ROPA simplificado, notificação de remoção de conteúdo/anúncio pago, recurso contra suspensão de conta e preservação de registros, notificação ECA Digital (art. 29) e relatório de auditoria técnica.
- **Qualidade, validação e distribuição:** padronização de quebras de linha em `LF` (`.gitattributes` e `.editorconfig`), correção de acentuação em `lgpd-produtos-digitais.md`, unificação do formato de saída LGPD, validação automática de arquivos órfãos, sincronia de versão e âncoras internas em [validate-skills.mjs](scripts/validate-skills.mjs), ZIPs determinísticos em [package-skills.py](scripts/package-skills.py) e workflow de publicação em releases ([release-skills.yml](.github/workflows/release-skills.yml)).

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

O teste de links internos verifica caminhos relativos e isolamento das pastas. Um teste de rede por terminal recebeu interrupções de conexão do Planalto e de um documento do MJSP. As normas principais foram lidas pelo navegador de pesquisa, inclusive por espelhos oficiais quando necessário. A suíte completa dos 25 cenários e o disparo implícito em cada cliente continuam por validar. O [protocolo de avaliação](evals/agent-readiness-validation.md) descreve como repetir os testes.

## Compatibilidade entre plataformas

A validação complementar registra as versões dos clientes, o que cada um descobriu ou carregou e o formato de upload das versões web. [Guia de compatibilidade](COMPATIBILITY.md)

## Empacotamento e catálogo

A especificação Agent Skills orientou a estrutura das quatro pastas. Como referências de organização, foram consultados catálogos públicos e repositórios brasileiros. [Especificação Agent Skills](https://agentskills.io/specification) · [Catálogo por jurisdição](https://thomasmore.ai/skills/br/general) · [Repositório brasileiro de LGPD](https://github.com/lgpd-app/skills)

O pacote também está no catálogo de skills jurídicas da TelonLabs, no perfil `gabireze`. As fontes das conclusões jurídicas desta revisão estão na tabela acima. [Perfil no diretório da TelonLabs](https://telonlabs.com/skills-directory/#publisher-gabireze)
