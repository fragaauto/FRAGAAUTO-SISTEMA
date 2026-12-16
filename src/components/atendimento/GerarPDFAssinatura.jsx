import { gerarDocumentoAtendimento } from '@/lib/pdf/documentoAtendimento';

/**
 * Botão "PDF Assinado": mesmo documento do botão "PDF",
 * exigindo a assinatura digital do cliente no atendimento.
 */
export async function gerarPDFAssinatura(atendimento, configs, setIsGenerating, toast) {
  const config = Array.isArray(configs) ? configs[0] : configs;
  return gerarDocumentoAtendimento(atendimento, config, setIsGenerating, toast, {
    exigirAssinatura: true
  });
}