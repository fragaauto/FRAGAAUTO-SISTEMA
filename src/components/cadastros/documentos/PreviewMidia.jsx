import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Loader2 } from 'lucide-react';
import { tipoMidia } from '@/lib/midiaDocumento';

export default function PreviewMidia({ doc, onClose }) {
  const [url, setUrl] = useState(null);
  const [carregando, setCarregando] = useState(false);
  const tipo = tipoMidia(doc?.nome_arquivo || doc?.titulo);

  useEffect(() => {
    let ativo = true;
    setUrl(null);
    if (!doc?.file_uri) return;
    setCarregando(true);
    base44.integrations.Core.CreateFileSignedUrl({ file_uri: doc.file_uri, expires_in: 3600 })
      .then(({ signed_url }) => { if (ativo) setUrl(signed_url); })
      .catch(() => { if (ativo) setUrl(null); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, [doc?.file_uri]);

  return (
    <Dialog open={!!doc} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="truncate">{doc?.titulo || 'Visualizar arquivo'}</DialogTitle>
        </DialogHeader>

        <div className="flex items-center justify-center bg-slate-900/5 rounded-lg p-2 min-h-[160px]">
          {carregando || !url ? (
            <Loader2 className="w-6 h-6 animate-spin text-orange-400" />
          ) : tipo === 'imagem' ? (
            <img src={url} alt={doc?.titulo || 'foto'} className="max-h-[65vh] w-auto rounded-lg object-contain" />
          ) : tipo === 'audio' ? (
            <audio src={url} controls className="w-full" />
          ) : tipo === 'video' ? (
            <video src={url} controls className="max-h-[65vh] w-full rounded-lg" />
          ) : (
            <p className="text-sm text-slate-500 p-6">Este arquivo não pode ser visualizado aqui.</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}