// Uso: node testar-fatos.js. Consulta o Fundos.NET de verdade e confere o filtro; não grava nem envia nada.
const fs = require('fs'), path = require('path'), assert = require('assert');
const j = l => l.map(json => ({ json })), ler = a => fs.readFileSync(path.join(__dirname, a), 'utf8');
const rodar = (arq, tab, entrada = [], hoje = new Date()) => new Function('$', '$input', '$now', ler(arq))(n => ({ all: () => j(tab[n]) }), { all: () => j(entrada) },
  { minus: ({ days }) => ({ toFormat: () => new Date(hoje - days * 864e5).toISOString().slice(0, 10) }) }).map(x => x.json);
const F = [...ler('testar-cvm.js').matchAll(/([A-Z]{4}11) (\d\d\.\S+) [TC]/g)].map(([, ticker, cnpj]) => ({ ticker, cnpj, ativo: 'S' }));
(async () => {
  const q = rodar('montar-consultas.js', { 'Ler Fundos': F }), r = [];
  for (const { url } of q) r.push(await (await fetch(url, { headers: { 'X-Requested-With': 'XMLHttpRequest' } })).json());
  const filtrar = (al, resp = r, hoje) => rodar('filtrar-fatos.js', { 'Montar consultas': q, 'Ler Alertas': al }, resp, hoje);
  const novos = filtrar([{}]);
  console.table(novos.map(x => ({ t: x.ticker, tipo: x.tipo_alerta, chave: x.chave })));
  assert.equal(filtrar(novos).length, 0); // já registrados não se repetem
  const dez = filtrar([{}], r, new Date('2026-12-24T12:00:00Z')).map(x => x.id_documento);
  assert(dez.includes(1420699) && !dez.includes(1420598)); // PVBI11: vale a reapresentação, não a versão inativa
  const conferir = resp => rodar('conferir-consultas.js', { 'Consultar Fundos.NET': resp, 'Montar consultas': q });
  assert.equal(conferir(r)[0].consultados, F.length);
  assert.throws(() => conferir([{ error: 'timeout' }, ...r.slice(1)]), /: HGLG11$/);
  console.log('todas as verificações passaram');
})().catch(e => { console.error(e); process.exit(1); });
