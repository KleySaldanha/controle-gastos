<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Controle de Gastos

Este guia é compartilhado pelos agentes do projeto. Confira no código a versão atual das regras antes de alterá-las. Em revisões, indique arquivo, linha, efeito e teste que demonstram cada achado. Em implementações, explique as mudanças e o que foi validado. Respeite o escopo do pedido e preserve mudanças locais existentes.

### Como pedir ajuda

Os agentes em `.codex/agents/` são especialistas de manutenção. Peça pelo nome no chat do projeto. Uma solicitação de análise não autoriza publicação ou alteração de contas.

| Agente | Exemplo de pedido |
| --- | --- |
| `projeto` | Use o agente projeto para mapear o impacto de adicionar despesas recorrentes e propor um plano. |
| `seguranca` | Use o agente seguranca para revisar o bloqueio de contas inativas no emulador. |
| `banco_dados` | Use o agente banco_dados para verificar se duas abas podem sobrescrever lançamentos. |
| `financeiro` | Use o agente financeiro para conferir se o saldo anual bate com os doze meses. |
| `ui_ux` | Use o agente ui_ux para melhorar o lançamento de despesas pelo celular e testar com teclado. |

Para uma revisão conjunta, nomeie as áreas desejadas e peça uma conclusão consolidada. Exemplo — “Use projeto, financeiro e banco_dados para avaliar compras parceladas. Primeiro apresente o impacto nos saldos e na persistência, sem editar arquivos.”

### Mapa de manutenção

- **Entrada e navegação.** Next.js App Router, React e TypeScript. `app/layout.tsx` monta `providers/app-providers.tsx`. A raiz decide entre login e painel. As páginas em `app/` usam componentes em `features/` para login, cadastro, dashboard, categorias, perfil e administração. As abas Anual, Gráficos, Recebimentos e Investimentos ficam dentro do dashboard.
- **Sessão.** `lib/firebase/client.ts` inicializa o SDK Web. `features/auth/auth-provider.tsx` observa autenticação e perfil. `features/auth/login-form.tsx` trata entrada e cadastro. Perfil altera nome ou senha, com reautenticação para senha. Administração opera em perfis e pode enviar e-mail de redefinição.
- **Dados.** `types/domain.ts` define UserProfile, Category, Entry, Income e FinanceDocument. `users/{uid}` guarda nome, e-mail, papel, situação e data de criação. Papel ausente equivale a usuário comum e active ausente é tratado como ativo pelas regras. `data/{uid}` guarda entries e salary, além dos campos opcionais categories, incomes e incomeCategories. O painel e as categorias acompanham o documento por UID com onSnapshot em features/finance/use-finance.ts. Os formulários preservam a versão inicial. As gravações passam por runTransaction e applyChange em features/finance/finance-changes.ts. Aplique apenas a intenção da edição sobre os dados atuais e teste conflitos em tests/concurrency.test.mjs. TanStack Query controla as mutações e a consulta administrativa. Regras em `firestore.rules` são a autoridade para acesso. Somente o titular ativo acessa suas finanças.
- **Categorias.** A ausência de categories usa DEFAULT_CATEGORIES. Uma lista vazia é uma escolha distinta. Lançamentos referenciam catId e o nome da subcategoria. Ao renomear uma subcategoria, atualize os lançamentos correspondentes da mesma categoria em todos os períodos. Preserve o bloqueio de exclusão de itens com histórico.
- **Cálculos.** Os meses vão de 0 a 11. O filtro -1 representa o ano inteiro. O salário é indexado por ano e mês. Aplicar ao ano grava o valor mensal nos doze meses. Na visão anual, a opção de um mês usa o mês corrente do ano selecionado. Some como despesas apenas categorias com isExpense. O saldo disponível soma salários confirmados e demais recebimentos confirmados menos despesas. No atalho, salaryPending marca meses previstos. Em incomes, Salário usa received e não deve duplicar salary no mesmo mês. Mantenha previstos separados e não duplique resgates ou ganhos da carteira. Em séries, a primeira situação é a escolhida, as demais ocorrências começam previstas e têm IDs próprios. Lançamentos com pending ficam fora das despesas e da carteira até a confirmação. Séries de despesas, aplicações e resgates usam add-series. A reserva padrão entra nas despesas e a categoria invest fica fora. O gráfico de investimentos usa o ID invest. Confirme mudanças em painel, tabela e gráficos.
- **Apresentação.** Tailwind CSS e variáveis em `app/globals.css`. ECharts é carregado no cliente. Evite dependência de APIs do navegador durante a exportação estática.
- **Publicação.** `next.config.ts` usa exportação estática, prefixo `/controle-gastos` e barra final. Use rotas internas sem duplicar o prefixo em Link ou no roteador. GitHub Pages serve `out/` e não executa backend. O pós-build gera links legados, aliases de navegação e .nojekyll. Não edite artefatos de build manualmente. A publicação das regras é independente do workflow em `.github/workflows/deploy.yml`.

### Verificações por impacto

Use Node.js 24 conforme o workflow. Instale com `npm ci` quando necessário. Para alterações de código, escolha as verificações relevantes entre `npm run lint`, `npm run typecheck` e `npm test`. Para rotas, integração ou entrega, rode `npm run build` e depois `node scripts/smoke.mjs`. Confira a exportação com `npm start` em `http://127.0.0.1:3000/controle-gastos/`.

Para perfis e permissões, use `firebase emulators:exec --project demo-controle-gastos --only auth,firestore "node scripts/check-emulators.mjs"`. Para testar o navegador com dados fictícios, siga o README. Um servidor local com a configuração padrão acessa o Firebase real. Verifique o projeto antes de qualquer escrita. Não exponha credenciais privadas ou dados financeiros em exemplos, capturas ou logs.

Distinga resultados locais, emulados e de produção. Um push para main inicia publicação. Faça commit, push, deploy de regras e mutações de produção apenas quando o pedido abranger essas ações.
