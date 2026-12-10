# Auditoria de produto com sinais técnicos

Execute as ferramentas de apoio em um checkout autorizado, sem executar código não confiável do produto. A partir da raiz auditada, grave os resultados brutos em um destino privado e consolide os indícios com `scripts/audit-findings.mjs`.

```bash
semgrep scan --config /path/to/semgrep.yml --metrics off --disable-version-check --json --output /private/semgrep.json .
gitleaks detect --no-git --redact --report-format json --report-path /private/gitleaks.json
node /path/to/scripts/audit-findings.mjs \
  --semgrep /private/semgrep.json \
  --gitleaks /private/gitleaks.json \
  --axe /private/axe.json --axe-target ui/checkout \
  --json /private/achados.json \
  --sarif /private/achados.sarif
```

## Cobertura atual

- **Semgrep (`audit/semgrep.yml`):** detectores iniciais em JavaScript, TypeScript e Python para logs/APM com PII (`LGPD-001`), inicialização de rastreadores (`LGPD-002`), pré-seleção de adicionais (`CDC-003`) e envio de idade a analytics (`ECA-002`).
- **Gitleaks (`--gitleaks`):** mapeia possíveis segredos para `LGPD-005` omitindo sempre `Secret` e `Match` no relatório consolidado.
- **axe-core (`--axe`):** mapeia violações de acessibilidade em jornadas críticas para `CDC-004` sem gravar conteúdo de DOM com dados pessoais.
- **Catálogo completo (`audit/catalog.json`):** 12 verificações; as regras marcadas como `context` exigem revisão contextual ou validação dinâmica (por exemplo, com Playwright em sessão limpa).

As fixtures sintéticas em [`audit/tests/`](tests/) cobrem os seis detectores Semgrep que implementam quatro regras do catálogo. Na execução com Semgrep 1.189.0, houve 14 detecções em 16 exemplos positivos e zero falsos positivos em 11 exemplos negativos. As duas omissões, marcadas com `todoruleid`, ocorrem quando um CPF é copiado para uma variável antes de chegar ao logger em TypeScript ou Python. As proporções descrevem esta amostra de regressão.

```bash
semgrep --test --strict --metrics off --disable-version-check --config audit audit/tests
```

O importador conserva somente localização relativa, metadados do catálogo e contagens sintéticas, sem copiar trechos de código ou segredos. Todo achado sai com `status: "potential_risk"` e `requires_legal_review: true`: confirme ambiente, alcance e comportamento antes de atribuir conclusão jurídica. [Semgrep Community Edition](https://semgrep.dev/products/community-edition)
