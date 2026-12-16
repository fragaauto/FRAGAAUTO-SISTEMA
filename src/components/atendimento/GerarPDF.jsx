import { gerarDocumentoAtendimento } from '@/lib/pdf/documentoAtendimento';

/**
 * Botão "PDF": mesmo documento completo do "PDF Assinado",
 * sem exigir que o cliente já tenha assinado.
 */
export async function gerarPDF(atendimento, configs, setIsGeneratingPDF, toast, produtos = []) {
  const config = Array.isArray(configs) ? configs[0] : configs;
  return gerarDocumentoAtendimento(atendimento, config, setIsGeneratingPDF, toast, {
    produtos,
    exigirAssinatura: false
  });
}