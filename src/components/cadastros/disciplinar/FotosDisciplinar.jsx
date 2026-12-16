import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Camera, Loader2, X } from 'lucide-react';
import { toast } from 'sonner';

export default function FotosDisciplinar({ fotos = [], onChange }) {
  const [enviando, setEnviando] = useState(false);
  const [urls, setUrls] = useState({});

  useEffect(() => {
    let ativo = true;
    if (!fotos.length) {
      setUrls({});
      return;
    }
    Promise.all(
      fotos.map(async (foto) => {
        try {
          const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: foto.file_uri, expires_in: 3600 });
          return [foto.file_uri, signed_url];
        } catch {
          return [foto.file_uri, null];
        }
      })
    ).then((pares) => { if (ativo) setUrls(Object.fromEntries(pares)); });
    return () => { ativo = false; };
  }, [fotos]);

  const adicionar = async (arquivos) => {
    const lista = Array.from(arquivos || []);
    if (!lista.length) return;
    setEnviando(true);
    try {
      const novas = [];
      for (const arquivo of lista) {
        const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file: arquivo });
        novas.push({ file_uri, nome: arquivo.name });
      }
      onChange([...fotos, ...novas]);
    } catch {
      toast.error('Não foi possível anexar as fotos');
    } finally {
      setEnviando(false);
    }
  };

  const remover = (file_uri) => onChange(fotos.filter((f) => f.file_uri !== file_uri));

  return (
    <div className="border-t pt-4">
      <div className="flex items-center gap-2 mb-2">
        <Camera className="w-4 h-4 text-orange-500" />
        <p className="text-sm font-semibold text-slate-800">Fotos</p>
        <span className="text-xs text-slate-500">(opcional)</span>
      </div>
      <p className="text-xs text-slate-500 mb-2">Anexe fotos como evidência do ocorrido. Elas ficam guardadas com o documento.</p>

      <Input
        type="file"
        accept="image/*"
        multiple
        disabled={enviando}
        onChange={(e) => {
          adicionar(e.target.files);
          e.target.value = '';
        }}
      />

      {enviando && (
        <p className="text-xs text-orange-600 mt-2 flex items-center gap-1">
          <Loader2 className="w-3 h-3 animate-spin" />Enviando fotos...
        </p>
      )}

      {fotos.length > 0 && (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 mt-3">
          {fotos.map((foto) => (
            <div key={foto.file_uri} className="relative group">
              {urls[foto.file_uri] ? (
                <img src={urls[foto.file_uri]} alt={foto.nome || 'foto'} className="w-full h-24 object-cover rounded-lg border border-slate-200" />
              ) : (
                <div className="w-full h-24 rounded-lg border border-slate-200 bg-slate-100 flex items-center justify-center">
                  <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
                </div>
              )}
              <button
                type="button"
                onClick={() => remover(foto.file_uri)}
                className="absolute top-1 right-1 bg-white/90 rounded-full p-1 shadow hover:bg-red-50"
                title="Remover foto"
              >
                <X className="w-3 h-3 text-red-600" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}