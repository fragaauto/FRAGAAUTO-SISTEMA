import jsPDF from 'jspdf';
import { format } from 'date-fns';

const LARANJA = [249, 115, 22];
const CINZA = [203, 213, 225];
const ESCURO = [30, 41, 59];
const CLARO = [100, 116, 139];

const moeda = (v) => `R$ ${(Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const pct = (v) => `${Number(v) > 0 ? '+' : ''}${(Number(v) || 0).toFixed(1).replace('.', ',')}%`;

const carregarLogo = async (url) => {
  if (!url) return null;
  try {
    const resp = await fetch(url);
    if (!resp.ok) return null;
    const blob = await resp.blob();
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    const formato = dataUrl.startsWith('data:image/png') ? 'PNG' : dataUrl.startsWith('data:image/jpeg') ? 'JPEG' : null;
    if (!formato) return null;
    const ratio = await new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve((img.naturalWidth || 1) / (img.naturalHeight || 1));
      img.onerror = () => resolve(1);
      img.src = dataUrl;
    });
    return { dataUrl, formato, ratio };
  } catch {
    return null;
  }
};

const COR_TEXTO_CLASSIFICACAO = {
  red: [185, 28, 28],
  orange: [194, 65, 12],
  green: [21, 128, 61],
  blue: [29, 78, 216],
  slate: [71, 85, 105],
};

export async function exportarRelatorioDesempenhoPdf({ config = {}, labelPeriodo = '', labelPeriodoAnterior = '', resumo = {}, colaboradores = [], evolucao = [], selecionado = 'todos' }) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const M = 14;
  const W = 210 - M * 2;
  const logo = await carregarLogo(config?.logo_url);
  const nomeEmpresa = config?.nome_empresa || 'Relatório de Desempenho';

  // Cabeçalho
  doc.setFillColor(...LARANJA);
  doc.rect(0, 0, 210, 24, 'F');
  let xTexto = M;
  if (logo) {
    try {
      const h = 13;
      const w = Math.min(45, h * logo.ratio);
      doc.addImage(logo.dataUrl, logo.formato, M, 5.5, w, h);
      xTexto = M + w + 6;
    } catch {
      xTexto = M;
    }
  }
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(nomeEmpresa, xTexto, 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Relatório de Desempenho dos Funcionários', xTexto, 18);

  let y = 32;
  doc.setTextColor(...ESCURO);
  doc.setFontSize(8.5);
  doc.text(`Período: ${labelPeriodo}   |   Comparativo: ${labelPeriodoAnterior}`, M, y);
  y += 5;
  doc.text(`Gerado em: ${format(new Date(), 'dd/MM/yyyy HH:mm')}${selecionado && selecionado !== 'todos' ? `   |   Colaborador: ${selecionado}` : ''}`, M, y);
  y += 8;

  // Indicadores
  const kpis = [
    { label: 'Produção líquida', valor: moeda(resumo.totalLiquido) },
    { label: 'Variação vs período anterior', valor: resumo.variacaoEquipe == null ? 'Sem base anterior' : pct(resumo.variacaoEquipe) },
    { label: 'Atendimentos', valor: String(resumo.totalAtendimentos || 0) },
    { label: 'Ticket médio', valor: moeda(resumo.ticketMedio) },
  ];
  const bw = (W - 9) / 4;
  kpis.forEach((k, i) => {
    const bx = M + i * (bw + 3);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(bx, y, bw, 16, 2, 2, 'FD');
    doc.setTextColor(...CLARO);
    doc.setFontSize(6.5);
    doc.text(k.label.toUpperCase(), bx + 2.5, y + 5);
    doc.setTextColor(...ESCURO);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text(k.valor, bx + 2.5, y + 12);
    doc.setFont('helvetica', 'normal');
  });
  y += 24;

  const tituloSecao = (texto) => {
    if (y > 265) { doc.addPage(); y = 16; }
    doc.setFillColor(...ESCURO);
    doc.roundedRect(M, y, W, 7, 1.5, 1.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(texto.toUpperCase(), M + 3, y + 4.7);
    doc.setFont('helvetica', 'normal');
    y += 11;
  };

  // 1) Comparativo horizontal com período anterior
  tituloSecao('Comparativo com o período anterior (produção líquida)');
  const comp = colaboradores.slice(0, 8);
  const maxVal = Math.max(1, ...comp.map(c => Math.max(c.atual?.valorLiquidoTotal || 0, c.anterior?.valorLiquidoTotal || 0)));
  comp.forEach((c) => {
    if (y > 250) { doc.addPage(); y = 16; }
    const nome = c.nome.length > 28 ? c.nome.slice(0, 27) + '…' : c.nome;
    doc.setTextColor(...ESCURO);
    doc.setFontSize(8);
    doc.text(nome, M, y + 3.5);
    const barX = M + 62;
    const barMax = W - 62 - 32;
    doc.setFillColor(...LARANJA);
    doc.rect(barX, y, Math.max(0.5, ((c.atual?.valorLiquidoTotal || 0) / maxVal) * barMax), 3.2, 'F');
    doc.setFillColor(...CINZA);
    doc.rect(barX, y + 3.6, Math.max(0.5, ((c.anterior?.valorLiquidoTotal || 0) / maxVal) * barMax), 2.4, 'F');
    doc.setTextColor(...CLARO);
    doc.setFontSize(7);
    doc.text(`${moeda(c.atual?.valorLiquidoTotal || 0)}  (ant.: ${moeda(c.anterior?.valorLiquidoTotal || 0)})`, M + W, y + 3.5, { align: 'right' });
    y += 9;
  });
  if (comp.length === 0) {
    doc.setTextColor(...CLARO);
    doc.setFontSize(8);
    doc.text('Nenhum colaborador com produção nos períodos analisados.', M, y + 3);
    y += 8;
  }
  doc.setFillColor(...LARANJA);
  doc.rect(M, y, 3, 2.5, 'F');
  doc.setTextColor(...CLARO);
  doc.setFontSize(7);
  doc.text('Período atual', M + 4.5, y + 2.2);
  doc.setFillColor(...CINZA);
  doc.rect(M + 30, y, 3, 2.5, 'F');
  doc.text('Período anterior', M + 34.5, y + 2.2);
  y += 9;

  // 2) Evolução no período
  if (evolucao && evolucao.length > 0) {
    tituloSecao('Evolução da produção no período');
    const chartH = 32;
    const baseY = y + chartH;
    const maxEv = Math.max(1, ...evolucao.map(e => Math.max(e.Atual || 0, e.Anterior || 0)));
    const slot = W / evolucao.length;
    const barW = Math.min(5, Math.max(1.2, slot * 0.28));
    doc.setDrawColor(226, 232, 240);
    doc.line(M, baseY, M + W, baseY);
    evolucao.forEach((e, i) => {
      const cx = M + slot * i + slot / 2;
      const hA = ((e.Atual || 0) / maxEv) * chartH;
      const hP = ((e.Anterior || 0) / maxEv) * chartH;
      doc.setFillColor(...LARANJA);
      doc.rect(cx - barW - 0.6, baseY - hA, barW, Math.max(0.3, hA), 'F');
      doc.setFillColor(...CINZA);
      doc.rect(cx + 0.6, baseY - hP, barW, Math.max(0.3, hP), 'F');
      doc.setTextColor(...CLARO);
      doc.setFontSize(6);
      if (evolucao.length <= 16 || i % 2 === 0) {
        doc.text(String(e.name), cx, baseY + 4, { align: 'center' });
      }
    });
    doc.setTextColor(...CLARO);
    doc.setFontSize(6.5);
    doc.text(moeda(maxEv), M, y + 3);
    y = baseY + 10;
  }

  // 3) Tabela comparativa
  tituloSecao('Desempenho por colaborador');
  const cols = [
    { titulo: 'Colaborador', w: 54, align: 'left' },
    { titulo: 'Atend.', w: 16, align: 'right' },
    { titulo: 'Concl.', w: 16, align: 'right' },
    { titulo: 'Produção líquida', w: 34, align: 'right' },
    { titulo: 'Período anterior', w: 34, align: 'right' },
    { titulo: 'Variação', w: 28, align: 'right' },
  ];
  const drawTableHeader = () => {
    doc.setFillColor(...LARANJA);
    doc.rect(M, y, W, 6.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    let cx = M;
    cols.forEach(col => {
      const tx = col.align === 'right' ? cx + col.w - 2 : cx + 2;
      doc.text(col.titulo.toUpperCase(), tx, y + 4.3, { align: col.align });
      cx += col.w;
    });
    doc.setFont('helvetica', 'normal');
    y += 7.5;
  };
  drawTableHeader();
  colaboradores.forEach((c, idx) => {
    if (y > 272) { doc.addPage(); y = 16; drawTableHeader(); }
    if (idx % 2 === 0) {
      doc.setFillColor(248, 250, 252);
      doc.rect(M, y - 1, W, 6, 'F');
    }
    doc.setTextColor(...ESCURO);
    doc.setFontSize(7.5);
    const nome = c.nome.length > 32 ? c.nome.slice(0, 31) + '…' : c.nome;
    const vals = [
      nome,
      String(c.atual?.qtdAtendimentos || 0),
      String(c.atual?.atendimentosConcluidos || 0),
      moeda(c.atual?.valorLiquidoTotal || 0),
      moeda(c.anterior?.valorLiquidoTotal || 0),
      c.variacao == null ? '—' : pct(c.variacao),
    ];
    let cx = M;
    cols.forEach((col, i) => {
      const tx = col.align === 'right' ? cx + col.w - 2 : cx + 2;
      doc.text(String(vals[i]), tx, y + 3.5, { align: col.align });
      cx += col.w;
    });
    y += 6;
  });
  y += 5;

  // 4) Laudos
  tituloSecao('Laudo de desempenho');
  colaboradores.forEach((c) => {
    const laudo = c.laudo;
    if (!laudo) return;
    if (y > 250) { doc.addPage(); y = 16; }
    doc.setTextColor(...ESCURO);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(c.nome, M, y + 3);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...(COR_TEXTO_CLASSIFICACAO[laudo.classificacao?.cor] || COR_TEXTO_CLASSIFICACAO.slate));
    doc.text(String(laudo.classificacao?.label || '').toUpperCase(), M + W, y + 3, { align: 'right' });
    y += 6;
    laudo.paragrafos.forEach(p => {
      const linhas = doc.splitTextToSize(p, W);
      linhas.forEach(linha => {
        if (y > 280) { doc.addPage(); y = 16; }
        doc.setTextColor(...ESCURO);
        doc.setFontSize(8);
        doc.text(linha, M, y + 3);
        y += 4;
      });
      y += 1.5;
    });
    y += 4;
  });

  doc.save(`desempenho_funcionarios_${format(new Date(), 'yyyy-MM-dd')}.pdf`);
}