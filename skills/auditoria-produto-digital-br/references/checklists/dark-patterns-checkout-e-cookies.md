# Checklist: dark patterns, checkout, cookies e fluxos B2C

Use em conjunto com o [roteiro de auditoria de código e UX](../roteiro-auditoria-codigo-ux.md) para identificar padrões de interface e implementação com alto risco sob CDC, LGPD, Marco Civil e ECA Digital.

## 1. Checkout, preço e assinaturas (*dark patterns* consumeristas)

- [ ] **Preço fragmentado ou escondido (*drip pricing*):** taxas obrigatórias ou frete ocultos até a última etapa, ou apenas valor da parcela em destaque sem valor total à vista (CDC arts. 6º e 31; Lei 10.962/2004; Decreto 5.903/2006).
- [ ] **Checkbox pré-marcado (*preselection*):** seguro, garantia estendida, doação, assinatura extra ou marketing já marcados por padrão (CDC art. 39; LGPD art. 8º).
- [ ] **Trial com renovação silenciosa:** teste grátis que exige cartão e renova automaticamente sem destaque claro de valor, periodicidade e data da primeira cobrança antes do aceite (CDC arts. 31, 46 e 54; Decreto 7.962/2013).
- [ ] **Assimetria de cancelamento (*roach motel*):** contratação em 1 clique no app/site, mas cancelamento escondido ou restrito a telefone/horário reduzido sem justificativa regulatória (Decreto 7.962/2013; Decreto 13.135/2026 quando abrangido).
- [ ] **Falsa escassez ou urgência artificial:** cronômetro que reinicia ao recarregar a página ou aviso de "últimas unidades" desconectado do estoque real (CDC art. 37 — publicidade enganosa).
- [ ] **Identificação ausente do fornecedor:** falta de razão social, CNPJ e endereço físico/eletrônico em local de fácil visualização no site/app (Decreto 7.962/2013, art. 2º).

## 2. Cookies, consentimento e privacidade (LGPD / ANPD)

- [ ] **Disparo pré-consentimento:** pixels de anúncio (`fbq`, `tiktok`, `ads`) ou analytics não essenciais executando no carregamento inicial antes de qualquer escolha do usuário (guia de cookies da ANPD).
- [ ] **Botão "Rejeitar" escondido ou inexistente:** botão "Aceitar todos" em primeiro nível com cor de destaque, enquanto recusar exige múltiplos cliques em menus secundários.
- [ ] **Aceite em bloco (*bundled consent*):** texto "ao criar conta ou continuar navegando você concorda com termos, privacidade, cookies e marketing".
- [ ] **Impossibilidade de revogação:** usuário não consegue reabrir a central de preferências ou cancelar comunicações de marketing de forma simples (LGPD art. 8º, § 5º).
- [ ] **Exclusão apenas cosmética (*soft delete* eterno):** botão "Excluir conta" que só marca `deleted_at` sem rotina de expurgo, anonimização ou explicação transparente de retenção legal (LGPD arts. 15, 16 e 18).
- [ ] **Coleta excessiva no cadastro:** exigir CPF, telefone, data de nascimento completa ou geolocalização sem finalidade necessária para a operação (LGPD art. 6º, III — necessidade).

## 3. Plataformas, contas e menores

- [ ] **Banimento sem explicação ou recurso:** fluxo de suspensão de conta que apenas bloqueia login sem informar motivo mínimo, canal de contestação ou status de assinaturas pagas.
- [ ] **Canal de denúncia inexistente ou inoperante:** aviso promete moderação/denúncia em conteúdo de terceiros sem fluxo funcional de protocolo e resposta (Marco Civil + Decreto 12.975/2026 quando aplicável).
- [ ] **Autodeclaração frágil ou coleta excessiva para idade:** produto com acesso provável por menores coletando data completa/documento sem necessidade ou reaproveitando dado etário para marketing (ECA Digital, Lei 15.211/2025, arts. 9º e 13).
