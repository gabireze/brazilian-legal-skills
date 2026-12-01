# Relatório de auditoria técnica de produto digital (Brasil)

> Relatório técnico-informativo de triagem. Não substitui revisão jurídica formal nem declara conformidade integral. Valide achados e textos com o jurídico/DPO antes de publicar ou alterar contratos.

## 1. Escopo e limitações

- **Produto / repositório auditado:** [nome, branch/commit ou telas analisadas]
- **Data da auditoria e consulta de fontes:** [AAAA-MM-DD]
- **Arquivos/fluxos inspecionados:** [lista objetiva]
- **Fora do escopo / lacunas de evidência:** [ex.: painel de gateway, CMP externo, contratos com operadores, backups, políticas de retenção em nuvem]

## 2. Resumo executivo

- **Achados críticos / alta prioridade:** [quantidade e tema principal]
- **Achados médios:** [quantidade]
- **Lacunas a confirmar:** [quantidade]

## 3. Achados por evidência

| ID | Severidade | Área | Evidência (arquivo / linha / tela) | Classificação | Norma / fonte aplicável | Risco observado | Correção recomendada (código ou texto) | Como verificar a correção |
|---|---|---|---|---|---|---|---|---|
| AUD-01 | [Alta] | [Cookies / SDK] | [`src/app/layout.tsx:42`] | [Desvio comprovado] | [LGPD art. 7º/8º; Guia ANPD] | [Pixel dispara antes da escolha do usuário] | [Condicionar carregamento à flag de consentimento de marketing] | [Inspecionar aba Network em sessão limpa antes do clique] |
| AUD-02 | [Alta] | [Checkout / Trial] | [`src/pages/checkout.tsx:118`] | [Desvio comprovado] | [CDC arts. 6º e 31; Decreto 7.962/2013] | [Renovação automática sem destaque do valor e data] | [Exibir resumo com preço, ciclo, data da 1ª cobrança e link de cancelamento] | [Revisar tela pré-botão de confirmação em desktop e mobile] |
| AUD-03 | [Média] | [Transferência internacional] | [`.env.example:14`] | [Lacuna a confirmar] | [LGPD art. 33; Res. ANPD 19/2024 e 32/2026] | [Provedor de CRM externo sem região/DPA no repo] | [Confirmar país/suboperadores, DPA e atualizar política] | [Conferir contrato vigente e texto publicado] |

## 4. Fontes oficiais consultadas

- [Nome da norma ou guia] — [link oficial] (consultado em [AAAA-MM-DD]).
- [Indicar explicitamente se alguma fonte não pôde ser aberta na sessão e exige rechecagem.]

## 5. Próximos passos priorizados

1. **Imediato (engenharia/UX):** [correções técnicas de alto impacto e baixo esforço].
2. **Curto prazo (produto/jurídico):** [ajustes de termos, política, banner, ROPA e contratos com operadores].
3. **Validação:** [testes em sessão limpa, revisão de logs anonimizados e aprovação jurídica/DPO].
