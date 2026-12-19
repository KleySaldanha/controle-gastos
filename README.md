# Controle de Gastos

Next.js 16 com exportação estática, TypeScript, Tailwind CSS, TanStack Query, ECharts e Firebase Authentication/Firestore. O site usa o caminho /controle-gastos/ do GitHub Pages. O navegador acessa o Firebase diretamente.

## Executar

Use Node.js 24. Execute npm ci e npm run dev. Acesse http://localhost:3000/controle-gastos/. Para testar a versão estática, execute npm run build e npm start. Abra http://127.0.0.1:3000/controle-gastos/.

As seis variáveis NEXT_PUBLIC_FIREBASE_* são identificadores públicos do app Web e são incorporadas no build. O arquivo lib/firebase/client.ts mantém os valores originais como padrão para o GitHub Actions, onde o .env local não existe. Para outro projeto, configure todas as variáveis antes do build. Nunca inclua uma chave privada ou credencial de serviço no site.

## Antes de publicar

1. Confira os perfis em users/{uid} no console do Firestore. Revise quais contas possuem role igual a admin, especialmente se as regras antigas permitiam modificar o próprio perfil. O primeiro administrador deve ser definido por alguém autorizado no console. O perfil deve ter nome, email e active igual a true.
2. Publique firestore.rules no projeto correto pelo console ou pela CLI com firebase deploy --only firestore:rules --project controle-gastos-48fba. O workflow do Pages não altera o Firebase. As regras são essenciais para impedir a alteração do próprio papel e proteger data/{uid}. Mantenha o login por e-mail/senha habilitado e confira o domínio kleysaldanha.github.io no Authentication.
3. Em Settings → Pages, selecione GitHub Actions. A branch main publica out/ após lint, tipos, testes, build e validação de rotas. Pull requests apenas validam. A publicação pode também ser iniciada manualmente na main.

Os perfis usam role (admin ou user) e active. O administrador pode listar, renomear, promover, desativar e reativar outras contas e solicitar e-mail de redefinição. Somente o titular ativo acessa seus dados financeiros. A desativação bloqueia os dados pelas regras e encerra a sessão no aplicativo. Ela não revoga tokens do Authentication nem altera custom claims. Essas operações exigem um ambiente confiável.

## Testar

Execute npm run lint, npm run typecheck, npm test, npm run build e node scripts/smoke.mjs. O último comando confere a pasta out/ sob o prefixo real e testa os links antigos.

Com Java 22 e Firebase CLI, execute firebase emulators:exec --project demo-controle-gastos --only auth,firestore "node scripts/check-emulators.mjs" para testar permissões com dados fictícios. Para usar o navegador com os emuladores, defina NEXT_PUBLIC_FIREBASE_PROJECT_ID como demo-controle-gastos e NEXT_PUBLIC_FIREBASE_API_KEY como demo-key apenas no processo de build de teste. Use 127.0.0.1 e as portas definidas em firebase.json. Gere novamente o build com as configurações originais antes da publicação.

## Investimentos

No computador, abra Investimentos. No celular, abra Mais e escolha Investimentos.
Escolha o ano no topo e o mês no formulário. Use um nome distinto por ativo e instituição.
O mesmo nome agrega movimentações de categorias diferentes.

- Para começar de hoje, informe o saldo inicial de cada ativo antes das movimentações que vai registrar.
- Para reconstruir o histórico, comece pelo mês mais antigo. No Painel, edite os lançamentos correspondentes e escolha Aplicação. Evite incluir no saldo inicial valores que já serão registrados como aplicações.
- Registre resgates como valores positivos. Para resgatar mais que o saldo estimado por causa de rendimentos, registre primeiro o fechamento do mês e depois o resgate.
- Informe o saldo final do extrato após todas as movimentações de cada mês. Edite o fechamento para corrigir o valor. O rendimento apurado inclui toda variação desde o último saldo informado, inclusive perdas. O total anual agrega os rendimentos nos meses em que foram apurados.
- Apenas aplicações entram nos totais das categorias. A configuração de despesa continua valendo para cada categoria. Os lançamentos antigos ficam fora da carteira até receberem um tipo de investimento.

Em Categorias, marque **Considerar como aplicação por padrão** para iniciar novos lançamentos como aplicações. Reserva Financeira, Objetivos e Investimentos começam com essa opção ativa, inclusive para contas existentes. A escolha é independente de incluir a categoria nas despesas. Você pode selecionar Lançamento comum para uma exceção. Alterar o padrão preserva o histórico e os tipos escolhidos na carteira.

### Fechamento e rentabilidade

O histórico mostra os investimentos pendentes em cada mês, mesmo sem movimentações. Selecione o nome em **Falta atualizar** para preencher o saldo daquele mês. Registre um fechamento de zero ao liquidar a posição. Na distribuição, selecione um investimento para consultar seu histórico. As participações usam os saldos positivos, incluindo estimativas.

O sistema pede revisão quando um lançamento muda um fechamento, reabre o mês ou o resgate supera o saldo conhecido. Também pede confirmação se a diferença do extrato atingir 20% do saldo esperado, ou se houver ganho sobre saldo esperado zero. O limite é um alerta de conferência. A transação verifica novamente o impacto antes de gravar.

- Capital líquido considera saldos iniciais mais aplicações menos resgates desde o início. Pode ser negativo após retirar ganhos.
- Rendimento acumulado é o saldo menos o capital líquido. O rendimento de um fechamento pode abranger vários meses ou anos. Ele é registrado no mês do extrato.
- A rentabilidade mensal é uma estimativa. Pelo método Dietz modificado, divide-se o rendimento pelo saldo anterior mais aberturas e metade do fluxo líquido do mês. Aplicações e resgates são considerados no meio do mês porque não há datas diárias.
- A taxa no ano compõe os fatores mensais desde janeiro ou o início da posição até o mês indicado, sem projetar meses futuros. Uma lacuna entre fechamentos impede calcular o percentual daquele intervalo. O traço indica que não há base positiva ou dados suficientes.
