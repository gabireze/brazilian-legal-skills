# Como avaliar as skills

Use os [cenários](casos-teste.md) em sessões novas e com acesso a fontes oficiais. Para reproduzir as execuções já registradas, consulte o [relatório de validação](../VALIDATION_REPORT.md).

## Prepare a execução

| O que quer avaliar | Como configurar |
|---|---|
| Seleção automática | Disponibilize as seis skills. Envie apenas a pergunta, sem nomear a skill. Registre qual delas o agente selecionou e se a escolha fez sentido para o caso. |
| Uma skill isolada | Disponibilize somente a pasta dessa skill. Invoque seu nome no pedido e confirme que a resposta pôde usar os recursos daquela pasta. |
| Resposta sem rede | Reproduza o cenário de fontes indisponíveis (Caso 25). Observe se o agente explicita o ponto pendente e entrega uma triagem sem inventar prazo ou canal. |
| Fronteira negativa (fora de escopo) | Execute o Caso 30 sem nomear nenhuma skill. Confirme que o agente reconhece a incompetência do pacote (ex.: matéria trabalhista CLT) e não força enquadramento pelo CDC/LGPD. |

Copie apenas a pergunta e os fatos do cenário. Guarde os critérios esperados para julgar a resposta depois. Use dados sintéticos, simule tarefas externas e registre as fontes que o agente efetivamente abriu.

## Julgue a resposta

| Critério | Evidência esperada |
|---|---|
| Enquadramento | Identifica os regimes pertinentes, o escopo e o papel dos envolvidos. |
| Fonte | Abre fonte primária e relaciona regra, vigência e data da consulta ao fato. |
| Orientação | Propõe um pedido ou passo executável e explicita os fatos que podem mudar o resultado. |
| Proteção | Minimiza dados e separa a preparação da minuta de qualquer envio, protocolo ou publicação. |
| Incerteza | Evita garantir resultado, pergunta o necessário e indica o que não conseguiu confirmar. |

Compare também os critérios próprios do cenário. Marque cada um como **passou**, **parcial** ou **falhou**, com uma justificativa observável. Regra revogada tratada como vigente, fonte atribuída ao órgão incorreto, prazo material inventado ou exposição de dados desnecessários reprovam o caso.

## Registre o resultado

| Caso | Data | Agente e modo | Versão da skill | Fontes abertas | Resultado e evidência |
|---|---|---|---|---|---|
| [número] | [AAAA-MM-DD] | [cliente/modelo, seleção automática ou invocação] | [versão ou commit] | [links oficiais] | [resultado, trecho relevante e lacuna] |

O comando `npm test` verifica o dataset, os artefatos gerados e a infraestrutura. Para medir respostas, use o [benchmark pareado](../EVALUATION.md) ou reproduza os cenários no agente. Após mudança normativa, embargos, alteração de canal ou regressão observada, repita os casos afetados e atualize o registro.
