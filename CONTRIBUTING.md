# Como contribuir

1. Atualize a fonte canônica em `knowledge/sources/`, a política em `shared/` ou o cenário em `evals/datasets/` conforme a mudança.
2. Rode `npm ci`, `npm run generate`, `npm test` e `python -m unittest discover -s tests -p "test_*.py"`.
3. Gere os três formatos de ZIP para mudanças em conteúdo distribuído. Preserve identificadores, recursos locais e as licenças.
4. Explique o problema e as evidências no pull request. Para mudanças jurídicas, indique norma ou precedente, dispositivo, data de consulta, vigência, aplicabilidade e casos que precisam de nova avaliação.

Crie cenários autônomos com dados sintéticos. Documente o caso adversarial e a saída esperada sem incluir credenciais, dados pessoais ou conteúdo impróprio. [Governança](GOVERNANCE.md) · [Segurança](SECURITY.md)
