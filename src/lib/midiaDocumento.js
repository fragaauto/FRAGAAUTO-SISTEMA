const EXTENSOES = {
  imagem: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'bmp'],
  audio: ['mp3', 'm4a', 'wav', 'ogg', 'oga', 'aac', 'opus'],
  video: ['mp4', 'mov', 'webm', 'm4v', 'avi', '3gp'],
};

export function tipoMidia(nomeArquivo = '') {
  const extensao = String(nomeArquivo).split('.').pop().toLowerCase();
  if (EXTENSOES.imagem.includes(extensao)) return 'imagem';
  if (EXTENSOES.audio.includes(extensao)) return 'audio';
  if (EXTENSOES.video.includes(extensao)) return 'video';
  return 'outro';
}

export const ACEITA_MIDIA =
  '.pdf,.doc,.docx,image/*,audio/*,video/*,.heic,.m4a,.m4v,.3gp';