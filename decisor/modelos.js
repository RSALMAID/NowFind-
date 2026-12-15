/* NowFind Decisor: modelos prontos. Conhecimento curado e revisável. */
(function (raiz) {
'use strict';
const C = (nome, sentido, escala, extra) => Object.assign({nome, sentido: sentido || 'max', escala: escala || 'nota', unidade: '', curva: 'linear'}, extra || {});
const MODELOS = [
  /* ---------- escolher entre opções ---------- */
  {id: 'emprego', tipo: 'escolha', grupo: 'Carreira', nome: 'Oferta de emprego', desc: 'Comparar propostas de trabalho ou ficar onde está.',
    criterios: [C('Salário e benefícios (R$/mês)', 'max', 'numero', {unidade: 'R$', curva: 'decrescente'}), C('Crescimento e aprendizado'), C('Tempo de deslocamento (min/dia)', 'min', 'numero', {unidade: 'min'}), C('Estabilidade da empresa'), C('Equilíbrio com a vida pessoal'), C('Cultura e liderança')],
    perguntas: ['Qual é o plano de carreira real, com exemplos de quem cresceu?', 'O que está incluso nos benefícios (saúde, PLR, vale)?', 'Como é a rotina de horas extras?']},
  {id: 'faculdade', tipo: 'escolha', grupo: 'Estudos', nome: 'Faculdade ou curso', desc: 'Escolher instituição, curso ou modalidade.',
    criterios: [C('Mensalidade (R$)', 'min', 'numero', {unidade: 'R$'}), C('Qualidade e reputação'), C('Empregabilidade na área'), C('Distância ou formato (EAD/presencial)'), C('Grade e conteúdo'), C('Duração (semestres)', 'min', 'numero', {unidade: 'semestres'})],
    perguntas: ['Qual a nota do curso no MEC (Enade/CPC)?', 'Onde trabalham os ex-alunos?', 'Há bolsas, FIES ou descontos?']},
  {id: 'aluguel', tipo: 'escolha', grupo: 'Moradia', nome: 'Imóvel para alugar', desc: 'Comparar apartamentos ou casas.',
    criterios: [C('Custo total por mês (R$)', 'min', 'numero', {unidade: 'R$'}), C('Tempo até o trabalho/estudo (min)', 'min', 'numero', {unidade: 'min'}), C('Tamanho e conforto'), C('Segurança do entorno'), C('Comércio e serviços perto'), C('Estado de conservação')],
    perguntas: ['Qual o valor de condomínio e IPTU?', 'Como é o barulho à noite e no fim de semana?', 'Qual a garantia exigida (fiador, caução, seguro)?']},
  {id: 'compra-imovel', tipo: 'escolha', grupo: 'Moradia', nome: 'Imóvel para comprar', desc: 'Escolher entre imóveis para morar ou investir.',
    criterios: [C('Preço (R$)', 'min', 'numero', {unidade: 'R$'}), C('Localização'), C('Valorização esperada'), C('Tamanho e planta'), C('Documentação sem problemas'), C('Custo mensal (condomínio + IPTU)', 'min', 'numero', {unidade: 'R$'})],
    perguntas: ['A matrícula está em dia e sem ônus?', 'Quanto custa o ITBI e a escritura?', 'Como estão os preços de imóveis parecidos na região?']},
  {id: 'carro', tipo: 'escolha', grupo: 'Compras grandes', nome: 'Carro', desc: 'Comparar modelos novos ou usados.',
    criterios: [C('Preço (R$)', 'min', 'numero', {unidade: 'R$'}), C('Consumo (km/l)', 'max', 'numero', {unidade: 'km/l'}), C('Custo de manutenção e seguro', 'min'), C('Segurança'), C('Conforto e espaço'), C('Revenda')],
    perguntas: ['Qual o valor do seguro para o seu perfil?', 'Quanto custam as revisões?', 'O carro tem histórico de sinistro ou leilão?']},
  {id: 'celular-notebook', tipo: 'escolha', grupo: 'Compras grandes', nome: 'Celular ou notebook', desc: 'Escolher um aparelho.',
    criterios: [C('Preço (R$)', 'min', 'numero', {unidade: 'R$'}), C('Desempenho para o seu uso'), C('Bateria'), C('Tela e câmera'), C('Tempo de atualizações e garantia'), C('Assistência técnica perto')], perguntas: ['Por quantos anos a marca promete atualizações?', 'O que o seu uso realmente exige?']},
  {id: 'cidade', tipo: 'escolha', grupo: 'Moradia', nome: 'Mudar de cidade', desc: 'Comparar cidades para morar.',
    criterios: [C('Custo de vida', 'min'), C('Oportunidades de trabalho'), C('Segurança'), C('Clima e qualidade de vida'), C('Perto da família e amigos'), C('Saúde e educação')], perguntas: ['Quanto custa um aluguel parecido com o seu?', 'Você conhece alguém lá?']},
  {id: 'fornecedor', tipo: 'escolha', grupo: 'Trabalho', nome: 'Fornecedor ou prestador', desc: 'Escolher quem contratar para um serviço.',
    criterios: [C('Preço total (R$)', 'min', 'numero', {unidade: 'R$'}), C('Prazo de entrega (dias)', 'min', 'numero', {unidade: 'dias'}), C('Qualidade e referências'), C('Garantia e suporte'), C('Facilidade de comunicação'), C('Risco do fornecedor', 'min')], perguntas: ['Pode falar com 2 clientes antigos?', 'O que acontece se atrasar?']},
  {id: 'projeto', tipo: 'escolha', grupo: 'Trabalho', nome: 'Priorizar projetos', desc: 'Decidir qual projeto ou ideia fazer primeiro.',
    criterios: [C('Impacto ou valor gerado'), C('Esforço necessário', 'min'), C('Urgência'), C('Risco', 'min'), C('Alinhamento com a estratégia'), C('Custo (R$)', 'min', 'numero', {unidade: 'R$'})], perguntas: ['O que acontece se não fizer agora?', 'Quem depende disso?']},
  {id: 'ferramenta', tipo: 'escolha', grupo: 'Trabalho', nome: 'Software ou ferramenta', desc: 'Escolher um sistema ou aplicativo para usar.',
    criterios: [C('Custo por mês (R$)', 'min', 'numero', {unidade: 'R$'}), C('Atende as necessidades'), C('Facilidade de uso'), C('Integrações'), C('Suporte em português'), C('Segurança e privacidade')], perguntas: ['Dá para testar grátis com dados reais?', 'Como exportar os dados se quiser sair?']},
  {id: 'contratacao', tipo: 'escolha', grupo: 'Trabalho', nome: 'Contratar alguém', desc: 'Comparar candidatos pelos requisitos da vaga.',
    criterios: [C('Experiência na função'), C('Habilidades técnicas da vaga'), C('Comunicação'), C('Resultado no teste prático'), C('Pretensão salarial (R$)', 'min', 'numero', {unidade: 'R$'})],
    perguntas: ['Use só critérios ligados à vaga. Nunca idade, gênero, cor, religião, estado civil ou deficiência.', 'As mesmas perguntas foram feitas a todos?']},
  {id: 'escola', tipo: 'escolha', grupo: 'Família', nome: 'Escola dos filhos', desc: 'Comparar escolas.',
    criterios: [C('Mensalidade (R$)', 'min', 'numero', {unidade: 'R$'}), C('Proposta pedagógica'), C('Distância (min)', 'min', 'numero', {unidade: 'min'}), C('Estrutura'), C('Acolhimento e segurança'), C('Atividades extras')], perguntas: ['Como a escola lida com conflitos?', 'Qual o reajuste médio dos últimos anos?']},
  {id: 'viagem', tipo: 'escolha', grupo: 'Lazer', nome: 'Destino de viagem', desc: 'Escolher para onde ir.',
    criterios: [C('Custo total (R$)', 'min', 'numero', {unidade: 'R$'}), C('O que fazer lá'), C('Clima na época'), C('Tempo de deslocamento (h)', 'min', 'numero', {unidade: 'h'}), C('Segurança'), C('Combina com quem vai')], perguntas: ['Qual a alta temporada?', 'Precisa de documentos ou vacinas?']},
  {id: 'banco', tipo: 'escolha', grupo: 'Dinheiro', nome: 'Banco, conta ou cartão', desc: 'Comparar opções de conta ou cartão.',
    criterios: [C('Tarifas por ano (R$)', 'min', 'numero', {unidade: 'R$'}), C('Benefícios (pontos, cashback)'), C('Aplicativo e atendimento'), C('Limite e condições'), C('Segurança e reputação')], perguntas: ['Há anuidade escondida depois do primeiro ano?', 'Como é o atendimento em caso de fraude?']},
  {id: 'academia', tipo: 'escolha', grupo: 'Lazer', nome: 'Academia ou atividade física', desc: 'Escolher onde ou o que praticar.',
    criterios: [C('Preço por mês (R$)', 'min', 'numero', {unidade: 'R$'}), C('Distância (min)', 'min', 'numero', {unidade: 'min'}), C('Horários'), C('Estrutura'), C('Vou realmente gostar?')], perguntas: ['Dá para fazer uma aula experimental?', 'Qual a multa de cancelamento?']},
  {id: 'livre', tipo: 'escolha', grupo: 'Geral', nome: 'Em branco', desc: 'Monte do zero.', criterios: [C('Critério 1'), C('Critério 2'), C('Critério 3')], perguntas: []},
  /* ---------- cenários ---------- */
  {id: 'negocio', tipo: 'cenarios', grupo: 'Dinheiro', nome: 'Abrir um negócio', desc: 'Resultado do primeiro ano em cenários.', unidade: 'R$',
    alternativas: [{nome: 'Abrir', cenarios: [{nome: 'Dá muito certo', prob: 20}, {nome: 'Dá razoavelmente', prob: 50}, {nome: 'Dá errado', prob: 30}]}, {nome: 'Não abrir', cenarios: [{nome: 'Segue como está', prob: 100, prov: 0}]}]},
  {id: 'aceitar', tipo: 'cenarios', grupo: 'Geral', nome: 'Aceitar ou não', desc: 'Qualquer decisão de sim ou não com resultados incertos.', unidade: 'pontos',
    alternativas: [{nome: 'Sim', cenarios: [{nome: 'Melhor caso', prob: 25}, {nome: 'Caso provável', prob: 55}, {nome: 'Pior caso', prob: 20}]}, {nome: 'Não', cenarios: [{nome: 'Fica como está', prob: 100, prov: 0}]}]},
  {id: 'equipamento', tipo: 'cenarios', grupo: 'Trabalho', nome: 'Investir em equipamento', desc: 'Retorno de uma compra que deve se pagar.', unidade: 'R$',
    alternativas: [{nome: 'Comprar', cenarios: [{nome: 'Muita demanda', prob: 30}, {nome: 'Demanda normal', prob: 50}, {nome: 'Pouca demanda', prob: 20}]}, {nome: 'Terceirizar', cenarios: [{nome: 'Custo previsível', prob: 100}]}]},
  /* ---------- agora ou depois ---------- */
  {id: 'trocar-carro', tipo: 'tempo', grupo: 'Compras grandes', nome: 'Comprar agora ou esperar', desc: 'Vale esperar preço melhor, novo modelo ou mais informação?', unidade: 'pontos'},
  {id: 'mudar-emprego', tipo: 'tempo', grupo: 'Carreira', nome: 'Mudar agora ou depois', desc: 'Aceitar a oportunidade de hoje ou aguardar algo melhor?', unidade: 'pontos'},
  /* ---------- atualizar a crença ---------- */
  {id: 'hipotese', tipo: 'crenca', grupo: 'Geral', nome: 'Isso é verdade?', desc: 'Atualizar a confiança numa hipótese conforme surgem evidências.'}
];
const TIPOS = {
  escolha: {nome: 'Escolher entre opções', desc: 'Compare opções por vários critérios, com pesos e incerteza.', icone: 'escolha'},
  cenarios: {nome: 'Sim ou não, risco e retorno', desc: 'Simule cenários com probabilidades e veja o risco de cada caminho.', icone: 'cenarios'},
  tempo: {nome: 'Agora ou depois', desc: 'Descubra se vale esperar ou agir já.', icone: 'tempo'},
  crenca: {nome: 'Atualizar uma crença', desc: 'Veja quanto cada evidência deve mudar a sua confiança.', icone: 'crenca'}
};
const Modelos = {MODELOS, TIPOS};
if (typeof module !== 'undefined' && module.exports) module.exports = Modelos; else raiz.Modelos = Modelos;
})(typeof window !== 'undefined' ? window : globalThis);
