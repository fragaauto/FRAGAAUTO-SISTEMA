import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { User, Building2, Loader2, Search } from 'lucide-react';
import { toast } from 'sonner';
import { buscarCep, formatarCep, montarEndereco } from '@/lib/cep';
import { useUnidade } from '@/lib/UnidadeContext';
import BancoCreditoCliente from './BancoCreditoCliente';
import SeletorGruposCliente, { useGruposClientes } from './SeletorGruposCliente';

const VAZIO = {
  tipo_pessoa: 'fisica', nome: '', telefone: '', email: '', cpf_cnpj: '', data_nascimento: '',
  endereco: '', cep: '', logradouro: '', numero: '', complemento: '', bairro: '', cidade: '', uf: '',
  nome_fantasia: '', inscricao_estadual: '', inscricao_municipal: '', email_fiscal: '', responsavel: '',
};

const camposDe = (cliente) => {
  if (!cliente) return { ...VAZIO };
  const base = { ...VAZIO };
  Object.keys(base).forEach((k) => {
    if (cliente[k] !== undefined && cliente[k] !== null) base[k] = cliente[k];
  });
  base.tipo_pessoa = cliente.tipo_pessoa || 'fisica';
  return base;
};

export default function ModalCliente({ open, onClose, cliente, onSaved }) {
  const queryClient = useQueryClient();
  const { unidadeAtual } = useUnidade();
  const editando = !!cliente?.id;
  const [form, setForm] = useState(VAZIO);
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [gruposSel, setGruposSel] = useState([]);
  const { data: gruposCliente = [] } = useGruposClientes(open && editando);

  useEffect(() => {
    if (open) setForm(camposDe(cliente));
  }, [open, cliente?.id]);

  useEffect(() => {
    if (!open || !editando) return;
    setGruposSel(gruposCliente.filter((g) => (g.cliente_ids || []).includes(cliente.id)).map((g) => g.id));
  }, [open, cliente?.id, gruposCliente]);

  const set = (campo, valor) => setForm((p) => ({ ...p, [campo]: valor }));

  const handleBuscarCep = async () => {
    if (form.cep.replace(/\D/g, '').length !== 8) return;
    setBuscandoCep(true);
    try {
      const dados = await buscarCep(form.cep);
      if (!dados) {
        toast.error('CEP não encontrado');
        return;
      }
      setForm((p) => ({
        ...p,
        cep: dados.cep,
        logradouro: dados.logradouro || p.logradouro,
        bairro: dados.bairro || p.bairro,
        cidade: dados.cidade || p.cidade,
        uf: dados.uf || p.uf,
      }));
      toast.success('Endereço preenchido pelo CEP');
    } catch {
      toast.error('Não foi possível consultar o CEP');
    } finally {
      setBuscandoCep(false);
    }
  };

  const handleSave = async () => {
    if (!form.nome || !form.telefone) return toast.error('Preencha nome e telefone');

    const temEnderecoEstruturado = [form.cep, form.logradouro, form.numero, form.complemento, form.bairro, form.cidade, form.uf]
      .some((v) => String(v || '').trim() !== '');
    const enderecoFinal = temEnderecoEstruturado ? montarEndereco(form) : (form.endereco || '');

    const payload = {
      ...form,
      endereco: enderecoFinal,
    };
    if (payload.tipo_pessoa === 'juridica') payload.data_nascimento = '';

    setSalvando(true);
    try {
      if (editando) {
        await base44.entities.Cliente.update(cliente.id, payload);
        const atualizacoesGrupos = gruposCliente
          .map((g) => {
            const ids = g.cliente_ids || [];
            const deveEstar = gruposSel.includes(g.id);
            const esta = ids.includes(cliente.id);
            if (deveEstar === esta) return null;
            return base44.entities.GrupoClientes.update(g.id, {
              cliente_ids: deveEstar ? [...ids, cliente.id] : ids.filter((id) => id !== cliente.id),
            });
          })
          .filter(Boolean);
        if (atualizacoesGrupos.length) {
          await Promise.all(atualizacoesGrupos);
          queryClient.invalidateQueries(['grupos-clientes']);
        }
        toast.success('Cliente atualizado!');
      } else {
        const { items } = await base44.entities.Cliente.filter({}, { sort: '-codigo', limit: 1, fields: ['codigo'] });
        const maxCodigo = items[0]?.codigo || 0;
        await base44.entities.Cliente.create({ ...payload, credito: 0, codigo: maxCodigo + 1, unidade_id: unidadeAtual?.id || null });
        toast.success('Cliente cadastrado!');
      }
      queryClient.invalidateQueries(['clientes']);
      onSaved?.();
      onClose();
    } catch (e) {
      toast.error(e?.message || 'Erro ao salvar cliente');
    } finally {
      setSalvando(false);
    }
  };

  const isPJ = form.tipo_pessoa === 'juridica';
  const temEnderecoEstruturado = [form.cep, form.logradouro, form.numero, form.complemento, form.bairro, form.cidade, form.uf]
    .some((v) => String(v || '').trim() !== '');

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editando ? 'Editar Cliente' : 'Novo Cliente'}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div>
            <Label>Tipo de Pessoa *</Label>
            <div className="flex gap-2 mt-1">
              <button
                type="button"
                onClick={() => set('tipo_pessoa', 'fisica')}
                className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg border-2 text-sm font-medium transition-all ${!isPJ ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-500'}`}
              >
                <User className="w-4 h-4" />Pessoa Física
              </button>
              <button
                type="button"
                onClick={() => set('tipo_pessoa', 'juridica')}
                className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg border-2 text-sm font-medium transition-all ${isPJ ? 'border-purple-500 bg-purple-50 text-purple-700' : 'border-slate-200 text-slate-500'}`}
              >
                <Building2 className="w-4 h-4" />Pessoa Jurídica
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <Label>{isPJ ? 'Razão Social *' : 'Nome *'}</Label>
              <Input value={form.nome} onChange={(e) => set('nome', e.target.value)} placeholder={isPJ ? 'Razão social' : 'Nome completo'} />
            </div>
            <div>
              <Label>Telefone *</Label>
              <Input value={form.telefone} onChange={(e) => set('telefone', e.target.value)} placeholder="(11) 99999-9999" />
            </div>
            <div>
              <Label>{isPJ ? 'E-mail para NF / Boleto' : 'Email'}</Label>
              <Input
                type="email"
                value={isPJ ? (form.email_fiscal || form.email || '') : (form.email || '')}
                onChange={(e) => set(isPJ ? 'email_fiscal' : 'email', e.target.value)}
                placeholder="email@exemplo.com"
              />
            </div>
            <div>
              <Label>{isPJ ? 'CNPJ' : 'CPF'}</Label>
              <Input value={form.cpf_cnpj} onChange={(e) => set('cpf_cnpj', e.target.value)} />
            </div>
            {!isPJ ? (
              <div>
                <Label>Data de Nascimento</Label>
                <Input type="date" value={form.data_nascimento} onChange={(e) => set('data_nascimento', e.target.value)} />
              </div>
            ) : (
              <div>
                <Label>Nome Fantasia</Label>
                <Input value={form.nome_fantasia} onChange={(e) => set('nome_fantasia', e.target.value)} />
              </div>
            )}
          </div>

          {isPJ && (
            <div className="border border-purple-200 bg-purple-50/50 rounded-lg p-3 space-y-3">
              <p className="text-xs font-semibold text-purple-800">Dados para Nota Fiscal e Boleto</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label>Inscrição Estadual</Label>
                  <Input value={form.inscricao_estadual} onChange={(e) => set('inscricao_estadual', e.target.value)} placeholder="Isento ou número" />
                </div>
                <div>
                  <Label>Inscrição Municipal</Label>
                  <Input value={form.inscricao_municipal} onChange={(e) => set('inscricao_municipal', e.target.value)} />
                </div>
                <div className="sm:col-span-2">
                  <Label>Responsável / Contato financeiro</Label>
                  <Input value={form.responsavel} onChange={(e) => set('responsavel', e.target.value)} placeholder="Nome e telefone do responsável" />
                </div>
              </div>
            </div>
          )}

          <div className="border border-slate-200 rounded-lg p-3 space-y-3">
            <p className="text-xs font-semibold text-slate-700">Endereço</p>
            <div>
              <Label>CEP</Label>
              <div className="flex gap-2">
                <Input
                  value={form.cep}
                  onChange={(e) => set('cep', formatarCep(e.target.value))}
                  onBlur={handleBuscarCep}
                  placeholder="00000-000"
                  className="max-w-[180px]"
                />
                <Button type="button" variant="outline" onClick={handleBuscarCep} disabled={buscandoCep}>
                  {buscandoCep ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                  <span className="ml-1">Buscar</span>
                </Button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <Label>Rua / Logradouro</Label>
                <Input value={form.logradouro} onChange={(e) => set('logradouro', e.target.value)} />
              </div>
              <div>
                <Label>Número</Label>
                <Input value={form.numero} onChange={(e) => set('numero', e.target.value)} />
              </div>
              <div>
                <Label>Complemento</Label>
                <Input value={form.complemento} onChange={(e) => set('complemento', e.target.value)} />
              </div>
              <div>
                <Label>Bairro</Label>
                <Input value={form.bairro} onChange={(e) => set('bairro', e.target.value)} />
              </div>
              <div>
                <Label>Cidade</Label>
                <Input value={form.cidade} onChange={(e) => set('cidade', e.target.value)} />
              </div>
              <div className="sm:col-span-3">
                <Label>Endereço completo (gerado automaticamente)</Label>
                <Input
                  value={temEnderecoEstruturado ? montarEndereco(form) : (form.endereco || '')}
                  onChange={(e) => set('endereco', e.target.value)}
                  readOnly={temEnderecoEstruturado}
                  placeholder="Rua, número, bairro, cidade"
                  className={temEnderecoEstruturado ? 'bg-slate-50' : ''}
                />
              </div>
            </div>
          </div>

          {editando && (
            <SeletorGruposCliente
              tipoPessoa={form.tipo_pessoa}
              selecionados={gruposSel}
              onChange={setGruposSel}
            />
          )}

          {editando && <BancoCreditoCliente cliente={cliente} />}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={handleSave} disabled={salvando} className="bg-orange-500 hover:bg-orange-600">
            {salvando && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}