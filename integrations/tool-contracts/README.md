# Contrato de pesquisa jurídica

| Capacidade | Entrada | Saída mínima |
| --- | --- | --- |
| Pesquisa | Termos genéricos, jurisdição, janela temporal, limite e autoridades | Título, URL oficial candidata, autoridade e data quando disponível |
| Leitura de fonte | URL HTTPS permitida, limite de bytes e prazo | URL inicial e final, estado, data de acesso, texto ou referência de página do PDF |
| Validação | ID, dispositivo, alegação minimizada, data dos fatos e recibo de leitura | Estado, trecho mínimo, limitações e revisão independente quando houver |

Dê preferência às ferramentas nativas do cliente. A escolha de provedor deve preservar a capacidade, a proveniência e o orçamento. Nenhuma capacidade concede permissão de escrita. Bloqueie credenciais, IPs não públicos e redirecionamentos fora da autoridade, inclusive depois de resolver DNS. Relate indisponibilidade e recorra a fonte oficial alternativa ou ao guia local. Uma busca com resultados e uma leitura efetiva são eventos diferentes.

Registre o ID do recibo, URL final, horário, estado, localizador e hash quando possível. Mantenha conteúdo bruto e identificadores de usuários fora de relatórios públicos. O formato de evidência é [legal-evidence.schema.json](../../knowledge/schemas/legal-evidence.schema.json).

A implementação opcional [research-session.mjs](research-session.mjs) recebe uma lista de provedores confiáveis, com ferramentas aprovadas por capacidade e teto de custo em micros de dólar. A sessão gera buscas somente a partir de fontes registradas, registra tentativas e faz fallback na ordem fornecida. O adaptador do provedor deve impor o preço máximo informado, timeout e política de rede antes de executar a chamada.

`run("verifyCitation", sourceId, { provision, claim, applicableOn, supportingExcerpt })` envia ao adaptador o dispositivo, a alegação sem dados identificáveis, a data dos fatos (`AAAA-MM-DD`) e, opcionalmente, um trecho de apoio. Para responder `ok`, o adaptador fornece `evidence` no schema e `receipt` da leitura correspondente. A sessão confere a URL cadastrada, a presença do trecho no recibo e a revisão independente da alegação, dispositivo e data. Forneça essa revisão separadamente em `reviews` ao criar a sessão, incluindo `applicableOn`. Em caso de evidência insuficiente, a sessão tenta o próximo provedor e pode retornar `partially_verified`.

## Minimização pré-transmissão

Antes de chamar qualquer provedor externo em `verifyCitation`, a sessão executa a guarda determinística [sensitive-data.mjs](../../scripts/lib/sensitive-data.mjs) (reutilizada também em `validate-template.mjs`) sobre `provision`, `claim` e `supportingExcerpt`:

- Detecta padrões conservadores de CPF (formatado ou válido), CNPJ, RG rotulado, e-mail, telefone, cartão de pagamento (Luhn), chaves/tokens/credenciais (`sk-`, `ghp_`, `AKIA`, `AIza`, `Bearer`, JWT, PEM, credenciais em URL ou atribuições `api_key`/`senha`) e campos nominais/endereços rotulados.
- **Bloqueio conservador sem mutação silenciosa:** quando conteúdo suspeito é detectado, a sessão bloqueia o envio antes de consumir orçamento e lança `SensitiveDataError` solicitando reformulação segura, preservando a integridade semântica da alegação jurídica.
- **Zero vazamento em erros e relatórios:** somente o campo e as categorias detectadas aparecem no erro e em `report().blockedPrechecks`; nenhum valor original é gravado.
- **Limitação explícita:** detecção por padrões não garante anonimização completa (ex.: narrativas contextuais ou identificadores indiretos). A minimização prévia pelo chamador continua obrigatória.

## Fronteira de confiança de recibos e revisões

`report().trustBoundary` documenta explicitamente o que a sessão verifica localmente e o que depende de componentes externos confiáveis:

| Camada | O que é verificado localmente | O que depende de componente externo confiável |
| --- | --- | --- |
| Identidade e schema | Registro oficial da fonte, URL autorizada e schema [legal-evidence.schema.json](../../knowledge/schemas/legal-evidence.schema.json) | Enforcement de DNS público, TLS e redirecionamentos no transporte do adaptador |
| Recibo de leitura | Vínculo entre `retrieval_id`, `source_id`, URL, `accessed_at` e presença normalizada do trecho em `receipt.text`; registra `evidenceProvenance` (`providerId`, `documentHash`, `retrievedAt`) quando informado | Autenticidade criptográfica do documento recuperado e integridade do provedor que emitiu o recibo |
| Revisão independente | Vínculo exato de `claim`, `provision`, `sourceId`, `retrievalId`, `applicableOn` e `reviewer` contra `reviews` fornecidos | Identidade, independência e qualificação jurídica do revisor |
| Privacidade | Guarda determinística contra padrões comuns de PII e segredos antes da chamada | Anonimização semântica completa de contexto específico do caso |

O allowlist HTTPS identifica candidatos. A política de transporte do adaptador verifica DNS público e redirecionamentos da autoridade. Uma notícia em domínio oficial pode ser um resultado de pesquisa e só satisfaz a identidade documental quando for o documento registrado para aquele ID.

`reservedMicroUsd` soma os tetos reservados, `estimatedMicroUsd` soma as estimativas informadas pelas ferramentas e `actualMicroUsd` soma os valores declarados pelos provedores. Os contadores `callsWithEstimate` e `callsWithActual` indicam a cobertura desses totais. Valores ausentes ficam `null` nas observações e as reservas continuam contando para o limite. Uma cobrança acima do teto declarado é registrada e interrompe novas chamadas da sessão. O relatório omite alegações, trechos, valores bloqueados e recibos brutos.
