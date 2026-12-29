# Case NewPort Group: Monitoramento de Fundos Imobiliários

Resolução do case proposto pela NewPort Group, gestora de fundos imobiliários (FIIs).

## O que o case pede

1. Montar um painel que se atualize todo mês com vacância, ABL, todos os imóveis, WAULT e LTV de cada fundo.
2. Gerar um alerta quando algum desses indicadores variar mais de 5% ou quando for publicado um fato relevante.
3. Calcular o valor/m² de todos os fundos de tijolo.
4. Para os fundos de crédito, propor e calcular uma métrica comparável ao valor/m².

| Tópico | Situação |
|---|---|
| 1. Painel mensal | Conceituação |
| 2. Alertas | Não iniciado |
| 3. Valor/m² dos fundos de tijolo | Não iniciado |
| 4. Métrica para fundos de crédito | Não iniciado |

## Tópico 1: as métricas do painel

**Fundos de tijolo** investem em imóveis físicos, como galpões, lajes corporativas e shoppings, e recebem principalmente aluguel. **Fundos de crédito** (ou de papel) investem em dívida imobiliária, principalmente CRIs (Certificados de Recebíveis Imobiliários), e recebem juros e correção monetária.

Essa diferença define quais métricas se aplicam a cada fundo:

| Métrica | Pergunta que responde | Tijolo | Crédito |
|---|---|:---:|:---:|
| ABL | Quanto espaço o fundo tem para alugar? | Sim | Não |
| Imóveis | Onde está esse espaço e quão concentrado é? | Sim | Só como garantia dos CRIs |
| Vacância | Quanto desse espaço está sem gerar aluguel? | Sim | Não |
| WAULT | Por quanto tempo a receita está contratada? | Sim | Não |
| LTV | Quanta dívida existe em relação ao valor dos imóveis? | Sim, dívida do fundo | Sim, dívida dos devedores |

### ABL (Área Bruta Locável)

É a área, em m², que pode ser alugada. Exclui espaços que não geram aluguel, como circulação e áreas técnicas. Quando o fundo possui só parte de um imóvel, conta-se a **ABL própria**:

```math
\text{ABL própria} = \sum_i \text{ABL}_i \times \text{Participação}_i
```

**Leitura:** mede o tamanho do portfólio e é a base da vacância física e do valor/m² (tópico 3). Sobe com aquisições e expansões e cai com vendas.

**Cuidado:** somar a ABL total de um imóvel do qual o fundo tem apenas uma fração infla o portfólio.

### Imóveis

É a lista de ativos por trás dos indicadores consolidados. Para cada imóvel, interessa registrar nome, localização, segmento, participação do fundo, ABL, vacância, principais inquilinos e valor de avaliação.

**Leitura:** mostra a concentração por imóvel, região e inquilino. Também explica o indicador consolidado: uma vacância de 10% pode vir de vários imóveis com pouca área vaga ou de um único imóvel vazio.

### Vacância

É a parcela do portfólio que está desocupada. Há duas medidas:

**Vacância física**, medida em área:

```math
\text{Vacância física} = \frac{\text{ABL vaga}}{\text{ABL total}}
```

**Vacância financeira**, medida em receita:

```math
\text{Vacância financeira} = \frac{\text{Aluguel potencial das áreas vagas}}{\text{Aluguel potencial de todo o portfólio}}
```

**Leitura:** quanto menor, melhor. Se a vacância financeira é maior que a física, as áreas vazias são as de aluguel mais caro por m².

**Cuidado:** a vacância não mede inadimplência. Uma área alugada cujo inquilino não paga continua ocupada. Há fundos que também tratam períodos de carência como vacância financeira, portanto é preciso conferir a definição de cada gestor antes de comparar.

### WAULT (*Weighted Average Unexpired Lease Term*)

É o prazo médio, em anos, que falta para o vencimento dos contratos de aluguel, ponderado pelo peso de cada contrato:

```math
\text{WAULT} = \frac{\sum_i \text{Prazo restante}_i \times \text{Peso}_i}{\sum_i \text{Peso}_i}
```

O peso pode ser a **receita** de aluguel ou a **ABL** ocupada. A ponderação por receita é mais útil para avaliar a previsibilidade do caixa.

**Leitura:** um WAULT maior indica receita contratada por mais tempo. Um WAULT curto aumenta o risco de vacância e renegociação, mas permite reajustar aluguéis mais cedo se o mercado estiver em alta.

**Cuidados:**
- O WAULT cai naturalmente com o passar do tempo, cerca de 1/12 de ano por mês, se não houver contratos novos nem renovações.
- É uma média e pode esconder um vencimento grande e próximo. Por isso, convém lê-lo junto do cronograma de vencimentos.
- Prazo restante não é garantia de permanência. O inquilino pode sair antes, e a proteção depende da multa. Ela costuma ser maior nos contratos atípicos, como os *built to suit*, do que nos típicos.

### LTV (*Loan-to-Value*)

É a relação entre a dívida e o valor dos imóveis que a suportam. O nome é o mesmo nos dois tipos de fundo, mas **o significado muda**.

**Fundos de tijolo:** mede a alavancagem do próprio fundo.

```math
\text{LTV} = \frac{\text{Dívida do fundo}}{\text{Valor de avaliação dos imóveis}}
```

A dívida inclui, por exemplo, parcelas a pagar por aquisições e securitizações de recebíveis. Pode ser usada bruta ou líquida de caixa, desde que o critério seja o mesmo para todos os fundos.

**Fundos de crédito:** mede quanto os devedores devem em relação às garantias dos CRIs. Para a carteira, usa-se a média ponderada pelo valor investido em cada CRI:

```math
\text{LTV}_i = \frac{\text{Saldo devedor da operação}_i}{\text{Valor da garantia}_i}
\qquad
\text{LTV da carteira} = \frac{\sum_i \text{LTV}_i \times \text{Posição}_i}{\sum_i \text{Posição}_i}
```

**Leitura:** quanto menor, maior a folga. Em um CRI com LTV de 60%, a garantia poderia perder até 40% do valor e ainda cobrir o saldo devedor, sem contar custos e prazo de execução.

**Cuidados:**
- O LTV depende da avaliação do imóvel. Um laudo antigo ou otimista reduz o indicador artificialmente.
- O LTV de um fundo de tijolo não deve ser comparado diretamente ao de um fundo de crédito.

### Exemplo numérico

Fundo de tijolo **fictício**, dono de 100% de três imóveis, com R$ 40 milhões de dívida e R$ 5 milhões em caixa. Supõe-se que a área vaga seria alugada pelo mesmo preço por m² da área ocupada.

| Imóvel | ABL (m²) | Ocupada (m²) | Aluguel (R$/m²/mês) | Receita mensal | Prazo restante | Avaliação |
|---|---:|---:|---:|---:|---:|---:|
| A | 10.000 | 10.000 | 50 | R$ 500 mil | 6 anos | R$ 80 mi |
| B | 6.000 | 4.500 | 80 | R$ 360 mil | 3 anos | R$ 70 mi |
| C | 4.000 | 3.500 | 40 | R$ 140 mil | 2 anos | R$ 25 mi |
| **Total** | **20.000** | **18.000** | | **R$ 1.000 mil** | | **R$ 175 mi** |

| Métrica | Cálculo | Resultado |
|---|---|---:|
| ABL | 10.000 + 6.000 + 4.000 | 20.000 m² |
| Vacância física | 2.000 / 20.000 | 10,0% |
| Vacância financeira | (1.500 × 80 + 500 × 40) / 1.140.000 | 12,3% |
| WAULT por receita | (500 × 6 + 360 × 3 + 140 × 2) / 1.000 | 4,4 anos |
| LTV bruto | 40 / 175 | 22,9% |
| LTV líquido | (40 − 5) / 175 | 20,0% |

A vacância financeira supera a física porque a maior parte da área vaga está no imóvel B, o de aluguel mais caro.

## Definições em aberto

Pontos que o enunciado não especifica e que afetam os próximos passos:

- **Universo de fundos:** quais fundos entram no painel.
- **Variação de 5%:** se é relativa ou em pontos percentuais. Uma vacância que passa de 4% para 5% varia 25% em termos relativos, mas apenas 1 ponto percentual.
- **Critérios de cálculo:** vacância física ou financeira, WAULT por receita ou por ABL e LTV bruto ou líquido.
- **Frequência dos dados:** o painel é mensal, mas nem todo indicador é necessariamente divulgado todo mês. O painel deve mostrar a data de referência de cada dado.
