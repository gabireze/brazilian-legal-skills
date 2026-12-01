# Direito do Consumidor, LGPD e Marco Civil no Brasil

Quatro [Agent Skills](https://agentskills.io/specification) em português para pesquisar questões jurídicas em fontes oficiais, revisar produtos digitais e preparar minutas. Use o pacote para sair de um relato, contrato ou fluxo de produto com próximos passos claros e referências que você possa conferir.

**Versão 2.0.0** · **Referências centrais revisadas em 30/11/2026** · [Perfil `gabireze` no diretório da TelonLabs](https://telonlabs.com/skills-directory/#publisher-gabireze)

## Qual skill usar?

| Skill | Quando usar | Exemplo de pedido |
|---|---|---|
| [`$consumidor-cdc-br`](skills/consumidor-cdc-br/SKILL.md) | O caso combina consumo, privacidade e plataformas, ou pede revisão de um produto digital. | Revise o checkout do meu app e prepare o aviso de mudança de preço. |
| [`$cdc-consumo-br`](skills/cdc-consumo-br/SKILL.md) | Compra, oferta, garantia, cobrança, assinatura, SAC ou superendividamento. | Avalie a cobrança de uma tarifa que eu não contratei e escreva um pedido ao fornecedor. |
| [`$lgpd-privacidade-br`](skills/lgpd-privacidade-br/SKILL.md) | Dados pessoais, cookies, direitos do titular, incidentes, retenção ou transferências internacionais. | Revise meu fluxo de cadastro e mostre finalidade, base legal e retenção por operação. |
| [`$marco-civil-plataformas-br`](skills/marco-civil-plataformas-br/SKILL.md) | Moderação, remoção, suspensão de conta, registros de internet, neutralidade ou ECA Digital. | Um perfil falso usa meu nome em anúncio pago. Como denunciar e preservar as provas? |

Use a skill geral para casos que precisam de mais de um regime. Cada especialidade tem suas próprias instruções e fontes, por isso pode ser instalada sozinha.

## Instalação

### No Codex

1. Baixe ou clone este repositório. Abra a [pasta `skills/`](skills/) e escolha as skills que quer usar.
2. Copie **cada pasta escolhida inteira**, mantendo o nome. Para uso pessoal, coloque em `~/.agents/skills/` ou, no Windows, `%USERPROFILE%\.agents\skills\`. Para compartilhar com uma equipe, use `.agents/skills/` na raiz do projeto de destino.
3. Abra o Codex no projeto em que vai usar a skill e invoque seu nome no pedido, por exemplo:

   ```text
   Use $cdc-consumo-br para avaliar esta cobrança. A contratação foi pelo app,
   o débito já ocorreu e tenho o protocolo. Cite as fontes oficiais consultadas
   e prepare uma mensagem para o fornecedor.
   ```

Ao final, o caminho da skill geral instalada deve terminar em `skills/consumidor-cdc-br/SKILL.md`. As pastas irmãs seguem a mesma convenção. Se a skill não aparecer depois da cópia, reinicie o Codex. [Documentação oficial de instalação](https://learn.chatgpt.com/docs/build-skills)

**Atualização da versão 1.x.** Faça uma cópia de segurança da pasta antiga fora dos diretórios de skills e instale a pasta `skills/consumidor-cdc-br` deste repositório. O comando `$consumidor-cdc-br` continua disponível. Para ter acesso à cobertura detalhada de cada área, instale também as três especialidades.

### Em outros agentes

As pastas podem ser usadas no Claude Code, Gemini CLI, Cursor e GitHub Copilot. Para Claude web e Gemini Apps, gere os ZIPs específicos com `python scripts/package-skills.py`. O [guia de compatibilidade](COMPATIBILITY.md) mostra os destinos, formatos de importação e testes realizados em cada cliente.

## Como as fontes são usadas

As regras e os procedimentos ficam nos guias. Os índices apontam para legislação, tribunais, reguladores e canais oficiais. Antes de citar uma norma, tese, prazo ou canal, a skill pede que o agente confira o texto oficial, a vigência e a aplicação à data do fato. Se a fonte estiver indisponível, a resposta deve indicar o que depende de confirmação. [Protocolo de pesquisa jurídica](skills/consumidor-cdc-br/references/pesquisa-e-atualizacao.md)

| Área | Onde consultar |
|---|---|
| Visão geral | [Índice de fontes oficiais](skills/consumidor-cdc-br/references/fontes-oficiais.md) · [Matriz de enquadramento](skills/consumidor-cdc-br/references/matriz-temas-e-fontes.md) |
| Consumidor | [Fontes de consumo e canais](skills/cdc-consumo-br/references/fontes-consumo.md) · [Mapa do CDC](skills/cdc-consumo-br/references/artigos-chave-cdc.md) |
| Privacidade | [Guia LGPD](skills/lgpd-privacidade-br/references/lgpd-protecao-dados.md) · [Roteiro de revisão com evidências](skills/lgpd-privacidade-br/references/revisao-lgpd.md) |
| Internet e proteção de menores | [Guia do Marco Civil](skills/marco-civil-plataformas-br/references/marco-civil-internet.md) · [Guia do ECA Digital](skills/marco-civil-plataformas-br/references/eca-digital.md) |

O pacote apoia triagem, pesquisa e redação de minutas. Use os canais ou profissionais competentes para avaliar casos urgentes, contenciosos ou sujeitos a regulação específica. Ao compartilhar documentos, oculte os dados pessoais que não forem necessários.

## Modelos prontos para adaptar

- Contestar uma cobrança ou formalizar um pedido. [Notificação ao fornecedor](skills/cdc-consumo-br/assets/notificacao-extrajudicial-fornecedor.md) · [Consumidor.gov.br](skills/cdc-consumo-br/assets/reclamacao-consumidor-gov.md) · [Procon](skills/cdc-consumo-br/assets/reclamacao-procon.md)
- Pedir acesso, correção ou outro direito relacionado a dados pessoais. [Pedido do titular](skills/lgpd-privacidade-br/assets/pedido-direitos-titular.md)
- Avisar clientes sobre alterações de funcionalidade, assinatura ou privacidade. [Comunicado de alteração](skills/consumidor-cdc-br/assets/comunicado-alteracao-termos.md)

## Validação e contribuições

O pacote tem 25 cenários de avaliação. Na revisão da versão 2.0.0, quatro deles foram executados em agentes independentes. O GitHub Actions verifica a estrutura e os links relativos. Os testes de comportamento são executados à parte. [Cenários](evals/casos-teste.md) · [Como executar e registrar os resultados](evals/agent-readiness-validation.md) · [Relatório da revisão](VALIDATION_REPORT.md)

Para rodar a verificação estrutural localmente, use Node.js 22 ou posterior:

```sh
npm ci
npm test
```

Se encontrar uma fonte desatualizada, informe qual regra ou orientação é afetada e inclua a fonte oficial, a data de publicação ou consulta e o ponto que mudou. Ao propor uma correção, atualize o guia de origem e os checklists, modelos ou cenários que dependem dele.

## Licenças

Os arquivos técnicos, configurações e modelos em `assets/` usam a [Apache License 2.0](LICENSE). As instruções, guias, checklists, cenários e demais documentos usam a [CC BY 4.0](LICENSE-docs). Ao redistribuir o material, inclua os avisos e as licenças aplicáveis.

[![Sponsored by GitAds](https://gitads.dev/v1/ad-serve?source=gabireze/consumidor-cdc-lgpd-marco-civil-skill@github)](https://gitads.dev/v1/ad-track?source=gabireze/consumidor-cdc-lgpd-marco-civil-skill@github)

<!-- GitAds-Verify: TF15EYG6NWID86UYPY9VR79V4SFUPJGD -->
