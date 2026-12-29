// Uso: node testar-cvm.js <pasta com os CSVs extraídos>. Simula as entradas do n8n com os arquivos reais.
const fs = require('fs'), path = require('path');
const F = `HGLG11 11.728.688/0001-47 T|BTLG11 11.839.593/0001-09 T|XPML11 28.757.546/0001-00 T|VISC11 17.554.274/0001-25 T|PVBI11 35.652.102/0001-76 T|HGRE11 09.072.017/0001-29 T|KNRI11 12.005.956/0001-65 T|HGRU11 29.641.226/0001-53 T|NEWL11 32.527.626/0001-47 T|NEWU11 14.793.782/0001-78 T|KNCR11 16.706.958/0001-32 C|MCCI11 23.648.935/0001-84 C|RECR11 28.152.272/0001-26 C|HGCR11 11.160.521/0001-22 C`
  .split('|').map(l => { const [ticker, cnpj, t] = l.split(' '); return { json: { ticker, cnpj, tipo: t === 'T' ? 'Tijolo' : 'Crédito', ativo: 'S' } }; });
const arqs = fs.readdirSync(process.argv[2], { recursive: true }).map(String).filter(a => a.endsWith('.csv'));
const binary = Object.fromEntries(arqs.map((a, i) => [`file_${i}`, { fileName: path.basename(a), a }]));
const cod = fs.readFileSync(path.join(__dirname, 'processar-cvm.js'), 'utf8');
const Async = (async () => {}).constructor;
const rodar = (ind, imo) => new Async('$', '$input', '$now', cod).call(
  { helpers: { getBinaryDataBuffer: async (_, k) => fs.readFileSync(path.join(process.argv[2], binary[k].a)) } },
  n => ({ all: () => ({ 'Ler Fundos': F, 'Ler Indicadores': ind, 'Ler Imóveis': imo })[n] }),
  { all: () => [{ json: {}, binary }] }, { year: new Date().getFullYear(), month: new Date().getMonth() + 1, toFormat: () => new Date().toISOString().slice(0, 10) });
(async () => {
  const r = await rodar([{ json: {} }], [{ json: {} }]);
  const I = r.filter(x => x.json.destino === 'Indicadores'), M = r.filter(x => x.json.destino === 'Imóveis');
  console.table(I.map(({ json: x }) => ({ t: x.ticker, mes: x.mes_referencia.slice(0, 7), m: x.metrica, v: x.valor, ver: x.id_documento, st: x.status, obs: x.trecho.slice(0, 45) })));
  console.log('indicadores', I.length, 'imoveis', M.length);
  // Segunda execução, com o mês no formato exibido pelo Sheets: não deve gravar nada.
  const I2 = I.map(({ json: x }) => ({ json: { ...x, mes_referencia: x.mes_referencia.slice(5, 7) + '/' + x.mes_referencia.slice(0, 4) } }));
  console.log('novas linhas na segunda execução:', (await rodar(I2, M)).length);
})();
