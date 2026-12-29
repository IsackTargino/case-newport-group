// Nó Code do n8n: cruza cada resposta da Uzapi com a mensagem enviada e atualiza o status dos alertas.
// O sucesso indica que a Uzapi pôs a mensagem na fila; não confirma que ela chegou ao celular.
const mensagens = $('Pode enviar?').all(0).map(i => i.json);
const respostas = $input.all().map(i => i.json);
const porLinha = {};
mensagens.forEach((m, i) => {
  const r = respostas[i] ?? {}, ok = !r.error && Boolean(r.queueId || r.messageId);
  const detalhe = typeof r.error === 'string' ? r.error : r.error?.message ?? 'resposta sem código de mensagem';
  for (const l of m.linhas) { const p = (porLinha[l] ??= { ok: 0, total: 0, erro: '' }); p.total++; if (ok) p.ok++; else p.erro = String(detalhe).slice(0, 120); }
});
const agora = $now.toFormat('yyyy-MM-dd HH:mm');
return Object.entries(porLinha).map(([l, p]) => ({ json: { row_number: +l,
  status_envio: p.ok === p.total ? 'enviado' : p.ok ? `enviado a ${p.ok} de ${p.total}: ${p.erro}` : `erro: ${p.erro}`, enviado_em: p.ok ? agora : '' } }));
