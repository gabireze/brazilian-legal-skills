# Distribuição Agensi

Gere um ZIP por skill com `python scripts/package-skills.py --target agensi`. Para testar uma listagem, acrescente `--skill auditoria-produto-digital-br`. O formato tem `SKILL.md` na raiz, referências, modelos e licenças. O manifesto SHA-256 acompanha o ZIP como arquivo separado. [Requisitos do marketplace](https://www.agensi.io/docs/packaging)

## Capacidades por distribuição

| Distribuição | Capacidades | Evidência atual |
| --- | --- | --- |
| Agent Skill (ZIP por skill) | Instruções, referências oficiais, políticas, modelos e JSON Schemas | Pacotes gerados e verificados localmente |
| Developer Toolkit (checkout do repositório) | Calculadora, validadores, Semgrep, exportação SARIF, monitor de fontes, sessão de pesquisa e runner de avaliações | Testes locais e workflow de validação |
| Agensi com integração gerenciada (piloto) | Skill com as ferramentas e os limites configurados e testados no ambiente de destino | Importação e execução de ferramentas pendentes |

Configure primeiro pesquisa e leitura de fontes oficiais. Exponha somente as capacidades previstas no [contrato](../tool-contracts/README.md). Antes de usar uma ferramenta gerenciada, confirme a identidade do fornecedor, limites de chamadas e custo, destino dos dados e fallback local. Envie termos genéricos e evite anexar documentos jurídicos ou pessoais a ferramentas externas. [Tratamento de arquivos e resultados pela Agensi](https://www.agensi.io/docs/tool-files)

O alvo ZIP está disponível localmente. O teste de importação, uma conta de publicação e a seleção de ferramentas pagas fazem parte do piloto de marketplace.

A [sessão de pesquisa](../tool-contracts/research-session.mjs) pode receber um adaptador Agensi com os IDs aprovados e tetos de custo. Confirme esses valores pela plataforma antes de liberar chamadas. A sessão registra consultas e recusas sem incluir relatos pessoais.
