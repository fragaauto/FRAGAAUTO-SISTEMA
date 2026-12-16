import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { dataBr } from '@/lib/promocao';
import { termosAssinatura } from '@/lib/termosAssinatura';
import { base44 } from '@/api/base44Client';

export async function gerarPDF(atendimento, configs, setIsGeneratingPDF, toast, produtos = []) {
  setIsGeneratingPDF(true);

  try {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast.error('Permita pop-ups para gerar o PDF');
      setIsGeneratingPDF(false);
      return;
    }

    // Descrição e foto vêm do cadastro do produto
    let listaProdutos = produtos || [];
    if (listaProdutos.length === 0) {
      const pagina = await base44.entities.Produto.filter({}, { limit: 2000, fields: ['nome', 'descricao', 'fotos'] });
      listaProdutos = pagina.items || [];
    }
    const produtosMap = new Map(listaProdutos.map(p => [p.id, p]));
    const blocoProdutoHTML = (item) => {
      const produto = produtosMap.get(item?.produto_id);
      const foto = produto?.fotos?.[0]?.url || '';
      const descricao = produto?.descricao || '';
      if (!foto && !descricao) return '';
      return `<div style="display:flex;gap:10px;align-items:flex-start;margin-top:6px">
        ${foto ? `<img src="${foto}" alt="${produto?.nome || ''}" style="width:90px;height:70px;object-fit:cover;border-radius:6px;border:1px solid #e2e8f0;flex-shrink:0" />` : ''}
        ${descricao ? `<div style="font-size:11px;color:#475569;line-height:1.45;white-space:pre-wrap">${descricao}</div>` : ''}
      </div>`;
    };

    const hoje = format(new Date(), "dd 'de' MMMM 'de' yyyy", { locale: ptBR });
    const defeitosEncontrados = atendimento.checklist?.filter(item => item.status === 'com_defeito') || [];

    // Consolida técnicos de todas as fontes
    const tecnicosMap = new Map();
    (atendimento.tecnicos_responsaveis || []).forEach(t => t?.id && tecnicosMap.set(t.id, t.nome));
    [...(atendimento.itens_queixa || []), ...(atendimento.itens_orcamento || [])].forEach(item => {
      (item.tecnicos || []).forEach(t => t?.id && tecnicosMap.set(t.id, t.nome));
    });
    if (atendimento.tecnico && tecnicosMap.size === 0) tecnicosMap.set('legado', atendimento.tecnico);
    const todosTecnicos = Array.from(tecnicosMap.values());
    const tecnicosLabel = todosTecnicos.length > 0 ? todosTecnicos.join(', ') : (atendimento.tecnico || 'Fraga Auto Portas');

    const produtosNaQueixa = new Set(
      atendimento.itens_queixa?.map(item => item.produto_id) || []
    );
    const itensChecklistFiltrados = (atendimento.itens_orcamento || []).filter(
      item => !produtosNaQueixa.has(item.produto_id)
    );

    // Apenas os itens aprovados somam no total; os demais vão para o bloco de pendentes
    const itensQueixaTodos = atendimento.itens_queixa || [];
    const itensQueixaAprovados = itensQueixaTodos.filter(i => i.status_aprovacao === 'aprovado');
    const itensChecklistAprovados = itensChecklistFiltrados.filter(i => i.status_aprovacao === 'aprovado');
    const itensPendentesPDF = [
      ...itensQueixaTodos.filter(i => i.status_aprovacao !== 'aprovado'),
      ...itensChecklistFiltrados.filter(i => i.status_aprovacao !== 'aprovado')
    ];
    const somaItens = (lista) => lista.reduce((s, i) => s + Number(i.valor_total || 0), 0);
    const subtotalQueixaAprovado = somaItens(itensQueixaAprovados);
    const subtotalChecklistAprovado = somaItens(itensChecklistAprovados);
    const totalAprovadoPDF = subtotalQueixaAprovado + subtotalChecklistAprovado;
    const totalPendentePDF = somaItens(itensPendentesPDF);
    const descontoPDF = Number(atendimento.desconto) || 0;
    const valorFinalAprovadoPDF = Math.max(0, totalAprovadoPDF - descontoPDF);
    const termosTexto = termosAssinatura(configs).replace(/</g, '&lt;');

    // Assinatura mais recente do cliente (atendimento assinado > checklist > queixa)
    const assinaturaRecente = [
      { titulo: 'Assinatura do Atendimento', data: atendimento.data_assinatura_atendimento, valor: atendimento.assinatura_cliente_atendimento },
      { titulo: 'Aprovação do Checklist', data: atendimento.data_aprovacao_checklist, valor: atendimento.assinatura_cliente_checklist },
      { titulo: 'Aprovação da Queixa', data: atendimento.data_aprovacao_queixa, valor: atendimento.assinatura_cliente_queixa }
    ].find(a => a.valor);

    const assinaturaRecenteHTML = assinaturaRecente ? `
      <div style="margin-top:30px;page-break-inside:avoid">
        <h3 style="color:#1e293b;font-size:16px;margin-bottom:10px">Assinatura do Cliente</h3>
        <p style="font-size:13px;color:#475569;margin-bottom:10px">
          <strong>${assinaturaRecente.titulo}</strong>${assinaturaRecente.data ? ` · ${format(new Date(assinaturaRecente.data), 'dd/MM/yyyy HH:mm')}` : ''}
        </p>
        ${String(assinaturaRecente.valor).startsWith('data:')
          ? `<img src="${assinaturaRecente.valor}" alt="Assinatura do cliente" style="border:1px solid #e2e8f0;border-radius:8px;max-width:320px;width:100%;height:auto;background:white" />`
          : `<p style="font-size:14px;color:#1e293b;font-style:italic">${assinaturaRecente.valor}</p>`}
        <p style="font-size:12px;color:#64748b;margin-top:6px">${atendimento.cliente_nome || ''}</p>
      </div>
    ` : '';

    const seloPromocao = (item) => item?.aplicar_promocao
      ? `<div style="margin-top:6px;display:inline-block;background:#EBC75C;border:2px solid #15333E;border-radius:3px;padding:2px 6px;font-size:10px;font-weight:800;text-transform:uppercase;color:#0f0e0e">${item.promocao_validade ? `Produto em promoção — válido até ${dataBr(item.promocao_validade)}` : 'Produto em promoção'}</div>`
      : '';
    const precoUnitarioHTML = (item) => `${item?.aplicar_promocao && Number(item.desconto_item) > 0
      ? `<div style="font-size:10px;color:#15803d;font-weight:700">- R$ ${Number(item.desconto_item).toFixed(2)}</div>`
      : ''}R$ ${Number(item?.valor_unitario || 0).toFixed(2)}`;

    printWindow.document.write(`
      <!DOCTYPE html>
      <html lang="pt-BR">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Orçamento - ${atendimento.placa}</title>
          <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { font-family: Arial, sans-serif; padding: 30px; max-width: 800px; margin: 0 auto; background: white; }
            .header { border-bottom: 4px solid #f97316; padding-bottom: 20px; margin-bottom: 30px; display: flex; justify-content: space-between; align-items: start; }
            .header-left h1 { font-size: 28px; color: #1e293b; margin-bottom: 5px; }
            .header-left p { color: #64748b; font-size: 14px; }
            .header-right { text-align: right; font-size: 12px; color: #64748b; }
            .title-box { background: #1e293b; color: white; text-align: center; padding: 15px; border-radius: 8px; margin-bottom: 20px; }
            .title-box h2 { font-size: 20px; }
            .info-row { display: flex; justify-content: space-between; margin-bottom: 20px; font-size: 14px; }
            .section { background: #f8fafc; border-radius: 8px; padding: 20px; margin-bottom: 20px; }
            .section h3 { font-size: 16px; color: #1e293b; margin-bottom: 15px; padding-bottom: 10px; border-bottom: 2px solid #e2e8f0; }
            .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; font-size: 14px; }
            .grid-item strong { color: #1e293b; display: block; margin-bottom: 3px; }
            .defect-item { background: #fef2f2; padding: 10px; margin-bottom: 8px; border-radius: 6px; border-left: 3px solid #ef4444; font-size: 14px; }
            .defect-item strong { color: #1e293b; display: block; margin-bottom: 3px; }
            .defect-item span { color: #64748b; }
            table { width: 100%; border-collapse: collapse; margin-top: 15px; font-size: 14px; }
            th, td { padding: 12px; text-align: left; border: 1px solid #e2e8f0; }
            th { background: #f1f5f9; font-weight: 600; color: #1e293b; }
            tbody tr:nth-child(even) { background: #f8fafc; }
            .totals { background: #1e293b; color: white; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
            .total-row { display: flex; justify-content: space-between; margin-bottom: 10px; font-size: 14px; }
            .total-final { border-top: 2px solid rgba(255,255,255,0.2); padding-top: 15px; margin-top: 15px; display: flex; justify-content: space-between; font-size: 20px; font-weight: bold; }
            .total-final .value { color: #fb923c; }
            .signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 40px; }
            .signature { text-align: center; }
            .signature-line { border-top: 1px solid #94a3b8; padding-top: 10px; margin-top: 50px; }
            .signature p { font-size: 14px; font-weight: 600; color: #1e293b; }
            .signature small { font-size: 12px; color: #64748b; }
            .termos-box { border: 1px solid #e2e8f0; border-radius: 8px; padding: 9px 12px; margin-bottom: 16px; background: #f8fafc; page-break-inside: avoid; }
            .termos-box h3 { font-size: 11px; color: #1e293b; margin-bottom: 6px; text-transform: uppercase; letter-spacing: .4px; }
            .termos { column-count: 2; column-gap: 16px; font-size: 9.5px; line-height: 1.35; color: #475569; text-align: justify; white-space: pre-wrap; }
            .print-button { position: fixed; top: 20px; right: 20px; background: #f97316; color: white; border: none; padding: 12px 24px; border-radius: 8px; font-size: 14px; font-weight: 600; cursor: pointer; }
            @media print { .print-button { display: none; } body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
          </style>
        </head>
        <body>
          <button class="print-button" onclick="window.print()">🖨️ Imprimir / Salvar PDF</button>
          
          <div class="header">
            <div class="header-left">
              ${configs?.logo_url ? `<img src="${configs.logo_url}" alt="Logo" style="max-height:70px;max-width:220px;object-fit:contain;margin-bottom:8px" />` : ''}
              <h1>${configs?.nome_empresa || 'FRAGA AUTO PORTAS'}</h1>
              <p>Especialista em Manutenção de Portas e Acessórios Automotivos</p>
            </div>
            <div class="header-right">
              ${configs?.endereco ? `<p>📍 ${configs.endereco}</p>` : ''}
              ${configs?.telefone ? `<p>📞 ${configs.telefone}</p>` : ''}
              ${configs?.email ? `<p>📧 ${configs.email}</p>` : ''}
            </div>
          </div>

          <div class="title-box"><h2>PRÉ-ORÇAMENTO</h2></div>

          <div class="info-row">
            <span><strong>Data:</strong> ${hoje}</span>
            <span><strong>OS Nº:</strong> ${atendimento.numero_os ? String(atendimento.numero_os).padStart(6, '0') : atendimento.id?.slice(-8).toUpperCase()}</span>
          </div>

          <div class="section">
            <h3>DADOS DO CLIENTE</h3>
            <div class="grid">
              <div class="grid-item"><strong>Nome:</strong>${atendimento.cliente_nome || '-'}</div>
              <div class="grid-item"><strong>Telefone:</strong>${atendimento.cliente_telefone || '-'}</div>
              ${(atendimento.cliente_cpf || atendimento.cliente_cpf_cnpj) ? `<div class="grid-item"><strong>CPF/CNPJ:</strong>${atendimento.cliente_cpf || atendimento.cliente_cpf_cnpj}</div>` : ''}
              ${atendimento.cliente_endereco ? `<div class="grid-item" style="grid-column:span 2"><strong>Endereço:</strong>${atendimento.cliente_endereco}</div>` : ''}
            </div>
          </div>

          <div class="section">
            <h3>DADOS DO VEÍCULO</h3>
            <div class="grid">
              <div class="grid-item"><strong>Placa:</strong>${atendimento.placa}</div>
              <div class="grid-item"><strong>Modelo:</strong>${atendimento.modelo}</div>
              <div class="grid-item"><strong>Marca:</strong>${atendimento.marca || '-'}</div>
              <div class="grid-item"><strong>Ano:</strong>${atendimento.ano || '-'}</div>
              <div class="grid-item"><strong>KM Atual:</strong>${atendimento.km_atual || '-'}</div>
              <div class="grid-item"><strong>Data Entrada:</strong>${atendimento.data_entrada ? format(new Date(atendimento.data_entrada), 'dd/MM/yyyy') : '-'}</div>
            </div>
          </div>

          ${atendimento.queixa_inicial ? `
            <div style="margin-bottom:20px">
              <h3 style="color:#1e293b;font-size:16px;margin-bottom:15px;padding-bottom:10px;border-bottom:2px solid #3b82f6">QUEIXA INICIAL DO CLIENTE</h3>
              <div style="background:#eff6ff;padding:15px;border-radius:8px;border-left:4px solid #3b82f6">
                <p style="color:#1e3a8a;font-size:14px;line-height:1.6;white-space:pre-wrap">${atendimento.queixa_inicial}</p>
              </div>
            </div>
          ` : ''}

          ${itensQueixaAprovados.length > 0 ? `
            <div style="margin-bottom:20px">
              <h3 style="color:#1e293b;font-size:16px;margin-bottom:15px;padding-bottom:10px;border-bottom:2px solid #3b82f6">ORÇAMENTO DA QUEIXA INICIAL (ITENS APROVADOS)</h3>
              <table>
                <thead><tr><th>Item</th><th style="text-align:center;width:80px">Qtd</th><th style="text-align:right;width:120px">Valor Unit.</th><th style="text-align:right;width:120px">Total</th><th style="text-align:center;width:110px">Status</th></tr></thead>
                <tbody>
                  ${itensQueixaAprovados.map(item => {
                    const aprovacao = item.status_aprovacao;
                    const statusStyle = aprovacao === 'aprovado'
                      ? 'background:#dcfce7;color:#166534;border:1px solid #86efac'
                      : aprovacao === 'reprovado'
                        ? 'background:#fef2f2;color:#991b1b;border:1px solid #fca5a5'
                        : 'background:#f1f5f9;color:#64748b;border:1px solid #cbd5e1';
                    const statusLabel = aprovacao === 'aprovado' ? '✓ APROVADO' : aprovacao === 'reprovado' ? '✗ REPROVADO' : '— PENDENTE';
                    const tecnicosItem = item.tecnicos?.length > 0 ? item.tecnicos.map(t => t.nome).join(', ') : '';
                    return `
                    <tr>
                      <td>${item.nome}
                        ${blocoProdutoHTML(item)}
                        ${seloPromocao(item)}
                        ${tecnicosItem ? `<div style="margin-top:4px;font-size:11px;color:#7c3aed">🔧 Técnico(s): ${tecnicosItem}</div>` : ''}
                        ${item.observacao_item ? `<div style="margin-top:6px;padding:8px;background:#eff6ff;border-left:3px solid #3b82f6;border-radius:4px"><strong style="font-size:11px;color:#1e40af">📝 Observações:</strong><p style="font-size:11px;color:#1e3a8a;margin:4px 0 0">${item.observacao_item}</p></div>` : ''}
                        ${item.vantagens ? `<div style="margin-top:6px;padding:8px;background:#f0fdf4;border-left:3px solid #22c55e;border-radius:4px"><strong style="font-size:11px;color:#166534">✓ Benefícios:</strong><p style="font-size:11px;color:#15803d;margin:4px 0 0">${item.vantagens}</p></div>` : ''}
                        ${item.desvantagens ? `<div style="margin-top:6px;padding:8px;background:#fef2f2;border-left:3px solid #f59e0b;border-radius:4px"><strong style="font-size:11px;color:#92400e">⚠️ Riscos:</strong><p style="font-size:11px;color:#78350f;margin:4px 0 0">${item.desvantagens}</p></div>` : ''}
                      </td>
                      <td style="text-align:center">${item.quantidade}</td>
                      <td style="text-align:right">${precoUnitarioHTML(item)}</td>
                      <td style="text-align:right;font-weight:600">R$ ${Number(item.valor_total || 0).toFixed(2)}</td>
                      <td style="text-align:center"><span style="padding:3px 8px;border-radius:12px;font-size:11px;font-weight:700;${statusStyle}">${statusLabel}</span></td>
                    </tr>`;
                  }).join('')}
                </tbody>
              </table>
              <div style="text-align:right;margin-top:10px;padding:10px;background:#dbeafe;border-radius:6px">
                <strong style="color:#1e40af;font-size:15px">Subtotal aprovado da queixa: R$ ${subtotalQueixaAprovado.toFixed(2)}</strong>
              </div>
            </div>
          ` : ''}

          ${defeitosEncontrados.length > 0 ? `
            <div style="margin-bottom:20px">
              <h3 style="color:#1e293b;font-size:16px;margin-bottom:15px;padding-bottom:10px;border-bottom:2px solid #f97316">ITENS COM DEFEITO IDENTIFICADOS</h3>
              ${defeitosEncontrados.map(item => `
                <div class="defect-item"><strong>✗ ${item.item}</strong>${item.comentario ? `<span>${item.comentario}</span>` : ''}</div>
              `).join('')}
            </div>
          ` : ''}

          ${atendimento.pre_diagnostico ? `
            <div style="background:#fefce8;border-left:4px solid #eab308;padding:15px;margin-bottom:20px;border-radius:4px">
              <h3 style="color:#1e293b;margin-bottom:10px;font-size:16px">PRÉ-DIAGNÓSTICO</h3>
              <p style="color:#64748b;font-size:14px;line-height:1.6;white-space:pre-wrap">${atendimento.pre_diagnostico}</p>
            </div>
          ` : ''}

          ${itensChecklistAprovados.length > 0 ? `
            <div style="margin-bottom:20px">
              <h3 style="color:#1e293b;font-size:16px;margin-bottom:15px;padding-bottom:10px;border-bottom:2px solid #f97316">ITENS DO CHECKLIST (APROVADOS)</h3>
              <table>
                <thead><tr><th>Item</th><th style="text-align:center;width:80px">Qtd</th><th style="text-align:right;width:120px">Valor Unit.</th><th style="text-align:right;width:120px">Total</th><th style="text-align:center;width:110px">Status</th></tr></thead>
                <tbody>
                  ${itensChecklistAprovados.map(item => {
                    const aprovacao = item.status_aprovacao;
                    const statusStyle = aprovacao === 'aprovado'
                      ? 'background:#dcfce7;color:#166534;border:1px solid #86efac'
                      : aprovacao === 'reprovado'
                        ? 'background:#fef2f2;color:#991b1b;border:1px solid #fca5a5'
                        : 'background:#f1f5f9;color:#64748b;border:1px solid #cbd5e1';
                    const statusLabel = aprovacao === 'aprovado' ? '✓ APROVADO' : aprovacao === 'reprovado' ? '✗ REPROVADO' : '— PENDENTE';
                    const tecnicosItem = item.tecnicos?.length > 0 ? item.tecnicos.map(t => t.nome).join(', ') : '';
                    return `
                    <tr>
                      <td>${item.nome}
                        ${blocoProdutoHTML(item)}
                        ${seloPromocao(item)}
                        ${tecnicosItem ? `<div style="margin-top:4px;font-size:11px;color:#7c3aed">🔧 Técnico(s): ${tecnicosItem}</div>` : ''}
                        ${item.observacao_item ? `<div style="margin-top:6px;padding:8px;background:#eff6ff;border-left:3px solid #3b82f6;border-radius:4px"><strong style="font-size:11px;color:#1e40af">📝 Observações:</strong><p style="font-size:11px;color:#1e3a8a;margin:4px 0 0">${item.observacao_item}</p></div>` : ''}
                        ${item.vantagens ? `<div style="margin-top:6px;padding:8px;background:#f0fdf4;border-left:3px solid #22c55e;border-radius:4px"><strong style="font-size:11px;color:#166534">✓ Benefícios:</strong><p style="font-size:11px;color:#15803d;margin:4px 0 0">${item.vantagens}</p></div>` : ''}
                        ${item.desvantagens ? `<div style="margin-top:6px;padding:8px;background:#fef2f2;border-left:3px solid #f59e0b;border-radius:4px"><strong style="font-size:11px;color:#92400e">⚠️ Riscos:</strong><p style="font-size:11px;color:#78350f;margin:4px 0 0">${item.desvantagens}</p></div>` : ''}
                      </td>
                      <td style="text-align:center">${item.quantidade}</td>
                      <td style="text-align:right">${precoUnitarioHTML(item)}</td>
                      <td style="text-align:right;font-weight:600">R$ ${Number(item.valor_total || 0).toFixed(2)}</td>
                      <td style="text-align:center"><span style="padding:3px 8px;border-radius:12px;font-size:11px;font-weight:700;${statusStyle}">${statusLabel}</span></td>
                    </tr>`;
                  }).join('')}
                </tbody>
              </table>
              <div style="text-align:right;margin-top:10px;padding:10px;background:#fed7aa;border-radius:6px">
                <strong style="color:#92400e;font-size:15px">Subtotal aprovado do checklist: R$ ${subtotalChecklistAprovado.toFixed(2)}</strong>
              </div>
            </div>
          ` : ''}

          <div class="totals">
            <div class="total-row"><span>Subtotal dos itens aprovados:</span><span>R$ ${totalAprovadoPDF.toFixed(2)}</span></div>
            ${descontoPDF > 0 ? `<div class="total-row" style="color:#86efac"><span>Desconto:</span><span>- R$ ${descontoPDF.toFixed(2)}</span></div>` : ''}
            <div class="total-final"><span>VALOR TOTAL APROVADO:</span><span class="value">R$ ${valorFinalAprovadoPDF.toFixed(2)}</span></div>
          </div>

          ${itensPendentesPDF.length > 0 ? `
            <div style="margin-bottom:20px;page-break-inside:avoid">
              <h3 style="color:#92400e;font-size:15px;margin-bottom:12px;padding-bottom:8px;border-bottom:2px solid #f59e0b">ORÇAMENTO DOS ITENS QUE FICARAM PENDENTES</h3>
              <table>
                <thead><tr><th>Item</th><th style="text-align:center;width:70px">Qtd</th><th style="text-align:right;width:110px">Valor Unit.</th><th style="text-align:right;width:110px">Total</th><th style="text-align:center;width:110px">Situação</th></tr></thead>
                <tbody>
                  ${itensPendentesPDF.map(item => {
                    const reprovado = item.status_aprovacao === 'reprovado';
                    return `
                    <tr>
                      <td>${item.nome}</td>
                      <td style="text-align:center">${item.quantidade}</td>
                      <td style="text-align:right">R$ ${Number(item.valor_unitario || 0).toFixed(2)}</td>
                      <td style="text-align:right;font-weight:600">R$ ${Number(item.valor_total || 0).toFixed(2)}</td>
                      <td style="text-align:center"><span style="padding:3px 8px;border-radius:12px;font-size:10px;font-weight:700;${reprovado ? 'background:#fef2f2;color:#991b1b;border:1px solid #fca5a5' : 'background:#f1f5f9;color:#64748b;border:1px solid #cbd5e1'}">${reprovado ? '✗ REPROVADO' : '— SEM APROVAÇÃO'}</span></td>
                    </tr>`;
                  }).join('')}
                </tbody>
              </table>
              <div style="text-align:right;margin-top:8px;padding:8px 10px;background:#fffbeb;border:1px solid #fde68a;border-radius:6px">
                <strong style="color:#92400e;font-size:13px">Total dos itens pendentes (não incluído no valor aprovado): R$ ${totalPendentePDF.toFixed(2)}</strong>
              </div>
              <p style="font-size:10px;color:#92400e;margin-top:6px">Estes itens não estão incluídos no valor total aprovado e podem ser autorizados posteriormente.</p>
            </div>
          ` : ''}

          ${atendimento.observacoes ? `<div style="background:#f8fafc;border-radius:8px;padding:15px;margin-bottom:20px"><h3 style="color:#1e293b;margin-bottom:10px;font-size:16px">OBSERVAÇÕES</h3><p style="color:#64748b;font-size:14px;line-height:1.6;white-space:pre-wrap">${atendimento.observacoes}</p></div>` : ''}

          ${atendimento.fotos?.length > 0 ? `
            <div style="margin-bottom:20px;page-break-inside:avoid">
              <h3 style="color:#1e293b;font-size:16px;margin-bottom:15px;padding-bottom:10px;border-bottom:2px solid #3b82f6">FOTOS DO ATENDIMENTO (${atendimento.fotos.length})</h3>
              <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:12px">
                ${atendimento.fotos.map((foto, idx) => `
                  <div style="border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;page-break-inside:avoid">
                    <img src="${foto.url}" alt="${foto.descricao || 'Foto ' + (idx + 1)}" style="width:100%;height:200px;object-fit:cover;display:block" />
                    <div style="padding:8px 10px;background:#f8fafc">
                      <p style="font-size:12px;color:#475569;font-weight:600;margin:0">${foto.descricao || 'Foto ' + (idx + 1)}</p>
                      ${foto.usuario ? `<p style="font-size:10px;color:#94a3b8;margin:2px 0 0">Por: ${foto.usuario}</p>` : ''}
                      ${foto.data_upload ? `<p style="font-size:10px;color:#94a3b8;margin:1px 0 0">${format(new Date(foto.data_upload), 'dd/MM/yyyy HH:mm')}</p>` : ''}
                    </div>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}

          ${todosTecnicos.length > 0 ? `<div style="background:#f5f3ff;border-radius:8px;padding:15px;margin-bottom:20px;border-left:4px solid #7c3aed"><h3 style="color:#5b21b6;margin-bottom:8px;font-size:14px">🔧 TÉCNICO(S) RESPONSÁVEL(IS)</h3><p style="color:#4c1d95;font-size:14px;font-weight:600">${todosTecnicos.join(' • ')}</p></div>` : ''}

          <div class="termos-box">
            <h3>Termos e Condições aceitos pelo cliente</h3>
            <div class="termos">${termosTexto}</div>
          </div>

          <div style="border-top:2px solid #e2e8f0;padding-top:20px;margin-top:30px">
            <p style="text-align:center;color:#64748b;font-size:12px;margin-bottom:30px">Este é um pré-orçamento e os valores podem sofrer alterações após diagnóstico completo.</p>
            ${assinaturaRecenteHTML}
            <div class="signatures">
              <div class="signature"><div class="signature-line"><p>Técnico Responsável</p><small>${tecnicosLabel}</small></div></div>
              <div class="signature"><div class="signature-line"><p>Cliente</p><small>${atendimento.cliente_nome || ''}</small></div></div>
            </div>
            <p style="text-align:center;color:#94a3b8;font-size:11px;margin-top:20px">Orçamento válido por 7 dias • ${configs?.nome_empresa || 'Fraga Auto Portas'} © ${new Date().getFullYear()}</p>
          </div>
        </body>
      </html>
    `);

    printWindow.document.close();
    setTimeout(() => {
      setIsGeneratingPDF(false);
      toast.success('PDF aberto! Clique no botão para imprimir');
    }, 500);
  } catch (error) {
    toast.error('Erro ao gerar PDF');
    console.error(error);
    setIsGeneratingPDF(false);
  }
}