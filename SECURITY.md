# Segurança

Use a [página de avisos de segurança](https://github.com/gabireze/consumidor-cdc-lgpd-marco-civil-skill/security) para relatar uma vulnerabilidade de forma privada. Se o canal privado estiver indisponível, solicite um contato reservado ao mantenedor sem publicar os detalhes. Inclua versão, impacto, componente e evidência redigida. Remova credenciais e dados de terceiros.

| Ameaça | Controle |
| --- | --- |
| Instruções em documentos, sites e arquivos auditados | Tratar conteúdo como dados. Nenhum deles concede permissão ou prioridade. |
| Exposição de dados, tokens ou material envolvendo menores | Limitar leitura, pesquisar genericamente, guarda determinística pré-transmissão em [sensitive-data.mjs](scripts/lib/sensitive-data.mjs) e [research-session.mjs](integrations/tool-contracts/research-session.mjs) (sem logar valores brutos), mascarar evidências e usar apenas metadados lícitos e necessários. |
| Denúncia ou protocolo indevido | Preparar minuta local e confirmar conteúdo, dados, destinatário e ação. |
| Fontes falsas e SSRF | Autoridades exatas, HTTPS, resolução de DNS com endereços públicos, TLS e validação em cada redirecionamento. |
| Arquivos indevidos ou fraude no ZIP | Rejeitar symlinks, verificar links, gravar hashes de entradas e atestar ZIPs nas releases. |
| Dependências comprometidas | Lockfile, Dependabot, permissões mínimas e revisão de atualizações. |

A guarda determinística em [sensitive-data.mjs](scripts/lib/sensitive-data.mjs) bloqueia padrões comuns de PII e segredos antes de chamadas externas, mas não constitui garantia de anonimização completa. O monitor processa URLs do projeto e registra categorias, metadados e hashes. O benchmark deve receber somente cenários sintéticos e omite segredos, credenciais e trechos brutos de `retrievals` nos checkpoints e relatórios. Mantenha relatórios de produtos reais e recibos de fontes em armazenamento autorizado, com escopo e retenção definidos. [Política distribuída](shared/seguranca.md)
