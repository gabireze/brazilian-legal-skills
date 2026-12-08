# Arquitetura

As seis pastas em `skills/` são unidades autônomas. Cada agente começa pelo `SKILL.md` e abre só as referências necessárias. O orquestrador cobre casos mistos com arquivos próprios e o catálogo de cada pacote é incluído em todas as distribuições.

Durante o desenvolvimento, `knowledge/sources/` mantém IDs estáveis, autoridades, textos, andamentos, canais e metadados de verificação. `knowledge/mappings.json` associa fontes às skills. Políticas compartilhadas ficam em `shared/`. Execute `npm run generate` para atualizar os arquivos distribuídos e a documentação gerada do benchmark. O CI verifica divergências.

| Decisão | Motivo |
| --- | --- |
| ADR-001 · Pacotes autônomos | Permitir instalação individual e funcionamento com as ferramentas do cliente |
| ADR-002 · Fonte primária e evidência | Identificar autoridade, dispositivo, versão, data dos fatos e leitura rastreável |
| ADR-003 · Ferramentas opcionais | Compartilhar capacidades entre provedores sem depender de uma plataforma |
| ADR-004 · Licenças distintas | Distribuir instruções e guias sob CC BY 4.0 e código, schemas e modelos sob Apache 2.0 |
| ADR-005 · Auditoria híbrida | Separar indício técnico, verificação contextual e revisão da base jurídica |

Os ZIPs são determinísticos e cada arquivo é listado com SHA-256. Atestações são geradas no workflow de tags. A comparação com modelos usa o mesmo adaptador, modelo e prompt para ambos os grupos, com catálogo e referências disponíveis no tratamento. [Distribuição e ferramentas](integrations/tool-contracts/README.md) · [Avaliação](EVALUATION.md) · [Segurança](SECURITY.md)
