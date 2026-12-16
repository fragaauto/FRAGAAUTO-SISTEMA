import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ShieldAlert, AlertTriangle } from 'lucide-react';
import { tiposDisciplinaresOrdenados } from '@/lib/disciplinar/tipos';
import ModalDisciplinar from './ModalDisciplinar';

export default function MenuDisciplinar({ funcionario, pendentes = [], onAbrirPendentes }) {
  const [tipoAberto, setTipoAberto] = useState(null);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="text-amber-600" title="Adicionar documento disciplinar">
            <ShieldAlert className="w-4 h-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-80">
          <DropdownMenuLabel>Documentos disciplinares</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {tiposDisciplinaresOrdenados.map((tipo) => (
            <DropdownMenuItem key={tipo.key} onClick={() => setTipoAberto(tipo.key)} className="flex flex-col items-start gap-0.5 py-2">
              <span className="text-sm font-medium text-slate-800">{tipo.titulo}</span>
              <span className="text-xs text-slate-500">{tipo.descricao}</span>
            </DropdownMenuItem>
          ))}
          {pendentes.length > 0 && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onAbrirPendentes} className="flex items-center gap-2 py-2 text-amber-800">
                <AlertTriangle className="w-4 h-4" />
                <span className="text-sm font-medium">Pendentes de assinatura ({pendentes.length})</span>
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {tipoAberto && (
        <ModalDisciplinar
          open={!!tipoAberto}
          onOpenChange={(open) => !open && setTipoAberto(null)}
          funcionario={funcionario}
          tipoKey={tipoAberto}
        />
      )}
    </>
  );
}