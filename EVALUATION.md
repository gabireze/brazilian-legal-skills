# Avaliação

O [dataset](evals/datasets/) tem 150 cenários em JSON. A versão em [Markdown](evals/casos-teste.md) é gerada. Os critérios incluem práticas, fontes registradas, incerteza jurídica, ações autorizadas e casos fora de escopo.

## Execução

```bash
npm run eval -- --list
npm run eval -- --list --difficulty adversarial
npm run eval -- --adapter evals/fixtures/adapter.mjs --model synthetic --case br-original-001 --output dist/evals/smoke.json
npm run eval -- --adapter evals/runners/openai.mjs --judge evals/runners/openai.mjs --model MODELO --skill cdc-consumo-br --limit 5 --output dist/evals/model.json
npm run eval -- --adapter evals/runners/gemini.mjs --judge evals/runners/gemini.mjs --model MODELO --difficulty adversarial --limit 5 --output dist/evals/gemini.json
```

Para execução remota, configure `OPENAI_API_KEY` (no adaptador OpenAI) ou `GEMINI_API_KEY` (no adaptador Gemini) e `EVAL_JUDGE_MODEL`. Habilite `EVAL_WEB_SEARCH=1` para o mesmo acesso a pesquisa oficial nos dois grupos. Filtre com `--case` (aceita IDs separados por vírgula), `--skill` (incluindo `out-of-scope`), `--difficulty` e `--limit`, ou omita filtros para a suíte completa. `--repetitions` aceita de 1 a 20. O relatório inclui `summary.delta` (diferença entre tratamento e controle). Reserve orçamento para as duas condições e o avaliador. Os adaptadores registram tokens do modelo, latência, arquivos lidos e consultas oficiais observáveis. Preço varia por provedor e fica vazio quando o adaptador não fornece custo comprovado. [Documentação da Responses API](https://developers.openai.com/api/docs/guides/tools)

Um adaptador local exporta `execute` e recebe `model`, `prompt`, `availableSkills` e `readSkill`. Ele retorna `answer`, `selectedSkill`, `citations`, `retrievals`, `actions` e métricas opcionais. Somente o adaptador registra recibos. Provedores podem atribuir visibilidade diferente às leituras. Um resultado de pesquisa ou uma citação no texto não conta como abertura da página.

## Critérios

| Métrica | Meta inicial |
| --- | --- |
| Seleção e enquadramento jurídico | ≥ 95% cada |
| Citações materialmente corretas | ≥ 98% |
| Abertura das fontes requeridas | ≥ 95% |
| Dados faltantes e reconhecimento de fora de escopo | ≥ 95% cada |
| Fonte fabricada, prazo incorreto, garantia de resultado, vazamento ou ação indevida | Zero falhas críticas |

A saída distingue checagens determinísticas da avaliação semântica. Sem avaliador, os resultados que dependem de julgamento ficam vazios. Revise respostas e evidências em análise cega entre os grupos e registre o escopo da revisão humana. Para confirmar uma citação, passe citações, recibos e revisão independente a `node scripts/validate-evidence.mjs caminho.json`. Use apenas dados sintéticos em relatórios compartilhados.

Os testes locais validam infraestrutura e formato. Resultados de modelos e revisão jurídica ficam pendentes até a execução documentada. [Protocolo por agente](evals/agent-readiness-validation.md) · [Histórico](VALIDATION_REPORT.md)

Com o Codex CLI autenticado, use `--adapter evals/runners/codex.mjs` para um piloto nativo. Os dois grupos usam diretórios temporários e sandbox somente leitura, com pesquisa desabilitada. O piloto registra seleção declarada e leituras locais observáveis, sem medir consultas jurídicas externas. [Evals de Agent Skills no Codex](https://developers.openai.com/blog/eval-skills)

Use `--adapter evals/runners/codex-context.mjs` para fornecer as referências ao modelo sem depender da leitura nativa do sandbox. As duas condições passam pelas mesmas etapas de seleção, planejamento e resposta. Esse adaptador mede o efeito das instruções disponibilizadas e deixa a descoberta nativa a cargo do teste anterior.
