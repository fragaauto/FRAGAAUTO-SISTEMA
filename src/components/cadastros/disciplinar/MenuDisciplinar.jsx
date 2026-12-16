import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { ShieldAlert, AlertTriangle } from 'lucide-react';
import { tiposDisciplinaresOrdenados } from '@/lib/disciplinar/tipos';
import ModalDisciplinar from './ModalDisciplinar';

export default function MenuDisciplinar({ funcionario, pendentes = [], onAbrirPendentes }) {
  const [escolhendo, setEscolhendo] = useState(false);
  const [tipoAberto, setTipoAberto] = useState(null);

  const escolher = (key) => {
    setEscolhendo(false);
    setTipoAberto(key);
  };

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="text-amber-600"
        title="Adicionar documento disciplinar"
        onClick={() => setEscolhendo(true)}
      >
        <ShieldAlert className="w-4 h-4" />
      </Button>

      <Dialog open={escolhendo} onOpenChange={setEscolhendo}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-amber-600" />
              Documento disciplinar
            </DialogTitle>
          </DialogHeader>

          <p className="text-xs text-slate-500 -mt-2">{funcionario?.nome_completo}</p>

          <div className="space-y-2 max-h-[55vh] overflow-y-auto pr-1">
            {tiposDisciplinaresOrdenados.map((tipo) => (
              <button
                key={tipo.key}
                type="button"
                onClick={() => escolher(tipo.key)}
                className="w-full text-left p-3 rounded-lg border border-slate-200 hover:border-amber-300 hover:bg-amber-50 transition-all"
              >
                <p className="text-sm font-semibold text-slate-800">{tipo.titulo}</p>
                {tipo.descricao && <p className="text-xs text-slate-500 mt-0.5">{tipo.descricao}</p>}
              </button>
            ))}
          </div>

          {pendentes.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setEscolhendo(false);
                onAbrirPendentes?.();
              }}
              className="w-full flex items-center gap-2 p-3 rounded-lg border border-amber-300 bg-amber-50 text-amber-800 text-sm font-semibold"
            >
              <AlertTriangle className="w-4 h-4" />
              Pendentes de assinatura ({pendentes.length})
            </button>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setEscolhendo(false)}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {tipoAberto && (
        <ModalDisciplinar
          open
          onOpenChange={(open) => !open && setTipoAberto(null)}
          funcionario={funcionario}
          tipoKey={tipoAberto}
        />
      )}
    </>
  );
}