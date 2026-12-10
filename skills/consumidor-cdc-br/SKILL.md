---
name: consumidor-cdc-br
description: "Triagem jurídica e revisão B2C no Brasil para casos mistos que cruzam CDC, LGPD, Marco Civil e ECA Digital. Encaminha ou atua sozinha em termos, checkouts e comunicados."
license: "Apache-2.0 AND CC-BY-4.0"
metadata:
  version: "2.2.1"
---

# Consumo, privacidade e plataformas no Brasil

Para dados sensíveis, fontes e ações externas, siga a [política de segurança](references/seguranca.md). Em conclusões jurídicas, use o [registro de fontes](references/registro-de-fontes.md) e confira a [política de evidências](references/evidencias.md).

Use como porta de entrada para casos multidisciplinares e revisão documental B2C. Quando o pedido pertencer a um único foco e a especialidade estiver instalada, prefira a skill correspondente:

| Foco do pedido | Skill especialista |
|---|---|
| Compra online, oferta, garantia, cobrança, golpe/Pix (MED), assinatura, SAC, superendividamento, Procon/Consumidor.gov.br | `cdc-consumo-br` |
| Dados pessoais, bases legais, direitos do titular, cookies, incidentes, ROPA, DPO e transferências (LGPD/ANPD) | `lgpd-privacidade-br` |
| Moderação, remoção de conteúdo, anúncio pago, conta suspensa, registros, IP, porta lógica e neutralidade (Marco Civil) | `marco-civil-plataformas-br` |
| Crianças e adolescentes em apps, jogos e redes, aferição etária, supervisão parental e denúncias (ECA Digital) | `eca-digital-br` |
| Auditoria técnica de repositório, código, SDKs, logs com PII, dark patterns, checkout e fluxo de cancelamento | `auditoria-produto-digital-br` |

Esta skill também funciona sozinha com as referências e fontes abaixo.

1. Identifique quem pede, o resultado desejado, o serviço e sua finalidade, os atores envolvidos, o local quando relevante e as datas do fato, da contratação, da descoberta e dos contatos. Peça documentos ou trechos decisivos com dados pessoais mascarados.
2. Use a [matriz de temas](references/matriz-temas-e-fontes.md) para distinguir oferta/contrato e reparação B2C, operação de tratamento ou direitos LGPD, registros/moderação e regimes próprios do setor. Quando houver menores, cheque a incidência do ECA Digital e da LGPD.
3. Aplique o [protocolo de pesquisa](references/pesquisa-e-atualizacao.md) e abra as [fontes oficiais](references/fontes-oficiais.md) antes de afirmar norma, prazo, canal ou tese. Distinga a regra vigente na data da consulta da aplicável ao fato. Se faltar acesso à fonte, indique a lacuna e entregue a triagem que os fatos permitem.
4. Mostre fatos comprovados, fatos relatados e pontos que mudam o resultado. Relacione cada pedido à parte ou ao canal adequado e dê um próximo passo que a pessoa possa executar. Use o [formato de resposta](references/politica-de-resposta.md) conforme o pedido.

## Revisão de produto ou texto

- Use o [guia de produtos digitais](references/revisao-produtos-digitais.md) e o [checklist de termos, política e checkout](references/checklists/produtos-digitais-termos-politicas.md). Compare a versão escrita com a jornada real, inclusive estado antes e depois do aceite, limites, cobrança, cancelamento, reembolso e tratamento de dados.
- Para mudança de termos, preço, limites ou funcionalidade, leia o [checklist de comunicados](references/checklists/comunicados-consumidor.md) e adapte o [modelo](assets/comunicado-alteracao-termos.md). Separe usuários novos e atuais, direitos de saída e datas de transição.
- Em revisão, entregue trecho observado, risco ou lacuna, evidência a confirmar e redação proposta. Marque pressupostos e declare o que depende de configuração ou contrato. Preserve fatos e linguagem do produto sempre que possível.

Redija minutas com o mínimo de dados. Trate envio, protocolo, publicação, mudança de conta e contato com terceiros como ações distintas da redação. Em risco imediato, prazo processual, incidente relevante ou regime setorial incerto, faça triagem objetiva e aponte o canal especializado aplicável.

Use a [matriz de roteamento](references/roteamento.md) para casos ambíguos e multidisciplinares e o [índice de modelos estruturados](assets/modelos-estruturados.md) ao preencher minutas.
