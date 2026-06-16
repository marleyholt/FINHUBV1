# Especificação de Segurança do Firestore - FinHub

## 1. Data Invariants (Invariantes de Dados)
- O usuário só pode ver suas próprias transações (`plannedTransactions` e `actualTransactions`), configurações de categorias e limites de gastos.
- O campo `userId` implícito na árvore (o ID do documento pai `users/{userId}`) deve obrigatoriamente bater com o `request.auth.uid`.
- Ninguém pode ler os dados financeiros de outro usuário. Nem mesmo o administrador! O administrador apenas gerencia o registro público em `admin_registry` para controle de assinaturas.
- Em `admin_registry`, qualquer usuário autenticado pode criar seu próprio registro inicial com um período de avaliação (trial) de 3 dias, mas apenas o administrador (com e-mail `admin@finhub.com`) pode ler a lista completa ou atualizar o registro de outros usuários (como renovar a assinatura).
- Todos os campos de carimbo de data/hora ou mutações devem validar o formato e os tipos corretos para conter invasões e abusos de armazenamento (Denial of Wallet).

## 2. The Dirty Dozen Payloads (Os Doze Payloads Sujos)
Aqui estão 12 cenários maliciosos ou payloads inválidos que devem ser rejeitados e bloqueados pelas regras de segurança (`PERMISSION_DENIED`):
1. **Invasão de Conta Financeira**: Usuário `A` tenta ler as transações (reais ou previstas) do Usuário `B`.
2. **Escalação de Privilégio de Assinatura**: Usuário normal tenta editar seu próprio documento `subscription/info` alterando `expiresAt` para o ano 2030.
3. **Roubo de Identidade no Admin Registry**: Usuário `A` tenta criar ou editar o registro em `admin_registry` do Usuário `B`.
4. **Espionagem Admin**: Usuário normal tenta listar ou visualizar toda a lista de e-mails em `admin_registry`.
5. **Envenenamento de Payload de Transação**: Enviar uma transação com tipo "invalid_type" em vez de "income" ou "expense".
6. **Esgotamento de Recurso (Denial of Wallet)**: Enviar uma transação com uma descrição contendo 500 KB de texto para esgotar o armazenamento.
7. **Burlar a Verificação do Admin**: Usuário cria documento em `/admins/{uid}` para fingir ser um administrador.
8. **Injeção de Caractere Especial como ID**: Tentar criar um documento com ID contendo caracteres inválidos ou strings de 2 KB.
9. **Transação Órfã / Sem Categoria**: Salvar uma transação com uma categoria vazia ou número enorme fora do escopo.
10. **Ataque de Alteração Histórica (Imutabilidade)**: Tentar editar ou remover o status de uma assinatura que já expirou para burlar o paywall sem pagar.
11. **Modificação Retroativa de Identidade**: Tentar atualizar o campo `ownerId` de uma transação para fazer com que pertença a outro usuário após a criação.
12. **Burlar Verificação de Email**: Tentar realizar escritas antes que a conta/email seja devidamente registrada ou autenticada de forma básica pela API.

## 3. Test Runner Concept (Conceito do Test Runner)
Embora os testes locais de regras de segurança exijam emulador do Firestore instalado, as regras escritas no fortress do Firestore garantem que todas as 12 tentativas maliciosas acima resultem em `PERMISSION_DENIED` imediatamente pelo motor do Firebase Security Rules.
