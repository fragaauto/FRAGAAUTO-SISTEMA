import React from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CRITERIOS_DESEMPENHO, NOTAS_DESEMPENHO, calcularDesempenho } from '@/lib/disciplinar/desempenho';

export default function CriteriosDesempenho({ valor, onChange }) {
  const criterios = valor && typeof valor === 'object' ? valor : {};
  const { total, maximo, percentual, classificacao } = calcularDesempenho(criterios);

  const definir = (key, campo, novo) =>
    onChange({ ...criterios, [key]: { ...(criterios[key] || {}), [campo]: novo } });

  return (
    <div className="col-span-2 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label>Critérios de avaliação</Label>
        <span className="text-xs text-slate-500">
          Total: <b className="text-slate-800">{total}</b> / {maximo} · {percentual}%
          {classificacao ? ` · ${classificacao}` : ''}
        </span>
      </div>

      <div className="space-y-3">
        {CRITERIOS_DESEMPENHO.map((grupo) => (
          <div key={grupo.grupo} className="border border-slate-200 rounded-lg overflow-hidden">
            <p className="bg-slate-100 px-2 py-1 text-xs font-bold uppercase tracking-wide text-slate-700">{grupo.grupo}</p>
            <div className="divide-y divide-slate-100">
              {grupo.itens.map((item) => (
                <div key={item.key} className="p-2 space-y-1.5">
                  <p className="text-xs text-slate-700">{item.label}</p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {NOTAS_DESEMPENHO.map((nota) => {
                      const ativo = criterios[item.key]?.nota === nota.valor;
                      return (
                        <button
                          key={nota.valor}
                          type="button"
                          title={nota.label}
                          onClick={() => definir(item.key, 'nota', ativo ? '' : nota.valor)}
                          className={`h-7 w-7 rounded-md border text-xs font-bold transition-colors ${
                            ativo
                              ? 'bg-orange-500 border-orange-500 text-white'
                              : 'bg-white border-slate-300 text-slate-600 hover:border-orange-300'
                          }`}
                        >
                          {nota.valor}
                        </button>
                      );
                    })}
                    <Input
                      className="h-7 flex-1 min-w-[140px] text-xs"
                      placeholder="Observação (opcional)"
                      value={criterios[item.key]?.obs || ''}
                      onChange={(e) => definir(item.key, 'obs', e.target.value)}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}