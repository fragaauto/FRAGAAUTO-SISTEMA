import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { Loader2, Save, Tag } from 'lucide-react';
import SeletorPublico from './SeletorPublico';
import { CHAVE_AVISO_PRECO, carregarPublico, salvarPublico } from '@/lib/publicoPopups';

export default function PublicoAvisosPreco() {
  const queryClient = useQueryClient();
  const [valor, setValor] = useState({ tipo: 'todos', funcoes_ids: [], usuarios_ids: [] });
  const [salvando, setSalvando] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['publico-popups', CHAVE_AVISO_PRECO],
    queryFn: () => carregarPublico(CHAVE_AVISO_PRECO),
    staleTime: 60 * 1000,
  });

  useEffect(() => {
    if (!data) return;
    setValor({
      tipo: data.tipo || 'todos',
      funcoes_ids: data.funcoes_ids || [],
      usuarios_ids: data.usuarios_ids || [],
    });
  }, [data]);

  const salvar = async () => {
    setSalvando(true);
    try {
      await salvarPublico(CHAVE_AVISO_PRECO, valor);
      queryClient.invalidateQueries({ queryKey: ['publico-popups', CHAVE_AVISO_PRECO] });
      toast.success('Público do comunicado de preços atualizado');
    } catch (e) {
      toast.error(e?.message || 'Não foi possível salvar');
    }
    setSalvando(false);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Tag className="w-5 h-5 text-orange-500" />
          Pop-up de mudança de preço
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-slate-500">
          Sempre que um preço for alterado, este comunicado aparece para as pessoas escolhidas abaixo.
        </p>
        {isLoading ? (
          <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin text-orange-400" /></div>
        ) : (
          <>
            <SeletorPublico valor={valor} onChange={setValor} titulo="Quem vê o comunicado de preços" />
            <div className="flex justify-end">
              <Button onClick={salvar} disabled={salvando} className="bg-orange-500 hover:bg-orange-600">
                {salvando ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                Salvar público
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}