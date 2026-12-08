# Auditoria de produto com sinais técnicos

Execute Semgrep com o [arquivo de regras](semgrep.yml) em um checkout autorizado, sem executar código do produto. A partir da raiz do produto auditado, forneça o caminho do arquivo de regras e um destino privado para o JSON bruto.

```bash
semgrep scan --config /path/to/semgrep.yml --metrics off --disable-version-check --json --output /private/semgrep.json .
node /path/to/scripts/audit-findings.mjs --semgrep /private/semgrep.json --json /private/achados.json --sarif /private/achados.sarif
```

Os três detectores iniciais JS/TS sinalizam padrões de log, inicialização de tags e envio de idade a analytics. O [catálogo](catalog.json) traz dez verificações. As demais demandam avaliação contextual ou teste dinâmico e não são medíveis apenas por busca de símbolos. Confirme o ambiente, alcance e comportamento antes de atribuir severidade final.

Use Gitleaks com saída mascarada, Playwright para testes do checkout e axe-core para sinais de acessibilidade quando esses recursos estiverem disponíveis. Redija achados com localização e descrição mínima. O importador conserva somente localização e metadados do catálogo, omitindo trechos do código e metavariáveis do Semgrep. Revise os caminhos antes de compartilhar o relatório. [Semgrep Community Edition](https://semgrep.dev/products/community-edition)
