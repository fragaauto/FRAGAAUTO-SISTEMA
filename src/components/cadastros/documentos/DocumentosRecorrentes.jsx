import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Plus, Download, Trash2, FileText, Loader2, Eye } from 'lucide-react';
import { CATEGORIAS_DOCUMENTO, formatarData, baixarDocumento } from '@/lib/documentosFuncionario';
import { tipoMidia } from '@/lib/midiaDocumento';
import PreviewMidia from './PreviewMidia';
import { toast } from 'sonner';

export default function DocumentosRecorrentes({ documentos, onNovo, onDelete }) {
  const [baixandoId, setBaixandoId] = useState(null);
  const [preview, setPreview] = useState(null);

  const baixar = async (doc) => {
    setBaixandoId(doc.id);
    try {
      await baixarDocumento(doc);
    } catch (e) {
      toast.error('Não foi possível abrir o arquivo');
    } finally {
      setBaixandoId(null);
    }
  };

  return (
    <div className="border border-slate-200 rounded-xl overflow-hidden">
      <PreviewMidia doc={preview} onClose={() => setPreview(null)} />
      <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200">
        <div>
          <p className="font-semibold text-slate-800 text-sm">Documentos recorrentes e disciplinares</p>
          <p className="text-xs text-slate-500">Folhas de ponto assinadas, advertências, ocorrências, atestados e demais registros</p>
        </div>
        <Button size="sm" variant="outline" onClick={onNovo}>
          <Plus className="w-4 h-4 mr-1" />Enviar documento
        </Button>
      </div>
      <div className="p-2 space-y-2 bg-slate-50/60">
        {documentos.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-6">Nenhum documento recorrente enviado ainda.</p>
        ) : (
          documentos.map((doc) => (
            <div key={doc.id} className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 bg-white">
              <FileText className="w-4 h-4 flex-shrink-0 text-blue-500" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-800 truncate">{doc.titulo}</p>
                <p className="text-xs text-slate-500 truncate">
                  {[doc.nome_arquivo, doc.data_documento ? formatarData(doc.data_documento) : null].filter(Boolean).join(' • ')}
                  {doc.conteudo ? ` — ${doc.conteudo}` : ''}
                </p>
              </div>
              <Badge className="bg-blue-100 text-blue-700 hidden sm:inline-flex">
                {CATEGORIAS_DOCUMENTO[doc.categoria] || 'Outros'}
              </Badge>
              <div className="flex gap-1 flex-shrink-0">
                {tipoMidia(doc.nome_arquivo) !== 'outro' && (
                  <Button variant="ghost" size="icon" className="text-blue-600" onClick={() => setPreview(doc)} title="Visualizar">
                    <Eye className="w-4 h-4" />
                  </Button>
                )}
                <Button variant="ghost" size="icon" onClick={() => baixar(doc)} disabled={baixandoId === doc.id} title="Abrir / baixar">
                  {baixandoId === doc.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                </Button>
                <Button variant="ghost" size="icon" className="text-red-500" onClick={() => onDelete(doc)} title="Excluir">
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}