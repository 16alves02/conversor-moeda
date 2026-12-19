# Conversor de Moeda

Conversor de moeda em português europeu (pt-PT), com base no euro e taxas de
referência diárias do Banco Central Europeu (BCE), obtidas através da API
pública [Frankfurter](https://www.frankfurter.app/) - sem chave de API.

**Demo:** https://conversor-moeda-16alves02.vercel.app

![Vista desktop](https://conversor-moeda-16alves02.vercel.app/screenshot-desktop.png)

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
- Histórico dos últimos 30 dias do par selecionado, com gráfico SVG próprio,
  mínimo/máximo, variação percentual e tabela de valores acessível.
- Grelha com as taxas face ao euro; selecionar uma moeda define-a como
  destino da conversão.
- Estados de carregamento e de erro claros, com botão para tentar novamente.
  Sem resposta da API não há conversão - nunca são inventadas taxas.
- Formatação de moeda, taxas e datas com `Intl` em `pt-PT`.
- Interface responsiva e acessível por teclado: etiquetas associadas,
  foco visível, `aria-live` no resultado, gráfico com resumo em texto e
  tabela equivalente, respeito por `prefers-reduced-motion`.

## Identidade visual

A linguagem visual segue o portefólio
[16alves02.pages.dev](https://16alves02.pages.dev/): editorial claro, fundo
creme `#FDFDF1` / `#fafaf8`, tinta quase preta `#191919`, laranja `#ff6a2a`
e `#FF6B00` como acento e cinzentos quentes `#aaa9a1` nos filetes. O
resultado da conversão vive num bloco de tinta com o valor em creme, para
contraste forte. Para texto pequeno a laranja usa-se um tom escurecido do
mesmo laranja, de forma a manter contraste AA sobre o creme.

## Decisões técnicas

- **React + TypeScript (strict) + Vite**, sem biblioteca de gráficos nem de
  estilos: o gráfico é SVG gerado por uma função pura testada, e o CSS é um
  único ficheiro com variáveis de cor.
- **Um só pedido para as taxas atuais**: `GET /latest?from=EUR` devolve todas
  as taxas por 1 EUR; qualquer par (ex.: USD -> GBP) é calculado por
  cruzamento, sem pedidos extra ao mudar de moeda.
- **Histórico por par**: `GET /<inicio>..<fim>?from=<origem>&to=<destino>`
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
- Nota: à data de escrita, `api.frankfurter.app` redireciona (HTTP 301) para
  `api.frankfurter.dev/v1`; o `fetch` segue o redirecionamento e a resposta
  mantém o mesmo formato e CORS aberto.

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
estatísticas do histórico e geometria do gráfico. Os testes não fazem
pedidos de rede.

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
    currency.test.ts       testes Vitest da lógica pura
    api.ts                 pedidos à API Frankfurter e URLs
  styles.css               identidade editorial clara (creme, tinta, laranja)
  main.tsx                 ponto de entrada
```
