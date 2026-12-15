import React from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export const EXTRAS_VAZIOS = {
  rg: '', rg_orgao_emissor: '', nome_mae: '', estado_civil: '', escolaridade: '',
  pis_pasep: '', ctps_numero: '', ctps_serie: '', ctps_uf: '', titulo_eleitor: '',
  cnh_numero: '', cnh_categoria: '', reservista: '',
  banco: '', agencia: '', conta: '', tipo_conta: '', pix: '',
};

export function extrasDoFuncionario(f = {}) {
  return Object.keys(EXTRAS_VAZIOS).reduce((acc, campo) => {
    acc[campo] = f[campo] || '';
    return acc;
  }, {});
}

export default function CamposFuncionario({ form, setForm }) {
  const set = (campo) => (e) => setForm((p) => ({ ...p, [campo]: e.target.value }));

  return (
    <>
      <div className="border-t pt-4">
        <h3 className="font-semibold text-slate-700 mb-3">Documentos</h3>
        <div className="grid grid-cols-2 gap-4">
          <div><Label>RG</Label><Input value={form.rg} onChange={set('rg')} placeholder="Número do RG" /></div>
          <div><Label>Órgão emissor</Label><Input value={form.rg_orgao_emissor} onChange={set('rg_orgao_emissor')} placeholder="SSP/MG" /></div>
          <div><Label>PIS/PASEP</Label><Input value={form.pis_pasep} onChange={set('pis_pasep')} placeholder="000.00000.00-0" /></div>
          <div><Label>Título de eleitor</Label><Input value={form.titulo_eleitor} onChange={set('titulo_eleitor')} placeholder="0000 0000 0000" /></div>
          <div><Label>CTPS — número</Label><Input value={form.ctps_numero} onChange={set('ctps_numero')} placeholder="000000" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Série</Label><Input value={form.ctps_serie} onChange={set('ctps_serie')} placeholder="0000" /></div>
            <div><Label>UF</Label><Input value={form.ctps_uf} onChange={set('ctps_uf')} placeholder="MG" maxLength={2} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>CNH</Label><Input value={form.cnh_numero} onChange={set('cnh_numero')} placeholder="Nº de registro" /></div>
            <div><Label>Categoria</Label><Input value={form.cnh_categoria} onChange={set('cnh_categoria')} placeholder="AB" /></div>
          </div>
          <div><Label>Reservista</Label><Input value={form.reservista} onChange={set('reservista')} placeholder="Número do certificado" /></div>
          <div><Label>Nome da mãe</Label><Input value={form.nome_mae} onChange={set('nome_mae')} /></div>
          <div>
            <Label>Estado civil</Label>
            <Select value={form.estado_civil || undefined} onValueChange={(v) => setForm((p) => ({ ...p, estado_civil: v }))}>
              <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="solteiro">Solteiro(a)</SelectItem>
                <SelectItem value="casado">Casado(a)</SelectItem>
                <SelectItem value="divorciado">Divorciado(a)</SelectItem>
                <SelectItem value="viuvo">Viúvo(a)</SelectItem>
                <SelectItem value="uniao_estavel">União estável</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div><Label>Escolaridade</Label><Input value={form.escolaridade} onChange={set('escolaridade')} placeholder="Ex: Ensino médio completo" /></div>
        </div>
      </div>

      <div className="border-t pt-4">
        <h3 className="font-semibold text-slate-700 mb-3">Dados bancários</h3>
        <div className="grid grid-cols-2 gap-4">
          <div><Label>Banco</Label><Input value={form.banco} onChange={set('banco')} placeholder="Ex: Itaú, Bradesco" /></div>
          <div><Label>Agência</Label><Input value={form.agencia} onChange={set('agencia')} placeholder="0000-0" /></div>
          <div><Label>Conta</Label><Input value={form.conta} onChange={set('conta')} placeholder="00000-0" /></div>
          <div>
            <Label>Tipo de conta</Label>
            <Select value={form.tipo_conta || undefined} onValueChange={(v) => setForm((p) => ({ ...p, tipo_conta: v }))}>
              <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="corrente">Conta corrente</SelectItem>
                <SelectItem value="poupanca">Conta poupança</SelectItem>
                <SelectItem value="salario">Conta salário</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="col-span-2"><Label>Chave PIX</Label><Input value={form.pix} onChange={set('pix')} placeholder="CPF, e-mail, telefone ou chave aleatória" /></div>
        </div>
      </div>
    </>
  );
}