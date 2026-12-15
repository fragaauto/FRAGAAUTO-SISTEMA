import React from 'react';
import ItemDocumento from './ItemDocumento';
import { modelosDoItem } from '@/lib/documentosAdmissao/modelos';

export default function ChecklistDocumentos({ titulo, subtitulo, itens, documentos, onUpload, onDelete, onGerar }) {
  const recebidos = itens.filter((item) => documentos.some((d) => d.tipo_documento === item.key)).length;

  return (
    <div className="border border-slate-200 rounded-xl overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200">
        <div>
          <p className="font-semibold text-slate-800 text-sm">{titulo}</p>
          {subtitulo && <p className="text-xs text-slate-500">{subtitulo}</p>}
        </div>
        <span className={`text-xs font-semibold ${recebidos === itens.length ? 'text-green-600' : 'text-slate-600'}`}>
          {recebidos}/{itens.length}
        </span>
      </div>
      <div className="p-2 space-y-2 bg-slate-50/60">
        {itens.map((item) => (
          <ItemDocumento
            key={item.key}
            titulo={item.titulo}
            descricao={item.descricao}
            doc={documentos.find((d) => d.tipo_documento === item.key)}
            onUpload={(doc) => onUpload(item, doc)}
            onDelete={onDelete}
            onGerar={onGerar && modelosDoItem(item.key).length > 0 ? (doc) => onGerar(item, doc) : undefined}
          />
        ))}
      </div>
    </div>
  );
}