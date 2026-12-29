// Nó Code do n8n: junta os alertas pendentes em mensagens agrupadas por fundo, uma cópia por destinatário.
const LIMITE = 3800; // a Uzapi aceita até 4096 caracteres por mensagem
const NOMES = { ABL: 'ABL', VACANCIA_FISICA: 'Vacância física', VACANCIA_FINANCEIRA: 'Vacância financeira', WAULT: 'WAULT', LTV: 'LTV',
  VALOR_M2_MERCADO: 'Valor/m² a mercado', VALOR_M2_CONTABIL: 'Valor/m² contábil', PRECO_GARANTIA: 'Preço por R$ 1 de garantia' };
const calculada = a => a.metrica.startsWith('VALOR_M2_') || a.metrica === 'PRECO_GARANTIA';
const br = (n, min, max) => {
  let [i, d = ''] = Math.abs(n).toFixed(max).split('.');
  while (d.length > min && d.endsWith('0')) d = d.slice(0, -1);
  return (n < 0 ? '−' : '') + i.replace(/\B(?=(\d{3})+$)/g, '.') + (d ? ',' + d : '');
};
const valor = (m, v) => m.startsWith('VALOR_M2_') ? `R$ ${br(+v, 0, 0)}` : m === 'PRECO_GARANTIA' ? `R$ ${br(+v, 2, 2)}` : m === 'ABL' ? `${br(+v, 0, 0)} m²` : m === 'WAULT' ? `${br(+v, 1, 2)} anos` : `${br(v * 100, 1, 2)}%`;
const mes = v => { const s = String(v ?? ''), m = s.match(/^(\d{4})-(\d{2})/); return m ? `${m[2]}/${m[1]}` : s.replace(/^\d{1,2}\/(?=\d{1,2}\/\d{4}$)/, ''); };
const linha = a => {
  const v = a.variacao_relativa, variacao = v === '' || v == null ? 'saiu de zero' : `${v > 0 ? '+' : ''}${br(v * 100, 1, 1)}%`;
  return `• ${NOMES[a.metrica] ?? a.metrica}: ${valor(a.metrica, a.valor_anterior)} → ${valor(a.metrica, a.valor_atual)} (${variacao}), ref. ${mes(a.mes_referencia)}`;
};

const config = Object.fromEntries($('Ler Config').all().map(i => [i.json.parametro, i.json.valor]));
const nomes = Object.fromEntries($('Ler Fundos').all().map(i => [i.json.ticker, i.json.nome]));
const pendentes = $('Ler Alertas').all().map(i => i.json).filter(a => a.chave && /^(pendente|erro)/.test(a.status_envio));
if (!pendentes.length) return [];

const porFundo = lista => { const g = {}; for (const a of lista) (g[a.ticker] ??= []).push(a); return Object.entries(g); };
const baixa = a => String(a.tipo_alerta).includes('baixa relevância');
const link = id => `https://fnet.bmfbovespa.com.br/fnet/publico/exibirDocumento?id=${id}`;
const fatos = pendentes.filter(a => String(a.chave).startsWith('FATO|')), variacoes = pendentes.filter(a => !fatos.includes(a));
const blocos = fatos.map((a, i) => ({ alertas: [a], texto: [...(i ? [] : ['*Fatos relevantes*']), `*${a.ticker}* ${nomes[a.ticker] ?? ''}`.trim(),
  `• Publicado em ${a.chave.split('|')[2]}${String(a.tipo_alerta).includes('reapresentação') ? ' (reapresentação)' : ''}`, link(a.id_documento)].join('\n') }));
blocos.push(...porFundo(variacoes.filter(a => !baixa(a))).map(([t, l]) => {
  // Nos informes da CVM, id_documento é só o número da versão; nos relatórios, é o código no Fundos.NET.
  const docs = [...new Set(l.map(a => +a.id_documento).filter(d => d > 1000))].map(link);
  if (l.some(a => !calculada(a) && +a.id_documento <= 1000)) docs.push('informe mensal da CVM');
  if (l.some(calculada)) docs.push('cálculo com B3, CVM e relatórios');
  return { alertas: l, texto: [`*${t}* ${nomes[t] ?? ''}`.trim(), ...l.map(linha), `Fonte: ${docs.join(' e ')}`].join('\n') };
}));
const fracos = porFundo(variacoes.filter(baixa));
if (fracos.length) blocos.push({ alertas: fracos.flatMap(([, l]) => l),
  texto: ['*Baixa relevância* (menos de 0,5 ponto percentual)', ...fracos.flatMap(([t, l]) => l.map(a => linha(a).replace('• ', `• ${t}, `)))].join('\n') });

const limite = typeof config.limite_variacao === 'number' ? `${br(config.limite_variacao * 100, 0, 1)}%` : config.limite_variacao;
const n = variacoes.length, nf = fatos.length;
const titulo = '*Alerta de FIIs*: ' + [nf && `${nf} ${nf === 1 ? 'fato relevante publicado' : 'fatos relevantes publicados'}`,
  n && `${n} ${n === 1 ? 'indicador variou' : 'indicadores variaram'} mais de ${limite}`].filter(Boolean).join(' e ');
const partes = [];
for (const b of blocos) {
  const p = partes.at(-1);
  if (p && p.texto.length + b.texto.length + 2 <= LIMITE) { p.texto += '\n\n' + b.texto; p.alertas.push(...b.alertas); }
  else partes.push({ texto: (partes.length ? '*Alerta de FIIs* (continuação)' : titulo) + '\n\n' + b.texto, alertas: [...b.alertas] });
}

// Telefones com DDI e DDD, separados por vírgula, ponto e vírgula ou quebra de linha.
const contatos = $('Contatos').first().json; // ficam no n8n, e não na aba Config, porque a planilha é pública
const destinatarios = [...new Set(String(contatos.whatsapp_destinatarios ?? '').split(/[,;\n]+/).map(t => t.replace(/\D/g, '')).filter(Boolean))];
const phoneId = String(contatos.uzapi_phone_number_id ?? '').trim();
const motivo = String(config.envio_ativo ?? '').trim().toUpperCase() !== 'S' ? 'envio_ativo diferente de S na aba Config'
  : !phoneId ? 'uzapi_phone_number_id vazio no nó Contatos' : !destinatarios.length ? 'whatsapp_destinatarios vazio no nó Contatos' : '';
const linhas = p => p.alertas.map(a => a.row_number);
if (motivo) return partes.map(p => ({ json: { enviar: false, motivo, texto: p.texto, linhas: linhas(p) } }));
return partes.flatMap(p => destinatarios.map(para => ({ json: { enviar: true, para, phone_id: phoneId, texto: p.texto, linhas: linhas(p) } })));
