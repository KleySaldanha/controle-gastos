# Controle de Gastos

Acompanhe quanto da renda já foi comprometida, para onde foi o dinheiro e quanto os investimentos renderam. Uma aplicação pode entrar no orçamento e na carteira com um único lançamento.

**[Abrir o aplicativo](https://kleysaldanha.github.io/controle-gastos/)** · [Ver publicações](https://github.com/KleySaldanha/controle-gastos/actions/workflows/deploy.yml) · [Versão do pacote 2.0.0](package.json)

[Guia de uso](#guia-de-uso) · [Recebimentos](#recebimentos) · [Investimentos](#investimentos) · [Desenvolvimento](#desenvolvimento) · [Arquitetura](#arquitetura) · [Testes](#testes) · [Publicação](#publicacao) · [Agentes](#agentes) · [Histórico](#historico)

![Painel de dezembro com R$ 7.000 recebidos, R$ 3.100 de despesas e saldo de R$ 3.900](docs/imagens/painel.png)

*Todas as capturas usam uma conta fictícia nos emuladores do Firebase. As telas de celular foram obtidas no Chrome com toque e resolução de 390 × 860.*

## Guia de uso

### Primeiro acesso e orçamento mensal

1. Em **Criar conta**, informe nome, e-mail e senha. Se já tiver cadastro, entre com e-mail e senha. A tela de entrada também permite solicitar a recuperação da senha por e-mail.
2. Em **Recebimentos**, escolha o ano e o mês. Se tiver salário, use **Definir salário**. A opção de aplicar ao ano repete o valor e a situação nos 12 meses e pode substituir salários já cadastrados. Para alterar só um mês, selecione esse mês antes de editar.
3. Use **Novo lançamento** ou o botão **+** no celular. Escolha **Recebimento**, **Despesa** ou **Investimento** e preencha os campos do formulário. Confira mês e valor em reais antes de salvar. A descrição é opcional.
4. Em **Mais recentes**, use **Ver todos** para pesquisar. O lápis edita e a lixeira solicita confirmação. Se outra aba tiver alterado o mesmo registro, revise os dados atuais antes de confirmar.
5. Compare períodos no painel ou escolha todos os meses para somar o ano. O botão do olho oculta valores e o botão de tema alterna entre claro e escuro.

### Lançamentos recorrentes

Em **Novo lançamento**, escolha **Despesa** ou **Investimento**. Selecione **Mensal** ou **Anual** em **Repetição** e informe o mês e o ano limite. Confira a quantidade e o total antes de salvar. O valor informado se repete integralmente por ocorrência, até 120 vezes.

A situação escolhida vale para a primeira ocorrência. As próximas ficam em **Lançamentos previstos** no painel do período. Para confirmar, edite a ocorrência, escolha **Realizado** e salve. Só então ela passa a afetar os totais. Editar ou excluir uma ocorrência preserva as demais. Aplicações e resgates aceitam repetição. Saldos iniciais e fechamentos são individuais.

## Recebimentos

No painel, toque no valor de **Recebimentos** para abrir as entradas do período. A tela também está no menu lateral e em **Mais → Recebimentos** no celular.

![Resumo dos recebimentos, com salário, trabalho extra e aluguel previsto](docs/imagens/recebimentos.png)

1. Em **Novo recebimento → Salário**, escolha **Previsto** ou **Recebido**. Use **Outro salário** para uma segunda fonte no mesmo mês. Salários antigos começam como recebidos. Na lista, use **Voltar para previsto** ou **Marcar como recebido** para alterar apenas aquele mês. Você pode editá-lo, repetir o valor nos 12 meses ou excluir apenas o mês selecionado. Não o registre de novo em **Outro salário**.
2. Use **Novo recebimento** para inserir cada renda adicional, mesmo em um mês sem salário. Informe categoria, fonte pagadora, valor, mês e ano. A descrição é opcional. Em **Gerenciar categorias**, crie ou renomeie suas próprias categorias. Itens em uso não podem ser excluídos.
3. Escolha **Recebido** se o dinheiro já entrou ou **Previsto** se ainda estiver esperando. Valores previstos aparecem em **A receber** e ficam fora do saldo. Use **Marcar como recebido** para confirmar a entrada ou **Voltar para previsto** para desfazer essa confirmação.
4. Para uma série mensal ou anual, defina o mês e o ano limite. A prévia mostra a quantidade e o valor total. São até 120 ocorrências por série. A situação escolhida vale para a primeira, e as demais ficam previstas. Edições e exclusões afetam só a ocorrência selecionada.
5. Use a busca e o filtro de situação para localizar valores. O resumo mantém os totais do período. Em **Todos os meses**, cada ocorrência e cada salário aparecem no respectivo mês.

**Dividendos e juros.** Registre como renda somente valores efetivamente pagos em conta. Ganhos mantidos na carteira e resgates não geram recebimentos automáticos. A conferência de lançamentos manuais cabe a quem registra.

### Categorias de despesas e aplicações

No celular, abra **Mais → Categorias**. Crie a categoria, escolha a cor e adicione pelo menos uma subcategoria para lançar valores. Use as setas para ordenar. Renomear uma subcategoria atualiza os lançamentos vinculados em todos os períodos. A exclusão de itens com histórico é bloqueada.

As duas opções de cada categoria são independentes. **Incluir no total de despesas** reduz o saldo disponível. **Considerar como aplicação por padrão** preenche o tipo de novos lançamentos. Para uma exceção, selecione **Lançamento comum** antes de salvar.

| Categoria original | Entra nas despesas | Começa como aplicação |
| --- | :---: | :---: |
| Gastos Fixos | Sim | Não |
| Gastos Variáveis | Sim | Não |
| Reserva Financeira | Sim | Sim |
| Objetivos | Sim | Sim |
| Investimentos | Não | Sim |

Esses padrões também valem para as categorias originais de contas antigas sem preferência salva. Alterar a preferência de aplicação preserva os lançamentos existentes. Alterar a inclusão nas despesas muda os totais dos períodos que usam essa categoria.

### Como conferir o painel

No exemplo de dezembro, os gastos fixos de R$ 1.695, os variáveis de R$ 905 e a aplicação de R$ 500 na reserva totalizam **R$ 3.100 de despesas**. Somando R$ 6.500 de salário e R$ 500 de trabalho extra, os recebimentos são R$ 7.000. O saldo disponível é **R$ 3.900** e o comprometimento é **44,3%**. O aluguel previsto de R$ 800 ainda não entra nessa conta.

A aplicação de R$ 300 no Tesouro Selic pertence à categoria Investimentos e fica fora das despesas. Ela entra no **total alocado**, que soma R$ 3.400. O saldo disponível é o total recebido menos as despesas.

### Visão anual e gráficos

| Anual | Gráficos | Investimentos |
| :---: | :---: | :---: |
| ![Resumo anual com os saldos de cada mês](docs/imagens/anual.png) | ![Distribuição das alocações e recebimentos por fonte](docs/imagens/graficos.png) | ![Carteira em tema escuro com dois fechamentos completos](docs/imagens/investimentos.png) |

- **Anual** reúne salário, outras receitas, valores previstos, despesas e saldo dos 12 meses. Expanda um mês no celular ou use **Comparar meses** para ver a tabela por categoria e subcategoria.
- **Gráficos** mostra a participação de cada fonte pagadora, a evolução da renda, o comparativo com despesas e o saldo mensal. A média usa os meses decorridos desde janeiro, incluindo o mês atual e meses sem renda. Para anos anteriores, considera os 12 meses. Não há média para anos futuros. Abra **Consultar valores por mês** para ler os números em tabela.
- **Alocações na categoria Investimentos** acompanha o acumulado dessa categoria no ano. Para ver ganhos, perdas e aplicações de outras categorias, abra **Investimentos**.

### Perfil e administração

Em **Perfil**, altere o nome ou informe a senha atual e confirme a nova senha. A troca de senha exige reautenticação. Em um dispositivo compartilhado, use **Sair** ao terminar.

**Usuários** aparece para administradores. Selecione outra conta para renomear, conceder ou remover o papel de administrador, desativar, reativar ou solicitar um e-mail de redefinição. O acesso administrativo aos perfis não dá acesso à carteira de terceiros.

## Investimentos

Abra **Investimentos** na lateral ou **Mais → Investimentos** no celular. Escolha o ano no topo e o mês no formulário. Use um nome distinto por ativo e instituição, como “CDB Banco A”. O mesmo nome reúne movimentações de várias categorias. O sistema ignora diferenças de maiúsculas e espaços repetidos.

![Carteira com capital líquido, ganhos, rentabilidade e participação de cada ativo](docs/imagens/carteira.png)

### Da primeira aplicação ao fechamento

| Operação | O que informar | Efeito |
| --- | --- | --- |
| Saldo inicial | Posição antes das movimentações do primeiro mês | Define o capital existente uma única vez por ativo |
| Aplicação | Valor acrescentado e investimento de destino | Aumenta a posição e segue a regra de despesa da categoria |
| Resgate | Valor retirado, sempre positivo | Reduz a posição sem alterar o salário nem as despesas |
| Saldo final do mês | Saldo total do extrato após os movimentos | Apura o ganho ou a perda e estabelece a base seguinte |

**Para começar hoje**, registre o saldo inicial antes das operações que pretende acompanhar. **Para reconstruir o histórico**, comece no mês mais antigo e edite os lançamentos no painel, marcando **Aplicação** e indicando o ativo. Evite incluir os mesmos aportes no saldo inicial e nos lançamentos.

O saldo é atualizado manualmente. Em **Falta atualizar**, selecione um ativo para abrir o fechamento daquele mês. Informe zero quando liquidar a posição. Se o resgate superar o saldo conhecido por causa de ganhos, registre primeiro o saldo final do extrato e depois o resgate. Confira a revisão antes de salvar.

- **Pendente** indica que ainda faltam todos os extratos do mês. **Parcial** mostra quantos ativos foram atualizados. **Completo** indica que todos os ativos daquele mês foram fechados.
- Há um fechamento por ativo e mês. Para corrigir o valor, edite o registro existente. Alterações que afetam fechamentos, inclusive retroativas, podem exigir confirmação. O sistema recalcula o impacto ao salvar.
- O aviso também aparece quando a diferença absoluta atinge **20% do saldo esperado**, quando há ganho sobre saldo esperado zero ou quando o resgate supera o saldo coberto por um fechamento. Esse limite serve para revisar os números.
- Selecione um ativo na distribuição ou no filtro **Carteira** para consultar o histórico individual. Os percentuais de participação usam os saldos positivos, inclusive os estimados. Volte a **Todos os investimentos** para ver o conjunto.

### Como conferir os rendimentos

Na captura da carteira, o saldo inicial de R$ 8.000 mais R$ 9.600 em aplicações, sem resgates, resulta em **R$ 17.600 de capital líquido**. O patrimônio de R$ 18.842 inclui **R$ 1.242 de rendimento acumulado**. O gráfico compara patrimônio e capital líquido ao longo do ano.

| Indicador | Cálculo |
| --- | --- |
| Saldo esperado | Saldo anterior + aberturas + aplicações − resgates |
| Rendimento do fechamento | Saldo informado − saldo esperado |
| Capital líquido | Saldos iniciais + aplicações − resgates desde o início |
| Rendimento acumulado | Patrimônio − capital líquido |
| Rentabilidade mensal estimada | Rendimento ÷ (saldo anterior + aberturas + metade do fluxo líquido mensal) × 100 |

**Exemplo com resgate.** Começando com R$ 1.000, aplicando R$ 300 e resgatando R$ 100, o saldo esperado é R$ 1.200. Um fechamento de R$ 1.310 representa ganho de R$ 110. A base ponderada é R$ 1.100 e a taxa mensal estimada é **10%**. Se o próximo mês cair 10% sem novos fluxos, o saldo será R$ 1.179 e o retorno composto será **−1%**.

O método Dietz modificado considera aplicações e resgates no meio do mês porque o sistema não registra datas diárias. A taxa no ano compõe os fatores mensais consecutivos desde janeiro ou o início da posição até o mês indicado. Não há projeção dos meses futuros.

Sem fechamento, o saldo é estimado pelas movimentações. O próximo extrato pode concentrar ganhos de vários meses ou anos. O valor em reais é reconhecido no mês do extrato e o histórico indica o intervalo. O traço (—) sinaliza dados insuficientes ou base não positiva. Retirar ganhos pode deixar o capital líquido negativo.

## Desenvolvimento

Use **Node.js 24** e npm, como no [workflow](.github/workflows/deploy.yml). Execute os comandos na raiz do projeto.

```sh
git clone https://github.com/KleySaldanha/controle-gastos.git
cd controle-gastos
npm ci
```

> [!IMPORTANT]
> O [cliente Firebase](lib/firebase/client.ts) contém a configuração pública original como padrão. Mesmo um servidor local pode acessar o Firebase real. Para experimentar com dados fictícios, siga as instruções de [testes com emuladores](#testes) antes de criar uma conta.

Para usar outro projeto, habilite o login por e-mail e senha, configure o Firestore e copie [.env.example](.env.example) para `.env.local`. Preencha as seis variáveis antes de iniciar o servidor ou gerar o build.

| Variável | Campo do aplicativo Web no Firebase |
| --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | `apiKey` |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | `authDomain` |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | `projectId` |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | `storageBucket` |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId` |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | `appId` |

Os valores públicos são incorporados à aplicação no build. Não inclua chaves privadas, tokens ou contas de serviço. O GitHub Actions não lê seu arquivo local. Se mudar de projeto, revise também a configuração usada pelo workflow.

| Objetivo | Comando | Endereço |
| --- | --- | --- |
| Desenvolver | `npm run dev` | [localhost](http://localhost:3000/controle-gastos/) |
| Conferir a exportação | `npm run build` e depois `npm start` | [Servidor estático](http://127.0.0.1:3000/controle-gastos/) |

## Arquitetura

O **Next.js 16** exporta páginas estáticas do App Router. O GitHub Pages serve HTML, JavaScript e CSS. No navegador, **React 19** e **TypeScript** implementam a interface, **Tailwind CSS 4** e variáveis CSS definem a apresentação e **ECharts** desenha os gráficos. A aplicação acessa o Firebase diretamente.

```text
app/                       Rotas, layout, metadados e estilos
providers/                 Provedores de sessão e TanStack Query
features/
  auth/ profile/ admin/    Cadastro, sessão, perfil e usuários
  dashboard/               Painel, formulários e carteira
  finance/                 Cálculos, transações e sincronização
  categories/              Categorias e subcategorias
  annual/ charts/          Visão anual e gráficos
  ui/                      Navegação, diálogos e preferências
lib/firebase/              SDK Web e conexão aos emuladores
types/                     Contratos dos documentos e lançamentos
public/                    Recursos estáticos, inclusive o ícone
scripts/                   Pós-build, servidor e verificações
tests/                     Regras financeiras e concorrência
.codex/agents/             Especialistas de manutenção
.github/workflows/         Validação e publicação
```

A [raiz](app/page.tsx) direciona a sessão para login ou painel. As telas Anual, Gráficos, Recebimentos e Investimentos compartilham o [dashboard](features/dashboard/dashboard-client.tsx) e usam os fragmentos `#anual`, `#graficos`, `#recebimentos` e `#investimentos`. O [layout](app/layout.tsx) monta os [provedores](providers/app-providers.tsx).

### Modelo de dados

O UID vem do Firebase Authentication. O Firestore guarda dois documentos por usuário, conforme os [tipos de domínio](types/domain.ts). As senhas ficam no Authentication.

| Documento ou campo | Estrutura e finalidade |
| --- | --- |
| `users/{uid}` | `name`, `email`, `role`, `active` e `createdAt`. Nas regras, a ausência de papel equivale a usuário comum e a ausência de situação equivale a ativo. |
| `data/{uid}.salaryPending` | Situação do salário do atalho por ano e mês. Ausência indica recebido. |
| `data/{uid}.salary` | Mapa de ano e mês para salário mensal em reais. Janeiro é `0`, dezembro é `11`. O filtro `-1` representa o ano inteiro somente na interface. |
| `data/{uid}.incomes` | Lista opcional de entradas adicionais com `id`, `category`, `source`, `desc`, `year`, `month`, `value`, `received` e `series` opcional. Cada ocorrência tem seu próprio ID. O lote é gravado em uma transação. |
| `data/{uid}.incomeCategories` | Nomes das categorias personalizadas de entrada. Renomear atualiza as referências. Documentos antigos sem esses campos continuam válidos. |
| `data/{uid}.categories` | Lista opcional com `id`, `name`, `color`, `bg`, `isExpense`, `defaultDeposit` opcional e `subcats`. Campo ausente usa os [padrões](features/finance/constants.ts). Uma lista vazia permanece vazia. |
| `data/{uid}.entries` | Lista com `id`, `year`, `month`, `catId`, `subcat`, `desc` e `value` em reais. A categoria é referenciada pelo ID e a subcategoria pelo nome. |
| `entries[].movement` e `asset` | Campos opcionais. `opening`, `deposit`, `withdraw` e `closing` representam abertura, aplicação, resgate e fechamento. Tipo vazio ou ausente indica lançamento comum. |

Os [cálculos do orçamento](features/finance/calculations.ts) somam em centavos. A [carteira](features/finance/finance-changes.ts) também apura em centavos e deriva as posições do histórico. Não há uma segunda coleção de investimentos.

### Como duas abas salvam alterações

1. O [provedor de autenticação](features/auth/auth-provider.tsx) acompanha a sessão e o perfil. O [hook financeiro](features/finance/use-finance.ts) recebe o documento por UID via `onSnapshot` e preserva a versão inicial do formulário.
2. O TanStack Query controla as mutações e a consulta administrativa. O [repositório](features/finance/finance-repository.ts) lê a versão mais recente dentro de `runTransaction`.
3. `applyChange` reaplica a alteração solicitada, verifica conflitos e revalida a confirmação financeira. A transação grava os campos afetados. Alterações incompatíveis exigem revisão pelo usuário.

## Testes

```sh
npm run lint
npm run typecheck
npm test
npm run build
node scripts/smoke.mjs
```

Os [testes automatizados](tests/) cobrem cálculos, centavos, categorias, concorrência, fechamento e rentabilidade. A [verificação da exportação](scripts/smoke.mjs) confere rotas, aliases antigos, ícone, recursos estáticos e ausência de acesso ao arquivo de ambiente.

### Firebase local

Com Java 22 e a CLI do Firebase disponíveis, execute o [teste de permissões](scripts/check-emulators.mjs) com dados fictícios.

```sh
firebase emulators:exec --project demo-controle-gastos --only auth,firestore "node scripts/check-emulators.mjs"
```

Para testar a interface, mantenha os emuladores abertos em um terminal.

```sh
firebase emulators:start --project demo-controle-gastos --only auth,firestore
```

Em outro terminal PowerShell, gere a versão de demonstração. As variáveis abaixo valem apenas nessa sessão.

```powershell
$env:NEXT_PUBLIC_FIREBASE_PROJECT_ID = 'demo-controle-gastos'
$env:NEXT_PUBLIC_FIREBASE_API_KEY = 'demo-key'
npm run build
npm start
```

Abra **[127.0.0.1:3000/controle-gastos/](http://127.0.0.1:3000/controle-gastos/)**. O cliente exige esse endereço e o projeto de demonstração para conectar às portas de Auth (`19099`) e Firestore (`18080`) definidas em [firebase.json](firebase.json). Encerre os processos e gere outro build em um terminal novo para voltar à configuração original.

**Roteiro de verificação.** Em tela grande e celular, cadastre uma conta fictícia, salve um salário, lance despesas e uma aplicação. Confira o saldo em Anual, feche dois ativos em etapas e verifique a mudança de parcial para completo. Edite uma aplicação anterior, revise o aviso e confira a sincronização em outra aba.

<a id="publicacao"></a>
## Publicação e permissões

1. **Firebase.** Habilite e-mail e senha e confira o domínio autorizado `kleysaldanha.github.io`. Uma pessoa autorizada deve definir o primeiro administrador no console. Revise os perfis em `users/{uid}`, especialmente os que tenham `role` igual a `admin`. Confira nome, e-mail e situação ativa.
2. **Firestore.** Revise as [regras](firestore.rules) e teste-as nos emuladores. A publicação das regras é independente do Pages. Somente para uma atualização autorizada no projeto original, use `firebase deploy --only firestore:rules --project controle-gastos-48fba`.
3. **GitHub Pages.** Em **Settings → Pages**, selecione **GitHub Actions**. Pull requests executam as validações. Um push na `main` ou uma execução manual nessa branch publica `out/` após aprovação do build.
4. **Conferência.** Verifique o commit no [GitHub Actions](https://github.com/KleySaldanha/controle-gastos/actions/workflows/deploy.yml), abra o site e recarregue uma rota interna. Para testar gravações em produção, use somente uma conta de teste autorizada e remova seus dados ao final.

A [configuração do Next.js](next.config.ts) usa exportação estática, o prefixo `/controle-gastos` e barra final. Use rotas internas sem repetir o prefixo em `Link` ou no roteador. O [pós-build](scripts/pages.mjs) cria redirecionamentos legados, aliases de navegação e `.nojekyll`. Gere novamente a exportação em vez de editar `out/` à mão.

**Limites de acesso.** O titular ativo pode alterar o próprio nome e acessar suas finanças. O administrador ativo pode listar perfis e alterar nome, papel ou situação de outras contas. A desativação bloqueia os dados financeiros pelas regras e encerra a sessão no aplicativo. Revogar tokens do Authentication e alterar custom claims são operações separadas e exigem um ambiente confiável.

## Agentes

Os cinco agentes do Codex usam o [guia de manutenção](AGENTS.md). Para solicitar uma revisão no chat do projeto, indique o agente, a tarefa e o que deve ser validado.

| Agente | Especialidade | Exemplo de pedido |
| --- | --- | --- |
| [projeto](.codex/agents/projeto.toml) | Integração, regressões e GitHub Pages | Use projeto para avaliar o impacto de uma nova rota na exportação. |
| [seguranca](.codex/agents/seguranca.toml) | Autenticação, permissões e privacidade | Use seguranca para testar o bloqueio de contas inativas no emulador. |
| [banco_dados](.codex/agents/banco_dados.toml) | Firestore, cache e concorrência | Use banco_dados para simular duas abas editando o mesmo lançamento. |
| [financeiro](.codex/agents/financeiro.toml) | Orçamento, carteira e rentabilidade | Use financeiro para conferir o rendimento após um resgate parcial. |
| [ui_ux](.codex/agents/ui_ux.toml) | Navegação, responsividade e acessibilidade | Use ui_ux para testar o fechamento com teclado e no celular. |

<a id="historico"></a>
## Histórico de versões e melhorias

A versão declarada em [package.json](package.json) é **2.0.0**. A tabela identifica os marcos pelos commits que os introduziram.

| Commit | Mudança |
| --- | --- |
| [a3beb15](https://github.com/KleySaldanha/controle-gastos/commit/a3beb15a8ca20f48f3904401820ed1ddec28e129) | Fechamentos, alertas, rentabilidade estimada e cálculos em centavos. |
| [be805ab](https://github.com/KleySaldanha/controle-gastos/commit/be805ab21f2d5834795cf8602570598f32ac98cd) | Ícone da aba no caminho do GitHub Pages. |
| [a10157d](https://github.com/KleySaldanha/controle-gastos/commit/a10157d6395b1555fd2d40fce4589ae96ab1699a) | Aplicação por padrão configurável por categoria. |
| [414c7ad](https://github.com/KleySaldanha/controle-gastos/commit/414c7ad1d8716182fe53f24822f92d93fef977d7) | Carteira, aplicações, resgates e evolução mensal. |
| [4568435](https://github.com/KleySaldanha/controle-gastos/commit/4568435a599bc69057ea4354264100cdf44446bb) | Painel responsivo, acessibilidade e navegação. |
| [7762658](https://github.com/KleySaldanha/controle-gastos/commit/77626581c3f93ecc3b28f17195bd3c9f06c20f32) | Transações e sincronização em tempo real entre abas. |
| [f30afe8](https://github.com/KleySaldanha/controle-gastos/commit/f30afe867a4cb77bfc28c6ca848dda2cc14c4410) | Cinco agentes especializados e guia do domínio. |
| [fd1af16](https://github.com/KleySaldanha/controle-gastos/commit/fd1af1620446febeddd6d9db067ced94e2054683) | Migração para Next.js estático com Firebase e GitHub Pages. |
