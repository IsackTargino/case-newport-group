// Uso: node testar-notificador.js. Confere a mensagem e a atualização de status, sem enviar nada.
const fs = require('fs'), path = require('path'), assert = require('assert');
const j = l => l.map(json => ({ json })), ler = a => fs.readFileSync(path.join(__dirname, a), 'utf8');
const rodar = (arq, tab, entrada = []) => new Function('$', '$input', '$now', ler(arq))(n => ({ all: () => j(tab[n]), first: () => j(tab[n])[0] }), { all: () => j(entrada) }, { toFormat: () => '2026-12-29 09:00' }).map(x => x.json);
const A = [
  ['HGRE11', 'LTV', 0.023017, 0.177776, 6.7237, 1], ['HGRE11', 'ABL', 143387, 168579, 0.1757, 1407805], ['HGRE11', 'VACANCIA_FISICA', 0.059, 0.079, 0.339, 1407805],
  ['XPML11', 'ABL', 274660, 306678, 0.1166, 1403671, '10/2026'], ['HGLG11', 'WAULT', 3.9, 3.26, -0.1641, 1407904], ['PVBI11', 'LTV', 0, 0.05, '', 1],
  ['KNRI11', 'VACANCIA_FISICA', 0.0193, 0.0173, -0.1036, 1399896, '11/2026', 'Variação (baixa relevância)'],
].map(([ticker, metrica, valor_anterior, valor_atual, variacao_relativa, id_documento, mes_referencia = '11/2026', tipo_alerta = 'Variação'], i) =>
  ({ row_number: i + 2, chave: `c${i}`, ticker, metrica, valor_anterior, valor_atual, variacao_relativa, id_documento, mes_referencia, tipo_alerta, status_envio: 'pendente' }));
const F = [{ ticker: 'HGRE11', nome: 'Pátria Escritórios' }, { ticker: 'XPML11', nome: 'XP Malls' }];
const cfg = o => Object.entries({ limite_variacao: 0.05, ...o }).map(([parametro, valor]) => ({ parametro, valor }));
const msg = (al, c) => rodar('montar-mensagens.js', { 'Ler Alertas': al, 'Ler Fundos': F, 'Ler Config': cfg({ envio_ativo: c.envio_ativo }), Contatos: [c] });
const LIGADO = { envio_ativo: 'S', uzapi_phone_number_id: 123, whatsapp_destinatarios: '+55 (11) 90000-0001; 5511900000002, 5511900000002' };

const [s] = msg(A, {});
console.log(s.texto);
assert.equal(s.enviar, false);
for (const t of ['2,3% → 17,78% (+672,4%)', '143.387 m² → 168.579 m² (+17,6%)', '3,9 anos → 3,26 anos (−16,4%)', '0,0% → 5,0% (saiu de zero)', '• KNRI11, Vacância física: 1,93% → 1,73%', 'mais de 5%']) assert(s.texto.includes(t), t);
assert.equal(msg(A.map(a => ({ ...a, status_envio: 'enviado' })), LIGADO).length, 0);
assert.equal(msg([{}], LIGADO).length, 0);
assert.match(msg(A, { ...LIGADO, whatsapp_destinatarios: '' })[0].motivo, /destinatarios/);
const env = msg(A, LIGADO);
assert.deepEqual(env.map(e => e.para), ['5511900000001', '5511900000002']);
// Muitos alertas: divide em partes abaixo do limite, sem perder nenhum.
const muitos = Array.from({ length: 90 }, (_, i) => ({ ...A[1], ticker: `F${i}`, chave: `m${i}`, row_number: i + 2 }));
const partes = msg(muitos, {});
assert(partes.length > 1 && partes.every(p => p.texto.length <= 4096));
assert.equal(new Set(partes.flatMap(p => p.linhas)).size, 90);
const FATO = { row_number: 50, chave: 'FATO|1420699|24/12/2026 09:59', ticker: 'PVBI11', tipo_alerta: 'Fato relevante (reapresentação)', metrica: '', id_documento: 1420699, status_envio: 'pendente' };
const [mf] = msg([FATO], {}), [mm] = msg([...A, FATO], {});
console.log('\n' + mf.texto);
assert(mf.texto.startsWith('*Alerta de FIIs*: 1 fato relevante publicado\n') && mf.texto.includes('24/12/2026 09:59 (reapresentação)'));
assert(mm.texto.includes('1 fato relevante publicado e 7 indicadores variaram') && mm.linhas.length === 8);
const calc = (t, m, a, b) => ({ ...A[1], ticker: t, metrica: m, valor_anterior: a, valor_atual: b, variacao_relativa: b / a - 1, id_documento: 1 });
const [mc] = msg([calc('HGRE11', 'VALOR_M2_MERCADO', 8000.12, 10401.98), calc('RECR11', 'PRECO_GARANTIA', 0.4512, 0.4213)], {});
console.log('\n' + mc.texto);
for (const t of ['Valor/m² a mercado: R$ 8.000 → R$ 10.402 (+30,0%)', 'R$ 0,45 → R$ 0,42 (−6,6%)', 'Fonte: cálculo com B3']) assert(mc.texto.includes(t), t);
assert(!mc.texto.includes('informe mensal'));
const conf = r => rodar('conferir-envio.js', { 'Pode enviar?': env }, r);
const ok = { statusCode: 200, queueId: 'q', messageId: 'm' };
assert(conf([ok, ok]).length === 7 && conf([ok, ok]).every(x => x.status_envio === 'enviado'));
assert.equal(conf([ok, { error: { message: 'timeout' } }])[0].status_envio, 'enviado a 1 de 2: timeout');
assert.equal(conf([{ error: 'x' }, { error: 'x' }])[0].status_envio, 'erro: x');
assert.equal(conf(env)[0].status_envio.startsWith('erro'), true); // nó da Uzapi desativado nunca conta como enviado
console.log('\ntodas as verificações passaram');
