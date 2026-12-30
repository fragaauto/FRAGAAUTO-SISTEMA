import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const MAX_BYTES = 3 * 1024 * 1024;

function hostBloqueado(host: string) {
  const h = host.toLowerCase();
  return (
    h === 'localhost' ||
    h.endsWith('.local') ||
    /^127\./.test(h) ||
    /^10\./.test(h) ||
    /^192\.168\./.test(h) ||
    /^169\.254\./.test(h) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(h) ||
    h === '::1' ||
    h === '[::1]'
  );
}

function toBase64(bytes: Uint8Array) {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

export default async function (req: Request) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e: any) => (e?.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const url = String(body?.url || '').trim();

    let alvo: URL;
    try {
      alvo = new URL(url);
    } catch {
      return Response.json({ error: 'Link inválido' }, { status: 400 });
    }
    if (!/^https?:$/.test(alvo.protocol)) return Response.json({ error: 'Link inválido' }, { status: 400 });
    if (hostBloqueado(alvo.hostname)) return Response.json({ error: 'Link não permitido' }, { status: 400 });

    const tentativas = [alvo.toString()];
    const drive = alvo.toString().match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?[^#]*id=)([\w-]+)/);
    if (drive) {
      tentativas.push(`https://drive.usercontent.google.com/download?id=${drive[1]}&export=download&confirm=t`);
    }

    let resp: Response | null = null;
    for (const u of tentativas) {
      const r = await fetch(u, { redirect: 'follow', signal: AbortSignal.timeout(20000) });
      const tipo = (r.headers.get('content-type') || '').toLowerCase();
      if (!r.ok) continue;
      if (tipo.includes('text/html')) continue;
      resp = r;
      break;
    }

    if (!resp) {
      return Response.json(
        { error: 'Não foi possível baixar o arquivo pelo link. Verifique se o link está público (qualquer pessoa com o link).' },
        { status: 400 }
      );
    }

    const bytes = new Uint8Array(await resp.arrayBuffer());
    if (bytes.length === 0) {
      return Response.json({ error: 'O arquivo do link está vazio.' }, { status: 400 });
    }
    if (bytes.length > MAX_BYTES) {
      return Response.json(
        { error: 'O arquivo do link é muito grande. Baixe o arquivo e use o botão Selecionar arquivo.' },
        { status: 400 }
      );
    }

    return Response.json({
      content_type: resp.headers.get('content-type') || 'application/octet-stream',
      base64: toBase64(bytes),
    });
  } catch (error: any) {
    if (error?.status === 429) {
      const { headers } = error.originalError?.response ?? error.response ?? error;
      return Response.json(
        { error: error.message },
        { status: 429, headers: { 'Retry-After': headers?.get?.('retry-after') ?? '60' } }
      );
    }
    return Response.json({ error: error?.message || 'Erro ao baixar o documento' }, { status: 500 });
  }
}