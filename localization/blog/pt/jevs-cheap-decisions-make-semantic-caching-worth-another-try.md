---
id: jevs-cheap-decisions-make-semantic-caching-worth-another-try.md
title: As decisões baratas de Jev tornam o cache semântico digno de outra tentativa
author: 'James Luan, CTO of Zilliz'
date: 2026-10-12T00:00:00.000Z
cover: assets.zilliz.com/jevs_cheap_decisions_semantic_caching_cover_08494007d4.jpg
tag: Tutorials
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: 'Jev, GPTCache, semantic caching, LLM caching'
meta_title: |
  Jev’s Cheap Decisions Make Semantic Caching Worth Another Try
desc: >-
  O CTO da Zilliz, James Luan, revisita o GPTCache com Jev, testando se
  verificações baratas de resposta podem reduzir falsos acertos de cache e
  tornar o cache semântico digno de outra tentativa.
origin: >-
  https://milvus.io/blog/jevs-cheap-decisions-make-semantic-caching-worth-another-try.md
---
<p>Quando a TypeSafe AI lançou o <a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">Jev</a> em 15 de setembro, pensei em um projeto que nossa equipe havia iniciado em 2023: o GPTCache.</p>
<p>O Jev recebe um conjunto de informações e um conjunto de perguntas definidas e retorna decisões estruturadas: sim ou não, uma escolha ou uma pontuação, com probabilidades. Seu <a href="https://docs.typesafe.ai/models">preço listado</a> é de US$ 0,042 por milhão de tokens de entrada, sem cobrança pela saída.</p>
<p>Construímos o <a href="https://github.com/zilliztech/GPTCache">GPTCache</a> para encontrar uma pergunta já respondida que fosse semanticamente semelhante a uma nova solicitação e, então, reutilizar a resposta em vez de chamar novamente um modelo de linguagem de grande porte. O projeto atraiu mais de 8.200 estrelas no GitHub, mas também nos deixou um problema difícil: duas perguntas podem ser semelhantes o suficiente para serem recuperadas juntas e, ao mesmo tempo, exigir respostas diferentes.</p>
<p>Consideramos usar outro modelo para verificar cada resposta em cache antes de devolvê-la. O problema era a economia. Um cache existe para evitar chamadas caras a modelos. Adicionar uma chamada cara para validar cada acerto poderia consumir grande parte da economia.</p>
<p>O Jev tornou essa troca digna de ser testada novamente. Eu queria ver se uma verificação barata de reutilização poderia capturar os erros que a busca por similaridade não percebia.</p>
<custom-h1>Os Desafios que o GPTCache Enfrenta</custom-h1><p>No início de 2023, quase todos na nossa equipe usavam o GPT. Dois padrões logo ficaram evidentes: as chamadas eram caras e muitas perguntas se repetiam.</p>
<p>“Como faço para redefinir minha senha?” e “O que devo fazer se esqueci minha senha?” são chaves de cache diferentes, mas frequentemente precisam da mesma resposta. O mesmo vale para muitas perguntas frequentes. Como uma equipe que construía bancos de dados vetoriais, já sabíamos como encontrar conteúdo semanticamente semelhante. Por que não usar essa capacidade para evitar gerar a mesma resposta repetidamente?</p>
<p>Começamos o GPTCache em março. Em abril, ele estava no <a href="https://news.ycombinator.com/item?id=35471071">Hacker News</a> com a manchete “Reduza seus custos de API de LLM em 10x”, e logo foi integrado ao LangChain.</p>
<p>À medida que as cargas de trabalho se tornaram mais variadas, os limites da similaridade ficaram mais difíceis de ignorar:</p>
<ul>
<li>Um usuário pede apenas código, mas a resposta em cache inclui dois parágrafos de explicação. Um programa downstream pode não conseguir analisar isso.</li>
<li>Um usuário pede dez frases terminando em “Gaming”, mas a resposta em cache termina cada frase com “gaming” em minúsculas. O significado é próximo; a saída solicitada continua errada.</li>
<li>Uma pergunta sobre medicamentos para pressão arterial disponíveis no Reino Unido se parece com uma pergunta geral sobre esses medicamentos, mas a restrição regional muda o que deve estar na resposta.</li>
<li>Duas solicitações são idênticas, mas a resposta em cache termina em “Here are the steps.” Uma correspondência exata não pode tornar uma resposta incompleta utilizável.</li>
</ul>
<p>Tentamos adicionar um reranker para pontuar a relação entre as solicitações. Mas uma comparação pergunta a pergunta não verifica se a resposta está completa, segue o formato exigido, corresponde à região ou versão relevante ou continua atual. Nosso <a href="https://github.com/zilliztech/GPTCache#-how-does-it-work">README</a> reconhece que acertos de cache semântico podem produzir falsos positivos.</p>
<p>Precisávamos decidir se aquela resposta específica poderia satisfazer a solicitação que tínhamos diante de nós.</p>
<custom-h1>Podemos Verificar a Resposta Antes de Reutilizá-la?</custom-h1><p>Para este experimento, mantive o processo de recuperação e adicionei uma etapa de decisão imediatamente antes de devolver uma resposta em cache. O Jev recebeu a solicitação atual, a solicitação em cache, a resposta em cache e as informações de tempo disponíveis. Pedi que ele avaliasse cinco dimensões:</p>
<ul>
<li><strong>Tarefa:</strong> A resposta resolve a tarefa que o usuário está pedindo agora? Uma solução viável não satisfaz uma solicitação pela solução ótima.</li>
<li><strong>Restrições:</strong> Condições como região, versão e quantidade ainda correspondem? Uma solicitação por strings que contêm uma frase é diferente de uma por strings que começam com ela.</li>
<li><strong>Saída:</strong> A resposta está completa e atende aos requisitos de idioma, formato, capitalização e saída somente de código?</li>
<li><strong>Atualidade:</strong> A resposta depende de informações que podem ter mudado? Tradução geralmente não; um preço atual sim.</li>
<li><strong>Contexto:</strong> As informações necessárias para responder à solicitação estão disponíveis? Se um usuário pede para modificar “o código acima” e esse código não está presente, uma resposta de outra conversa não pode preencher essa lacuna.</li>
</ul>
<p>Usei a menor das cinco pontuações para decidir se permitiria a reutilização. Uma pontuação alta de alinhamento com a tarefa não pode compensar um requisito de saída não atendido. A resposta vai diretamente ao usuário, portanto, todas as condições essenciais devem ser atendidas.</p>
<p>A verificação avalia apenas a reutilização; ela não verifica de forma independente os fatos, cálculos ou código na resposta em cache.</p>
<custom-h1>Colocando o Jev à Prova</custom-h1><p>Usei 1.536 exemplos extraídos dos conjuntos de dados <a href="https://huggingface.co/datasets/vCache/SemBenchmarkLmArena">LmArena</a> e <a href="https://huggingface.co/datasets/vCache/SemBenchmarkSearchQueries">SearchQueries</a> da vCache. Cada exemplo continha uma solicitação atual, uma solicitação em cache e uma resposta em cache. Reservei 384 exemplos para a seleção de limiares e 1.152 para o teste reservado. O cache permaneceu fixo durante todo o processo: sem novas entradas e sem remoções.</p>
<p>A comparação incluiu o Jev, o <a href="https://huggingface.co/convaiinnovations/laya">Laya</a> e a linha de base do reranker do GPTCache. O Laya é um modelo aberto com 421 milhões de parâmetros, construído sobre o ModernBERT-large.</p>
<p>O Jev e o Laya avaliaram as mesmas cinco dimensões e puderam inspecionar a resposta e as informações de tempo. Tive que encurtar substancialmente as instruções do Laya para obter resultados utilizáveis. O reranker recebeu apenas as solicitações atual e em cache e usou um codificador cruzado para pontuar a relevância entre elas. Comparei a similaridade entre as solicitações e também verifiquei a própria resposta.</p>
<p>Na primeira rodada, usei limiares fixos de 0,70 para o Jev, 0,60 para o Laya e 0,80 para o reranker. Excluí quatro exemplos com rótulos incertos dos cálculos de precisão e recall.</p>
<table>
<thead>
<tr><th><strong>Método</strong></th><th><strong>Reutilizações corretas</strong></th><th><strong>Reutilizações incorretas</strong></th><th><strong>Respostas reutilizáveis perdidas</strong></th><th><strong>Precisão</strong></th><th><strong>Recall</strong></th></tr>
</thead>
<tbody>
<tr><td>Jev</td><td>364</td><td>1</td><td>141</td><td>99,7%</td><td>72,1%</td></tr>
<tr><td>Laya</td><td>318</td><td>361</td><td>187</td><td>46,8%</td><td>63,0%</td></tr>
<tr><td>Reranker</td><td>401</td><td>477</td><td>104</td><td>45,7%</td><td>79,4%</td></tr>
</tbody>
</table>
<p>Aqui, a precisão é a parcela de respostas aceitas que eram reutilizáveis; o recall é a parcela de respostas reutilizáveis que o método aceitou.</p>
<p>O reranker recuperou a maioria das respostas reutilizáveis, mas também permitiu 477 reutilizações incorretas. A similaridade por si só não distinguiu as respostas que atendiam à solicitação atual daquelas que não atendiam.</p>
<p>O Laya reduziu as reutilizações incorretas para 361 depois de ter acesso à resposta, mas sua precisão ainda era de apenas 46,8%. O Jev aceitou 364 respostas reutilizáveis e apenas uma reutilização incorreta, rejeitando 141 respostas que poderiam ter sido reutilizadas.</p>
<p>Para um cache, é uma troca que estou disposto a fazer. Um miss significa pagar por outra geração. Um acerto incorreto significa dar ao usuário uma resposta que não se encaixa na solicitação.</p>
<p>Ainda precisava saber se o limiar se manteria em novas solicitações. Um modelo pode reduzir seus erros simplesmente rejeitando mais respostas. Para que isso seja útil em um sistema em produção, precisava que um limiar selecionado em um conjunto de exemplos funcionasse em outro.</p>
<p>Para a segunda rodada, usei apenas os 384 exemplos de calibração para selecionar limiares visando pelo menos 99% de precisão de reutilização. Em seguida, apliquei esses limiares aos 1.152 exemplos restantes sem ajustá-los.</p>
<table>
<thead>
<tr><th><strong>Método</strong></th><th><strong>Seleção de limiar em 384 exemplos</strong></th><th><strong>Reutilizações corretas no conjunto de teste</strong></th><th><strong>Reutilizações incorretas no conjunto de teste</strong></th></tr>
</thead>
<tbody>
<tr><td>Jev</td><td>Limiar selecionado de 0,80</td><td>227</td><td>0</td></tr>
<tr><td>Laya</td><td>O limiar selecionado aceitou 3 respostas, todas corretas</td><td>10</td><td>6</td></tr>
<tr><td>Reranker</td><td>Nenhum limiar atingiu a meta aceitando quaisquer exemplos</td><td>0</td><td>0</td></tr>
</tbody>
</table>
<p>O limiar selecionado do Jev se manteve no teste reservado: 227 reutilizações corretas e nenhuma reutilização incorreta observada. O do Laya não. Sua precisão perfeita em apenas três exemplos de calibração se tornou dez reutilizações corretas e seis incorretas no conjunto de teste. O reranker só conseguiu atingir a meta rejeitando tudo.</p>
<p>Esse é o comportamento de que preciso em um cache: um limiar escolhido em exemplos passados precisa continuar útil em novas solicitações. O Jev fez isso nessas duas partições. Não interpretaria uma pontuação de 0,80 como uma probabilidade universal de 80% de correção, nem presumiria que cargas de trabalho futuras não teriam falsos acertos de cache.</p>
<custom-h1>Mudando a Regra sem Retreinar</custom-h1><p>Um exemplo me ensinou tanto quanto os resultados agregados.</p>
<p>Minha primeira regra de atualidade tratava a falta de informações de tempo como um risco. Isso faz sentido para preços, notícias ou estoques. Sem saber quando uma resposta foi produzida, pode ser difícil avaliar se ela ainda é atual.</p>
<p>Mas a regra também rejeitou uma pergunta hipotética: “Se você pudesse transformar qualquer objeto em ouro, qual escolheria para maximizar seu valor?” A pergunta não dependia da data de hoje nem de eventos recentes. No entanto, sem um carimbo de data/hora, era fácil receber uma pontuação baixa de atualidade.</p>
<p>O erro estava na minha regra. A falta de informações de tempo não significa que informações de tempo sejam necessárias.</p>
<p>Mudei a verificação para perguntar primeiro se a resposta depende de fatos externos que mudam com o tempo. Somente então ela deve avaliar se as informações são suficientemente recentes. Se a tarefa for independente do tempo, a verificação de atualidade passa. Com a regra revisada, o exemplo hipotético obteve 0,92 e foi aceito para reutilização.</p>
<p>Não adicionei dados de treinamento nem retreinei o modelo. Mudei a regra, e a decisão mudou junto.</p>
<p>Os critérios de reutilização mudam conforme a solicitação. Uma solução viável pode se tornar inaceitável quando o usuário pede uma solução ótima. “Contém” e “começa com” podem parecer semelhantes, mas exigem saídas diferentes. Uma consulta pode precisar de informações atuais; outra pode funcionar com uma resposta de meses atrás.</p>
<p>Com um classificador convencional, mudar os critérios de decisão geralmente significa coletar exemplos e retreinar ou ajustar o modelo. Aqui, pude mudar a regra escrita e testar o novo comportamento com contraexemplos.</p>
<p>O Laya teve dificuldade com as instruções completas na minha configuração. Nenhum dos 48 exemplos estratificados atingiu uma pontuação de 0,70. Até mesmo uma solicitação de tradução com a resposta candidata “Bonjour.” falhava na verificação de atualidade, embora as regras dissessem explicitamente que tradução geralmente não exige informações atuais. Encurtar as instruções produziu os principais resultados acima, mas o limiar ainda não preservou a precisão do conjunto de calibração nos dados reservados.</p>
<p>Para reutilização de cache, preciso de uma aplicação consistente das regras por trás da pontuação.</p>
<custom-h1>Vale a Pena a Verificação Extra?</custom-h1><p>Também medi a latência da decisão. A API remota do Jev teve uma latência mediana de 0,79 segundos nos meus testes, incluindo tempo de rede e de fila. O Laya rodou localmente em um M4 Pro com mediana de 0,27 segundos. Executei o reranker em lotes na CPU, portanto seu tempo não era diretamente comparável.</p>
<p>Um adicional de 0,79 segundos importa no caminho da solicitação. Eu o pesaria contra o custo e a latência da geração que ele evita. Uma resposta curta de um modelo rápido oferece uma troca diferente de uma tarefa de raciocínio que produz milhares de tokens.</p>
<custom-h1>Onde Eu Tentaria as Decisões Baratas do Jev em Seguida</custom-h1><p>Quando construímos o GPTCache em 2023, queríamos evitar uma chamada desnecessária de modelo. Com modelos de raciocínio e agentes, o trabalho desnecessário pode custar muito mais. Uma resposta de raciocínio pode gerar milhares ou dezenas de milhares de tokens. Um agente pode fazer muitas chamadas de modelo para concluir uma tarefa.</p>
<p>A terminação antecipada é outro lugar onde eu tentaria. Depois que um modelo de raciocínio gera 3.000 tokens, uma etapa de decisão poderia avaliar se ele tem informações suficientes para terminar ou se saiu do caminho. Antes, verificar se deveria continuar poderia, por si só, exigir uma chamada cara de modelo. Uma verificação barata torna a terminação antecipada digna de teste.</p>
<p>Vejo uma oportunidade semelhante em operações. O escalonamento automático normalmente depende da utilização da CPU, de consultas por segundo e do tamanho da fila. Esses sinais não descrevem tudo sobre a carga de trabalho. Um lote de buscas híbridas caras difere de buscas pontuais simples. Erros causados por um nó não saudável diferem de erros causados por parâmetros ruins no cliente. Um ticket de suporte de um cliente sobre um evento na próxima semana pode ser um motivo para preparar capacidade antecipadamente.</p>
<p>Para esses casos, eu pediria ao modelo que lesse as solicitações, os logs ou os tickets e retornasse uma decisão sobre a qual o sistema pudesse agir. Essas tarefas geralmente não exigem gerar um relatório de análise.</p>
<p>Permissões, limites de recursos e regras de segurança ainda pertencem ao código. A parte que exige interpretação de conteúdo é onde eu consideraria um modelo de decisão mais barato.</p>
<p>Revisitei o GPTCache porque verificar uma resposta tinha se tornado barato o suficiente para tentar. Os experimentos me deram uma troca muito mais clara: o Jev reduziu drasticamente as reutilizações incorretas nesses testes, mas rejeitou alguns acertos válidos e adicionou latência. Esse é um ponto de partida útil para um design com o qual tivemos dificuldade de fazer funcionar.</p>
<p>À medida que cargas de trabalho com raciocínio e agentes crescem, espero que essa decisão se torne mais valiosa: saber quando uma chamada cara de modelo é realmente necessária.</p>
