// Uso: node testar-valor-m2.js <pasta com os CSVs da CVM>. Usa balanço e ABL reais e um COTAHIST sintético com os fechamentos conferidos na B3.
const fs = require('fs'), path = require('path'), assert = require('assert');
const Async = (async () => {}).constructor, ler = a => fs.readFileSync(path.join(__dirname, a), 'utf8'), pasta = process.argv[2];
const F = [...ler('testar-cvm.js').matchAll(/([A-Z]{4}11) (\d\d\.\S+) ([TC])/g)].map(([, ticker, cnpj, t]) => ({ ticker, cnpj, tipo: t === 'T' ? 'Tijolo' : 'Crédito', ativo: 'S' }));
const arqs = fs.readdirSync(pasta, { recursive: true }).map(String).filter(a => a.endsWith('.csv'));
const binCvm = Object.fromEntries(arqs.map((a, i) => [`f${i}`, { fileName: path.basename(a), a }]));
const P = { HGLG11: [149.5, 147.1], BTLG11: [97.92, 98], XPML11: [96.8, 90.16], VISC11: [99.2, 105.66], PVBI11: [61, 68], HGRE11: [114.1, 116], KNRI11: [150.5, 154], HGRU11: [114, 118.15], NEWL11: [108.99, 106.49], NEWU11: [110, 113.97], KNCR11: [105, 104.61], MCCI11: [92, 91.6], RECR11: [72, 70.5], HGCR11: [92, 91.5] };
const reg = (dia, t, v, merc = '010') => '01' + dia + '02' + t.padEnd(12) + merc + ' '.repeat(81) + String(Math.round(v * 100)).padStart(13, '0');
const cot = { a: Object.entries(P).map(([t, [o]]) => reg('20261030', t, o)).join('\n'), b: Object.entries(P).map(([t, [, n]]) => reg('20261130', t, n)).join('\n'),
  c: Object.keys(P).flatMap(t => [reg('20261127', t, 1), reg('20261130', t, 2, '020')]).join('\n') }; // pregão anterior e mercado fracionário: devem ser ignorados
const agora = { year: 2026, month: 12, toFormat: () => '2026-12-29' };
const rodar = async (arq, tab, binary, buf) => (await new Async('$', '$input', '$now', ler(arq)).call({ helpers: { getBinaryDataBuffer: async (_, k) => buf(k) } },
  n => ({ all: () => (tab[n] ?? [{}]).map(json => ({ json })) }), { all: () => tab.entrada?.map(json => ({ json })) ?? [{ json: {}, binary }] }, agora)).map(x => x.json);
(async () => {
  const cvm = (await rodar('processar-cvm.js', { 'Ler Fundos': F }, binCvm, k => fs.readFileSync(path.join(pasta, binCvm[k].a)))).filter(x => x.destino === 'Indicadores');
  const carga = (await rodar('carga-assistida.js', {})).filter(x => x.destino === 'novo'), base = [...cvm, ...carga];
  const urls = (await rodar('listar-pregoes.js', { entrada: base })).map(x => x.url);
  assert.equal(urls.length, 12); assert(urls.some(u => u.endsWith('D30112026.ZIP'))); assert(urls.some(u => u.endsWith('D30102026.ZIP')));
  const calc = ind => rodar('calcular-valor-m2.js', { 'Ler Fundos': F, 'Reler para valor/m²': ind }, { a: {}, b: {}, c: {} }, k => Buffer.from(cot[k], 'latin1'));
  const r = await calc(base), pega = (t, k) => r.filter(x => x.ticker === t && x.metrica === k).sort((a, b) => b.mes_referencia.localeCompare(a.mes_referencia))[0];
  const PUB = { HGLG11: 3306, NEWL11: 3555, PVBI11: 21338, HGRE11: 10402, HGRU11: 4357, NEWU11: 8930 };
  console.table(Object.keys(P).map(t => ({ t, mes: pega(t, 'PRECO_GARANTIA')?.mes_referencia.slice(0, 7), garantia: pega(t, 'PRECO_GARANTIA')?.valor, mercado: pega(t, 'VALOR_M2_MERCADO')?.valor, contabil: pega(t, 'VALOR_M2_CONTABIL')?.valor, publicado: PUB[t] ?? '' })));
  for (const t of Object.keys(P)) assert(pega(t, 'PRECO_GARANTIA'), t);
  assert.equal((await rodar('calcular-valor-m2.js', { 'Ler Fundos': F, 'Reler para valor/m²': base }, {}, () => '')).length, 0); // B3 fora do ar: não trava
  for (const [t, v] of Object.entries(PUB)) assert(Math.abs(pega(t, 'VALOR_M2_MERCADO').valor / v - 1) < 0.025, t);
  const vistas = [...base, ...r].map(x => ({ ...x, mes_referencia: x.mes_referencia.slice(5, 7) + '/' + x.mes_referencia.slice(0, 4) }));
  assert.equal((await calc(vistas)).length, 0); // segunda execução não repete
  const rev = await calc([...vistas, { ...base.find(x => x.ticker === 'NEWL11' && x.metrica === 'PATRIMONIO_LIQUIDO' && x.mes_referencia.startsWith('2026-11')), valor: 380e6, id_documento: 9 }]);
  assert.deepEqual(rev.map(x => [x.metrica, x.id_documento]), [['VALOR_M2_MERCADO', 2], ['PRECO_GARANTIA', 2]]); // reapresentação gera revisão
  const comp = await rodar('comparar-variacoes.js', { 'Reler Indicadores': [...base, ...r], 'Ler Alertas': [{}], 'Ler Config': [{ parametro: 'limite_variacao', valor: 0.05 }] });
  const novos = comp.filter(a => /VALOR_M2|GARANTIA/.test(a.metrica));
  console.table(novos.map(a => ({ t: a.ticker, m: a.metrica, mes: a.mes_referencia.slice(0, 7), de: a.valor_anterior, para: a.valor_atual, var: a.variacao_relativa })));
  assert(novos.length && !novos.some(a => a.metrica === 'PRECO_GARANTIA' && F.find(f => f.ticker === a.ticker).tipo === 'Tijolo'));
  console.log('linhas', r.length, '| todas as verificações passaram');
})().catch(e => { console.error(e); process.exit(1); });
