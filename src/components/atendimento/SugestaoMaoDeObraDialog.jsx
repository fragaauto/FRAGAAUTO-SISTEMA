import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Wrench } from 'lucide-react';

export default function SugestaoMaoDeObraDialog({ sugestao, onConfirm, onClose }) {
  if (!sugestao) return null;
  const { pecaNome, labor, tempo, valor } = sugestao;

  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Wrench className="w-5 h-5 text-orange-500" />
            Incluir mão de obra?
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2 text-sm text-slate-700">
          <p>
            A peça <strong>{pecaNome}</strong> tem a mão de obra <strong>{labor?.nome}</strong> vinculada.
            Deseja incluir agora?
          </p>
          <div className="flex gap-4 text-sm">
            {tempo > 0 && <span>Tempo: <strong>{tempo} min</strong></span>}
            <span>Valor: <strong className="text-green-700">R$ {(valor || 0).toFixed(2)}</strong></span>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Não incluir</Button>
          <Button onClick={onConfirm} className="bg-orange-500 hover:bg-orange-600">Incluir mão de obra</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}