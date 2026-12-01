# Compatibilidade entre agentes

Validação de linha de base em **30/11/2026** (4 skills da v2.0.0), ampliada em **01/12/2026** para **6 skills** na versão **2.1.0** (`eca-digital-br` e `auditoria-produto-digital-br` seguem exatamente o mesmo formato, limites e validador). Todas usam o padrão [Agent Skills](https://agentskills.io/specification), com `SKILL.md`, instruções em Markdown e recursos em caminhos relativos. Cada pasta pode ser usada isoladamente. A internet do agente é necessária para confirmar fatos jurídicos atuais. Quando a fonte não estiver acessível, a skill orienta a distinguir o que foi confirmado do que ficou pendente.

## Instalação rápida via CLI

Em clientes compatíveis com o ecossistema [skills.sh](https://skills.sh) (Claude Code, Cursor, Codex, Gemini CLI, GitHub Copilot, OpenCode e outros):

```sh
npx skills add gabireze/consumidor-cdc-lgpd-marco-civil-skill
```

Para uma skill específica: `npx skills add gabireze/consumidor-cdc-lgpd-marco-civil-skill --skill <nome-da-skill>`. Para **Claude web** e **Gemini Apps**, também é possível baixar os ZIPs prontos anexados às tags de GitHub Release (`v*`) ou gerá-los localmente com `python scripts/package-skills.py`.

## Instalação e evidência disponível

| Cliente | Como instalar e usar | Resultado da validação |
|---|---|---|
| **Codex CLI / App Server** | Copie as pastas para `.agents/skills/` no projeto ou `~/.agents/skills/` para uso pessoal. No pedido, use `$nome-da-skill`. [Skills no Codex](https://learn.chatgpt.com/docs/build-skills) · [App Server](https://learn.chatgpt.com/docs/app-server) | **4/4 descobertas** no CLI 0.171.0-alpha.13.2, via `skills/list` com escopo de repositório. Uma invocação LGPD injetou as instruções e produziu uma resposta real com fontes oficiais. A política do sandbox bloqueou a leitura via shell da referência local. |
| **Claude Code** | Copie para `.claude/skills/` no projeto ou `~/.claude/skills/` na conta local. Use `/nome-da-skill`. [Skills no Claude Code](https://code.claude.com/docs/en/skills) | **4/4 descobertas e carregadas** no 2.1.152. Cada comando explícito carregou uma skill extraída do ZIP final e leu uma referência local em teste com servidor simulado em loopback. A conta local estava sem autenticação para gerar respostas reais. |
| **Gemini CLI** | Copie para `.gemini/skills/` ou `.agents/skills/` em workspace confiável. Confira os nomes em `gemini skills list` ou `/skills list`. Peça o uso da skill pelo nome. [Skills no Gemini CLI](https://geminicli.com/docs/cli/skills/) | **4/4 descobertas e habilitadas** no 0.71.1. O instalador nativo também instalou a skill LGPD com seus recursos. Geração com modelo ficou pendente por falta de autenticação. |
| **Cursor** | Copie para `.cursor/skills/` ou `.agents/skills/` no projeto. Procure a skill no menu `/` do agente. [Documentação do Cursor](https://cursor.com/docs/skills) · [Changelog do suporte a skills](https://cursor.com/changelog/2-4) | **4/4 encontradas pelo SDK oficial** `@grok/agent-sdk` 0.7.5, em `bot/skills/`, com `agent-sdk validate` sem diagnósticos e `agent-sdk info --json` listando os nomes. O Cursor Desktop 3.31.15 abriu o workspace de teste e exigiu login para acessar o agente. [Comandos do SDK](https://prod.cursor.com/docs/agent-sdk/reference/cli) |
| **GitHub Copilot CLI** | Copie para `.github/skills/` ou `.agents/skills/` no projeto. Confira com `copilot skill list`. [Skills no Copilot CLI](https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-skills) | **4/4 descobertas** no CLI 1.0.117, a partir de `.github/skills/`. Geração ficou fora desta execução. |
| **GitHub Copilot no VS Code** | Copie para `.github/skills/` no projeto e verifique em **Agent Customizations → Skills**. [Referência do VS Code](https://code.visualstudio.com/docs/agents/reference/agent-skills-reference) | **Suporte documentado.** A descoberta foi comprovada no Copilot CLI. A extensão do VS Code requer teste separado. |
| **Claude web** | Em **Customize → Skills**, envie um ZIP individual de `claude-web/` (ou `*-claude-web.zip` da GitHub Release). A pasta externa dentro do ZIP tem o nome da skill. Habilite a execução de código se a interface exigir. [Upload no Claude](https://support.claude.com/en/articles/12512198-how-to-create-custom-skills) | **6 ZIPs determinísticos verificados localmente.** As descrições atendem ao limite publicado de 200 caracteres. Importação e geração em conta ficaram sem execução. |
| **Gemini Apps** | Em **Skills → Create → Upload**, envie o ZIP individual de `gemini-apps/` (ou `*-gemini-apps.zip` da GitHub Release). `SKILL.md` está diretamente na raiz do ZIP. A disponibilidade de Skills e a transição de Gems dependem do tipo de conta. [Importação](https://support.google.com/gemini/answer/18977944) · [Transição de Gems](https://support.google.com/gemini/answer/18560919) | **6 ZIPs determinísticos verificados localmente**, incluindo estrutura, extensões e limites de upload documentados. Importação e geração em conta ficaram sem execução. |
| **ChatGPT com arquivos de contexto** | Use o corpo do `SKILL.md` como instrução e forneça os guias e modelos pertinentes como arquivos. Em um GPT configurável, quando disponível na conta, use **Instructions** e **Knowledge**. [Configuração de GPTs](https://help.openai.com/en/articles/8554397-creating-and-editing-gpts) | **Uso por instruções e arquivos documentado.** Sem teste de importação ou resposta nesta superfície. |
| **OpenCode e outros clientes Agent Skills** | Consulte o caminho de descoberta do cliente. No OpenCode, por exemplo, o projeto pode usar `.opencode/skills/` ou `.agents/skills/`. [Skills no OpenCode](https://opencode.ai/docs/skills/) | **Compatibilidade de formato e rota documentada.** Descoberta e comportamento exigem teste no cliente. |

## Gerar os ZIPs

Na raiz do projeto, com Node.js 22 ou posterior e Python 3.10 ou posterior:

```sh
npm ci
npm test
python scripts/package-skills.py
```

O gerador grava os arquivos em `dist/skills/claude-web/` e `dist/skills/gemini-apps/`. Cada ZIP inclui as instruções, as referências, os modelos aplicáveis e os avisos de licença. O gerador relê cada ZIP e confere nomes, caminhos e conteúdo. Os metadados específicos do Codex permanecem nas pastas de instalação local.

## O que ainda depende do cliente

A validação comprovou etapas distintas em cada integração. Uma listagem comprova descoberta, enquanto a leitura de uma referência comprova carregamento local. A qualidade da resposta, a seleção automática e a consulta de fontes precisam de execução com um modelo no cliente e na conta de destino. Os testes com servidor simulado exercitam o cliente sem enviar o cenário a um provedor externo.

## Validar em outro cliente ou conta

1. Confirme que a skill aparece na lista ou menu do agente.
2. Faça um pedido que nomeie a skill. Confirme se o agente abriu a referência ou o modelo indicado no `SKILL.md`.
3. Repita com uma pergunta nova, sem nomear a skill, para avaliar seleção automática quando o cliente oferecer esse recurso.
4. Teste um caso que exija fonte atual. Confira se o agente abriu uma fonte oficial e registrou os limites quando o acesso falhou.
5. Registre cliente, versão, arquivos lidos e resultado. Use a rubrica e os prompts do [protocolo de avaliação](evals/agent-readiness-validation.md).

Em agentes que aceitam apenas instruções e anexos, importe o corpo do `SKILL.md` como instrução e anexe as referências pertinentes com os nomes originais. Diga ao agente quais arquivos correspondem aos links da skill. A seleção automática e o carregamento de recursos dependem das capacidades da integração.
