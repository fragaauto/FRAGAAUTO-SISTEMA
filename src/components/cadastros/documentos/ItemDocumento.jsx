import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Upload, Download, Trash2, FileCheck2, Loader2, PenLine, Eye } from 'lucide-react';
import { baixarDocumento, formatarData } from '@/lib/documentosFuncionario';
import { tipoMidia } from '@/lib/midiaDocumento';
import PreviewMidia from './PreviewMidia';
import { toast } from 'sonner';

export default function ItemDocumento({ titulo, descricao, doc, onUpload, onDelete, onGerar }) {
  const [baixando, setBaixando] = useState(false);
  const [preview, setPreview] = useState(false);
  const midia = doc ? tipoMidia(doc.nome_arquivo) : 'outro';

  const baixar = async () => {
    setBaixando(true);
    try {
      await baixarDocumento(doc);
    } catch (e) {
      toast.error('Não foi possível abrir o arquivo');
    } finally {
      setBaixando(false);
    }
  };

  const detalhes = doc
    ? [
        doc.nome_arquivo,
        doc.data_documento ? `Data: ${formatarData(doc.data_documento)}` : null,
        doc.validade ? `Validade: ${formatarData(doc.validade)}` : null,
      ].filter(Boolean).join(' • ')
    : descricao || 'Pendente';

  return (
    <div className={`flex items-center gap-3 p-3 rounded-lg border ${doc ? 'bg-green-50/60 border-green-200' : 'bg-white border-slate-200'}`}>
      {preview && <PreviewMidia doc={doc} onClose={() => setPreview(false)} />}
      <FileCheck2 className={`w-4 h-4 flex-shrink-0 ${doc ? 'text-green-600' : 'text-slate-300'}`} />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-slate-800 truncate">{titulo}</p>
        <p className="text-xs text-slate-500 truncate">{detalhes}</p>
      </div>
      <Badge className={`hidden sm:inline-flex ${doc ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
        {doc ? 'Recebido' : 'Pendente'}
      </Badge>
      <div className="flex gap-1 flex-shrink-0">
        {onGerar && (
          <Button variant="ghost" size="icon" className="text-orange-600" onClick={() => onGerar(doc)} title="Gerar documento">
            <PenLine className="w-4 h-4" />
          </Button>
        )}
        <Button variant="ghost" size="icon" onClick={() => onUpload(doc)} title={doc ? 'Substituir arquivo' : 'Enviar arquivo'}>
          <Upload className="w-4 h-4" />
        </Button>
        {doc && midia !== 'outro' && (
          <Button variant="ghost" size="icon" className="text-blue-600" onClick={() => setPreview(true)} title="Visualizar">
            <Eye className="w-4 h-4" />
          </Button>
        )}
        {doc && (
          <Button variant="ghost" size="icon" onClick={baixar} disabled={baixando} title="Abrir / baixar">
            {baixando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          </Button>
        )}
        {doc && (
          <Button variant="ghost" size="icon" className="text-red-500" onClick={() => onDelete(doc)} title="Excluir">
            <Trash2 className="w-4 h-4" />
          </Button>
        )}
      </div>
    </div>
  );
}