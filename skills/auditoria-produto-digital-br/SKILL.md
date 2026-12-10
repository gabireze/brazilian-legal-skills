---
name: auditoria-produto-digital-br
description: "Audita código, checkout, cookies, SDKs, logs, termos e fluxos de apps e SaaS no Brasil sob CDC, LGPD, Marco Civil e ECA Digital. Ideal para devs, PMs e revisão técnica B2C."
license: "Apache-2.0 AND CC-BY-4.0"
metadata:
  version: "2.2.1"
---

# Auditoria técnica de produto digital B2C no Brasil

Para dados sensíveis, fontes e ações externas, siga a [política de segurança](references/seguranca.md). Em conclusões jurídicas, use o [registro de fontes](references/registro-de-fontes.md) e confira a [política de evidências](references/evidencias.md).

Use em repositórios de apps, sites, SaaS, e-commerces ou marketplaces para confrontar **código, telas, configurações e textos** com CDC, Decreto 7.962/2013, LGPD/ANPD, Marco Civil e ECA Digital. Para conflito individual de consumidor prefira `cdc-consumo-br`; para dúvida jurídica isolada de LGPD prefira `lgpd-privacidade-br`; para remoção/moderação prefira `marco-civil-plataformas-br`; para produto focado em menores prefira `eca-digital-br`.

1. Defina o escopo auditável (repositório, pastas, telas, fluxos, políticas ou SDKs) e peça acesso apenas ao necessário. Nunca exponha segredos, tokens, senhas ou dados pessoais reais de produção no relatório.
2. Siga o [roteiro de auditoria de código e UX](references/roteiro-auditoria-codigo-ux.md) para inspecionar evidências concretas: checkout, preço e recorrência, cancelamento, banner de cookies e disparo de tags/SDKs, logs/telemetria com PII, retenção/exclusão de conta, transferências internacionais, moderação e controles etários.
3. Confronte cada achado com o [checklist de dark patterns, checkout e cookies](references/checklists/dark-patterns-checkout-e-cookies.md) e abra as fontes oficiais citadas antes de afirmar norma, artigo ou prazo. Se não houver acesso à rede, marque explicitamente o ponto dependente de conferência.
4. Separe rigorosamente **desvio comprovado** (arquivo, linha ou tela observada), **lacuna de evidência** (não visível no escopo) e **pressuposto de negócio/contrato**. Não declare conformidade total nem recomende alterações de produção sem validação jurídica.
5. Entregue o diagnóstico estruturado usando o [modelo de relatório de auditoria](assets/relatorio-auditoria-produto-br.md), com severidade, base legal provável, ajuste técnico/textual sugerido e critério objetivo de verificação.

Para preparar minutas com campos verificáveis, consulte os [modelos estruturados](assets/modelos-estruturados.md).

Ao receber resultados de scanners ou testes de interface, aplique o [roteiro de auditoria híbrida](references/auditoria-hibrida.md).
