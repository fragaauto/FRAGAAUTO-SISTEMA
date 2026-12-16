import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { base44 } from '@/api/base44Client';
import { termosAssinatura } from '@/lib/termosAssinatura';

const fmtDataHora = (iso) => {
  if (!iso) return '-';
  try { return format(new Date(iso), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR }); }
  catch { return '-'; }
};
const fmtData = (iso) => {
  if (!iso) return '-';
  try { return format(new Date(iso), 'dd/MM/yyyy', { locale: ptBR }); }
  catch { return '-'; }
};
const money = (v) => Number(v || 0).toFixed(2);
const esc = (v) => String(v ?? '').replace(/</g, '&lt;');

const ESTILO = `
  @page { size: A4; margin: 9mm; }
  * { margin:0; padding:0; box-sizing:border-box; }
  body { font-family: Arial, Helvetica, sans-serif; font-size:10px; color:#1e293b; line-height:1.32; padding:8px 12px; max-width:820px; margin:0 auto; background:#fff; }
  .hdr { display:flex; justify-content:space-between; align-items:flex-start; gap:12px; border-bottom:3px solid #f97316; padding-bottom:5px; margin-bottom:7px; }
  .hdr img { max-height:42px; max-width:150px; object-fit:contain; margin-bottom:2px; }
  .hdr h1 { font-size:14px; color:#1e293b; }
  .hdr .sub { font-size:8px; color:#64748b; }
  .hdr .info { text-align:right; font-size:8px; color:#64748b; line-height:1.45; }
  .title { background:#1e293b; color:#fff; border-radius:5px; padding:4px 8px; margin-bottom:7px; display:flex; justify-content:space-between; align-items:center; gap:8px; font-size:8.5px; }
  .title strong { font-size:11px; letter-spacing:.5px; }
  .sec { border:1px solid #e2e8f0; border-radius:5px; padding:5px 7px; margin-bottom:7px; page-break-inside:avoid; }
  .sec h3 { font-size:9px; text-transform:uppercase; letter-spacing:.4px; color:#334155; border-bottom:1px solid #e2e8f0; padding-bottom:2px; margin-bottom:4px; }
  .grid4 { display:grid; grid-template-columns:repeat(4,1fr); gap:3px 9px; }
  .grid3 { display:grid; grid-template-columns:repeat(3,1fr); gap:3px 9px; }
  .f { font-size:9px; }
  .f b { display:block; font-size:7px; text-transform:uppercase; color:#64748b; letter-spacing:.3px; margin-bottom:1px; }
  .s2 { grid-column: span 2; } .s4 { grid-column: span 4; }
  table { width:100%; border-collapse:collapse; font-size:9px; }
  th, td { border:1px solid #e2e8f0; padding:2px 4px; text-align:left; vertical-align:top; }
  th { background:#f1f5f9; font-size:7.5px; text-transform:uppercase; color:#475569; letter-spacing:.2px; }
  .tot { background:#1e293b; color:#fff; border-radius:5px; padding:6px 9px; margin-bottom:7px; page-break-inside:avoid; }
  .tot .row { display:flex; justify-content:space-between; font-size:9.5px; margin-bottom:1px; }
  .tot .fin { display:flex; justify-content:space-between; border-top:1px solid rgba(255,255,255,.25); padding-top:3px; margin-top:2px; font-size:12px; font-weight:700; }
  .tot .fin span:last-child { color:#fb923c; }
  .tag { display:inline-block; padding:1px 5px; border-radius:8px; font-size:7.5px; font-weight:700; white-space:nowrap; }
  .termos-box { border:1px solid #e2e8f0; border-radius:5px; padding:5px 7px; margin-bottom:7px; background:#f8fafc; page-break-inside:avoid; }
  .termos-box h3 { font-size:8.5px; text-transform:uppercase; letter-spacing:.4px; color:#334155; margin-bottom:3px; }
  .termos { column-count:2; column-gap:12px; font-size:7.6px; line-height:1.28; color:#475569; text-align:justify; white-space:pre-wrap; }
  .sig { border:1.5px solid #16a34a; border-radius:6px; padding:7px 9px; background:#f0fdf4; page-break-inside:avoid; margin-bottom:7px; }
  .sig h3 { font-size:9.5px; color:#166534; margin-bottom:3px; text-transform:uppercase; letter-spacing:.3px; }
  .sig img { max-height:100px; max-width:260px; display:block; margin:2px auto; background:#fff; border-radius:4px; }
  .lines { display:grid; grid-template-columns:1fr 1fr; gap:24px; margin-top:14px; page-break-inside:avoid; }
  .line { border-top:1px solid #94a3b8; padding-top:3px; text-align:center; font-size:9px; font-weight:700; }
  .line small { display:block; font-size:7.5px; color:#64748b; font-weight:400; }
  .obs { font-size:9px; color:#475569; white-space:pre-wrap; }
  .mini { margin-top:2px; font-size:8px; line-height:1.3; }
  .chip { display:inline-block; padding:1px 4px; border:1px solid #cbd5e1; border-radius:3px; font-size:7px; color:#475569; margin:0 3px 2px 0; }
  .foot { text-align:center; color:#94a3b8; font-size:7.5px; margin-top:5px; }
  .btn { position:fixed; top:14px; right:14px; background:#f97316; color:#fff; border:none; padding:9px 16px; border-radius:6px; font-size:12px; font-weight:700; cursor:pointer; z-index:10; }
  @media print { .btn { display:none; } body { padding:0; } }
`;

/**
 * Documento único de atendimento usado pelos botões "PDF" e "PDF Assinado".
 * Mantém todas as informações do atendimento em layout compacto (máx. 2 páginas).
 */
export async function gerarDocumentoAtendimento(atendimento, configs, setIsGenerating, toast, { produtos = [], exigirAssinatura = false } = {}) {
  if (!atendimento) return;

  if (exigirAssinatura && !atendimento.assinatura_cliente_atendimento) {
    toast.error('Este atendimento ainda não foi assinado pelo cliente');
    return;
  }

  setIsGenerating(true);

  try {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast.error('Permita pop-ups para gerar o PDF');
      setIsGenerating(false);
      return;
    }

    let listaProdutos = produtos || [];
    if (listaProdutos.length === 0) {
      const pagina = await base44.entities.Produto.filter({}, { limit: 2000, fields: ['nome', 'descricao', 'fotos'] });
      listaProdutos = pagina.items || [];
    }
    const produtosMap = new Map(listaProdutos.map(p => [p.id, p]));

    const blocoProduto = (item) => {
      const produto = produtosMap.get(item?.produto_id);
      const foto = produto?.fotos?.[0]?.url || '';
      const descricao = produto?.descricao || '';
      if (!foto && !descricao) return '';
      return `<div style="display:flex;gap:6px;align-items:flex-start;margin-top:2px">
        ${foto ? `<img src="${foto}" alt="" style="width:52px;height:42px;object-fit:cover;border-radius:3px;border:1px solid #e2e8f0;flex-shrink:0" />` : ''}
        ${descricao ? `<div class="mini" style="color:#475569">${esc(descricao)}</div>` : ''}
      </div>`;
    };
    const seloPromocao = (item) => item?.aplicar_promocao
      ? `<div class="mini" style="color:#92400e;font-weight:700">🔥 PROMOÇÃO${item.promocao_validade ? ` · até ${fmtData(item.promocao_validade)}` : ''}</div>`
      : '';
    const celulaItem = (item) => `${esc(item.nome || '-')}
      ${blocoProduto(item)}
      ${seloPromocao(item)}
      ${item.tecnicos?.length ? `<div class="mini" style="color:#7c3aed">🔧 ${item.tecnicos.map(t => t.nome).join(', ')}</div>` : ''}
      ${item.observacao_item ? `<div class="mini" style="color:#1e40af">📝 ${esc(item.observacao_item)}</div>` : ''}
      ${item.vantagens ? `<div class="mini" style="color:#15803d">✓ ${esc(item.vantagens)}</div>` : ''}
      ${item.desvantagens ? `<div class="mini" style="color:#92400e">⚠ ${esc(item.desvantagens)}</div>` : ''}`;

    const itensQueixa = atendimento.itens_queixa || [];
    const itensOrcamento = atendimento.itens_orcamento || [];
    const itensQueixaAprovados = itensQueixa.filter(i => i.status_aprovacao === 'aprovado');
    const itensOrcamentoAprovados = itensOrcamento.filter(i => i.status_aprovacao === 'aprovado');
    const itensPendentes = [...itensQueixa, ...itensOrcamento].filter(i => i.status_aprovacao !== 'aprovado');
    const soma = (lista) => lista.reduce((s, i) => s + Number(i.valor_total || 0), 0);
    const totalAprovado = soma(itensQueixaAprovados) + soma(itensOrcamentoAprovados);
    const totalPendente = soma(itensPendentes);
    const desconto = Number(atendimento.desconto) || 0;
    const valorFinalAprovado = Math.max(0, totalAprovado - desconto);

    const tabelaItens = (itens, titulo, cor) => {
      if (!itens.length) return '';
      return `
        <div class="sec" style="border-left:3px solid ${cor}">
          <h3>${titulo}</h3>
          <table>
            <thead><tr><th>Item</th><th style="text-align:center;width:38px">Qtd</th><th style="text-align:right;width:70px">Unit.</th><th style="text-align:right;width:72px">Total</th></tr></thead>
            <tbody>
              ${itens.map(item => `
                <tr>
                  <td>${celulaItem(item)}</td>
                  <td style="text-align:center">${item.quantidade || 0}</td>
                  <td style="text-align:right">R$ ${money(item.valor_unitario)}</td>
                  <td style="text-align:right;font-weight:700">R$ ${money(item.valor_total)}</td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>`;
    };

    const tabelaPendentes = itensPendentes.length ? `
      <div class="sec" style="border-left:3px solid #f59e0b">
        <h3 style="color:#92400e">Orçamento dos itens que ficaram pendentes</h3>
        <table>
          <thead><tr><th>Item</th><th style="text-align:center;width:38px">Qtd</th><th style="text-align:right;width:70px">Unit.</th><th style="text-align:right;width:72px">Total</th><th style="text-align:center;width:78px">Situação</th></tr></thead>
          <tbody>
            ${itensPendentes.map(item => {
              const reprovado = item.status_aprovacao === 'reprovado';
              return `
              <tr>
                <td>${esc(item.nome || '-')}</td>
                <td style="text-align:center">${item.quantidade || 0}</td>
                <td style="text-align:right">R$ ${money(item.valor_unitario)}</td>
                <td style="text-align:right;font-weight:700">R$ ${money(item.valor_total)}</td>
                <td style="text-align:center"><span class="tag" style="${reprovado ? 'background:#fef2f2;color:#991b1b;border:1px solid #fca5a5' : 'background:#f1f5f9;color:#64748b;border:1px solid #cbd5e1'}">${reprovado ? '✗ REPROVADO' : '— SEM APROVAÇÃO'}</span></td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
        <div style="text-align:right;margin-top:3px;padding:3px 6px;background:#fffbeb;border:1px solid #fde68a;border-radius:4px">
          <strong style="color:#92400e;font-size:8.5px">Total dos itens pendentes (não incluído no valor aprovado): R$ ${money(totalPendente)}</strong>
        </div>
      </div>` : '';

    const defeitos = (atendimento.checklist || []).filter(i => i.status === 'com_defeito');
    const fotos = atendimento.fotos || [];

    const tecnicosMap = new Map();
    (atendimento.tecnicos_responsaveis || []).forEach(t => t?.id && tecnicosMap.set(t.id, t.nome));
    [...itensQueixa, ...itensOrcamento].forEach(item => (item.tecnicos || []).forEach(t => t?.id && tecnicosMap.set(t.id, t.nome)));
    if (atendimento.tecnico && tecnicosMap.size === 0) tecnicosMap.set('legado', atendimento.tecnico);
    const todosTecnicos = Array.from(tecnicosMap.values());
    const tecnicosLabel = todosTecnicos.length ? todosTecnicos.join(', ') : (atendimento.tecnico || configs?.nome_empresa || 'Fraga Auto Portas');

    const temAssinatura = !!atendimento.assinatura_cliente_atendimento;

    printWindow.document.write(`
      <!DOCTYPE html>
      <html lang="pt-BR">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Atendimento - OS ${atendimento.numero_os ? String(atendimento.numero_os).padStart(6, '0') : ''}</title>
          <style>${ESTILO}</style>
        </head>
        <body>
          <button class="btn" onclick="window.print()">🖨️ Imprimir / Salvar PDF</button>

          <div class="hdr">
            <div>
              ${configs?.logo_url ? `<img src="${configs.logo_url}" alt="Logo" />` : ''}
              <h1>${esc(configs?.nome_empresa || 'FRAGA AUTO PORTAS')}</h1>
              <p class="sub">Manutenção de Portas e Acessórios Automotivos</p>
            </div>
            <div class="info">
              ${configs?.endereco ? `<p>📍 ${esc(configs.endereco)}</p>` : ''}
              ${configs?.telefone ? `<p>📞 ${esc(configs.telefone)}</p>` : ''}
              ${configs?.email ? `<p>📧 ${esc(configs.email)}</p>` : ''}
              ${configs?.cnpj ? `<p>CNPJ: ${esc(configs.cnpj)}</p>` : ''}
            </div>
          </div>

          <div class="title">
            <strong>ATENDIMENTO / ORÇAMENTO</strong>
            <span>OS Nº ${atendimento.numero_os ? String(atendimento.numero_os).padStart(6, '0') : (atendimento.id || '').slice(-8).toUpperCase()} · Entrada ${fmtData(atendimento.data_entrada)}${temAssinatura ? ` · Assinado em ${fmtDataHora(atendimento.data_assinatura_atendimento)}` : ''}</span>
          </div>

          <div class="sec">
            <h3>Cliente e Veículo</h3>
            <div class="grid4">
              <div class="f s2"><b>Cliente</b>${esc(atendimento.cliente_nome || '-')}</div>
              <div class="f"><b>Telefone</b>${esc(atendimento.cliente_telefone || '-')}</div>
              <div class="f"><b>CPF/CNPJ</b>${esc(atendimento.cliente_cpf || '-')}</div>
              <div class="f"><b>Placa</b>${esc((atendimento.placa || '-').toUpperCase())}</div>
              <div class="f"><b>Modelo</b>${esc(atendimento.modelo || '-')}</div>
              <div class="f"><b>Marca</b>${esc(atendimento.marca || '-')}</div>
              <div class="f"><b>Ano</b>${esc(atendimento.ano || '-')}</div>
              <div class="f"><b>KM</b>${esc(atendimento.km_atual || '-')}</div>
              <div class="f s3"><b>Observações do veículo</b>${esc(atendimento.observacoes_veiculo || '-')}</div>
            </div>
          </div>

          ${atendimento.queixa_inicial ? `
            <div class="sec" style="border-left:3px solid #3b82f6">
              <h3 style="color:#1e40af">Queixa inicial do cliente</h3>
              <p class="obs">${esc(atendimento.queixa_inicial)}</p>
            </div>
          ` : ''}

          ${tabelaItens(itensQueixaAprovados, 'Itens aprovados da queixa inicial', '#3b82f6')}
          ${tabelaItens(itensOrcamentoAprovados, 'Itens aprovados do checklist / orçamento', '#f97316')}

          ${atendimento.pre_diagnostico ? `
            <div class="sec" style="border-left:3px solid #eab308">
              <h3 style="color:#92400e">Pré-diagnóstico</h3>
              <p class="obs">${esc(atendimento.pre_diagnostico)}</p>
            </div>
          ` : ''}

          ${defeitos.length ? `
            <div class="sec" style="border-left:3px solid #ef4444">
              <h3 style="color:#991b1b">Itens com defeito identificados</h3>
              ${defeitos.map(d => `<div class="mini"><strong>✗ ${esc(d.item)}</strong>${d.comentario ? ` — ${esc(d.comentario)}` : ''}</div>`).join('')}
            </div>
          ` : ''}

          ${tabelaPendentes}

          <div class="tot">
            <div class="row"><span>Subtotal dos itens aprovados</span><span>R$ ${money(totalAprovado)}</span></div>
            ${desconto > 0 ? `<div class="row" style="color:#86efac"><span>Desconto</span><span>- R$ ${money(desconto)}</span></div>` : ''}
            <div class="fin"><span>VALOR TOTAL APROVADO</span><span>R$ ${money(valorFinalAprovado)}</span></div>
          </div>

          ${atendimento.observacoes ? `
            <div class="sec">
              <h3>Observações</h3>
              <p class="obs">${esc(atendimento.observacoes)}</p>
            </div>
          ` : ''}

          ${fotos.length ? `
            <div class="sec">
              <h3>Fotos do atendimento (${fotos.length})</h3>
              <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px">
                ${fotos.map((foto, i) => `
                  <div style="border:1px solid #e2e8f0;border-radius:4px;overflow:hidden;page-break-inside:avoid">
                    <img src="${foto.url}" alt="" style="width:100%;height:105px;object-fit:cover;display:block" />
                    <div style="padding:2px 4px;background:#f8fafc" class="mini">${esc(foto.descricao || `Foto ${i + 1}`)}</div>
                  </div>`).join('')}
              </div>
            </div>
          ` : ''}

          ${todosTecnicos.length ? `
            <div class="sec" style="border-left:3px solid #7c3aed">
              <h3 style="color:#5b21b6">Técnico(s) responsável(is)</h3>
              <p class="mini" style="color:#4c1d95;font-weight:700">${esc(todosTecnicos.join(' • '))}</p>
            </div>
          ` : ''}

          <div class="termos-box">
            <h3>Termos e condições aceitos pelo cliente</h3>
            <div class="termos">${esc(termosAssinatura(configs))}</div>
          </div>

          ${temAssinatura ? `
            <div class="sig">
              <h3>✍️ Assinatura digital do cliente</h3>
              <p class="mini" style="color:#166534;margin-bottom:2px">
                <strong>${esc(atendimento.cliente_nome || '-')}</strong> · ${fmtDataHora(atendimento.data_assinatura_atendimento)}
              </p>
              <img src="${atendimento.assinatura_cliente_atendimento}" alt="Assinatura do cliente" />
            </div>
          ` : ''}

          <div class="lines">
            <div class="line">Técnico Responsável<small>${esc(tecnicosLabel)}</small></div>
            <div class="line">Cliente<small>${esc(atendimento.cliente_nome || '')}</small></div>
          </div>

          <p class="foot">${esc(configs?.nome_empresa || 'Fraga Auto Portas')} © ${new Date().getFullYear()} · Documento gerado em ${fmtDataHora(new Date().toISOString())}</p>
        </body>
      </html>
    `);

    printWindow.document.close();
    setTimeout(() => {
      setIsGenerating(false);
      toast.success('PDF aberto! Clique no botão para imprimir/salvar');
    }, 500);
  } catch (error) {
    console.error(error);
    toast.error('Erro ao gerar PDF');
    setIsGenerating(false);
  }
}