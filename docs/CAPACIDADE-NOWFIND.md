# Desempenho e capacidade do NowFind

A Visão geral tem duas colunas independentes no desktop. A lista de tarefas abertas
começa logo após o calendário. O Kanban preserva os nós dos cartões em
atualizações que não mudam o quadro. Ao reconstruir o quadro, desliga as
instâncias antigas de arraste e monta as novas colunas em um único fragmento.

A fonte principal é local e as fontes alternativas carregam ao serem escolhidas.
O carregamento inicial usa o último tema do aparelho.

As consultas periódicas aguardam a conclusão da anterior e usam intervalos
variáveis para distribuir os picos. Abas em segundo plano cancelam os próximos
disparos. A sincronização iniciada por uma edição continua sendo agendada ao
salvar, independentemente da coleta periódica.

| Consulta de fundo | Intervalo nominal | Escopo |
| --- | ---: | --- |
| Sincronização de dados | 5 min | Aba ativa com sessão |
| Projetos do espaço | 90 s | Área Equipes aberta |
| Resumo do chat | 5 min | Equipes ou chat aberto |
| Convites de equipe | 10 min | Visão geral ou lista de equipes |
| Convites de agenda | 10 min | Visão geral |
| Atualização dos lembretes | 10 min | Aba ativa com sessão |

## Reproduzir o teste local

Execute `node scripts/check-capacity.mjs`. O teste abre um servidor em memória
na interface de loopback e faz 2.000 requisições com até 100 em paralelo,
misturando HTML, CSS, JavaScript e leituras de dados fictícios. Ele valida
todos os códigos HTTP e informa tempo total, taxa e latência p95.

O resultado de referência no ambiente de desenvolvimento foi 2.000 respostas
com sucesso em 2,56 s, com p95 de 281 ms. O cenário usa uma sessão sintética
e não mede a latência, autenticação real, escrita concorrente ou capacidade de
Cloudflare Workers e D1.

## Dimensionamento de produção

Workers Free tem 100.000 requisições diárias por conta. D1 Free tem limites
separados de 5 milhões de linhas lidas e 100 mil escritas por dia. O custo
real de uma consulta depende das linhas lidas, dos índices e da frequência
das operações. A franquia da conta já atende outras rotas do NowFind.

Como referência, com 1.000 sessões na Visão geral por uma hora, só a
sincronização periódica a cada cinco minutos soma cerca de 12.000 requisições.
Convites, lembretes, logins, gravações e interações se somam a esse volume.
Acessos ao site estático, requisições à API e sessões simultâneas são
medidas separadas.

Para validar um público de milhares, use um Worker e um D1 isolados,
contas sintéticas e tráfego externo bloqueado para pagamentos, e-mail, IA e
push. Use rampas de 100, 500 e 1.000 sessões e meça por rota taxa de erros,
p95, CPU, bytes transferidos e linhas lidas/escritas. Compare a projeção
diária com as métricas da conta. Para volumes maiores, os próximos ganhos a
medir são sincronização condicional por revisão, paginação dos projetos e
carregamento incremental de cartões em quadros volumosos.

Referências oficiais: [limites do Workers](https://developers.cloudflare.com/workers/platform/limits/)
e [preços e limites do D1](https://developers.cloudflare.com/d1/platform/pricing/).
