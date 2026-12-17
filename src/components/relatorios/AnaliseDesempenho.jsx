import React, { useMemo, useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { BarChart3, FileDown, Loader2, TrendingDown, TrendingUp, Users, DollarSign, Activity } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell,
} from 'recharts';
import {
  indexarAtendimentos, agruparTransferenciasPorAtendimento, calcularProducaoPorTecnico,
  filtrarAtendimentosPorPeriodo, calcularPeriodoAnterior, gerarBuckets, evolucaoPorBuckets,
  gerarLaudo, fmtMoeda, fmtPct, isoLocal, dataBR,
} from '@/lib/producaoTecnicos';
import { exportarRelatorioDesempenhoPdf } from '@/lib/pdf/relatorioDesempenhoPdf';

const VAZIO = { qtdAtendimentos: 0, atendimentosConcluidos: 0, valorBrutoTotal: 0, valorLiquidoTotal: 0, servicos: [] };
const CORES_PIE = ['#f97316', '#3b82f6', '#22c55e', '#a855f7', '#ec4899', '#14b8a6', '#eab308', '#64748b'];

const BADGE_CLASSES = {
  red: 'bg-red-100 text-red-700 border-red-200',
  orange: 'bg-orange-100 text-orange-700 border-orange-200',
  green: 'bg-green-100 text-green-700 border-green-200',
  blue: 'bg-blue-100 text-blue-700 border-blue-200',
  slate: 'bg-slate-100 text-slate-600 border-slate-200',
};

const aplicarPreset = (p) => {
  const h = new Date();
  if (p === 'mes_atual') {
    return { inicio: isoLocal(new Date(h.getFullYear(), h.getMonth(), 1)), fim: isoLocal(h) };
  }
  if (p === 'ultimos_30') {
    const i = new Date(h); i.setDate(i.getDate() - 29);
    return { inicio: isoLocal(i), fim: isoLocal(h) };
  }
  if (p === 'ultimos_90') {
    const i = new Date(h); i.setDate(i.getDate() - 89);
    return { inicio: isoLocal(i), fim: isoLocal(h) };
  }
  if (p === 'mes_anterior') {
    return {
      inicio: isoLocal(new Date(h.getFullYear(), h.getMonth() - 1, 1)),
      fim: isoLocal(new Date(h.getFullYear(), h.getMonth(), 0)),
    };
  }
  return null;
};

export default function AnaliseDesempenho({ atendimentos = [], config = {}, isAdmin = false }) {
  const [preset, setPreset] = useState('mes_atual');
  const [periodo, setPeriodo] = useState(() => aplicarPreset('mes_atual'));
  const [tecnico, setTecnico] = useState('todos');
  const [gerandoPdf, setGerandoPdf] = useState(false);

  const { inicio, fim } = periodo;

  const { data: transferenciasProducao = [] } = useQuery({
    queryKey: ['transferencias-producao'],
    queryFn: () => base44.entities.TransferenciaProducao.list('-created_date', 3000),
    staleTime: 2 * 60 * 1000,
  });

  const mudarPreset = (p) => {
    setPreset(p);
    const r = aplicarPreset(p);
    if (r) setPeriodo(r);
  };

  const mudarData = (campo, valor) => {
    setPreset('personalizado');
    setPeriodo(prev => ({ ...prev, [campo]: valor }));
  };

  const taxasMap = useMemo(() => {
    const map = {};
    (config.taxas_pagamento || []).forEach(t => { map[t.forma] = t.taxa_percentual || 0; });
    return map;
  }, [config]);

  const totalImpostos = useMemo(
    () => (config.impostos || []).filter(i => i.ativo).reduce((sum, i) => sum + (i.percentual || 0), 0),
    [config]
  );

  const atendimentoById = useMemo(() => indexarAtendimentos(atendimentos), [atendimentos]);
  const transferenciasPorAtendimento = useMemo(() => agruparTransferenciasPorAtendimento(transferenciasProducao), [transferenciasProducao]);
  const opcoesCalc = useMemo(() => ({ taxasMap, totalImpostos, transferenciasPorAtendimento, atendimentoById }), [taxasMap, totalImpostos, transferenciasPorAtendimento, atendimentoById]);

  const periodoAnterior = useMemo(() => calcularPeriodoAnterior(inicio, fim), [inicio, fim]);

  const dadosAtuais = useMemo(
    () => calcularProducaoPorTecnico(filtrarAtendimentosPorPeriodo(atendimentos, inicio, fim), opcoesCalc),
    [atendimentos, inicio, fim, opcoesCalc]
  );
  const dadosAnteriores = useMemo(
    () => calcularProducaoPorTecnico(filtrarAtendimentosPorPeriodo(atendimentos, periodoAnterior.inicio, periodoAnterior.fim), opcoesCalc),
    [atendimentos, periodoAnterior, opcoesCalc]
  );

  const colaboradores = useMemo(() => {
    const nomes = new Set([...dadosAtuais.map(t => t.nome), ...dadosAnteriores.map(t => t.nome)]);
    return [...nomes].map(nome => {
      const atual = dadosAtuais.find(t => t.nome === nome) || VAZIO;
      const anterior = dadosAnteriores.find(t => t.nome === nome) || VAZIO;
      const variacao = anterior.valorLiquidoTotal > 0
        ? ((atual.valorLiquidoTotal - anterior.valorLiquidoTotal) / anterior.valorLiquidoTotal) * 100
        : (atual.valorLiquidoTotal > 0 ? null : 0);
      return { nome, atual, anterior, variacao };
    }).sort((a, b) => b.atual.valorLiquidoTotal - a.atual.valorLiquidoTotal || b.anterior.valorLiquidoTotal - a.anterior.valorLiquidoTotal);
  }, [dadosAtuais, dadosAnteriores]);

  useEffect(() => {
    if (tecnico !== 'todos' && !colaboradores.some(c => c.nome === tecnico)) {
      setTecnico('todos');
    }
  }, [colaboradores, tecnico]);

  const totalLiquido = dadosAtuais.reduce((s, t) => s + t.valorLiquidoTotal, 0);
  const totalAnterior = dadosAnteriores.reduce((s, t) => s + t.valorLiquidoTotal, 0);
  const totalAtendimentos = dadosAtuais.reduce((s, t) => s + t.qtdAtendimentos, 0);
  const ticketMedio = totalAtendimentos > 0 ? totalLiquido / totalAtendimentos : 0;
  const variacaoEquipe = totalAnterior > 0
    ? ((totalLiquido - totalAnterior) / totalAnterior) * 100
    : (totalLiquido > 0 ? null : 0);
  const comProducao = colaboradores.filter(c => c.atual.valorLiquidoTotal > 0);
  const mediaEquipe = comProducao.length > 0 ? totalLiquido / comProducao.length : 0;

  const colaboradoresVisiveis = tecnico === 'todos' ? colaboradores : colaboradores.filter(c => c.nome === tecnico);

  const labelPeriodo = inicio && fim ? `${dataBR(inicio)} a ${dataBR(fim)}` : '';
  const labelPeriodoAnterior = periodoAnterior.inicio && periodoAnterior.fim
    ? `${dataBR(periodoAnterior.inicio)} a ${dataBR(periodoAnterior.fim)}`
    : '';

  const laudoDe = (c) => {
    const posicao = comProducao.findIndex(x => x.nome === c.nome) + 1;
    return gerarLaudo({
      nome: c.nome,
      atual: c.atual,
      anterior: c.anterior,
      variacao: c.variacao,
      mediaEquipe,
      posicao: posicao || null,
      totalTecnicos: comProducao.length,
      totalEquipe: totalLiquido,
      labelPeriodo,
      labelAnterior: labelPeriodoAnterior,
    });
  };

  const evolucaoPara = (nome) => {
    const bucketsAtuais = gerarBuckets(inicio, fim);
    const bucketsAnteriores = gerarBuckets(periodoAnterior.inicio, periodoAnterior.fim);
    const servicosAtuais = (nome === 'todos' ? dadosAtuais : dadosAtuais.filter(t => t.nome === nome)).flatMap(t => t.servicos || []);
    const servicosAnteriores = (nome === 'todos' ? dadosAnteriores : dadosAnteriores.filter(t => t.nome === nome)).flatMap(t => t.servicos || []);
    return evolucaoPorBuckets(servicosAtuais, servicosAnteriores, bucketsAtuais, bucketsAnteriores);
  };

  const evolucaoData = evolucaoPara(tecnico);

  const comparativoData = useMemo(() => {
    const base = (tecnico === 'todos' ? colaboradores : colaboradores.filter(c => c.nome === tecnico)).slice(0, 8);
    return base.map(c => ({
      nome: c.nome,
      Atual: Number((c.atual.valorLiquidoTotal || 0).toFixed(2)),
      Anterior: Number((c.anterior.valorLiquidoTotal || 0).toFixed(2)),
    }));
  }, [colaboradores, tecnico]);

  const participacaoData = useMemo(() => {
    const base = comProducao.slice(0, 6).map(c => ({ name: c.nome, value: Number(c.atual.valorLiquidoTotal.toFixed(2)) }));
    const resto = comProducao.slice(6).reduce((s, c) => s + c.atual.valorLiquidoTotal, 0);
    if (resto > 0) base.push({ name: 'Outros', value: Number(resto.toFixed(2)) });
    return base;
  }, [comProducao]);

  const handleExportar = async (nomeAlvo = null) => {
    const alvo = nomeAlvo ? colaboradores.filter(c => c.nome === nomeAlvo) : colaboradoresVisiveis;
    if (alvo.length === 0) {
      toast.error('Nenhum colaborador com dados no período selecionado');
      return;
    }
    setGerandoPdf(true);
    try {
      const totalLiquidoAlvo = alvo.reduce((s, c) => s + c.atual.valorLiquidoTotal, 0);
      const totalAnteriorAlvo = alvo.reduce((s, c) => s + c.anterior.valorLiquidoTotal, 0);
      const totalAtendAlvo = alvo.reduce((s, c) => s + c.atual.qtdAtendimentos, 0);
      await exportarRelatorioDesempenhoPdf({
        config,
        labelPeriodo,
        labelPeriodoAnterior,
        selecionado: nomeAlvo || tecnico,
        resumo: {
          totalLiquido: totalLiquidoAlvo,
          totalAtendimentos: totalAtendAlvo,
          ticketMedio: totalAtendAlvo > 0 ? totalLiquidoAlvo / totalAtendAlvo : 0,
          variacaoEquipe: totalAnteriorAlvo > 0
            ? ((totalLiquidoAlvo - totalAnteriorAlvo) / totalAnteriorAlvo) * 100
            : (totalLiquidoAlvo > 0 ? null : 0),
        },
        colaboradores: alvo.map(c => ({ ...c, laudo: laudoDe(c) })),
        evolucao: nomeAlvo ? evolucaoPara(nomeAlvo) : evolucaoData,
      });
      toast.success('PDF gerado com sucesso!');
    } catch (e) {
      toast.error('Erro ao gerar PDF');
    } finally {
      setGerandoPdf(false);
    }
  };

  if (!isAdmin) return null;

  const resumoVisivel = tecnico === 'todos'
    ? { liquido: totalLiquido, atend: totalAtendimentos, ticket: ticketMedio, variacao: variacaoEquipe }
    : (() => {
        const c = colaboradoresVisiveis[0];
        if (!c) return { liquido: 0, atend: 0, ticket: 0, variacao: 0 };
        return {
          liquido: c.atual.valorLiquidoTotal,
          atend: c.atual.qtdAtendimentos,
          ticket: c.atual.qtdAtendimentos > 0 ? c.atual.valorLiquidoTotal / c.atual.qtdAtendimentos : 0,
          variacao: c.variacao,
        };
      })();
  const variacaoPositiva = (resumoVisivel.variacao || 0) >= 0;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-orange-500" />
            Análise de Desempenho — exclusivo para administradores
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <Label className="text-xs">Período</Label>
              <Select value={preset} onValueChange={mudarPreset}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="mes_atual">Mês atual</SelectItem>
                  <SelectItem value="ultimos_30">Últimos 30 dias</SelectItem>
                  <SelectItem value="ultimos_90">Últimos 90 dias</SelectItem>
                  <SelectItem value="mes_anterior">Mês anterior</SelectItem>
                  <SelectItem value="personalizado">Personalizado</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Data início</Label>
              <Input type="date" value={inicio} onChange={e => mudarData('inicio', e.target.value)} className="mt-1" />
            </div>
            <div>
              <Label className="text-xs">Data fim</Label>
              <Input type="date" value={fim} onChange={e => mudarData('fim', e.target.value)} className="mt-1" />
            </div>
            <div>
              <Label className="text-xs">Colaborador</Label>
              <Select value={tecnico} onValueChange={setTecnico}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos os colaboradores</SelectItem>
                  {colaboradores.map(c => (
                    <SelectItem key={c.nome} value={c.nome}>{c.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <p className="text-xs text-slate-500">
              Comparativo automático com o período anterior: <strong>{labelPeriodoAnterior || '—'}</strong>
            </p>
            <Button size="sm" variant="outline" onClick={() => handleExportar(null)} disabled={gerandoPdf}>
              {gerandoPdf ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <FileDown className="w-4 h-4 mr-2" />}
              Exportar PDF
            </Button>
          </div>
        </CardContent>
      </Card>

      {colaboradores.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Users className="w-12 h-12 mx-auto mb-4 text-slate-300" />
            <p className="text-slate-500">Nenhum atendimento com técnico atribuído no período selecionado</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardContent className="pt-5">
                <p className="text-xs text-slate-500 flex items-center gap-1"><DollarSign className="w-3 h-3" />Produção líquida</p>
                <p className="text-2xl font-bold text-green-600 mt-1">{fmtMoeda(resumoVisivel.liquido)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-5">
                <p className="text-xs text-slate-500 flex items-center gap-1">
                  {variacaoPositiva ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                  Variação vs período anterior
                </p>
                <p className={`text-2xl font-bold mt-1 ${resumoVisivel.variacao == null ? 'text-slate-500' : variacaoPositiva ? 'text-emerald-600' : 'text-red-600'}`}>
                  {resumoVisivel.variacao == null ? 'Sem base' : fmtPct(resumoVisivel.variacao)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-5">
                <p className="text-xs text-slate-500 flex items-center gap-1"><Activity className="w-3 h-3" />Atendimentos</p>
                <p className="text-2xl font-bold text-blue-600 mt-1">{resumoVisivel.atend}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-5">
                <p className="text-xs text-slate-500 flex items-center gap-1"><Users className="w-3 h-3" />Ticket médio</p>
                <p className="text-2xl font-bold text-orange-600 mt-1">{fmtMoeda(resumoVisivel.ticket)}</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Comparativo com o período anterior (produção líquida)</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={comparativoData} layout="vertical" margin={{ top: 5, right: 12, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis type="number" tick={{ fontSize: 10 }} tickFormatter={v => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v)} />
                    <YAxis type="category" dataKey="nome" width={120} tick={{ fontSize: 10 }} tickFormatter={(v) => (String(v).length > 17 ? String(v).slice(0, 16) + '…' : v)} />
                    <Tooltip formatter={(v) => fmtMoeda(v)} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="Atual" fill="#f97316" radius={[0, 4, 4, 0]} />
                    <Bar dataKey="Anterior" fill="#cbd5e1" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Evolução da produção no período</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={evolucaoData} margin={{ top: 5, right: 12, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} tickFormatter={v => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v)} />
                    <Tooltip formatter={(v) => fmtMoeda(v)} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="Atual" stroke="#f97316" strokeWidth={2} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="Anterior" stroke="#94a3b8" strokeWidth={2} strokeDasharray="4 4" dot={{ r: 2 }} />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Participação na produção do período</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie data={participacaoData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={85} innerRadius={48}>
                      {participacaoData.map((entry, i) => (
                        <Cell key={i} fill={CORES_PIE[i % CORES_PIE.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => fmtMoeda(v)} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Tabela comparativa</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="text-left p-2">Colaborador</th>
                        <th className="text-right p-2">Atend.</th>
                        <th className="text-right p-2">Produção líquida</th>
                        <th className="text-right p-2">Anterior</th>
                        <th className="text-right p-2">Variação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {colaboradoresVisiveis.map(c => (
                        <tr key={c.nome} className="border-b border-slate-100 hover:bg-slate-50 cursor-pointer" onClick={() => setTecnico(c.nome)}>
                          <td className="p-2 font-medium text-slate-700">{c.nome}</td>
                          <td className="p-2 text-right">{c.atual.qtdAtendimentos}</td>
                          <td className="p-2 text-right font-semibold">{fmtMoeda(c.atual.valorLiquidoTotal)}</td>
                          <td className="p-2 text-right text-slate-500">{fmtMoeda(c.anterior.valorLiquidoTotal)}</td>
                          <td className={`p-2 text-right font-semibold ${c.variacao == null ? 'text-slate-400' : c.variacao < 0 ? 'text-red-600' : c.variacao > 0 ? 'text-green-600' : 'text-slate-500'}`}>
                            {c.variacao == null ? '—' : fmtPct(c.variacao)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Laudo de desempenho</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {colaboradoresVisiveis.map(c => {
                const laudo = laudoDe(c);
                return (
                  <div key={c.nome} className="border border-slate-200 rounded-xl p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-semibold text-slate-800">{c.nome}</h3>
                        <p className="text-xs text-slate-500">
                          {c.atual.qtdAtendimentos} atendimento(s) • Produção líquida {fmtMoeda(c.atual.valorLiquidoTotal)}
                          {c.variacao != null && <> • Variação {fmtPct(c.variacao)}</>}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className={BADGE_CLASSES[laudo.classificacao.cor] || BADGE_CLASSES.slate}>
                          {laudo.classificacao.label}
                        </Badge>
                        <Button size="sm" variant="outline" onClick={() => handleExportar(c.nome)} disabled={gerandoPdf}>
                          <FileDown className="w-3.5 h-3.5 mr-1" />PDF
                        </Button>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      {laudo.paragrafos.map((p, i) => (
                        <p key={i} className="text-sm text-slate-600 leading-relaxed">{p}</p>
                      ))}
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}