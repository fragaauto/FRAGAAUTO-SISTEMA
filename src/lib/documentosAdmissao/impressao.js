import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { CSS_DOC } from './html';

export function abrirJanelaImpressao() {
  return window.open('', '_blank');
}

export function imprimirHtml(html, janela) {
  const win = janela || window.open('', '_blank');
  if (!win) return false;
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => {
    try { win.print(); } catch (e) { /* o usuário pode imprimir manualmente */ }
  }, 500);
  return true;
}

export async function gerarPdfDocumento(corpoHtml, nomeArquivo) {
  const holder = document.createElement('div');
  holder.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;background:#ffffff;padding:45px;';
  holder.innerHTML = `<style>${CSS_DOC}</style><div class="doc">${corpoHtml}</div>`;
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
    return new File([blob], nomeArquivo, { type: 'application/pdf' });
  } finally {
    holder.remove();
  }
}