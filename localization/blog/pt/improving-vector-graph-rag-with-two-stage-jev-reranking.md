---
id: improving-vector-graph-rag-with-two-stage-jev-reranking.md
title: Melhorando o Vector Graph RAG com Reranking Jev em Dois Estágios
author: Cheney Chen
date: 2026-10-30T00:00:00.000Z
cover: >-
  assets.zilliz.com/cms-cn/blog_cover_Improving_Vector_Graph_RAG_with_Two_Stage_Jev_Reranking_2c90b4eac5.jpg
tag: Tutorials
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: 'Vector Graph RAG, Milvus, Jev reranking, multi-hop retrieval, Graph RAG'
meta_title: |
  Improving Vector Graph RAG with Two-Stage Jev Reranking
desc: >-
  O Vector Graph RAG combina recuperação multi-hop no Milvus com reclassificação
  Jev em duas etapas para melhorar o recall de evidências e o tradeoff observado
  entre qualidade e latência.
origin: >-
  https://milvus.io/blog/improving-vector-graph-rag-with-two-stage-jev-reranking.md
---
<p>Em <a href="https://milvus.io/blog/jev-vs-llms-in-agentic-search.md">Jev vs. LLMs em Busca Agêntica</a>, testamos o Jev, um modelo que retorna decisões estruturadas, em tarefas como decidir quando um agente de busca deve parar e reordenar suas memórias. Esses julgamentos acontecem com frequência em um fluxo de trabalho de busca, onde o aplicativo geralmente precisa apenas de uma pontuação ou de uma resposta sim/não.</p>
<p>Desta vez, demos continuidade a esse trabalho no <a href="https://github.com/zilliztech/vector-graph-rag">Vector Graph RAG</a>, nosso projeto open-source para recuperação multi-hop com Milvus. Ele armazena entidades, relacionamentos e passagens de origem no Milvus, vinculados por IDs. A busca vetorial encontra os pontos de partida, e as consultas por ID expandem o grafo conectado sem exigir um banco de dados de grafos separado.</p>
<p>O design original já entregava um forte recall multi-hop com uma única passagem de seleção de relacionamentos por LLM. Queríamos preservar essa qualidade de recuperação enquanto reduzíamos o tempo de reordenação. Nossa primeira integração com o Jev manteve as buscas no Milvus e a expansão do grafo intactas; a versão mais recente também avalia as passagens de origem retornadas por esses relacionamentos.</p>
<p>Agora integramos um pipeline de Jev em dois estágios ao projeto. O Jev primeiro seleciona relacionamentos, depois classifica suas passagens de origem juntamente com os candidatos da busca vetorial direta. Em MuSiQue e 2Wiki, o pipeline atualizado melhorou o Recall@5 médio do Jev 1.13 em 6.03 pontos percentuais. O Jev 1.14 em dois estágios alcançou 86.61%, o maior entre as configurações que comparamos.</p>
<h2 id="What-changes-with-two-stage-Jev-reranking" class="common-anchor-header">O que muda com a reordenação em dois estágios do Jev<button data-href="#What-changes-with-two-stage-Jev-reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>O pipeline atualizado mantém a mesma busca de entidades, busca de relacionamentos e expansão do grafo. Em seguida, o Jev faz dois conjuntos de julgamentos.</p>
<p><strong>O estágio 1 seleciona relacionamentos.</strong> O Jev pontua os relacionamentos expandidos em relação à pergunta. Ele precisa preservar conexões que levam a evidências, incluindo relacionamentos intermediários que não conseguem responder à pergunta por conta própria. Recuperamos as fontes desses relacionamentos e as mesclamos com as passagens encontradas pela busca vetorial direta. Após a deduplicação, ambos os caminhos de recuperação contribuem para o pool de passagens candidatas.</p>
<p><strong>O estágio 2 classifica as passagens.</strong> O Jev avalia as passagens candidatas completas e pontua o quanto elas ajudam a responder à pergunta. Usamos essas pontuações para ordenar os resultados finais da recuperação.</p>
<h2 id="How-the-two-Jev-stages-fit-into-Vector-Graph-RAG" class="common-anchor-header">Como os dois estágios do Jev se encaixam no Vector Graph RAG<button data-href="#How-the-two-Jev-stages-fit-into-Vector-Graph-RAG" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>A recuperação multi-hop precisa conectar fatos que podem estar espalhados por várias passagens e expressos com nomes diferentes. Uma passagem relevante pode ser difícil de encontrar se a pergunta omitir a entidade que a liga à resposta. O Vector Graph RAG combina busca semântica com relacionamentos de entidades para que a recuperação possa seguir essas conexões.</p>
<p>Durante a indexação, extraímos entidades e relacionamentos do texto-fonte. Entidades, relacionamentos e passagens são armazenados separadamente no Milvus e vinculados por IDs. Os embeddings de entidades e relacionamentos suportam as buscas iniciais por similaridade; as consultas por ID então seguem as conexões do grafo e recuperam o texto de origem.</p>
<p>Isso dá ao projeto uma vantagem arquitetural prática: o banco de dados vetorial também contém o grafo lógico. A recuperação multi-hop de evidências usa o Milvus tanto para a busca por similaridade quanto para as consultas de dados conectados, sem adicionar um banco de dados de grafos separado.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/traditional_graph_RAG_vs_vector_graph_RAG_91b83dda62.jpeg" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>O Vector Graph RAG armazena seu grafo lógico no Milvus e combina busca vetorial com expansão baseada em IDs para recuperar evidências conectadas.</p>
<p>Considere uma pergunta como:</p>
<p><em>Quais efeitos colaterais devem ser considerados para o tratamento de primeira linha do diabetes tipo 2?</em></p>
<p>Suponha que o corpus identifique a metformina como tratamento de primeira linha em uma passagem e descreva seus efeitos adversos em outra. A pergunta nunca menciona a metformina. A recuperação precisa identificar o medicamento e, em seguida, seguir suas conexões para encontrar as evidências de efeitos colaterais.</p>
<p>As primeiras quatro etapas abaixo descrevem o caminho original de recuperação. As mudanças do Jev estão marcadas onde se aplicam, seguidas pela etapa adicional de classificação de passagens.</p>
<h3 id="1-Retrieve-starting-entities-and-relationships" class="common-anchor-header">1 Recuperar entidades e relacionamentos iniciais</h3><p>O sistema extrai entidades da pergunta e busca entidades correspondentes. Em paralelo, usa a pergunta completa para buscar relacionamentos relevantes. Ambas as buscas usam similaridade vetorial. Neste exemplo, as entidades “diabetes tipo 2” e “efeitos adversos”, juntamente com um relacionamento como “diabetes afeta o açúcar no sangue”, tornam-se os pontos de partida para a expansão.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/01_retrieve_seeds_96f1ed7ff2.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>As buscas de entidades e relacionamentos estabelecem pontos de partida complementares para a expansão do grafo.</p>
<h3 id="2-Expand-the-subgraph" class="common-anchor-header">2 Expandir o subgrafo</h3><p>As consultas por ID seguem as conexões registradas nas entidades e relacionamentos recuperados. A partir das entidades diabetes e efeitos adversos, a expansão pode alcançar a metformina e os relacionamentos que conectam o medicamento à condição e aos seus efeitos colaterais. Outro salto pode trazer o histórico de desenvolvimento. O medicamento não nomeado agora está no escopo da recuperação, junto com ramificações que podem precisar de filtragem.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/02_expand_graphs_9bbdbd0a40.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>A expansão do grafo descobre o medicamento não nomeado e relacionamentos conectados adicionais por meio de consultas por ID.</p>
<h3 id="3-Select-the-relationships-that-help-answer-the-question" class="common-anchor-header">3 Selecionar os relacionamentos que ajudam a responder à pergunta</h3><p>O pipeline original envia a pergunta e os relacionamentos candidatos expandidos para um LLM em uma única passagem de seleção. Ele mantém o relacionamento de tratamento R1 e o relacionamento de efeitos adversos R2, filtrando ramificações como histórico de desenvolvimento do medicamento e efeitos sobre o açúcar no sangue. Conexões intermediárias úteis permanecem disponíveis para conduzir a recuperação até as evidências. O vínculo que identifica a metformina é uma dessas conexões.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/03_filter_relationspng_e9fad426d4.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Uma única passada de seleção de relacionamentos mantém as conexões de tratamento e efeitos adversos necessárias para a pergunta.</p>
<p>Na configuração de dois estágios, o primeiro estágio do Jev assume essa mesma tarefa de seleção de relacionamentos.</p>
<h3 id="4-Retrieve-the-source-passages" class="common-anchor-header">4 Recuperar as passagens de origem</h3><p>O sistema segue os relacionamentos selecionados de volta às suas passagens de origem. Neste exemplo, R1 aponta para P01 e P03, enquanto R2 aponta para P02. Esses IDs levam ao texto original, que se torna evidência para a geração de respostas. Os relacionamentos do grafo orientam a recuperação até as passagens que os sustentam.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/04_fetch_passages_9e4a03b780.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Os relacionamentos selecionados levam de volta ao texto-fonte original por meio dos IDs de passagem armazenados no Milvus.</p>
<p>Todo o caminho de recuperação usa o Milvus para entidades, relacionamentos e passagens. Ele conecta evidências em vários saltos antes de fazer uma única passada de seleção de relacionamentos, permitindo recuperar fatos vinculados sem um loop iterativo de busca por agente.</p>
<h3 id="5-Merge-and-rerank-the-source-passages-with-Jev" class="common-anchor-header">5 Mesclar e reordenar as passagens de origem com o Jev</h3><p>Também identificamos uma oportunidade após a seleção de relacionamentos. R1 poderia recuperar tanto P01, uma visão geral do tratamento, quanto P03, uma passagem focada no histórico de desenvolvimento. Ambas sustentam o relacionamento selecionado, mas seu valor para responder à pergunta sobre efeitos adversos é diferente.</p>
<p>Filtrar o relacionamento de histórico de desenvolvimento não remove necessariamente P03: ele ainda pode ser uma fonte para o relacionamento de tratamento mantido R1. Avaliar as próprias passagens dá ao pipeline outra maneira de melhorar a classificação final das evidências.</p>
<p>Na receita fixa do benchmark, mantemos até 64 relacionamentos e expandimos suas fontes em ordem round-robin. Intercalamos essas passagens com os 10 principais resultados de recuperação direta, removemos duplicatas pelo texto completo e limitamos o conjunto a 16 passagens. O Jev pontua as passagens completas; empates preservam a ordem existente.</p>
<p>No exemplo, a recuperação no grafo retorna P01, P02 e P03. A busca vetorial direta encontra P02 novamente e adiciona P04. A remoção de duplicatas deixa estas quatro passagens:</p>
<table>
<thead>
<tr><th><strong>Passagem</strong></th><th><strong>Recuperado por meio de</strong></th><th><strong>Evidência na passagem</strong></th></tr>
</thead>
<tbody>
<tr><td>P01</td><td>Relacionamento selecionado</td><td>Identifica o tratamento de primeira linha</td></tr>
<tr><td>P02</td><td>Relacionamento e busca direta</td><td>Descreve efeitos adversos</td></tr>
<tr><td>P03</td><td>Relacionamento selecionado</td><td>Discute o histórico de desenvolvimento</td></tr>
<tr><td>P04</td><td>Busca vetorial direta</td><td>Fornece precauções sobre o medicamento</td></tr>
</tbody>
</table>
<p>O Jev agora pontua as quatro passagens em relação à pergunta. P02 deve ficar bem classificado porque aborda diretamente a pergunta. P01 estabelece a qual medicamento a pergunta se refere, e P04 acrescenta precauções relevantes. P03 pode descer na classificação mesmo continuando a ser uma fonte legítima para o relacionamento de tratamento.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/05_rerank_passages_e7d99e69a0.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>O segundo estágio classifica as passagens mescladas pelo conteúdo delas. As pontuações mostradas aqui são ilustrativas.</p>
<p>O papel do Jev aqui é reordenar (reranking). Ainda usamos LLMs para extração de tripletas de documentos durante a ingestão, extração de entidades da consulta e geração final de respostas.</p>
<h2 id="Evaluation-from-the-original-pipeline-to-two-stage-Jev" class="common-anchor-header">Avaliação do pipeline original ao Jev em dois estágios<button data-href="#Evaluation-from-the-original-pipeline-to-two-stage-Jev" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="The-original-pipeline-already-delivered-strong-recall" class="common-anchor-header">O pipeline original já entregava um recall forte</h3><p>Na avaliação original do projeto com três conjuntos de dados, o Vector Graph RAG atingiu <strong>87.8% de Recall@5 médio</strong>, a maior média entre os métodos comparados. A comparação histórica incluiu NV-Embed-v2 com 80.2% e HippoRAG 2 com 87.1%.</p>
<table>
<thead>
<tr><th><strong>Configuração histórica</strong></th><th><strong>MuSiQue</strong></th><th><strong>HotpotQA</strong></th><th><strong>2Wiki</strong></th><th><strong>Média</strong></th></tr>
</thead>
<tbody>
<tr><td>NV-Embed-v2</td><td>69.7%</td><td>94.5%</td><td>76.5%</td><td>80.2%</td></tr>
<tr><td>HippoRAG 2</td><td>74.7%</td><td>96.3%</td><td>90.4%</td><td>87.1%</td></tr>
<tr><td>Vector Graph RAG</td><td>73.0%</td><td>96.3%</td><td>94.1%</td><td>87.8%</td></tr>
</tbody>
</table>
<p>Esses <a href="https://github.com/zilliztech/vector-graph-rag/blob/main/docs/evaluation.md">resultados históricos</a> estabelecem a qualidade de recuperação do projeto original. Os resultados do Jev em dois estágios, apresentados mais adiante neste artigo, cobrem MuSiQue e 2Wiki e têm sua própria média de dois conjuntos de dados.</p>
<h3 id="The-first-Jev-integration-kept-the-retrieval-architecture-intact" class="common-anchor-header">A primeira integração com o Jev manteve a arquitetura de recuperação intacta</h3><p>Com o caminho de recuperação multi-hop em funcionamento, analisamos o tempo gasto na seleção de relacionamentos. As buscas vetoriais e as consultas por IDs eram relativamente rápidas. O LLM ainda precisava ler e avaliar o conjunto expandido de relacionamentos, que poderia conter centenas ou milhares de candidatos, antes de retornar sua seleção.</p>
<p>Nosso primeiro experimento com o Jev preservou as buscas, a expansão do grafo e as consultas às passagens. Alteramos apenas o reordenador de relacionamentos, enviando ao Jev a pergunta e os relacionamentos candidatos e usando seus julgamentos estruturados para classificá-los e filtrá-los. Isso nos permitiu testar um modelo de decisão dentro da mesma arquitetura de recuperação baseada no Milvus.</p>
<p>Nessa avaliação anterior com MuSiQue e HotpotQA, o Jev superou o GPT-4o-mini, mas ficou atrás do GPT-5-mini, com uma diferença maior nas perguntas multi-hop mais difíceis do MuSiQue. A configuração de LLM mais forte continuou sendo uma opção eficaz de recuperação; a próxima tarefa era melhorar a configuração do Jev mantendo a descoberta de evidências baseada em grafo.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/retrieval_performance_comparison_b36af6397d.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>A comparação anterior entre MuSiQue e HotpotQA mostra as configurações do Vector Graph RAG usadas no primeiro experimento com o Jev.</p>
<h3 id="Two-stage-recall-and-additional-model-API-time" class="common-anchor-header">Recall em dois estágios e tempo adicional de API do modelo</h3><p>A comparação atual abrange 1.000 perguntas de cada um dos conjuntos MuSiQue e 2Wiki, com peso igual para os dois conjuntos de dados. O Recall@5 mede a parcela de evidências de apoio do ground truth encontradas entre os cinco principais resultados recuperados. Ele mede a recuperação de evidências, independentemente da geração de respostas.</p><p>Esta é uma avaliação separada do experimento MuSiQue e HotpotQA do post anterior. A tabela inclui execuções do projeto das configurações de Vector Graph RAG e agregados de linha de base publicados para NV-Embed-v2 e HippoRAG 2.</p><table>
<thead>
<tr><th><strong>Configuração de recuperação</strong></th><th><strong>Recall@5 médio</strong></th><th><strong>Tempo adicional da API do modelo</strong></th><th><strong>Base de medição de tempo</strong></th></tr>
</thead>
<tbody>
<tr><td>Recuperação vetorial simples com NV-Embed-v2</td><td>73,10%</td><td>0 s</td><td>Sem chamada extra</td></tr>
<tr><td>HippoRAG 2</td><td>82,55%</td><td>≈8,25 s</td><td>Referência</td></tr>
<tr><td>Vector Graph RAG com GPT-6 Luna</td><td>82,70%</td><td>5,35 s</td><td>Medido</td></tr>
<tr><td>Vector Graph RAG com DeepSeek V4.1 Flash</td><td>83,34%</td><td>10,97 s</td><td>Medido</td></tr>
<tr><td>Vector Graph RAG com Jev 1.13 de estágio único</td><td>80,04%</td><td>2,28 s</td><td>Medido</td></tr>
<tr><td>Vector Graph RAG com Jev 1.13 de dois estágios</td><td>86,07%</td><td>3,13 s</td><td>Medido</td></tr>
<tr><td>Vector Graph RAG com Jev 1.14 de dois estágios</td><td>86,61%</td><td>≈4,9 s</td><td>Estimativa por API direta</td></tr>
</tbody>
</table>
<p>As configurações de LLM usam GPT-6 Luna com raciocínio médio e DeepSeek V4.1 Flash com raciocínio baixo. A configuração xhigh da Luna foi mais lenta com recall semelhante; a configuração high da Flash esgotou o limite de saída em algumas perguntas.</p>
<p>Mantendo o modelo em Jev 1.13, a mudança da pontuação baseada apenas em relacionamentos para o pipeline de dois estágios atualizado elevou o Recall@5 médio em <strong>6,03 pontos percentuais</strong>, enquanto o tempo adicional de modelo registrado aumentou de 2,28 para 3,13 segundos. Essa comparação inclui tanto o reranking de passagens quanto a mudança no pool de passagens candidatas; ela não isola a contribuição de cada alteração.</p>
<p>A configuração de dois estágios com Jev 1.13 também superou ambos os rerankers por LLM em Recall@5, registrando menos tempo adicional de modelo nesses testes. Esse é um resultado útil para este design de recuperação, sujeito às diferenças de medição de tempo descritas abaixo.</p>
<p>O Jev 1.14 elevou o Recall@5 médio para <strong>86,61%</strong>. Ele oferece a opção de maior recall nesta comparação, enquanto o Jev 1.13 mantém o menor tempo de modelo registrado. Usando os tempos exibidos, ambas as configurações de dois estágios estão na fronteira de Pareto entre qualidade e latência.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/retrieval_quality_latency_trade_off_99bd1d4ebe.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>As configurações de dois estágios do Jev ampliam a fronteira observada de recall/tempo de API. O Jev 1.14 e o HippoRAG 2 incluem tempos estimados.</p>
<p>Esses tempos excluem embedding, recuperação e geração de respostas. Zero significa nenhuma chamada adicional de modelo. O valor aproximado de 4,9 segundos do Jev 1.14 é uma estimativa calibrada por API direta, e o tempo do HippoRAG 2 é uma estimativa de referência. As condições do provedor, a concorrência e as datas de teste diferem entre as execuções. O gráfico descreve o trade-off observado; não é um benchmark controlado de latência de ponta a ponta. O <a href="https://github.com/zilliztech/vector-graph-rag/blob/main/evaluation/jev/two-stage/README.md">relatório de avaliação</a> registra os detalhes das medições.</p>
<h2 id="Extending-Vector-Graph-RAG-with-two-stage-decision-scoring" class="common-anchor-header">Estendendo o Vector Graph RAG com pontuação de decisão em dois estágios<button data-href="#Extending-Vector-Graph-RAG-with-two-stage-decision-scoring" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>O Vector Graph RAG já fornecia recuperação de evidências em múltiplos saltos no Milvus, com recall forte e sem banco de dados de grafos separado. O pipeline de dois estágios com Jev se baseia nessa fundação: as relações do grafo encontram as conexões, e a pontuação de passagens melhora o ranqueamento das evidências-fonte. O ganho com o Jev 1.13 mostra o valor de otimizar essas decisões dentro da arquitetura de recuperação existente.</p>
<p>Agora, eu avaliaria a configuração de dois estágios com Jev em paralelo ao reranking de relacionamentos por LLM ao escolher uma configuração de Vector Graph RAG. A comparação atual oferece duas opções úteis: Jev 1.13 com menor tempo adicional de modelo registrado, e Jev 1.14 com o maior recall entre as configurações testadas.</p>
<h2 id="Try-Vector-Graph-RAG-with-two-stage-Jev-reranking" class="common-anchor-header">Experimente o Vector Graph RAG com reranking Jev em dois estágios<button data-href="#Try-Vector-Graph-RAG-with-two-stage-Jev-reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>O <a href="https://github.com/zilliztech/vector-graph-rag">repositório Vector Graph RAG</a> e o <a href="https://github.com/zilliztech/vector-graph-rag/blob/main/docs/guides/reranking.md">guia de reranking</a> cobrem a configuração. O <a href="https://github.com/zilliztech/vector-graph-rag/blob/main/evaluation/jev/two-stage/README.md">relatório de avaliação</a> inclui a receita congelada, a metodologia de medição de tempo e instruções para reproduzir pontuações salvas ou avaliar seu próprio índice. Você pode compartilhar perguntas e resultados nas <a href="https://github.com/zilliztech/vector-graph-rag/issues">issues do projeto no GitHub</a>.</p>
<p>Para contexto adicional, consulte a <a href="https://docs.typesafe.ai/introduction">documentação do Jev</a> e o <a href="https://arxiv.org/abs/2502.14802">artigo do HippoRAG 2</a>.</p>
