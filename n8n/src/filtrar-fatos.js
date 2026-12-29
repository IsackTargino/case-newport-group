// Nó Code do n8n: devolve os fatos relevantes ainda não registrados na aba Alertas.
const JANELA_DIAS = 7; // cobre falhas de alguns dias e evita disparar o histórico inteiro na primeira execução
const consultas = $('Montar consultas').all().map(i => i.json), respostas = $input.all().map(i => i.json);
const registrados = new Set($('Ler Alertas').all().map(i => String(i.json.chave ?? '')).filter(c => c.startsWith('FATO|')).map(c => c.split('|')[1]));
const corte = $now.minus({ days: JANELA_DIAS }).toFormat('yyyy-MM-dd'), novos = [];
consultas.forEach(({ ticker }, i) => {
  for (const d of Array.isArray(respostas[i]?.data) ? respostas[i].data : []) {
    const [, dia, m, ano] = String(d.dataEntrega).match(/^(\d{2})\/(\d{2})\/(\d{4})/) ?? [];
    // AC = ativo; versões substituídas ou canceladas vêm com outro status e não geram alerta.
    if (!ano || d.categoriaDocumento !== 'Fato Relevante' || d.status !== 'AC' || `${ano}-${m}-${dia}` < corte || registrados.has(String(d.id))) continue;
    registrados.add(String(d.id));
    novos.push({ chave: `FATO|${d.id}|${d.dataEntrega}`, ticker, tipo_alerta: d.modalidade === 'RE' ? 'Fato relevante (reapresentação)' : 'Fato relevante', metrica: '',
      mes_referencia: `${ano}-${m}-01`, valor_anterior: '', valor_atual: '', variacao_relativa: '', id_documento: d.id, status_envio: 'pendente', enviado_em: '' });
  }
});
return novos.map(json => ({ json }));
