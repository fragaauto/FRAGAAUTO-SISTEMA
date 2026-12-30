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

// Amplia, deixa em tons de cinza e aumenta o contraste da foto antes do OCR.
async function prepararImagemParaOcr(arquivo) {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Não foi possível abrir a imagem.'));
      el.src = url;
    });
    const largura = img.naturalWidth || img.width;
    const altura = img.naturalHeight || img.height;
    if (!largura || !altura) return arquivo;

    const escala = Math.min(3, Math.max(1, 2200 / Math.max(largura, altura)));
    const w = Math.round(largura * escala);
    const h = Math.round(altura * escala);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(img, 0, 0, w, h);

    const dados = ctx.getImageData(0, 0, w, h);
    const d = dados.data;
    for (let i = 0; i < d.length; i += 4) {
      const cinza = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const v = Math.max(0, Math.min(255, (cinza - 128) * 1.35 + 128));
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
    }
    ctx.putImageData(dados, 0, 0);
    return canvas;
  } catch {
    return arquivo;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Lê o texto de uma foto/scan com OCR no navegador (sem usar créditos de integração).
export async function textoDaImagem(arquivo, onProgress) {
  const mod = await import('tesseract.js');
  const reconhecer = mod.recognize || mod.default?.recognize;
  const imagem = await prepararImagemParaOcr(arquivo);
  const { data } = await reconhecer(imagem, 'por', {
    logger: (m) => {
      if (m.status === 'recognizing text' && onProgress) onProgress(m.progress || 0);
    },
  });
  return data?.text || '';
}

const IGNORAR = /(total|subtotal|sub-total|frete|desconto|imposto|icms|ipi|pis|cofins|troco|recebido|base de c[aá]lculo|quantidade|descri[cç][aã]o|produto|c[oó]digo|vendedor|cliente|endere[cç]o|cnpj|cpf|telefone|inscri[cç][aã]o|chave de acesso|protocolo|emitente|destinat|observa[cç][aã]o|pagto|pagamento|parcela|vencimento|d[eé]bito|documento auxiliar|n[aã]o [eé] documento|n[aã]o comprova|or[cç]amento|avenida|\brua\b|\bcep\b|\bbairro\b|\bcidade\b)/i;
const UNIDADE_RE = /(?:^|[^\w])(\d{1,4})\s*\.?\s*(UN|UND|UNID|UNIDADE|PC|P[CÇ]|CX|CAIXA|KG|MT|PAR|JG|JOGO|PT|PCT|FD|LT|RL|KIT)\b/i;
const CODE_LIKE = /^[A-Za-z0-9][A-Za-z0-9.\-/]{1,19}$/;

function candidatosValor(tok) {
  const s = String(tok || '').replace(/[R$\s]/g, '');
  if (!s) return [];
  if (/^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(s) || /^\d+,\d{1,2}$/.test(s)) {
    return [parseFloat(s.replace(/\./g, '').replace(',', '.'))];
  }
  if (/^\d+\.\d{1,2}$/.test(s)) return [parseFloat(s)];
  if (/^\d+$/.test(s)) {
    const n = parseInt(s, 10);
    if (s.length <= 2) return [n, n / 100];
    return [n / 100, n];
  }
  return [];
}

function extrairItemDaLinha(linhaOriginal) {
  let s = linhaOriginal.replace(/\s+/g, ' ').trim();
  if (s.length < 5) return null;
  if (!/[A-Za-zÀ-ÿ]{3}/.test(s)) return null;

  // Remove a numeração do item no início da linha
  const temIndice = /^\d{1,3}\s*[.)\-–—]?\s+/.test(s);
  const semIndice = temIndice ? s.replace(/^\d{1,3}\s*[.)\-–—]?\s+/, '') : s;

  let quantidade = 0;
  let codigo = '';
  let resto = semIndice;

  const mUn = semIndice.match(UNIDADE_RE);
  if (mUn) {
    quantidade = parseInt(mUn[1], 10) || 0;
    const antes = semIndice.slice(0, mUn.index).trim();
    resto = semIndice.slice(mUn.index + mUn[0].length).trim();
    const tokensAntes = antes.split(' ').filter(Boolean);
    if (tokensAntes.length) {
      const ultimo = tokensAntes[tokensAntes.length - 1];
      if (CODE_LIKE.test(ultimo) && /\d/.test(ultimo)) {
        codigo = ultimo;
        tokensAntes.pop();
      }
    }
    // CST (3 dígitos) logo após a unidade
    resto = resto.replace(/^\d{3}\s+/, '');
  }

  if (IGNORAR.test(linhaOriginal) && !(temIndice && mUn)) return null;

  // Números no fim da linha (valor unitário e total)
  const partes = resto.split(' ').filter(Boolean);
  const numeros = [];
  while (partes.length && numeros.length < 2) {
    const t = partes[partes.length - 1].replace(/^[—–\-=:;]+|[—–\-=:;]+$/g, '');
    if (!t) {
      partes.pop();
      continue;
    }
    const limpo = t.replace(/^R\$/i, '');
    if (/^\d[\d.,]*$/.test(limpo)) {
      numeros.unshift(limpo);
      partes.pop();
    } else break;
  }

  // Sem padrão de quantidade+unidade: tenta achar a quantidade no meio do texto
  if (!mUn) {
    let idxQtd = -1;
    for (let i = 0; i < partes.length; i++) {
      if (!/^\d{1,4}$/.test(partes[i])) continue;
      const n = parseInt(partes[i], 10);
      if (n >= 1 && n <= 99) {
        idxQtd = i;
        quantidade = n;
        break;
      }
    }
    if (idxQtd >= 0) {
      partes.splice(idxQtd, 1);
      if (partes[0] && CODE_LIKE.test(partes[0]) && /\d/.test(partes[0])) {
        codigo = partes.shift();
      }
    }
  }

  const descricao = partes
    .join(' ')
    .replace(/[—–\-=:;,]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!/[A-Za-zÀ-ÿ]{3}/.test(descricao)) return null;
  if (numeros.length === 0) return null;
  if (!quantidade) quantidade = 1;

  const cTot = candidatosValor(numeros[numeros.length - 1]);
  const cUn = numeros.length >= 2 ? candidatosValor(numeros[numeros.length - 2]) : [];
  if (cTot.length === 0) return null;

  let valorUnitario = 0;
  let valorTotal = 0;
  let melhor = null;
  for (const u of cUn) {
    for (const t of cTot) {
      if (u <= 0 || t <= 0) continue;
      const dif = Math.abs(u * quantidade - t) / t;
      if (dif <= 0.01 && (!melhor || dif < melhor.dif - 1e-6)) melhor = { u, t, dif };
    }
  }
  if (melhor) {
    valorUnitario = melhor.u;
    valorTotal = melhor.t;
  } else {
    valorTotal = cTot[0];
    valorUnitario = valorTotal / quantidade;
  }
  if (!(valorTotal > 0) || valorTotal > 1000000) return null;

  return {
    codigo,
    descricao,
    quantidade,
    valor_unitario: Number(valorUnitario.toFixed(2)),
    valor_total: Number(valorTotal.toFixed(2)),
  };
}

function extrairFornecedor(linhas) {
  const chaves = /(ltda|eireli|s\.?\s*\/?\s*a\b|s\.a\.|\bme\b|\bepp\b|com[eé]rcio|comercial|distribuidora|autope[cç]as|auto pe[cç]as|atacado|importadora|ind[uú]stria)/i;
  for (const l of linhas) {
    if (!chaves.test(l)) continue;
    let nome = l
      .replace(/\b(cliente|cnpj|cpf|inscri[cç][aã]o|ie\b|im\b|endere[cç]o|av\.?\b|avenida|rua\b|telefone|celular|e-?mail)\b.*$/i, '')
      .replace(/^[\s\d.\-–—|]+/, '')
      .replace(/[|—–\-]+$/g, '')
      .trim();
    if (nome.length >= 4 && /[A-Za-zÀ-ÿ]{3}/.test(nome)) return nome.slice(0, 80);
  }
  const porRotulo = linhas.find((l) => /(fornecedor|emitente)\s*[:\-]/i.test(l));
  if (porRotulo) {
    const nome = porRotulo.replace(/^.*?(fornecedor|emitente)\s*[:\-]\s*/i, '').slice(0, 80).trim();
    if (nome.length >= 3) return nome;
  }
  return '';
}

// Interpreta o texto da nota e devolve os itens candidatos (o usuário revisa na tela antes de dar entrada).
export function extrairNotaDoTexto(texto) {
  const linhas = String(texto || '')
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const itens = [];
  for (const linha of linhas) {
    const item = extrairItemDaLinha(linha);
    if (item) itens.push(item);
  }

  const textoLimpo = linhas.join('\n');
  const dataMatch =
    textoLimpo.match(/\bdata\b[^\d\n]{0,15}(\d{2})[/.-](\d{2})[/.-](\d{4})/i) ||
    textoLimpo.match(/(\d{2})[/.-](\d{2})[/.-](\d{4})/);
  const data_nota = dataMatch ? `${dataMatch[1]}/${dataMatch[2]}/${dataMatch[3]}` : '';
  const numeroMatch = textoLimpo.match(/(?:nota|nf-?e?|n[º°o]\.?|documento|pedido|cupom|recibo|dav)[^\w\n]{0,15}([A-Za-z]{0,6}-?\d{2,})/i);
  const numero_nota = numeroMatch ? numeroMatch[1].replace(/[Oo]/g, '0') : '';
  const fornecedor = extrairFornecedor(linhas);

  return { itens, fornecedor, numero_nota, data_nota };
}