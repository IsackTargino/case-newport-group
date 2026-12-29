// Uso: node testar-variacoes.js <pasta com os CSVs da CVM>. Parte da situação de outubro, aplica as duas cargas e confere os alertas.
const fs = require('fs'), path = require('path'), assert = require('assert');
const Async = (async () => {}).constructor, ler = a => fs.readFileSync(path.join(__dirname, a), 'utf8');
const pasta = process.argv[2], j = l => l.map(json => ({ json }));
const F = [...ler('testar-cvm.js').matchAll(/([A-Z]{4}11) (\d\d\.\S+) ([TC])/g)].map(([, ticker, cnpj, t]) => ({ ticker, cnpj, tipo: t === 'T' ? 'Tijolo' : 'Crédito', ativo: 'S' }));
const arqs = fs.readdirSync(pasta, { recursive: true }).map(String).filter(a => a.endsWith('.csv'));
const binary = Object.fromEntries(arqs.map((a, i) => [`f${i}`, { fileName: path.basename(a), a }]));
const d = new Date(), agora = { year: d.getFullYear(), month: d.getMonth() + 1, toFormat: () => d.toISOString().slice(0, 10) };
const rodar = async (arq, tab) => (await new Async('$', '$input', '$now', ler(arq)).call(
  { helpers: { getBinaryDataBuffer: async (_, k) => fs.readFileSync(path.join(pasta, binary[k].a)) } },
  n => ({ all: () => j(tab[n] ?? [{}]) }), { all: () => [{ json: {}, binary }] }, agora)).map(x => x.json);
const config = [{ parametro: 'limite_variacao', valor: 0.05 }];
const alertasDe = (ind, al = [{}]) => rodar('comparar-variacoes.js', { 'Reler Indicadores': ind, 'Ler Alertas': al, 'Ler Config': config });
const DEFASADOS = ['BTLG11', 'XPML11', 'VISC11', 'RECR11']; // relatório de novembro traz dados de outubro
const novo = x => x.mes_referencia.startsWith('2026-11') || (x.origem.startsWith('Relatório') && DEFASADOS.includes(x.ticker) && x.mes_referencia.startsWith('2026-10'));
(async () => {
  const cvm = (await rodar('processar-cvm.js', { 'Ler Fundos': F })).filter(x => x.destino === 'Indicadores');
  const carga = (await rodar('carga-assistida.js', {})).filter(x => x.destino === 'novo');
  const v = carga.filter(x => x.ticker === 'KNRI11' && x.metrica.startsWith('VACANCIA'));
  const knri = v.map(x => ({ ...x, mes_referencia: '2026-10-01', valor: x.metrica === 'VACANCIA_FISICA' ? 0.0193 : 0.0483 }));
  const tudo = [...cvm, ...carga, ...knri], outubro = tudo.filter(x => !novo(x));
  console.log('total', tudo.length, '| situação de outubro', outubro.length, '| a preencher', tudo.length - outubro.length,
    '(CVM', cvm.filter(novo).length + ', relatórios', carga.filter(novo).length + ')');
  const [c2, r2] = [await rodar('processar-cvm.js', { 'Ler Fundos': F, 'Ler Indicadores': outubro }), await rodar('carga-assistida.js', { 'Ler Indicadores': outubro })];
  const depois = [...outubro, ...c2.filter(x => x.destino === 'Indicadores'), ...r2.filter(x => x.destino === 'novo')];
  const k = x => [x.ticker, x.mes_referencia, x.metrica, x.origem, x.id_documento, x.valor].join('|');
  assert.deepStrictEqual(depois.map(k).sort(), tudo.map(k).sort());
  const al = await alertasDe(depois);
  console.table(al.map(a => ({ t: a.ticker, m: a.metrica, mes: a.mes_referencia.slice(0, 7), de: a.valor_anterior, para: a.valor_atual, var: a.variacao_relativa, tipo: a.tipo_alerta })));
  assert.equal((await alertasDe(depois, al)).length, 0); // não repete alerta já registrado
  const base = { ticker: 'X', metrica: 'LTV', origem: 'o', criterio: 'c', unidade: 'fracao', status: 'aprovado', principal: 'S', id_documento: 1 };
  const par = (a, b, e = {}) => alertasDe([{ ...base, mes_referencia: '10/2026', valor: a }, { ...base, mes_referencia: '11/2026', valor: b, ...e }]);
  assert.equal((await par(0.2, 0.21)).length, 0);   // exatamente 5% não alerta
  assert.equal((await par(0.2, 0.2101)).length, 1);
  assert.equal((await par(0, 0.1)).length, 1);
  assert.equal((await par(0, 0)).length, 0);
  assert.equal((await par(0.2, 0.4, { status: 'revisar' })).length, 0);
  assert.equal((await par(0.2, 0.4, { criterio: 'outro' })).length, 0);
  console.log('todas as verificações passaram');
})().catch(e => { console.error(e); process.exit(1); });
