# Modelo: registro simplificado de operações de tratamento (ROPA — LGPD art. 37)

> Modelo informativo para mapear operações de tratamento de dados pessoais em apps, sites, SaaS ou rotinas internas. Agentes de pequeno porte elegíveis podem verificar o modelo simplificado oficial da ANPD (Resolução CD/ANPD 2/2022). Preencha apenas com base em evidências do produto e dos contratos.

## 1. Identificação do agente de tratamento

- **Controlador / Operador:** [razão social e papel na operação]
- **CNPJ:** [se aplicável]
- **Encarregado (DPO) ou canal de comunicação (Res. CD/ANPD 18/2024 e 2/2022):** [nome, e-mail/link oficial ou justificativa de dispensa com canal ativo]
- **Produto ou processo mapeado:** [nome do app, site, CRM ou fluxo]
- **Data da revisão e responsável:** [AAAA-MM-DD · equipe/responsável]

## 2. Inventário por operação

| ID | Operação / fluxo | Finalidade específica | Categorias de titulares | Dados coletados / tratados | Tipo (comum / sensível / menor) | Base legal (arts. 7º, 11 ou 14) | Compartilhamento e papel (operador / controlador) | Transferência internacional (país e mecanismo) | Retenção e gatilho de descarte | Medidas de segurança |
|---|---|---|---|---|---|---|---|---|---|---|
| OP-01 | [Ex.: Cadastro de conta] | [Criar e autenticar acesso do usuário] | [Clientes B2C] | [Nome, e-mail, hash de senha] | [Comum] | [Execução de contrato, art. 7º, V] | [Provedor de nuvem — Operador] | [Ex.: Alemanha — Res. 32/2026; checar suboperadores] | [Enquanto conta ativa + prazo legal aplicável] | [TLS, hash forte, RBAC, MFA] |
| OP-02 | [Ex.: Analytics / marketing] | [Medição de uso ou campanhas] | [Visitantes e clientes] | [Cookie ID, eventos, IP] | [Comum] | [Consentimento, art. 7º, I — confirmar banner] | [Fornecedor analytics — Operador] | [Ex.: EUA — cláusulas-padrão, Res. 19/2024] | [Ex.: 12 meses ou revogação] | [Bloqueio pré-consentimento, minimização] |

## 3. Verificações obrigatórias de governança

- [ ] Existe contrato ou aditivo de proteção de dados (DPA) com cada operador e controle de suboperadores?
- [ ] Cada finalidade com legítimo interesse possui avaliação de balanceamento (LIA) documentada e opt-out?
- [ ] Há alto risco (dados sensíveis em larga escala, perfilamento, vigilância, menores ou novas tecnologias) exigindo RIPD?
- [ ] O prazo de retenção declarado corresponde ao expurgo real em banco ativo, logs, filas e backups?
- [ ] A política de privacidade publicada reflete integralmente as linhas desta tabela?
