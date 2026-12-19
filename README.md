# Conversor de Moeda

Conversor de moeda em português europeu (pt-PT), com base no euro e taxas de
referência diárias do Banco Central Europeu (BCE), obtidas através da API
pública [Frankfurter](https://frankfurter.dev/) em
`api.frankfurter.dev/v1` - sem chave de API.

**Demo:** https://conversor-moeda-16alves02.vercel.app

![Vista desktop](https://conversor-moeda-16alves02.vercel.app/screenshot-desktop.png)

![Desktop view in English](https://conversor-moeda-16alves02.vercel.app/screenshot-desktop-en.png)

**PT/EN:** interface bilingue com interruptor PT/EN no cabeçalho - a escolha
fica guardada no navegador e pode ser partilhada por link com `?lang=en` ou
`?lang=pt`. / Bilingual interface with a PT/EN switch in the header - the
choice is stored in the browser and can be shared by link with `?lang=en` or
`?lang=pt`.

![Vista mobile](https://conversor-moeda-16alves02.vercel.app/screenshot-mobile.png)

## O problema

Quem viaja, compra em lojas estrangeiras ou recebe pagamentos noutra moeda
precisa de uma resposta rápida e fiável a "quanto é isto em euros?" - ou o
inverso. Muitos conversores escondem a data e a origem da taxa, misturam
cotações comerciais com margens não declaradas ou apresentam números sem
contexto. Este projeto faz o contrário: mostra sempre a taxa unitária, a
data a que ela se refere e a fonte, e recusa-se a mostrar qualquer valor
quando a fonte não responde.

## Funcionalidades

- Conversão entre 16 moedas (EUR, USD, GBP, CHF, JPY, BRL, CAD, AUD, SEK,
  PLN, DKK, NOK, CZK, HUF, NZD e CNY), em qualquer par, por cruzamento via
  EUR.
- Montante com formato português (`1.234,56` ou `12,50`) e montantes rápidos.
- Inversão de moedas num clique.
- Taxa unitária nos dois sentidos (ex.: `1 EUR = 1,0704 USD` e o inverso) e
  data das taxas tal como vem da fonte.
- Histórico dos últimos 30 dias do par selecionado, com gráfico SVG próprio
  com eixos (valores à esquerda, datas em baixo), mínimo e máximo anotados no
  traço, último valor, variação percentual e tabela de valores acessível.
- Fita de cotações face ao euro com carimbo da data do BCE e quadro denso de
  cotações (1 € = e a conta ao contrário, 1 unidade em €); carregar numa
  moeda, na fita ou no quadro, define-a como destino da conversão.
- Estados de carregamento e de erro claros, com botão para tentar novamente.
  Sem resposta da API não há conversão - nunca são inventadas taxas.
- **PT/EN real:** todas as strings e nomes de moedas traduzidos, BCE/ECB
  conforme o idioma, e formatação de moeda, taxas e datas com `Intl` em
  `pt-PT` ou `en-GB`.
- Interface responsiva e acessível por teclado: etiquetas associadas,
  foco visível, `aria-live` no resultado, gráfico com resumo em texto e
  tabela equivalente, respeito por `prefers-reduced-motion`.

## Identidade visual

Mesa de câmbio impressa, sem pastiche de jornal: papel cinzento-esverdeado
`#e8ece7`, tinta verde-quase-preta `#16211c` e verde-mesa `#0e332c`, sem
dourado decorativo, gradientes, vidro, brilho ou cartões com sombra e cantos
arredondados. O conversor vem primeiro, em linhas de razão (campos só com
filete inferior, montantes rápidos como ligações de texto, botão "inverter"
retangular); o resultado é o único bloco escuro da página, com o valor à
esquerda e a ficha da taxa à direita (taxa usada, taxa na volta, data,
margem bancária não incluída). Ao lado, em coluna mais estreita, o quadro
denso de cotações em tabela a sério; o histórico fica sobre papel, com eixos
e extremos anotados. A data das taxas aparece num carimbo junto ao nome e
na fita de cotações, e os números são sempre tabulares.

## Decisões técnicas

- **React + TypeScript (strict) + Vite**, sem biblioteca de gráficos nem de
  estilos: o gráfico é SVG gerado por uma função pura testada, e o CSS é um
  único ficheiro com variáveis de cor.
- **Um só pedido para as taxas atuais**:
  `GET https://api.frankfurter.dev/v1/latest?base=EUR` devolve todas as
  taxas por 1 EUR; qualquer par (ex.: USD -> GBP) é calculado por
  cruzamento, sem pedidos extra ao mudar de moeda.
- **Histórico por par**:
  `GET https://api.frankfurter.dev/v1/<inicio>..<fim>?base=<origem>&symbols=<destino>`
  para os últimos 30 dias, para a série corresponder exatamente ao par
  escolhido.
- **Lógica pura isolada** em `src/lib/currency.ts` (conversão, inversão,
  parsing do montante, formatação, validação das respostas da API,
  estatísticas e geometria do gráfico), sem rede nem DOM. O acesso à rede
  vive em `src/lib/api.ts` e valida a forma da resposta antes de a entregar
  à interface.
- **Validação defensiva**: taxas não numéricas, negativas ou em falta são
  descartadas ou resultam em erro visível; a interface nunca apresenta um
  número que não venha da fonte.
- **`base: './'` no Vite**, para o build funcionar servido a partir de
  qualquer subpasta de um alojamento estático.
- **Endpoint direto, nunca o domínio antigo**: `api.frankfurter.app`
  responde HTTP 301 para `api.frankfurter.dev/v1` sem cabeçalhos CORS no
  redirecionamento, e o browser bloqueia o `fetch` cross-origin - era esta
  a causa de o conversor deixar de funcionar. O endpoint novo responde 200
  com `access-control-allow-origin: *` e o mesmo formato JSON. Há um teste
  de regressão que impede voltar ao domínio `.app` ou aos parâmetros
  antigos `from`/`to` (agora `base`/`symbols`).

## Escolha da API de taxas

Comparação feita ao vivo a 19 de dezembro de 2026, entre APIs sem chave:

- **Frankfurter (`api.frankfurter.dev/v1`) - escolhida.** Taxas de
  referência oficiais do BCE, CORS aberto (`access-control-allow-origin: *`),
  histórico por par (últimos 30 dias num só pedido), sem chave nem limites
  de chave e com manutenção ativa. O cabeçalho `deprecation` da v1 aponta
  para uma v2 futura (`api.frankfurter.dev/v2/rates`); quando a v1 for
  desligada, a migração é trocar a base e rever o formato.
- **open.er-api.com** - funciona com CORS, mas não tem histórico e os termos
  do plano gratuito exigem atribuição.
- **exchangerate.host** - deixou de ser API gratuita aberta; passou a
  documentação apilayer com chave.
- **fawazahmed0/currency-api (via CDN)** - funciona, mas mistura
  criptomoedas no mesmo catálogo e não oferece histórico simples por par.

Tradeoff aceite: as taxas são as de referência do BCE, publicadas em dias
úteis - **não são cotações em tempo real**. Em troca ganha-se uma fonte
oficial, estável e sem chave. A interface mostra sempre a data das taxas,
para nunca parecer que um valor de sexta-feira é "de agora" ao domingo.

## Como correr

Requer Node.js 20 ou superior.

```bash
npm install
npm run dev
```

Depois abre o endereço que o Vite indicar (por omissão,
`http://localhost:5173`).

Para gerar a versão de produção:

```bash
npm run build
npm run preview   # opcional: servir o build localmente
```

## Testes

```bash
npm test          # Vitest, uma passagem
npm run test:watch
npm run typecheck # tsc --noEmit, modo strict
```

Os testes cobrem a lógica pura: conversão (a partir de EUR, para EUR e por
cruzamento), inversão de moedas, parsing de montantes em formato português,
formatação `pt-PT`, parsing das respostas de taxas e de histórico (incluindo
respostas malformadas), intervalo de 30 dias, construção dos URLs,
estatísticas do histórico e geometria do gráfico. Incluem ainda a regressão
do endpoint (nunca `api.frankfurter.app`, sempre `base`/`symbols`) e testes
do acesso à rede com `fetch` simulado: sucesso, falha de rede, erro HTTP e
resposta ilegível têm de dar dados validados ou erro claro em pt-PT, nunca
taxas inventadas. Os testes não fazem pedidos de rede reais.

## Limitações

- As taxas são as **taxas de referência diárias do BCE**, publicadas em dias
  úteis (normalmente ao fim da tarde). **Não são cotações em tempo real** e
  ao fim de semana ou em feriados a data mostrada é a do último dia útil.
- São taxas de referência para fins informativos: bancos, casas de câmbio e
  processadores de pagamento aplicam a sua própria margem, por isso o valor
  final de uma troca real será diferente.
- O leque de moedas é o subconjunto suportado pelo BCE exposto na interface
  (16 moedas); moedas fora das taxas de referência do BCE não estão
  disponíveis.
- A aplicação depende da disponibilidade da API Frankfurter. Se ela falhar,
  a interface mostra o erro e não apresenta conversões.

## Estrutura

```
src/
  App.tsx                  interface e estados (carregamento, erro, dados)
  components/
    HistoryChart.tsx       gráfico SVG do histórico de 30 dias
  lib/
    currency.ts            lógica pura: conversão, formatação, parsing
    i18n.ts                dicionários PT/EN, ?lang= e persistência
    currency.test.ts       testes Vitest da lógica pura
    api.ts                 pedidos à API Frankfurter e URLs
    api.test.ts            fetch simulado: sucesso e falhas
  styles.css               mesa de câmbio impressa (papel, tinta, verde-mesa)
  main.tsx                 ponto de entrada
```
