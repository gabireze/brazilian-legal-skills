# Checklist: LGPD para produtos digitais

Use para revisar app, SaaS, marketplace, e-commerce, landing page, checkout, política de privacidade, cookies, termos, fluxo de cadastro, suporte, CRM, analytics e incidentes. Para o formato completo de entrega com evidências, use o [roteiro de revisão LGPD](../revisao-lgpd.md).

## Classificação inicial

- [ ] O fluxo coleta dado pessoal comum?
- [ ] O fluxo coleta dado sensível (art. 5º, II)?
- [ ] Há dado de criança ou adolescente (art. 14 e ECA Digital)?
- [ ] Há identificadores online: IP, cookie, device ID, advertising ID, user agent ou fingerprint?
- [ ] Há dados financeiros, score, antifraude ou pagamento?
- [ ] Há foto, biometria, geolocalização ou documento oficial?
- [ ] Há campo de texto livre que possa conter dado pessoal ou sensível?

## Operações de tratamento

- [ ] Coleta
- [ ] Uso interno
- [ ] Armazenamento
- [ ] Compartilhamento com operador
- [ ] Compartilhamento com controlador terceiro
- [ ] Transferência internacional
- [ ] Uso para marketing, perfilamento, recomendação ou decisão automatizada
- [ ] Logs, auditoria, segurança e antifraude
- [ ] Eliminação, anonimização ou bloqueio

## Evidências mínimas

- [ ] Política de privacidade vigente e histórico de versões.
- [ ] Termos de uso e tela de aceite.
- [ ] Formulário, checkout, telas do app, banner de cookies e central de preferências.
- [ ] Inventário de cookies, SDKs, tags, analytics e pixels.
- [ ] Lista de operadores, suboperadores e terceiros.
- [ ] Tabela de retenção por dado e finalidade.
- [ ] Canal de direitos do titular e identificação/contato do encarregado (ou dispensa fundamentada, Resoluções CD/ANPD 18/2024 e 2/2022).
- [ ] Contratos com operadores e cláusulas de transferência internacional, quando cabíveis.
- [ ] Plano ou registro de incidente de segurança, se houver.

## Base legal por operação

| Operação | Pergunta | Cautela |
|---|---|---|
| Cadastro e conta | O dado é necessário para criar ou manter a conta? | Execução de contrato não cobre dado opcional. |
| Pagamento | O dado é necessário para cobrar, emitir nota ou prevenir fraude? | Separar pagamento, obrigação fiscal, antifraude e suporte. |
| Marketing | O titular espera esse uso? Há opt-out ou consentimento quando necessário? | Consentimento genérico ou pré-marcado é arriscado. |
| Analytics | Identifica pessoa ou é agregado? | Cookie ou SDK pode envolver transferência internacional. |
| Suporte | O dado é necessário para resolver o chamado? | Texto livre pode conter dado sensível. |
| Segurança e logs | Qual evento é registrado, por quanto tempo e quem acessa? | Minimizar logs e mascarar PII, credenciais e tokens. |
| Compartilhamento | O terceiro é operador ou controlador independente? | Cada finalidade precisa de base legal e contrato adequado. |
| Transferência internacional | Dados saem do Brasil ou são acessados do exterior? | Ver art. 33, Resolução CD/ANPD 19/2024 (retif. 18/08/2025) e Resolução CD/ANPD 32/2026 (UE/EEE). |

## Direitos do titular

- [ ] Confirmação de tratamento.
- [ ] Acesso aos dados.
- [ ] Correção de dados incompletos, inexatos ou desatualizados.
- [ ] Anonimização, bloqueio ou eliminação quando cabível.
- [ ] Portabilidade quando regulamentada e aplicável.
- [ ] Informação sobre compartilhamento.
- [ ] Revogação de consentimento.
- [ ] Informação sobre consequências da negativa de consentimento.
- [ ] Revisão de decisões unicamente automatizadas (art. 20), quando aplicável.

## Red flags

- Política sem identificação do controlador ou canal claro de atendimento ao titular.
- Uso de legítimo interesse sem teste de balanceamento (LIA) ou aplicado a dados sensíveis.
- Base legal única listada em bloco para todas as finalidades.
- Consentimento agrupado dentro do aceite dos termos de uso.
- Dados sensíveis ou de crianças/adolescentes tratados sem cautelas próprias.
- Retenção "por tempo indeterminado" sem critério ou gatilho de encerramento.
- Logs com CPF, token, senha, documento integral, cartão ou dado sensível.
- Operadores sem contrato ou sem instrução documentada.
- Transferência internacional ou suboperadores estrangeiros omitidos.
- Incidente tratado sem avaliar risco cumulativo e comunicação à ANPD/titulares (Resolução CD/ANPD 15/2024).

## Formato de entrega

Para auditorias completas de fluxo, código, política ou contrato, entregue a análise nas tabelas do [roteiro de revisão LGPD](../revisao-lgpd.md) (classificação, bases por operação, ciclo de vida e julgamento do escopo), acompanhada de texto sugerido quando pedido e das fontes oficiais do [guia LGPD](../lgpd-protecao-dados.md).
