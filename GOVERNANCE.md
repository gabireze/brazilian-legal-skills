# Governança

O mantenedor coordena arquitetura, CI e distribuição. Revisores jurídicos avaliam alterações de dispositivos, teses, regimes, datas e prazos. Para cada revisão, registre fonte, escopo, data, commit, responsável, limitações e próxima revisão. Um sinal do monitor abre análise e evidências para revisão humana. A publicação de mudança interpretativa requer aprovação registrada.

Mudanças em `knowledge/`, regras jurídicas distribuídas e critérios críticos de avaliação devem passar por revisão humana. O workflow de validação inclui a matriz `validate`, `package`, `semgrep` e `benchmark-smoke`. Para benchmarks oficiais publicáveis, exige-se `--require-clean`, checkpoint durável, política de preços explícita quando houver teto financeiro e preservação dos hashes SHA-256 de proveniência (`datasetSha256`, `rubricSha256`, `skillsManifestSha256`). A configuração dos checks obrigatórios no GitHub depende das permissões e regras do repositório.

Para revisar o catálogo, registre uma linha por fonte e dispositivo analisado com ID, URL oficial, redação aplicável e data de vigência, interpretação, exceções, cenários afetados, data da revisão, revisor e commit. Classifique a conclusão como texto normativo confirmado, interpretação revisada, entendimento jurisprudencial consolidado, questão controvertida ou mitigação técnica. O status das fontes permanece pendente até a revisão independente correspondente.

A distinção entre **funcionalidade implementada**, **teste determinístico aprovado**, **piloto observado**, **eficácia experimental comprovada** e **revisão jurídica independente** deve permanecer explícita em toda documentação e release.

A edição Community distribui as seis skills, testes e correções. Integrações opcionais podem ser distribuídas pelo mesmo código-fonte, usando targets próprios. [Integração Agensi](integrations/agensi/README.md)
