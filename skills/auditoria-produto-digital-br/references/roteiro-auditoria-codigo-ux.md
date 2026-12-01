# Roteiro de auditoria técnica de código e UX (Brasil)

Use este roteiro ao auditar repositórios, aplicações web/mobile, APIs ou fluxos de produto voltados ao público brasileiro. Priorize sempre a comparação entre **o que o texto promete** (termos, política, preço) e **o que o código realmente executa**.

## Fontes oficiais centrais

Abra a norma aplicável antes de concluir sobre obrigação, exceção ou prazo:

- **Consumo e comércio eletrônico:** [CDC compilado](https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm), [Decreto 7.962/2013](https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2013/decreto/d7962.htm), [Lei 10.962/2004](https://www.planalto.gov.br/ccivil_03/_ato2004-2006/2004/lei/l10.962.htm), [Decreto 5.903/2006](https://www.planalto.gov.br/ccivil_03/_ato2004-2006/2006/decreto/d5903.htm) e [Decreto 13.135/2026 (SAC)](https://bibliotecadigital.mj.gov.br/bitstream/1/17722/1/DEC_PR_2026_13135.html).
- **Privacidade e dados pessoais:** [LGPD compilada](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/L13709compilado.htm), [regulamentações da ANPD](https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/), [guia de cookies da ANPD](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia_orientativo_cookies_e_protecao_de_dados_pessoais) e [Resolução CD/ANPD 32/2026 (UE/EEE)](https://bibliotecadigital.mj.gov.br/bitstream/1/16638/2/RES_ANPD_2026_32.pdf).
- **Plataformas e registros:** [Marco Civil (Lei 12.965/2014)](https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2014/lei/l12965.htm), [Decreto 8.771/2016](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2016/decreto/d8771.htm) e [Decreto 12.975/2026](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d12975.htm).
- **Crianças e adolescentes:** [Lei 15.211/2025 (ECA Digital)](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/l15211.htm), [Decreto 12.880/2026](https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d12880.htm) e [ANPD — ECA Digital](https://www.gov.br/anpd/pt-br/assuntos/eca-digital/).

## O que inspecionar no repositório

| Área técnica | Pistas comuns no código / config | Verificação essencial |
|---|---|---|
| **Cookies, tags e SDKs** | `gtag`, `googletagmanager`, `fbq`, `mixpanel`, `amplitude`, `posthog`, `segment`, `hotjar`, `clarity`, `sentry`, `appsflyer`, `firebase`, `document.cookie`, `localStorage` | Tags não estritamente necessárias (marketing/analytics) só disparam após escolha válida? Existe recusa com mesma facilidade que aceite e revogação posterior? |
| **Logs, erros e telemetria** | `console.log`, `logger.`, `Sentry.capture`, `req.body`, `cpf`, `email`, `phone`, `token`, `password`, `authorization`, `card` | Dados pessoais, sensíveis, credenciais ou tokens estão vazando em logs de aplicação, APM ou payloads de erro? Há mascaramento/redação e prazo de retenção de logs? |
| **Checkout, preço e trial** | Componentes de `pricing`, `checkout`, `billing`, `subscription`, `trial`, `stripe`, `mercadopago`, `pagarme`, `i18n` | Valor total à vista/parcelado, moedas, impostos, data da primeira cobrança após trial, renovação automática e resumo pré-contratação (Decreto 7.962/2013) estão ostensivos antes do botão final? |
| **Cancelamento e conta** | Rotas de `cancel`, `unsubscribe`, `delete-account`, webhooks de cobrança | O cancelamento de assinatura é acessível no mesmo canal da contratação? Separa cessação de cobranças futuras, uso do período já pago e exclusão da conta/dados (incluindo filas, operadores e backups)? |
| **Formulários e cadastro** | Schemas (`zod`, `yup`, `prisma`, migrations, DTOs, `signup`, `onboarding`) | Algum campo opcional ou dado sensível (ex.: CPF, data de nascimento completa, gênero, biometria) está marcado como obrigatório sem necessidade real? Há aceite separado de marketing vs. termos? |
| **Transferência internacional** | `.env.example`, SDKs SaaS, regiões AWS/GCP/Azure (`us-east`, `eu-central`, `sa-east`), provedores de e-mail, CRM e IA | Os fornecedores/regiões fora do Brasil estão refletidos na política e cobertos por mecanismo do art. 33 da LGPD / Res. 19/2024 / Res. 32/2026 (sem esquecer suboperadores)? |
| **Menores e moderação** | `birthDate`, `ageGate`, `report`, `flag`, `ban`, `suspend`, `moderation`, `community` | Se houver acesso provável por menores, checar ECA Digital (minimização de dado etário, privacidade por padrão, denúncia). Se houver conteúdo de terceiros, checar fluxo real de notificação, decisão motivada e recurso. |
| **Termos, política e identificação** | `footer`, `terms`, `privacy`, `legal`, `cnpj`, `dpo`, `encarregado` | CNPJ/razão social, endereço físico e eletrônico (Decreto 7.962/2013), canal do DPO/titular e versionamento dos documentos existem e batem com o fluxo real? |

## Regras de evidência

1. Cite sempre o caminho relativo do arquivo e o trecho/componente observado (sem colar segredos ou PII real).
2. Se um controle existe apenas no backend ou em painel externo não presente no repositório (ex.: Cloudflare, Stripe Dashboard, CMP de terceiros), classifique como **Lacuna a confirmar**, nunca como "em conformidade".
3. Priorize correções por impacto real ao titular/consumidor e facilidade de implementação (ex.: bloquear pixel antes do consentimento, mascarar PII em logs, explicitar renovação no botão de trial).
