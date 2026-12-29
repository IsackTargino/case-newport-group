// Nó Code do n8n: arquivos diários de cotações da B3 que podem ser o último pregão de cada mês com balanço gravado.
const MESES = 3, DIAS = 4; // 4 dias úteis por mês cobrem feriados no fim do mês; os que não existem são ignorados adiante
const mes = v => { const s = String(v ?? ''), m = s.match(/(\d{1,2})\/(\d{4})$/); return m ? `${m[2]}-${m[1].padStart(2, '0')}` : s.slice(0, 7); };
const meses = [...new Set($input.all().map(i => i.json).filter(x => x.metrica === 'PATRIMONIO_LIQUIDO').map(x => mes(x.mes_referencia)))].sort().slice(-MESES);
return meses.flatMap(m => {
  const dias = [], d = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0));
  while (dias.length < DIAS) { if (d.getUTCDay() % 6) dias.push(d.toISOString().slice(0, 10)); d.setUTCDate(d.getUTCDate() - 1); }
  return dias.map(x => ({ json: { url: `https://bvmf.bmfbovespa.com.br/InstDados/SerHist/COTAHIST_D${x.slice(8)}${x.slice(5, 7)}${x.slice(0, 4)}.ZIP` } }));
});
