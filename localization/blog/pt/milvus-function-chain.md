---
id: milvus-function-chain.md
title: >-
  Milvus Function Chain: Busca e Rerank com Sua Lógica de Negócios em uma Única
  Solicitação
author: Cheney Zhang
date: 2026-12-28T00:00:00.000Z
cover: assets.zilliz.com/Milvus_Function_Chain_Cover_1600_42e7247765.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus Function Chain, vector search reranking, business signal ranking,
  XGBoost reranking, time decay ranking
meta_title: |
  Milvus Function Chain: Search and Rerank in One Request
desc: >-
  A Cadeia de Funções do Milvus 3.0 executa a lógica de reordenação, desde o
  decaimento de frescor até um modelo XGBoost, dentro de uma única solicitação
  de busca.
origin: 'https://milvus.io/blog/milvus-function-chain.md'
---
<p>Suponha que alguém pesquise por "uma mesa de madeira escura para um pequeno escritório." A busca vetorial retorna várias mesas cujas fotos e descrições correspondem à consulta. No entanto, a correspondência mais próxima pode estar bem acima do orçamento do comprador, ou ter avaliações negativas suficientes para fazê-lo hesitar.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image3_903e4f5ffa.png" alt="Figure 2: Semantic search results for " dark="" wood="" desk="" for="" a="" small="" office."="" the="" strongest="" semantic="" match="" costs="" $7,999="" and="" sold="" 10="" units="" in="" 30="" days."="" class="doc-image" id="figure-2:-semantic-search-results-for-" dark-wood-desk-for-a-small-office."-the-strongest-semantic-match-costs-$7,999-and-sold-10-units-in-30-days."="">
    <span>Figura 2: Resultados da busca semântica para "Mesa de madeira escura para um pequeno escritório." A correspondência semântica mais forte custa US$ 7.999 e vendeu 10 unidades em 30 dias.</span>
  </span>
</p>
<p>A correspondência semântica mais próxima nem sempre é o melhor resultado para o negócio. Preço, vendas e avaliações de clientes afetam qual mesa deve aparecer primeiro. O mesmo problema aparece em uma base de conhecimento empresarial, onde a versão de um documento, a última atualização e a origem podem importar tanto quanto a relevância semântica.</p>
<p>Alguns desses requisitos pertencem a um filtro. Se o comprador definir um preço máximo ou uma avaliação mínima, você pode excluir produtos fora desses limites. O ranqueamento é diferente: vários itens podem se qualificar, e sinais como preferência de preço, avaliações e vendas decidem sua ordem.</p>
<p>Os desenvolvedores frequentemente tratam esse ranqueamento na aplicação. Eles recuperam candidatos do banco de dados vetorial, calculam características para cada um, chamam um modelo de ranqueamento e reordenam os resultados. Se você já buscou um top-K muito maior no Milvus apenas para reordená-lo por avaliação ou data de publicação em seu próprio código, você conhece o custo: transferência extra de dados, um serviço extra para manter e candidatos que nunca chegam ao top-K. <strong>O Milvus 3.0 apresenta o Function Chain, que traz o cálculo de características, a combinação de pontuações e a reordenação por modelo para dentro da própria solicitação de busca.</strong> Você pode aplicar o ranqueamento de negócio durante a busca sem manter um fluxo de trabalho de ranqueamento separado em sua aplicação. Ele funciona junto com filtros na mesma solicitação de busca: o filtro reduz os candidatos, e o Function Chain decide a ordem deles.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image2_b619a424c7.png" alt="Figure 3: With Function Chain, Milvus retrieves candidates, computes business features, scores them with XGBoost, and returns reranked results, all in one request." class="doc-image" id="figure-3:-with-function-chain,-milvus-retrieves-candidates,-computes-business-features,-scores-them-with-xgboost,-and-returns-reranked-results,-all-in-one-request.">
    <span>Figura 3: Com o Function Chain, o Milvus recupera candidatos, calcula características de negócio, pontua-os com XGBoost e retorna resultados reordenados, tudo em uma única solicitação.</span>
  </span>
</p>
<h2 id="Moving-Reranking-into-the-Database" class="common-anchor-header">Movendo a Reordenação para o Banco de Dados<button data-href="#Moving-Reranking-into-the-Database" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Quando você solicita os três melhores resultados, os três primeiros podem ser A, B e C apenas por similaridade semântica. Depois que você considera os atributos do produto, os três melhores podem ser E, C e A. Se a aplicação receber apenas A, B e C, ela nunca terá a chance de pontuar E.</p>
<p>Executar a lógica de ranqueamento dentro do banco de dados permite aplicar esses sinais a um conjunto maior antes que ele seja reduzido aos resultados que a aplicação recebe. Um item com melhor adequação, como E, pode então entrar na seleção final. A aplicação também tem menos candidatos para transferir e menos etapas para coordenar.</p>
<p>Comece com um exemplo simples: <strong>reordenar candidatos combinando relevância semântica com a recência do item</strong>. Um timestamp bruto de publicação apenas registra quando um item foi publicado. Ele não está na mesma escala de uma pontuação de similaridade e não consegue expressar com que rapidez itens mais antigos devem perder peso. Então, o exemplo usa <code translate="no">decay</code> para transformar o timestamp de publicação em uma pontuação de <code translate="no">freshness</code> entre 0 e 1 e, em seguida, usa <code translate="no">num_combine</code> para ponderar a relevância semântica em 0,8 e o <code translate="no">freshness</code> em 0,2.</p>
<pre><code translate="no" class="language-python"><span class="hljs-keyword">import</span> time
<span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> FunctionChain, FunctionChainStage
<span class="hljs-keyword">from</span> pymilvus.function_chain <span class="hljs-keyword">import</span> col, fn

<span class="hljs-comment"># Convert the timestamp into a freshness feature.</span>
freshness_expr = fn.decay(
    col(<span class="hljs-string">"release_epoch"</span>),
    function=<span class="hljs-string">"exp"</span>,
    origin=<span class="hljs-built_in">int</span>(time.time()),
    scale=<span class="hljs-number">180</span> * <span class="hljs-number">86400</span>,
    decay=<span class="hljs-number">0.5</span>,
)

<span class="hljs-comment"># Combine semantic relevance with freshness.</span>
ranking_expr = fn.num_combine(
    col(<span class="hljs-string">"$score"</span>),
    col(<span class="hljs-string">"freshness"</span>),
    mode=<span class="hljs-string">"weighted"</span>,
    weights=[<span class="hljs-number">0.8</span>, <span class="hljs-number">0.2</span>],
)

chain = (
    <span class="hljs-comment"># Apply freshness scoring early so it can influence</span>
    <span class="hljs-comment"># which products make it into the final Top-K.</span>
    FunctionChain(FunctionChainStage.L0_RERANK)
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"freshness"</span>, freshness_expr)
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"$score"</span>, ranking_expr)
)

<span class="hljs-comment"># Run the chain as part of the search request.</span>
results = client.search(**search_args, function_chains=chain)
<button class="copy-code-btn"></button></code></pre>
<p>As duas chamadas <code>.map()</code> fazem trabalhos diferentes. A primeira aplica decaimento exponencial a <code>release_epoch</code> e armazena o resultado em <code>freshness</code>. Com a escala definida em 180 dias, um item publicado há 180 dias recebe uma pontuação de recência de 0,5.</p>
<p>A segunda chamada <code>.map()</code> lê o <code>$score</code> original e o <code>freshness</code> recém-calculado, calcula a soma ponderada deles e a escreve de volta em <code>$score</code>. Como a cadeia é executada no estágio L0, o Milvus então reordena os candidatos pelo novo <code>$score</code> por conta própria.</p>
<p>O <code>freshness</code> existe apenas dentro da cadeia, então você não precisa armazená-lo na coleção antecipadamente. Para adicionar outro sinal de ranqueamento, adicione outra etapa <code>.map()</code> e reutilize as características calculadas anteriormente na cadeia.</p>
<p>Antes de definir os pesos, verifique a faixa de pontuação e a direção do ranqueamento dos resultados da sua busca vetorial, especialmente ao usar diferentes <a href="https://milvus.io/docs/metric.md">métricas de distância</a>.</p>
<h2 id="What-Function-Chain-Can-Compute" class="common-anchor-header">O que o Function Chain Pode Calcular<button data-href="#What-Function-Chain-Can-Compute" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Além de <code translate="no">decay</code> e <code translate="no">num_combine</code>, o Function Chain também oferece suporte a arredondamento e pontuação baseada em modelos:</p>
<table>
<thead>
<tr><th>Capacidade</th><th>Como usar</th><th>Estágios</th></tr>
</thead>
<tbody>
<tr><td>Combinar sinais numéricos (<code>num_combine</code>)</td><td>Combine cliques e vendas em uma pontuação de popularidade, ou atribua pesos diferentes a pontuações de relevância e qualidade.</td><td>L0, L1, L2</td></tr>
<tr><td>Aplicar decaimento (<code>decay</code>)</td><td>Converta preferências de tempo, distância ou preço em pontuações contínuas. Quanto mais distante um resultado estiver do valor preferido, menor será sua pontuação.</td><td>L0, L1, L2</td></tr>
<tr><td>Arredondar valores numéricos (<code>round_decimal</code>)</td><td>Arredonde valores para o número de casas decimais que o próximo cálculo precisar.</td><td>L0, L1, L2</td></tr>
<tr><td>Pontuar com XGBoost (<code>xgboost</code>)</td><td>Pontue candidatos com um modelo XGBoost treinado sobre múltiplas características estruturadas, capturando relações que pesos fixos não conseguem expressar facilmente.</td><td>L0</td></tr>
<tr><td>Reordenar texto (<code>rerank_model</code>)</td><td>Use um serviço de reordenação compatível para avaliar quão bem o texto de cada candidato responde à consulta.</td><td>L2</td></tr>
</tbody>
</table>
<p>O decaimento é útil quando uma preferência muda gradualmente. Na busca de notícias, por exemplo, artigos mais antigos podem perder peso passo a passo, em vez de sofrer um corte abrupto.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image5_fd6b93db5d.gif" alt="Figure 4: Exponential decay turns product age into a freshness score: 1.00 when newly listed, 0.50 at 180 days, and 0.25 at 360 days." class="doc-image" id="figure-4:-exponential-decay-turns-product-age-into-a-freshness-score:-1.00-when-newly-listed,-0.50-at-180-days,-and-0.25-at-360-days.">
    <span>Figura 4: O decaimento exponencial transforma a idade do produto em uma pontuação de recência: 1,00 quando recém-publicado, 0,50 aos 180 dias e 0,25 aos 360 dias.</span>
  </span>
</p>
<p>O mesmo padrão se aplica a outros campos numéricos, como distância e preço. Ajustar o ponto de referência, a escala de decaimento e o peso molda diferentes políticas de ranqueamento. Uma busca em registros históricos pode se centrar em uma data que o usuário considera importante, enquanto uma busca por notícias recentes pode dar mais peso à recência.</p>
<h2 id="From-Hand-Written-Rules-to-Model-Based-Reranking" class="common-anchor-header">Das Regras Escritas Manualmente à Reordenação Baseada em Modelos<button data-href="#From-Hand-Written-Rules-to-Model-Based-Reranking" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Regras escritas manualmente geralmente são suficientes quando você tem poucos sinais com relações claras. Quando o ranqueamento envolve muitas características que interagem de maneiras não lineares, pesos fixos têm dificuldade para capturar o objetivo real do negócio.</p>
<p>O Function Chain pode executar um modelo XGBoost treinado, conectando o cálculo de características com a pontuação por modelo. Em buscas de e-commerce, você pode usar <code>num_combine</code> para derivar popularidade a partir de cliques e vendas, usar <code>decay</code> para pontuar preferência de preço e recência, e passar essas características junto com a pontuação semântica e a avaliação para o XGBoost produzir uma nova pontuação de ranqueamento.</p>
<p>Você pode treinar o modelo XGBoost offline, exportá-lo no formato UBJ, registrá-lo no Milvus como um recurso de arquivo e executar a inferência no estágio L0. O modelo consome diretamente as características calculadas na cadeia, então a aplicação não precisa recompor os dados dos candidatos. <a href="https://milvus.io/docs/rerank-with-xgboost.md">Reordenar com XGBoost</a> mostra o passo a passo.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image4_1af226c61f.png" alt="Figure 5: Function Chain turns product fields into features (price affinity, freshness, and popularity) and passes them, with the semantic score and rating, to an XGBoost model." class="doc-image" id="figure-5:-function-chain-turns-product-fields-into-features-(price-affinity,-freshness,-and-popularity)-and-passes-them,-with-the-semantic-score-and-rating,-to-an-xgboost-model.">
    <span>Figura 5: O Function Chain transforma campos do produto em características (afinidade de preço, recência e popularidade) e as passa, junto com a pontuação semântica e a avaliação, para um modelo XGBoost.</span>
  </span>
</p>
<p>Além do XGBoost, você pode usar <code>rerank_model</code> para chamar um modelo ou serviço de reordenação de texto compatível, como um cross-encoder, Voyage AI ou Cohere. Esses modelos leem a consulta e o texto de cada candidato juntos, então podem dizer com mais precisão qual passagem realmente responde à pergunta.</p>
<p>Os dois tipos de modelo atendem a necessidades diferentes. O XGBoost é mais adequado para combinar características estruturadas de negócio, enquanto os reordenadores de texto focam em quão bem o conteúdo corresponde à consulta. Escolha as funções e os modelos que atendem ao seu objetivo de ranqueamento.</p>
<h2 id="Choosing-When-Reranking-Runs-L0-L1-or-L2" class="common-anchor-header">Escolhendo Quando a Reordenação é Executada: L0, L1 ou L2<button data-href="#Choosing-When-Reranking-Runs-L0-L1-or-L2" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Além de escolher como pontuar um candidato, o Function Chain permite que você escolha quando pontuá-lo. Uma busca no Milvus é executada em estágios: cada QueryNode pesquisa seus segmentos e combina os resultados; em seguida, o Proxy combina os resultados de todos os QueryNodes. O Function Chain pode se conectar a três pontos nesse fluxo:</p>
<table>
<thead>
<tr><th>Estágio</th><th>Onde é executado</th><th>Use para</th></tr>
</thead>
<tbody>
<tr><td>L0</td><td>Em cada segmento, antes de o QueryNode combinar os resultados dos segmentos</td><td>Repontuar candidatos cedo para que os sinais de negócio decidam quais sobrevivem, ou pontuar com XGBoost.</td></tr>
<tr><td>L1</td><td>Em cada QueryNode, depois de combinar os resultados de seus segmentos</td><td>Reordenar ou reduzir candidatos localmente antes de enviá-los aos estágios seguintes. Requer Milvus 3.0.1 ou posterior.</td></tr>
<tr><td>L2</td><td>No Proxy, depois que os resultados de todos os QueryNodes são combinados</td><td>Aplicar o ranqueamento final de múltiplos sinais ou chamar um modelo de reordenação externo.</td></tr>
</tbody>
</table><p>L0 e L1 são executados antes de o Milvus combinar os resultados globalmente, e o Milvus reordena os candidatos por <code translate="no">$score</code> após cada uma delas. Introduzir uma pontuação de negócio em um estágio anterior pode, portanto, alterar quais candidatos chegam ao Top-K final. Lembre-se da mesa E: se o preço e a avaliação dela devem colocá-la entre as três primeiras, esses sinais precisam ser aplicados enquanto E ainda está no conjunto.</p>
<p>L2 é executado depois que o Milvus combina os resultados. Ele refina a classificação sobre o conjunto combinado de candidatos, que pode ser maior que o Top-K final, mas não pode recuperar candidatos descartados em um estágio anterior. Para a maioria das políticas de classificação, uma única cadeia L2 é suficiente. Recorra a L0 ou L1 quando um sinal precisar alterar quais candidatos sobrevivem.</p>
<p><strong>Para a regra de atualidade e a pontuação nativa com XGBoost acima, o Milvus realiza o cálculo no servidor.</strong> A aplicação envia uma única solicitação de busca com uma Function Chain e recebe resultados reclassificados. <strong>Se você usar uma API externa de reclassificação, o Milvus faz essa chamada em nome da aplicação.</strong> A aplicação ainda envia uma solicitação, mas a chamada externa adiciona sua própria latência de rede e custo de inferência.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image7_378196bc55.png" alt="Figure 6: Application-side orchestration needs a separate reranking service and an extra round trip. With Function Chain, the app sends one search request and Milvus returns reranked results." class="doc-image" id="figure-6:-application-side-orchestration-needs-a-separate-reranking-service-and-an-extra-round-trip.-with-function-chain,-the-app-sends-one-search-request-and-milvus-returns-reranked-results.">
    <span>Figura 6: A orquestração no lado da aplicação precisa de um serviço de reclassificação separado e de uma viagem de ida e volta extra. Com Function Chain, o aplicativo envia uma solicitação de busca e o Milvus retorna resultados reclassificados.</span>
  </span>
</p>
<h2 id="Function-Chain-or-a-Built-in-Ranker" class="common-anchor-header">Function Chain ou um Ranqueador Integrado?<button data-href="#Function-Chain-or-a-Built-in-Ranker" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Se você já usa uma função de rerank do Milvus, como Weighted, RRF, Decay, Boost ou Model Ranker, ela continua funcionando. Um ranqueador integrado é a escolha mais simples quando uma estratégia padrão atende às suas necessidades. Function Chain é para quando a classificação não cabe mais em uma única etapa:</p>
<ul>
<li><p>Você quer combinar vários sinais em sequência, como atualidade, popularidade e a pontuação semântica.</p></li>
<li><p>Você quer pontuação de negócios ou um modelo de reclassificação externo após a fusão da <a href="https://milvus.io/docs/rerank-hybrid-search-with-function-chain.md">busca híbrida</a> (Milvus 3.0.3 ou posterior).</p></li>
<li><p>Você quer reavaliar ou podar candidatos cedo, em L0 ou L1, ou pontuá-los com XGBoost.</p></li>
</ul>
<p>Algumas regras se aplicam. Function Chain requer o Milvus 3.0 ou posterior. Em uma solicitação de busca comum, ela não pode ser combinada com um ranqueador integrado, um iterador de busca ou <code translate="no">order_by</code>. E, ao contrário do Decay Ranker, <code translate="no">fn.decay</code> retorna apenas o fator de decaimento, então você mesmo o combina com <code translate="no">$score</code> por meio de <code translate="no">num_combine</code>. <a href="https://milvus.io/docs/choose-between-function-chain-and-rerank-functions.md">Escolha entre Function Chain e Funções de Rerank</a> mostra como converter um ranqueador existente.</p>
<h2 id="Beyond-E-Commerce-Search" class="common-anchor-header">Além da Busca de E-Commerce<button data-href="#Beyond-E-Commerce-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Function Chain se aplica sempre que sinais além da similaridade semântica devem ajudar a ordenar os resultados. Na busca de notícias e comunidades, o tempo de publicação, a qualidade do conteúdo e a popularidade ajudam a classificar as postagens.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image6_ba770320de.png" alt="Figure 7: News search that ranks articles by recency, popularity, and match with the reader's interests." class="doc-image" id="figure-7:-news-search-that-ranks-articles-by-recency,-popularity,-and-match-with-the-reader's-interests.">
    <span>Figura 7: Busca de notícias que classifica artigos por atualidade, popularidade e correspondência com os interesses do leitor.</span>
  </span>
</p>
<p>Em uma base de conhecimento empresarial, a versão do documento, o tempo de atualização e a credibilidade da fonte podem importar tanto quanto a relevância semântica.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/Milvus_Function_Chain_image8_35ca7d0193.gif" alt="Figure 8: Knowledge base search where two guides are equally relevant, and the latest version should rank first." class="doc-image" id="figure-8:-knowledge-base-search-where-two-guides-are-equally-relevant,-and-the-latest-version-should-rank-first.">
    <span>Figura 8: Busca em base de conhecimento em que dois guias são igualmente relevantes, e a versão mais recente deve ficar em primeiro lugar.</span>
  </span>
</p>
<p>Para a recuperação de ferramentas de agente, a classificação pode ponderar quando cada ferramenta se aplica, sua taxa histórica de sucesso e seu custo de chamada. Para a recuperação de memória, o quão recente é um registro e o quão relacionado ele está à tarefa atual importam mais. Em todos esses cenários, a recuperação fornece os candidatos, enquanto os recursos de negócios e os modelos decidem a ordem final.</p>
<p>Você pode comparar a classificação apenas semântica com a reclassificação baseada em sinais diretamente na demonstração de busca de e-commerce: <a href="https://demos.milvus.io/function-chain-rerank/">experimente a demonstração do Function Chain</a>.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/2026_12_2515_41_06_ezgif_com_video_to_gif_converter_1_5bc26d9f6a.gif" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<h2 id="Conclusion" class="common-anchor-header">Conclusão<button data-href="#Conclusion" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>A busca semântica encontra o que é relevante. Function Chain permite que você decida o que vem primeiro, usando os sinais que o seu negócio já acompanha, dentro da mesma solicitação de busca. Comece com uma regra simples, como atualidade, avance para XGBoost quando os sinais se multiplicarem e escolha a fase com base em se um sinal deve decidir quais candidatos sobrevivem ou apenas como os resultados finais são ordenados.</p>
<h2 id="Try-Function-Chain-on-Your-Own-Search" class="common-anchor-header">Experimente Function Chain na Sua Própria Busca<button data-href="#Try-Function-Chain-on-Your-Own-Search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://demos.milvus.io/function-chain-rerank/">Experimente a demonstração do Function Chain</a> para ver como os sinais de negócios mudam a classificação.</p></li>
<li><p>Siga o guia <a href="https://milvus.io/docs/get-started-with-function-chain.md">Introdução ao Function Chain</a> para criar sua primeira cadeia e consulte a <a href="https://milvus.io/docs/function-chain-reference.md">Referência do Function Chain</a> para conhecer todos os operadores e regras de fase.</p></li>
<li><p>Participe da <a href="https://milvus.io/slack">comunidade do Milvus no Slack</a> para compartilhar sua configuração de classificação e fazer perguntas.</p></li>
<li><p><a href="https://milvus.io/office-hours">Agende uma sessão gratuita de Milvus Office Hours</a> para revisar seus requisitos de classificação com nossos engenheiros.</p></li>
</ul>
