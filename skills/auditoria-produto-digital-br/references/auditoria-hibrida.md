# Auditoria técnica híbrida

Use resultados de scanners autorizados apenas como indícios. Verifique arquivo, linha, ambiente, comportamento e dados sintéticos. Classifique severidade e confiança separadamente. Registre evidência sem trechos brutos, segredos ou dados pessoais e solicite conferência jurídica das conclusões.

| Área | Confirmação contextual |
| --- | --- |
| Logs e coleta | Rastrear origem e destino por operação, testar filtragem e confrontar finalidade |
| Rastreadores | Testar rede antes da escolha, depois de aceitar, recusar e revogar |
| Checkout e cancelamento | Testar preço total, recorrência, confirmação, etapas e protocolo |
| Moderação | Conferir persistência, motivos, notificação e recurso por ator e produto |
| Menores | Conferir sinal etário, configurações padrão e dados enviados a publicidade |

No repositório de manutenção há regras Semgrep para JS/TS e exportação de indícios em JSON e SARIF. Resultados de Gitleaks, Playwright e axe-core podem complementar a análise quando disponíveis. Use ambientes autorizados, sessões isoladas e dados de teste.
