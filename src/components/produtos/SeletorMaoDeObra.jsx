import React, { useState, useMemo } from 'react';
import { Check, ChevronsUpDown, Search } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { filtrarProdutos } from '@/lib/produtoSearch';

// Seletor pesquisável de mão de obra vinculada a uma peça.
// props: produtos (somente itens de mão de obra), value (produto_id), onChange(id)
export default function SeletorMaoDeObra({ produtos = [], value, onChange }) {
  const [open, setOpen] = useState(false);
  const [busca, setBusca] = useState('');

  const selecionado = useMemo(
    () => produtos.find(p => p.id === value) || null,
    [produtos, value]
  );

  // mesma busca dos demais campos do sistema: nome, código, descrição, categoria e modelos compatíveis
  const filtrados = useMemo(
    () => (busca.trim() ? filtrarProdutos(produtos, busca) : produtos),
    [produtos, busca]
  );

  const escolher = (id) => {
    onChange(id);
    setOpen(false);
    setBusca('');
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-full h-11 mt-1 justify-between text-sm font-normal"
        >
          <span className={cn('truncate', !selecionado && 'text-muted-foreground')}>
            {selecionado
              ? `${selecionado.codigo ? selecionado.codigo + ' — ' : ''}${selecionado.nome}`
              : 'Nenhuma'}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start" sideOffset={4}>
        <Command shouldFilter={false}>
          <div className="flex items-center border-b px-3">
            <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
            <CommandInput
              placeholder="Buscar mão de obra por nome ou código..."
              value={busca}
              onValueChange={setBusca}
              className="h-9"
            />
          </div>
          <CommandList>
            <CommandEmpty>Nenhuma mão de obra encontrada.</CommandEmpty>
            <CommandGroup>
              <CommandItem value="nenhuma" onSelect={() => escolher('')} className="gap-2">
                <Check className={cn('h-4 w-4', !value ? 'opacity-100' : 'opacity-0')} />
                <span className="text-slate-500">Nenhuma</span>
              </CommandItem>
              {filtrados.slice(0, 200).map(p => (
                <CommandItem
                  key={p.id}
                  value={p.id}
                  onSelect={() => escolher(p.id)}
                  className="gap-2"
                >
                  <Check className={cn('h-4 w-4', value === p.id ? 'opacity-100' : 'opacity-0')} />
                  <span className="font-mono text-xs text-slate-500 min-w-[60px]">{p.codigo || '—'}</span>
                  <span className="truncate">{p.nome}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}