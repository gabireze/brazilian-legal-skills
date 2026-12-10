# Contrato de pesquisa jurídica

| Capacidade | Entrada | Saída mínima |
| --- | --- | --- |
| Pesquisa | Termos genéricos, jurisdição, janela temporal, limite e autoridades | Título, URL oficial candidata, autoridade e data quando disponível |
| Leitura de fonte | URL HTTPS permitida, limite de bytes e prazo | URL inicial e final, estado, data de acesso, texto ou referência de página do PDF |
| Validação | ID, dispositivo, alegação, data dos fatos e recibo de leitura | Estado, trecho mínimo, limitações e revisão independente quando houver |

Dê preferência às ferramentas nativas do cliente. A escolha de provedor deve preservar a capacidade, a proveniência e o orçamento. Nenhuma capacidade concede permissão de escrita. Bloqueie credenciais, IPs não públicos e redirecionamentos fora da autoridade, inclusive depois de resolver DNS. Relate indisponibilidade e recorra a fonte oficial alternativa ou ao guia local. Uma busca com resultados e uma leitura efetiva são eventos diferentes.

Registre o ID do recibo, URL final, horário, estado, localizador e hash quando possível. Mantenha conteúdo bruto e identificadores de usuários fora de relatórios públicos. O formato de evidência é [legal-evidence.schema.json](../../knowledge/schemas/legal-evidence.schema.json).

A implementação opcional [research-session.mjs](research-session.mjs) recebe uma lista de provedores confiáveis, com ferramentas aprovadas por capacidade e teto de custo em micros de dólar. A sessão gera buscas somente a partir de fontes registradas, registra tentativas e faz fallback na ordem fornecida. O adaptador do provedor deve impor o preço máximo informado, timeout e política de rede antes de executar a chamada.

`run("verifyCitation", sourceId, { provision, claim, applicableOn, supportingExcerpt })` envia ao adaptador o dispositivo, a alegação sem dados identificáveis, a data dos fatos (`AAAA-MM-DD`) e, opcionalmente, um trecho de apoio. Para responder `ok`, o adaptador fornece `evidence` no schema e `receipt` da leitura correspondente. A sessão confere a URL cadastrada, a presença do trecho no recibo e a revisão independente da alegação, dispositivo e data. Forneça essa revisão separadamente em `reviews` ao criar a sessão, incluindo `applicableOn`. Em caso de evidência insuficiente, a sessão tenta o próximo provedor e pode retornar `partially_verified`.

O allowlist HTTPS identifica candidatos. A política de transporte do adaptador verifica DNS público e redirecionamentos da autoridade. A sessão confere a identidade documental contra o registro, e a evidência exige análise do dispositivo, da vigência e da pertinência. Uma notícia em domínio oficial pode ser um resultado de pesquisa e só satisfaz a identidade documental quando for o documento registrado para aquele ID.

`reservedMicroUsd` soma os tetos reservados, `estimatedMicroUsd` soma as estimativas informadas pelas ferramentas e `actualMicroUsd` soma os valores declarados pelos provedores. Os contadores `callsWithEstimate` e `callsWithActual` indicam a cobertura desses totais. Valores ausentes ficam `null` nas observações e as reservas continuam contando para o limite. Uma cobrança acima do teto declarado é registrada e interrompe novas chamadas da sessão. O relatório omite alegações, trechos e recibos brutos.
