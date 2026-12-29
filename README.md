# Case NewPort Group: Monitoramento de Fundos Imobiliários

Resolução do case proposto pela NewPort Group, gestora de fundos imobiliários (FIIs). Quatro workflows no n8n leem fontes públicas, atualizam um painel no Google Sheets e avisam pelo WhatsApp quando algo relevante muda em 14 fundos.

**[Abrir o painel no Google Sheets](https://docs.google.com/spreadsheets/d/1tTID9dXXKWmy5BFF80jNmtxT_8N7YqP-T-a2A39q9RA)** (somente leitura)

## O que o case pede

1. Montar um painel que se atualize todo mês com vacância, ABL, todos os imóveis, WAULT e LTV de cada fundo.
2. Gerar um alerta quando algum desses indicadores variar mais de 5% ou quando for publicado um fato relevante.
3. Calcular o valor/m² de todos os fundos de tijolo.
4. Para os fundos de crédito, propor e calcular uma métrica comparável ao valor/m².

| Tópico | Situação |
|---|---|
| 1. Painel mensal | Em andamento: falta automatizar a leitura dos relatórios gerenciais |
| 2. Alertas | Concluído |
| 3. Valor/m² dos fundos de tijolo | Concluído |
| 4. Métrica para fundos de crédito | Concluído |

## Como funciona

```mermaid
flowchart LR
  CVM[Informes da CVM] --> L[Leitor de Informações]
  B3[Cotações da B3] --> L
  R[Relatórios gerenciais] --> C[Carga Assistida]
  F[Fundos.NET] --> M[Monitor de Fatos Relevantes]
  C --> S[(Google Sheets)]
  L <--> S
  M <--> S
  L --> N[Notificador de Alertas]
  M --> N
  N --> W[WhatsApp]
```

| Fonte | O que fornece |
|---|---|
| [Dados abertos da CVM](https://dados.cvm.gov.br/dataset?q=fii) | Balanço, cotas emitidas, LTV dos fundos de tijolo e lista de imóveis |
| Cotações históricas da B3 | Preço de fechamento das cotas |
| Relatórios gerenciais dos gestores | ABL, vacância, WAULT e LTV dos fundos de crédito |
| Fundos.NET | Fatos relevantes |

Cada indicador é gravado com fonte, mês de referência e documento de origem. Valores suspeitos, como uma dívida que zera de um mês para o outro, ficam marcados para revisão e não entram no painel nem nos alertas.

### Leitor de Informações

Toda segunda-feira, às 7h, baixa os informes da CVM e as cotações da B3, calcula o valor/m² e a métrica dos fundos de crédito, compara cada indicador com o mês anterior e registra as variações acima de 5%.

![Workflow Leitor de Informações no n8n](docs/leitor-informacoes.png)

### Monitor de Fatos Relevantes

Todos os dias, às 8h e às 19h, consulta o Fundos.NET e registra os fatos relevantes novos de cada fundo.

![Workflow Monitor de Fatos Relevantes no n8n](docs/monitor-fatos-relevantes.png)

### Notificador de Alertas

Chamado pelos dois anteriores, junta os alertas pendentes em uma mensagem organizada por fundo, envia pelo WhatsApp e grava o resultado do envio. Alertas com erro são reenviados na execução seguinte.

![Workflow Notificador de Alertas no n8n](docs/notificador-alertas.png)

### Carga Assistida de Relatórios

Grava os indicadores dos relatórios gerenciais. Nesta versão, os PDFs foram lidos com apoio de IA (Claude) fora do n8n, e a carga é executada manualmente. Cada valor traz a página e o trecho de onde saiu.

![Workflow Carga Assistida de Relatórios no n8n](docs/carga-assistida.png)

## Estrutura do repositório

| Caminho | Conteúdo |
|---|---|
| `n8n/*.json` | Workflows prontos para importar no n8n |
| `n8n/src/gerar-workflow.js` | Gera os arquivos JSON a partir dos códigos da pasta |
| `n8n/src/testar-*` | Testes locais |
| `n8n/src/*.js` (demais) | Código dos nós do n8n |
| `docs/` | Imagens dos workflows |

## Como reproduzir

1. Faça uma cópia da planilha e troque o id no nó **Planilha** de cada workflow.
2. Importe os arquivos de `n8n/` e crie no n8n as credenciais do Google Sheets e da Uzapi (Bearer).
3. Preencha destinatários e identificador da instância no nó **Contatos** do Notificador e ative o nó **Enviar pela Uzapi**.
4. Selecione o seu Notificador no nó **Chamar Notificador** do Leitor e do Monitor.
5. Na aba Config da planilha, `envio_ativo` igual a `S` libera o envio das mensagens.

Para rodar os testes, é preciso ter o Node.js. Os que usam dados da CVM recebem a pasta com os CSVs dos informes mensal e trimestral de 2026:

```bash
node n8n/src/testar-notificador.js
node n8n/src/testar-valor-m2.js <pasta com os CSVs da CVM>
```

## Limitações

- ABL, vacância, WAULT e LTV dos fundos de crédito só avançam de mês depois de uma nova carga dos relatórios gerenciais.
- Alguns gestores publicam os dados com um mês de defasagem, por isso cada valor do painel traz o próprio mês de referência.
- O LTV dos fundos de crédito é informado pelos gestores, com critérios que variam entre eles. O do KNCR11 foi calculado com 72% da carteira de CRIs.

Projeto independente, feito com dados públicos. Não é recomendação de investimento.
