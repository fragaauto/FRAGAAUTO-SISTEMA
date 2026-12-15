import { CSS_DOCUMENTO } from '@/lib/disciplinar/documentoHtml';
import { EMPRESA } from '@/lib/disciplinar/tipos';

const CSS_EXTRA = `
  .sigs { flex-wrap: wrap; }
  .sig { flex: 1 1 44%; }
  .clausula { margin: 0 0 5px; }
  .itens td { height: 17px; }
`;

export const CSS_DOC = `${CSS_DOCUMENTO}${CSS_EXTRA}`;

export const esc = (valor) => String(valor ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const v = (valor) => (valor === undefined || valor === null || valor === '' ? '&nbsp;' : esc(valor));
export const fill = (valor, vazio = '______________________') => (valor ? esc(valor) : vazio);

export const linha = (label, valor) => `<div class="linha"><span class="lbl">${label}:</span><span class="vl">${v(valor)}</span></div>`;
export const sec = (numero, titulo, conteudo) => `<div class="sec"><h3>${numero ? `${numero}. ` : ''}${titulo}</h3>${conteudo}</div>`;
export const par = (texto) => `<p class="par">${texto}</p>`;
export const clausula = (numero, titulo, texto) => `<p class="par clausula"><b>Cláusula ${numero}ª – ${titulo}.</b> ${texto}</p>`;

export const dataFmt = (iso) => {
  if (!iso) return '';
  const [ano, mes, dia] = String(iso).slice(0, 10).split('-');
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : iso;
};

export const moeda = (valor) => {
  if (valor === undefined || valor === null || valor === '') return '';
  return Number(valor).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export const localData = (iso) => {
  if (!iso) return `${EMPRESA.cidade}, _____ de __________________ de ______.`;
  const base = new Date(`${String(iso).slice(0, 10)}T12:00:00`);
  return `${EMPRESA.cidade}, ${base.getDate()} de ${MESES[base.getMonth()]} de ${base.getFullYear()}.`;
};

export const cargo = (funcionario, dados = {}) => dados.cargo || funcionario?.funcao_nome || '';

export const cabecalho = (modelo) => `
  <div class="head">
    <div class="emp">${EMPRESA.razao}</div>
    <div class="meta">CNPJ: ${EMPRESA.cnpj} &nbsp;|&nbsp; ${EMPRESA.endereco}</div>
  </div>
  <div class="title">
    <h2>${esc(modelo.titulo)}</h2>
    <p>${esc(modelo.subtitulo || '')}</p>
  </div>
  ${modelo.nota ? `<div class="note">${esc(modelo.nota)}</div>` : ''}
`;

export const blocoAssinaturas = (modelo, assinaturas = {}) => `
  <div class="sigs">
    ${(modelo.assinantes || []).map((s) => {
      const sig = assinaturas[s.key] || {};
      return `<div class="sig">
        ${sig.imagem ? `<img src="${sig.imagem}" alt="" />` : '<div class="space"></div>'}
        <div class="line">${esc(s.label)}</div>
        ${sig.nome ? `<div class="name">${esc(sig.nome)}</div>` : ''}
      </div>`;
    }).join('')}
  </div>
`;

export function documentoCorpo(modelo, funcionario, dados = {}, assinaturas = {}) {
  if (!modelo) return '';
  return `${cabecalho(modelo)}${modelo.corpo(funcionario || {}, dados || {})}${blocoAssinaturas(modelo, assinaturas)}`;
}

export function documentoCompleto(modelo, funcionario, dados = {}, assinaturas = {}) {
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8" /><title>${esc(modelo?.titulo || 'Documento')}</title><style>${CSS_DOC}</style></head><body><div class="doc">${documentoCorpo(modelo, funcionario, dados, assinaturas)}</div></body></html>`;
}