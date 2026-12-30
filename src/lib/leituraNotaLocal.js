import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

// Extrai o texto de um PDF direto no navegador (sem usar créditos de integração).
export async function textoDoPdf(arquivo) {
  const dados = await arquivo.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: dados }).promise;
  let texto = '';

  for (let p = 1; p <= pdf.numPages; p++) {
    const pagina = await pdf.getPage(p);
    const conteudo = await pagina.getTextContent();
    const linhas = [];
    for (const item of conteudo.items) {
      if (!item.str || !item.str.trim()) continue;
      const y = Math.round(item.transform[5]);
      const existente = linhas.find((l) => Math.abs(l.y - y) <= 2);
      if (existente) existente.partes.push({ x: item.transform[4], str: item.str });
      else linhas.push({ y, partes: [{ x: item.transform[4], str: item.str }] });
    }
    linhas.sort((a, b) => b.y - a.y);
    for (const l of linhas) {
      const linha = l.partes
        .sort((a, b) => a.x - b.x)
        .map((pt) => pt.str)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (linha) texto += linha + '\n';
    }
  }
  return texto;
}

// Lê o texto de uma foto/scan com OCR no navegador (sem usar créditos de integração).
export async function textoDaImagem(arquivo, onProgress) {
  const mod = await import('tesseract.js');
  const reconhecer = mod.recognize || mod.default?.recognize;
  const { data } = await reconhecer(arquivo, 'por', {
    logger: (m) => {
      if (m.status === 'recognizing text' && onProgress) onProgress(m.progress || 0);
    },
  });
  return data?.text || '';
}

const moneyRegex = /\d{1,3}(?:\.\d{3})*,\d{2}|\d+\.\d{2}/g;
const PURE_INT = /^\d{1,4}$/;
const codeLike = /^[A-Za-z0-9][A-Za-z0-9.\-/]{1,14}$/;
const IGNORAR = /(total|subtotal|sub-total|frete|desconto|imposto|icms|ipi|pis|cofins|troco|recebido|base de c[aá]lculo|quantidade|descri[cç][aã]o|produto|c[oó]digo|vendedor|cliente|endere[cç]o|cnpj|cpf|telefone|inscri[cç][aã]o|chave de acesso|protocolo|emitente|destinat)/i;

function paraNumero(s) {
  return parseFloat(String(s).replace(/\./g, '').replace(',', '.')) || 0;
}

// Interpreta o texto da nota e devolve os itens candidatos (o usuário revisa na tela antes de dar entrada).
export function extrairNotaDoTexto(texto) {
  const linhas = String(texto || '')
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const itens = [];

  for (const linha of linhas) {
    if (linha.length < 5) continue;
    if (IGNORAR.test(linha)) continue;
    if (!/[A-Za-zÀ-ÿ]{3}/.test(linha)) continue;

    const dinheiros = linha.match(moneyRegex) || [];
    if (dinheiros.length === 0) continue;

    let resto = linha;
    for (const d of dinheiros) resto = resto.replace(d, ' ');
    resto = resto.replace(/R\$/gi, ' ').replace(/\s+/g, ' ').trim();
    if (!/[A-Za-zÀ-ÿ]{3}/.test(resto)) continue;

    const tokens = resto.split(' ');

    let codigo = '';
    if (tokens.length > 1 && codeLike.test(tokens[0]) && /\d/.test(tokens[0]) && tokens[0].length <= 12) {
      codigo = tokens.shift();
    }

    let quantidade = 0;
    for (let i = 0; i < tokens.length; i++) {
      const bruto = tokens[i];
      const t = bruto.replace(/x$/i, '');
      if (!PURE_INT.test(t)) continue;
      const prox = tokens[i + 1] || '';
      const ehUnidade = /^(un|und|unid|pc|p[cç]|cx|kg|mt|m|par|jg|jogo)\.?$/i.test(prox);
      const ehPrefixo = /^\d+x$/i.test(bruto);
      if (ehUnidade || ehPrefixo) {
        quantidade = parseInt(t, 10);
        tokens.splice(i, 1);
        break;
      }
    }
    if (!quantidade) {
      for (let i = 0; i < tokens.length; i++) {
        if (!PURE_INT.test(tokens[i])) continue;
        const n = parseInt(tokens[i], 10);
        if (n >= 1 && n <= 999 && !(n >= 1900 && n <= 2100)) {
          quantidade = n;
          tokens.splice(i, 1);
          break;
        }
      }
    }
    if (!quantidade) quantidade = 1;

    const descricao = tokens.join(' ').replace(/\s+/g, ' ').trim();
    if (!/[A-Za-zÀ-ÿ]{3}/.test(descricao)) continue;

    let valorUnitario = 0;
    let valorTotal = 0;
    if (dinheiros.length >= 2) {
      valorUnitario = paraNumero(dinheiros[dinheiros.length - 2]);
      valorTotal = paraNumero(dinheiros[dinheiros.length - 1]);
    } else {
      valorTotal = paraNumero(dinheiros[0]);
      valorUnitario = valorTotal / quantidade;
    }

    itens.push({
      codigo,
      descricao,
      quantidade,
      valor_unitario: Number(valorUnitario.toFixed(2)),
      valor_total: Number(valorTotal.toFixed(2)),
    });
  }

  const textoLimpo = linhas.join('\n');
  const dataMatch = textoLimpo.match(/(\d{2})[/.-](\d{2})[/.-](\d{4})/);
  const data_nota = dataMatch ? `${dataMatch[1]}/${dataMatch[2]}/${dataMatch[3]}` : '';
  const numeroMatch = textoLimpo.match(/(?:nota|nf-?e?|n[º°o]\.?|documento|pedido|cupom|recibo)[^\d]{0,15}(\d{2,})/i);
  const numero_nota = numeroMatch ? numeroMatch[1] : '';
  const fornecedorLinha = linhas.find(
    (l) => /(ltda|eireli|s\.?\/?a\b|s\.?a\.|me\b|com[eé]rcio|distribuidora|autope[cç]as|auto pe[cç]as|atacado|importadora)/i.test(l) && !IGNORAR.test(l)
  );
  const fornecedor = fornecedorLinha ? fornecedorLinha.slice(0, 80) : '';

  return { itens, fornecedor, numero_nota, data_nota };
}