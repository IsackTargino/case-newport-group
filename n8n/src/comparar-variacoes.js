// Nó Code do n8n: compara o mês mais recente de cada série com o anterior e devolve os alertas ainda não registrados.
// Série = mesmo fundo, métrica, origem e critério: números de fontes diferentes nunca são comparados entre si.
const RELEVANCIA_MINIMA = 0.005; // 0,5 p.p.: abaixo disso, vacância e LTV são marcados como baixa relevância
// Métricas calculadas: alertam por conta própria. No tijolo, o preço por R$ 1 de imóvel fica fora, pois repetiria o alerta do valor/m².
const alerta = x => x.principal === 'S' || x.metrica.startsWith('VALOR_M2_') || (x.metrica === 'PRECO_GARANTIA' && x.criterio.startsWith('LTV'));
function mes(v) {
  const s = String(v ?? ''); let m;
  if ((m = s.match(/^(\d{4})-(\d{2})/))) return `${m[1]}-${m[2]}`;
  if ((m = s.match(/^(?:\d{1,2}\/)?(\d{1,2})\/(\d{4})$/))) return `${m[2]}-${m[1].padStart(2, '0')}`;
  if (/^\d{5}(\.\d+)?$/.test(s)) return new Date((+s - 25569) * 864e5).toISOString().slice(0, 7);
  return s;
}
const bruto = $('Ler Config').all().map(i => i.json).find(x => x.parametro === 'limite_variacao')?.valor;
const limite = typeof bruto === 'string' ? parseFloat(bruto.replace(',', '.')) / (bruto.includes('%') ? 100 : 1) : bruto;
if (!(limite > 0)) throw new Error('Parâmetro limite_variacao ausente ou inválido na aba Config');

const series = {};
for (const { json: x } of $('Reler Indicadores').all()) {
  if (!x.ticker || x.status !== 'aprovado' || !alerta(x) || typeof x.valor !== 'number') continue;
  const meses = (series[[x.ticker, x.metrica, x.origem, x.criterio].join('|')] ??= {}), m = mes(x.mes_referencia);
  if (!meses[m] || +x.id_documento > +meses[m].id_documento) meses[m] = x; // reapresentação: vale o documento mais novo
}
const registrados = new Set($('Ler Alertas').all().map(i => i.json.chave));
const alertas = [];
for (const meses of Object.values(series)) {
  const [anterior, atual] = Object.keys(meses).sort().slice(-2);
  if (!atual) continue;
  const a = meses[anterior], b = meses[atual], dif = b.valor - a.valor;
  // Sair de zero não tem variação percentual definida, mas sempre gera alerta.
  if (a.valor === 0 ? dif === 0 : Math.abs(dif / a.valor) <= limite + 1e-9) continue;
  const chave = [b.ticker, b.metrica, atual, b.valor].join('|');
  if (registrados.has(chave)) continue;
  const baixa = b.unidade === 'fracao' && Math.abs(dif) < RELEVANCIA_MINIMA - 1e-9;
  alertas.push({ chave, ticker: b.ticker, tipo_alerta: baixa ? 'Variação (baixa relevância)' : 'Variação', metrica: b.metrica, mes_referencia: `${atual}-01`,
    valor_anterior: a.valor, valor_atual: b.valor, variacao_relativa: a.valor === 0 ? '' : Math.round(dif / a.valor * 1e4) / 1e4,
    id_documento: b.id_documento, status_envio: 'pendente', enviado_em: '' });
}
return alertas.map(json => ({ json }));
