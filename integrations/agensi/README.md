# Distribuição Agensi

Gere o pacote da listagem [Brazilian Legal Skills](https://www.agensi.io/skills/brazilian-legal-skills) com `python scripts/package-skills.py --agensi-pack`. O ZIP `dist/skills/agensi/brazilian-legal-skills-agensi-pack.zip` contém as seis skills na pasta `skills/`. Na Agensi, envie o ZIP como nova versão da listagem existente. As releases do GitHub incluem o pacote e seu manifesto SHA-256. [Atualização de versões na Agensi](https://www.agensi.io/docs/updates)

Para obter ZIPs individuais com `SKILL.md` na raiz, use `python scripts/package-skills.py --target agensi`. Acrescente `--skill auditoria-produto-digital-br` para empacotar só essa skill. [Requisitos do marketplace](https://www.agensi.io/docs/packaging)

## Capacidades por distribuição

| Distribuição | Capacidades | Evidência atual |
| --- | --- | --- |
| Agent Skill (ZIP por skill) | Instruções, referências oficiais, políticas, modelos e JSON Schemas | Pacotes gerados e verificados localmente |
| Agensi (ZIP com as seis skills) | Escolha de skill no carregamento e consulta às fontes oficiais com a navegação do cliente | O pacote gratuito foi carregado pelo Codex e testado com um pedido fictício à luz da orientação da ANPD |
| Developer Toolkit (checkout do repositório) | Calculadora, validadores, Semgrep, exportação SARIF, monitor de fontes, sessão de pesquisa e runner de avaliações | Testes locais e workflow de validação |
| Ferramentas gerenciadas (opcionais) | Leitura de fonte pública quando for preciso outro meio de acesso | Testes diretos de extração com Linkup |

Configure primeiro pesquisa e leitura de fontes oficiais. Exponha somente as capacidades previstas no [contrato](../tool-contracts/README.md). Antes de usar uma ferramenta gerenciada, confirme a identidade do fornecedor, limites de chamadas e custo, destino dos dados e fallback local. Envie termos genéricos e evite anexar documentos jurídicos ou pessoais a ferramentas externas. [Tratamento de arquivos e resultados pela Agensi](https://www.agensi.io/docs/tool-files)

O teste do Linkup pela Agensi encontrou os mesmos trechos da navegação nativa na página de direitos dos titulares. No Planalto, Standard e Pro devolveram o mesmo texto ilegível da LGPD. No guia de cookies, a navegação nativa permitiu localizar as páginas do PDF. O pacote prioriza navegação nativa e fontes alternativas do catálogo, com leitura paga opcional quando houver necessidade e autorização.

A [sessão de pesquisa](../tool-contracts/research-session.mjs) pode receber um adaptador Agensi com os IDs aprovados e tetos de custo. Confirme esses valores pela plataforma antes de liberar chamadas. A sessão registra consultas e recusas sem incluir relatos pessoais.
