export const apenasDigitos = (v) => String(v || '').replace(/\D/g, '');

export const formatarCep = (v) => {
  const d = apenasDigitos(v).slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
};

export async function buscarCep(cep) {
  const d = apenasDigitos(cep);
  if (d.length !== 8) return null;
  const res = await fetch(`https://viacep.com.br/ws/${d}/json/`);
  if (!res.ok) return null;
  const data = await res.json();
  if (data.erro) return null;
  return {
    cep: formatarCep(d),
    logradouro: data.logradouro || '',
    bairro: data.bairro || '',
    cidade: data.localidade || '',
    uf: data.uf || '',
  };
}

export function montarEndereco({ logradouro, numero, complemento, bairro, cidade, uf, cep } = {}) {
  const partes = [];
  if (logradouro) partes.push(logradouro);
  if (numero) partes.push(`nº ${numero}`);
  if (complemento) partes.push(complemento);
  if (bairro) partes.push(bairro);
  if (cidade) partes.push(uf ? `${cidade}/${uf}` : cidade);
  else if (uf) partes.push(uf);
  if (cep) partes.push(`CEP ${cep}`);
  return partes.join(', ');
}