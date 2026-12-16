import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { base44 } from '@/api/base44Client';
import { CSS_DOCUMENTO, documentoCorpo, documentoCompleto } from './documentoHtml';

export function abrirJanelaImpressao() {
  return window.open('', '_blank');
}

// As fotos ficam em armazenamento privado: geramos um link temporário só para montar o documento.
async function fotosParaImpressao(registro) {
  const fotos = Array.isArray(registro?.fotos) ? registro.fotos : [];
  const resolvidas = [];
  for (const foto of fotos) {
    if (!foto?.file_uri) continue;
    try {
      const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({
        file_uri: foto.file_uri,
        expires_in: 3600,
      });
      resolvidas.push({ url: signed_url, nome: foto.nome });
    } catch (e) {
      // foto indisponível: o documento segue sem ela
    }
  }
  return resolvidas;
}

function imprimirQuandoPronto(win) {
  let feito = false;
  const imprimir = () => {
    if (feito) return;
    feito = true;
    try { win.print(); } catch (e) { /* usuário pode imprimir manualmente */ }
  };
  const imagens = Array.from(win.document.images || []);
  const pendentes = imagens.filter((img) => !img.complete);
  if (!pendentes.length) {
    setTimeout(imprimir, 500);
    return;
  }
  let restantes = pendentes.length;
  const pronto = () => {
    restantes -= 1;
    if (restantes <= 0) setTimeout(imprimir, 300);
  };
  pendentes.forEach((img) => {
    img.onload = pronto;
    img.onerror = pronto;
  });
  setTimeout(imprimir, 6000);
}

export async function imprimirDocumento(registro, funcionario, janela) {
  const win = janela || window.open('', '_blank');
  if (!win) return false;
  const fotos_impressao = await fotosParaImpressao(registro);
  win.document.open();
  win.document.write(documentoCompleto({ ...registro, fotos_impressao }, funcionario));
  win.document.close();
  win.focus();
  imprimirQuandoPronto(win);
  return true;
}

export async function gerarPdfArquivo(registro, funcionario) {
  const fotos_impressao = await fotosParaImpressao(registro);
  const holder = document.createElement('div');
  holder.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;background:#ffffff;padding:45px;';
  holder.innerHTML = `<style>${CSS_DOCUMENTO}</style><div class="doc">${documentoCorpo({ ...registro, fotos_impressao }, funcionario)}</div>`;
  document.body.appendChild(holder);
  try {
    const canvas = await html2canvas(holder, {
      scale: 2,
      backgroundColor: '#ffffff',
      useCORS: true,
      imageTimeout: 20000,
    });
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