import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, UserPlus, Search } from 'lucide-react';
import { toast } from 'sonner';
import { buscarCep, formatarCep, montarEndereco } from '@/lib/cep';

const CAMPOS = [
  { key: 'nome', label: 'Nome', placeholder: 'Nome completo', required_key: 'cliente_nome_obrigatorio' },
  { key: 'telefone', label: 'Telefone', placeholder: '(11) 99999-9999', required_key: 'cliente_telefone_obrigatorio' },
  { key: 'cpf_cnpj', label: 'CPF / CNPJ', placeholder: '000.000.000-00', required_key: 'cliente_cpf_obrigatorio' },
  { key: 'data_nascimento', label: 'Data de Nascimento', placeholder: 'DD/MM/AAAA', required_key: 'cliente_nascimento_obrigatorio', type: 'date' },
  { key: 'endereco', label: 'Endereço', placeholder: 'Rua, número, bairro, cidade', required_key: 'cliente_endereco_obrigatorio' },
];

export default function ModalCadastrarCliente({ open, onClose, onSave, loading, nomeInicial = '', configCampos = {} }) {
  const [form, setForm] = useState({
    nome: nomeInicial,
    telefone: '',
    cpf_cnpj: '',
    data_nascimento: '',
    endereco: '',
    cep: '',
    logradouro: '',
    bairro: '',
    cidade: '',
    uf: ''
  });
  const [buscandoCep, setBuscandoCep] = useState(false);

  const handleBuscarCep = async () => {
    if (form.cep.replace(/\D/g, '').length !== 8) return;
    setBuscandoCep(true);
    try {
      const dados = await buscarCep(form.cep);
      if (!dados) return toast.error('CEP não encontrado');
      setForm((prev) => ({
        ...prev,
        cep: dados.cep,
        logradouro: dados.logradouro,
        bairro: dados.bairro,
        cidade: dados.cidade,
        uf: dados.uf,
        endereco: montarEndereco(dados),
      }));
    } catch {
      toast.error('Não foi possível consultar o CEP');
    } finally {
      setBuscandoCep(false);
    }
  };

  React.useEffect(() => {
    if (open) {
      setForm(prev => ({ ...prev, nome: nomeInicial }));
    }
  }, [open, nomeInicial]);

  const handleChange = (key, value) => {
    setForm(prev => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    // Validar obrigatórios
    for (const campo of CAMPOS) {
      if (configCampos[campo.required_key] && !form[campo.key]) {
        alert(`O campo "${campo.label}" é obrigatório.`);
        return;
      }
    }
    onSave(form);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-orange-500" />
            Cadastrar Novo Cliente
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div>
            <Label>CEP</Label>
            <div className="flex gap-2">
              <Input
                placeholder="00000-000"
                value={form.cep}
                onChange={(e) => handleChange('cep', formatarCep(e.target.value))}
                onBlur={handleBuscarCep}
                className="h-11"
              />
              <Button type="button" variant="outline" className="h-11" onClick={handleBuscarCep} disabled={buscandoCep}>
                {buscandoCep ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              </Button>
            </div>
          </div>
          {CAMPOS.map(campo => {
            const isObrigatorio = configCampos[campo.required_key];
            return (
              <div key={campo.key}>
                <Label>
                  {campo.label}
                  {isObrigatorio && <span className="text-red-500 ml-1">*</span>}
                </Label>
                <Input
                  type={campo.type || 'text'}
                  placeholder={campo.placeholder}
                  value={form[campo.key]}
                  onChange={(e) => handleChange(campo.key, e.target.value)}
                  className="h-11"
                />
              </div>
            );
          })}

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading} className="bg-orange-500 hover:bg-orange-600">
              {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <UserPlus className="w-4 h-4 mr-2" />}
              Cadastrar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}