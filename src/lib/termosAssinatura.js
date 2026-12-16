export const TERMOS_ASSINATURA_PADRAO = `1. Assinando este termo, autorizo a execução do diagnóstico relacionado à queixa que apresentei, e tenho ciência de que o diagnóstico é cobrado em valor à parte dos serviços corretivos e que, em caso de desistência da manutenção, devo efetuar o pagamento do diagnóstico. Estou ciente de que o valor do diagnóstico é calculado de acordo com o valor da hora técnica e o tempo efetivo para concluí-lo, sendo o valor mínimo de R$ 80,00.

2. Estou ciente de que qualquer peça fornecida por mim, adquirida de um terceiro, em caso de defeitos ou avarias, a Auto Portas Monlevade LTDA não tem responsabilidade pela garantia e que, em caso de necessidade de desmontagem e reinstalação, deverei arcar com os custos de mão de obra novamente.

3. Em concordância, assino abaixo de maneira digital com meu nome, rubrica ou minhas iniciais.`;

export const termosAssinatura = (config) =>
  (config?.termos_assinatura_os || '').trim() || TERMOS_ASSINATURA_PADRAO;