// Nó Code do n8n: lê os CSVs da CVM e devolve só as linhas ainda não gravadas.
const MESES = 3, TRIMESTRES = 2; // janelas relidas a cada execução, para captar reapresentações
const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };
const soma = (l, f) => l.reduce((s, x) => s + f(x), 0);
const cent = v => Math.round(v * 1e6) / 1e6;

function lerCsv(texto) {
  const linhas = []; let campo = '', linha = [], aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) { if (c === '"') { if (texto[i + 1] === '"') { campo += '"'; i++; } else aspas = false; } else campo += c; }
    else if (c === '"' && campo === '') aspas = true;
    else if (c === ';') { linha.push(campo); campo = ''; }
    else if (c === '\n') { linha.push(campo.replace(/\r$/, '')); linhas.push(linha); linha = []; campo = ''; }
    else campo += c;
  }
  if (campo || linha.length) { linha.push(campo); linhas.push(linha); }
  const cab = linhas.shift();
  return linhas.filter(l => l.length === cab.length).map(l => Object.fromEntries(cab.map((k, i) => [k, l[i]])));
}
// Aceita data ISO, mm/aaaa, dd/mm/aaaa ou número serial do Sheets; devolve aaaa-mm.
function mes(v) {
  const s = String(v ?? ''); let m;
  if ((m = s.match(/^(\d{4})-(\d{2})/))) return `${m[1]}-${m[2]}`;
  if ((m = s.match(/^(?:\d{1,2}\/)?(\d{1,2})\/(\d{4})$/))) return `${m[2]}-${m[1].padStart(2, '0')}`;
  if (/^\d{5}(\.\d+)?$/.test(s)) return new Date((+s - 25569) * 864e5).toISOString().slice(0, 7);
  return s;
}

const fundos = $('Ler Fundos').all().map(i => i.json).filter(f => f.ativo === 'S');
const porCnpj = Object.fromEntries(fundos.map(f => [f.cnpj, f]));
const dados = {}, anos = {};
const itens = $input.all();
for (let i = 0; i < itens.length; i++) {
  for (const [chave, b] of Object.entries(itens[i].binary ?? {})) {
    const tipo = (b.fileName ?? '').match(/(mensal_fii_geral|mensal_fii_ativo_passivo|mensal_fii_complemento|trimestral_fii_geral|trimestral_fii_imovel)_\d{4}\.csv$/)?.[1];
    if (!tipo) continue;
    anos[tipo] = Math.max(anos[tipo] ?? 0, +b.fileName.match(/_(\d{4})\.csv$/)[1]);
    const buf = await this.helpers.getBinaryDataBuffer(i, chave);
    (dados[tipo] ??= []).push(...lerCsv(buf.toString('latin1')).filter(x => porCnpj[x.CNPJ_Fundo_Classe]));
  }
}
for (const t of ['mensal_fii_geral', 'mensal_fii_ativo_passivo', 'mensal_fii_complemento', 'trimestral_fii_geral', 'trimestral_fii_imovel'])
  if (!dados[t]?.length) throw new Error(`Arquivo da CVM ausente ou vazio: ${t}`);

// No início do ano o arquivo novo ainda não existe; depois disso, a falta dele é falha de download.
if ($now.month >= 3 && anos.mensal_fii_geral < $now.year) throw new Error('Informe mensal do ano corrente não foi baixado');
if ($now.month >= 6 && anos.trimestral_fii_geral < $now.year) throw new Error('Informe trimestral do ano corrente não foi baixado');

// Agrupa por fundo e mês, mantendo só a versão mais recente de cada informe.
function vigentes(linhas, janela) {
  const g = {};
  for (const x of linhas) {
    const k = `${x.CNPJ_Fundo_Classe}|${mes(x.Data_Referencia)}`, v = +x.Versao;
    if (!g[k] || v > g[k].v) g[k] = { v, l: [] };
    if (v === g[k].v) g[k].l.push(x);
  }
  const refs = [...new Set(Object.keys(g).map(k => k.split('|')[1]))].sort().slice(-janela);
  return Object.fromEntries(Object.entries(g).filter(([k]) => refs.includes(k.split('|')[1])));
}
const hoje = $now.toFormat('yyyy-MM-dd'), indicadores = [], imoveis = [];
const add = (f, m, metrica, valor, unidade, criterio, origem, versao, entrega, erro, principal) => indicadores.push({
  ticker: f.ticker, mes_referencia: `${m}-01`, metrica, valor: cent(valor), unidade, criterio, origem, id_documento: versao,
  pagina: '', trecho: erro, data_entrega: entrega, status: erro ? 'revisar' : 'aprovado', principal, gravado_em: hoje });

const geralM = vigentes(dados.mensal_fii_geral, MESES), compl = vigentes(dados.mensal_fii_complemento, MESES);
for (const [k, { v, l: [x] }] of Object.entries(vigentes(dados.mensal_fii_ativo_passivo, MESES))) {
  const [cnpj, m] = k.split('|'), f = porCnpj[cnpj];
  // Insumos do valor/m² e do preço da garantia. principal N: não aparecem no Painel nem geram alerta.
  const insumo = (metrica, valor, unidade, criterio) => valor > 0 && add(f, m, metrica, valor, unidade, criterio, 'CVM mensal', v, geralM[k]?.l[0].Data_Entrega ?? '', '', 'N');
  insumo('PATRIMONIO_LIQUIDO', num(compl[k]?.l[0].Patrimonio_Liquido), 'reais', 'Patrimônio líquido');
  insumo('COTAS_EMITIDAS', num(compl[k]?.l[0].Cotas_Emitidas), 'cotas', 'Cotas emitidas');
  if (f.tipo !== 'Tijolo') { insumo('CRI_CONTABEIS', num(x.CRI_CRA), 'reais', 'CRI e CRA no balanço'); continue; }
  const divida = num(x.Obrigacoes_Aquisicao_Imoveis) + num(x.Obrigacoes_Securitizacao_Recebiveis);
  const base = num(x.Direitos_Bens_Imoveis) + num(x.FII) + num(x.Acoes_Sociedades_Atividades_FII) + num(x.Cotas_Sociedades_Atividades_FII);
  if (!base) continue;
  const ltv = divida / base;
  const outros = num(x.Outros_Valores_Pagar) / base;
  const erro = ltv > 1 ? 'LTV acima de 100%' : !divida && outros > 0.02 ? 'Dívida zerada com outros valores a pagar altos: possível reclassificação' : '';
  add(f, m, 'LTV', ltv, 'fracao', 'Obrigações por aquisição e securitização / imóveis e participações, valor contábil', 'CVM mensal', v,
    geralM[k]?.l[0].Data_Entrega ?? '', erro, 'S');
  // KNRI11: o Biosquare está em sociedade e sua área é descontada no cálculo; aqui entram só os imóveis diretos.
  const sociedades = f.ticker === 'KNRI11' ? 0 : num(x.Acoes_Sociedades_Atividades_FII) + num(x.Cotas_Sociedades_Atividades_FII);
  insumo('IMOVEIS_CONTABEIS', num(x.Direitos_Bens_Imoveis) + sociedades, 'reais', f.ticker === 'KNRI11' ? 'Imóveis diretos' : 'Imóveis e participações em sociedades, sem cotas de FII');
}
const geralT = vigentes(dados.trimestral_fii_geral, TRIMESTRES);
for (const [k, { v, l }] of Object.entries(vigentes(dados.trimestral_fii_imovel, TRIMESTRES))) {
  const [cnpj, m] = k.split('|'), f = porCnpj[cnpj];
  if (f.tipo !== 'Tijolo') continue;
  const r = l.filter(x => x.Classe.startsWith('Imóveis para renda acabados'));
  if (!r.length) continue;
  const abl = soma(r, x => num(x.Area)), vac = abl ? soma(r, x => num(x.Area) * num(x.Percentual_Vacancia)) / abl : 0;
  const semArea = r.filter(x => !num(x.Area)).length;
  const erroVac = vac > 0.5 ? 'Vacância acima de 50%: possível ocupação informada no lugar da vacância' : '';
  const entrega = geralT[k]?.l[0].Data_Entrega ?? '';
  add(f, m, 'ABL', abl, 'm2', 'Soma da área dos imóveis de renda acabados, sem ajuste de participação', 'CVM trimestral', v, entrega,
    semArea ? `${semArea} de ${r.length} imóveis sem área informada` : '', 'N');
  if (abl) add(f, m, 'VACANCIA_FISICA', vac, 'fracao', 'Média da vacância dos imóveis ponderada pela área', 'CVM trimestral', v, entrega, erroVac, 'N');
  for (const x of r) imoveis.push({
    ticker: f.ticker, trimestre: `${Math.ceil(+m.slice(5) / 3)}T${m.slice(2, 4)}`, nome_imovel: x.Nome_Imovel, endereco: x.Endereco, area_m2: num(x.Area),
    vacancia: num(x.Percentual_Vacancia), inadimplencia: num(x.Percentual_Inadimplencia), perc_receita_fundo: num(x.Percentual_Receitas_FII),
    participacao_fundo: '', versao_informe: v, status: erroVac || !num(x.Area) ? 'revisar' : 'aprovado', gravado_em: hoje });
}

const chaveI = x => [x.ticker, mes(x.mes_referencia), x.metrica, x.origem, x.id_documento].join('|');
const chaveM = x => [x.ticker, x.trimestre, x.versao_informe].join('|');
const jaI = new Set($('Ler Indicadores').all().map(i => chaveI(i.json)));
const jaM = new Set($('Ler Imóveis').all().map(i => chaveM(i.json)));
return [
  ...indicadores.filter(x => !jaI.has(chaveI(x))).map(x => ({ json: { destino: 'Indicadores', ...x } })),
  ...imoveis.filter(x => !jaM.has(chaveM(x))).map(x => ({ json: { destino: 'Imóveis', ...x } })),
];
