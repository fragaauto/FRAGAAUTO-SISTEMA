import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { CSS_DOCUMENTO, documentoCorpo, documentoCompleto } from './documentoHtml';

export function abrirJanelaImpressao() {
  return window.open('', '_blank');
}

export function imprimirDocumento(registro, funcionario, janela) {
  const win = janela || window.open('', '_blank');
  if (!win) return false;
  win.document.open();
  win.document.write(documentoCompleto(registro, funcionario));
  win.document.close();
  win.focus();
  setTimeout(() => {
    try { win.print(); } catch (e) { /* usuário pode imprimir manualmente */ }
  }, 500);
  return true;
}

export async function gerarPdfArquivo(registro, funcionario) {
  const holder = document.createElement('div');
  holder.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;background:#ffffff;padding:45px;';
  holder.innerHTML = `<style>${CSS_DOCUMENTO}</style><div class="doc">${documentoCorpo(registro, funcionario)}</div>`;
  document.body.appendChild(holder);
  try {
    const canvas = await html2canvas(holder, { scale: 2, backgroundColor: '#ffffff', useCORS: true });
    const pdf = new jsPDF('p', 'mm', 'a4');
    const pageW = 210;
    const pageH = 297;
    const imgH = (canvas.height * pageW) / canvas.width;
    const imgData = canvas.toDataURL('image/jpeg', 0.92);
    let restante = imgH;
    let posicao = 0;
    pdf.addImage(imgData, 'JPEG', 0, 0, pageW, imgH);
    restante -= pageH;
    while (restante > 0) {
      posicao -= pageH;
      pdf.addPage();
      pdf.addImage(imgData, 'JPEG', 0, posicao, pageW, imgH);
      restante -= pageH;
    }
    const blob = pdf.output('blob');
    const nome = `${(registro?.titulo || 'documento').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${registro?.data_documento || ''}.pdf`;
    return new File([blob], nome, { type: 'application/pdf' });
  } finally {
    holder.remove();
  }
}