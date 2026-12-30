---
id: ecommerce-search-with-milvus.md
title: >-
  Como construir um mecanismo de busca de e-commerce de nível de produção com
  Milvus
author: Cheney Zhang
date: 2026-12-22T00:00:00.000Z
cover: assets.zilliz.com/ecommerce_search_with_milvus_cover_997a3fa97b.png
tag: Use Cases
recommend: false
publishToMedium: true
tags: >-
  ecommerce, product search, structArray, rerank, phrase match, milvus, vector
  database
meta_keywords: >-
  ecommerce, product search, structArray, rerank, phrase match, milvus, vector
  database
meta_title: How to Build a Production-Grade E-Commerce Search Engine with Milvus
desc: >-
  Aprenda como construir um mecanismo de busca de e-commerce pronto para
  produção com Milvus usando busca multimodal, filtragem, reclassificação e
  agregação.
origin: 'https://milvus.io/blog/ecommerce-search-with-milvus.md'
---
<p>O comércio eletrônico é um dos casos de uso mais exigentes para mecanismos de busca, exigindo uma ampla gama de funcionalidades. De um lado estão os compradores, que esperam encontrar os produtos certos em uma fração de segundo, mesmo em um catálogo com milhões de itens. Do outro, os comerciantes, que querem ajudar os compradores a encontrar o que precisam e, ao mesmo tempo, exibir produtos que desejam promover. Decidir quais produtos mostrar e em que ordem significa ponderar relevância, preço, avaliações de clientes e uma série de outras considerações de negócio.</p>
<p>Atender a essas demandas em escala apresenta quatro desafios principais para as equipes de busca do comércio eletrônico. A Milvus os aborda combinando recuperação, filtragem, reclassificação e agregação em um único mecanismo.</p>
<table>
<thead>
<tr><th><strong>Desafio de Busca no Comércio Eletrônico</strong></th><th><strong>Como a Milvus Ajuda</strong></th></tr>
</thead>
<tbody>
<tr><td>Os compradores muitas vezes expressam o que desejam com apenas algumas palavras-chave ou uma foto enviada.</td><td><strong>Recuperação multimodal</strong> permite que os compradores pesquisem fotos de produtos usando texto ou uma imagem. Para consultas de texto, a busca híbrida também pode corresponder palavras-chave nos títulos dos produtos.</td></tr>
<tr><td>Regras de filtragem rigorosas são frequentemente necessárias para excluir produtos na categoria errada ou com atributos incorretos.</td><td><strong>Filtros de atributos e texto</strong> podem restringir os resultados por categoria, aplicar um limite de largura ou exigir uma frase na descrição do produto.</td></tr>
<tr><td>A classificação geralmente envolve regras de negócio complexas que ponderam a relevância juntamente com preço, avaliações de clientes e data de publicação.</td><td><strong>Function Chain</strong> calcula sinais de negócio e os passa para um modelo de classificação junto com a pontuação de relevância.</td></tr>
<tr><td>As contagens de marcas e os preços iniciais precisam refletir os filtros atuais do comprador.</td><td><strong>Agregação de busca</strong> agrupa os candidatos filtrados por marca e calcula a contagem e o preço mínimo para cada grupo.</td></tr>
</tbody>
</table>
<p>Vejamos o que acontece quando um comprador digita <em>escrivaninha compacta de nogueira escura</em> na caixa de busca com tecnologia Milvus no site de um varejista de móveis.</p>
<h2 id="1-Searching-Product-Photos-and-Titles" class="common-anchor-header">1. Pesquisando Fotos e Títulos de Produtos<button data-href="#1-Searching-Product-Photos-and-Titles" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Considere a <em>Escrivaninha de Estúdio Nogueira Personalizada Timbermark</em> (SKU 101) no catálogo da loja. Seu título contém <em>nogueira</em> e <em>escrivaninha</em>, mas diz pouco sobre o quão escuro é o acabamento. É aí que a foto do produto ajuda.</p>
<p>Um modelo do tipo CLIP mapeia textos e imagens em um espaço vetorial compartilhado, permitindo que os compradores pesquisem o mesmo índice de fotos de produtos com uma descrição ou uma imagem enviada.</p>
<p>Em nosso exemplo, codificamos as fotos dos produtos ao carregar o catálogo e o texto do comprador no momento da busca. A Milvus compara o vetor da consulta com os embeddings das fotos e usa o BM25 para pesquisar os títulos dos produtos.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_example_3eef614c4f.PNG" alt="Recuperação de foto e título do produto para uma escrivaninha compacta de nogueira escura" class="doc-image" id="product-photo-and-title-retrieval-for-a-compact-dark-walnut-desk">
    <span>Recuperação de foto e título do produto para uma escrivaninha compacta de nogueira escura</span>
  </span>
</p>
<p>BM25 e similaridade de cosseno usam escalas de pontuação diferentes. A fusão de classificação recíproca (RRF) combina os resultados com base na posição de cada produto nas duas listas.</p><pre><code translate="no" class="language-python">schema = client.create_schema(auto_id=<span class="hljs-literal">False</span>)
<span class="hljs-comment"># ... primary key, title, category, tags, specs (JSON attributes), price, sales columns omitted</span>
schema.add_field(<span class="hljs-string">"description"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">1024</span>, enable_analyzer=<span class="hljs-literal">True</span>, enable_match=<span class="hljs-literal">True</span>, analyzer_params={<span class="hljs-string">"type"</span>: <span class="hljs-string">"english"</span>})  <span class="hljs-comment"># Enables keyword and phrase filtering</span>
schema.add_field(<span class="hljs-string">"image_vec"</span>, DataType.FLOAT_VECTOR, dim=<span class="hljs-number">512</span>)
schema.add_field(<span class="hljs-string">"title_sparse"</span>, DataType.SPARSE_FLOAT_VECTOR)
schema.add_function(Function(<span class="hljs-string">"title_bm25"</span>, FunctionType.BM25, [<span class="hljs-string">"title"</span>], [<span class="hljs-string">"title_sparse"</span>]))

<span class="hljs-comment"># Run text-to-image, BM25 text recall, and basic attribute filtering together</span>
base_filter = <span class="hljs-string">'category == "desk" and style_tag == "small_space"'</span>
hits = client.hybrid_search(
    <span class="hljs-string">"ecommerce_products"</span>,
    reqs=[
        AnnSearchRequest([query_text_vec], <span class="hljs-string">"image_vec"</span>, {<span class="hljs-string">"metric_type"</span>: <span class="hljs-string">"COSINE"</span>}, limit=<span class="hljs-number">20</span>, expr=base_filter),
        AnnSearchRequest([<span class="hljs-string">"compact dark walnut desk"</span>], <span class="hljs-string">"title_sparse"</span>, {<span class="hljs-string">"metric_type"</span>: <span class="hljs-string">"BM25"</span>}, limit=<span class="hljs-number">20</span>, expr=base_filter),
    ],
    ranker=RRFRanker(), limit=<span class="hljs-number">6</span>, output_fields=[<span class="hljs-string">"sku_id"</span>, <span class="hljs-string">"title"</span>, <span class="hljs-string">"display_price_usd"</span>],
)[<span class="hljs-number">0</span>]
<button class="copy-code-btn"></button></code></pre>
<h2 id="2-Filtering-by-Category-Product-Attributes-and-Text" class="common-anchor-header">2. Filtragem por Categoria, Atributos de Produto e Texto<button data-href="#2-Filtering-by-Category-Product-Attributes-and-Text" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Buscas em e-commerce frequentemente exigem filtragem precisa por categoria e atributos do produto, como tamanho e material. O Milvus oferece várias formas de aplicar esses filtros durante a recuperação, dependendo de como as informações do produto são armazenadas no catálogo.</p>
<table>
<thead>
<tr><th><strong>Filtro</strong></th><th><strong>Caso de uso</strong></th><th><strong>Exemplo</strong></th></tr>
</thead>
<tbody>
<tr><td>Escalar</td><td>Categorias e tags</td><td><code translate="no">category == "desk"</code></td></tr>
<tr><td>JSON</td><td>Especificações do produto</td><td><code translate="no">specs["width_cm"] &lt;= 120</code></td></tr>
<tr><td><code translate="no">TEXT_MATCH</code></td><td>Palavras-chave em descrições</td><td><code translate="no">TEXT_MATCH(description, "walnut")</code></td></tr>
<tr><td><code translate="no">PHRASE_MATCH</code></td><td>Frases em descrições</td><td><code translate="no">PHRASE_MATCH(description, "solid wood desk", 2)</code></td></tr>
</tbody>
</table>
<p>Suponha que o comprador tenha apenas 120 cm de espaço para uma escrivaninha. Com as dimensões armazenadas em um campo JSON, um simples filtro de intervalo na largura elimina qualquer coisa mais larga.</p>
<p>O material é um pouco mais complicado. Alguns vendedores o especificam em um campo dedicado, enquanto outros o mencionam apenas na descrição do produto.</p>
<p>Para um comprador que procura uma <em>escrivaninha de madeira maciça</em>, um filtro de palavras-chave pode retornar uma <em>escrivaninha laminada com pernas de madeira maciça</em>. A descrição contém todas as três palavras, mas <em>madeira maciça</em> descreve apenas as pernas. Um filtro de frase também verifica a ordem das palavras e os espaçamentos, portanto ele descarta esse anúncio neste exemplo.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_phrase_match_46a03a5dff.png" alt="Keyword and phrase matching for solid wood desks" class="doc-image" id="keyword-and-phrase-matching-for-solid-wood-desks">
    <span>Correspondência por palavras-chave e por frase para escrivaninhas de madeira maciça</span>
  </span>
</p>
<p>O parâmetro <code translate="no">slop</code> limita o quanto as palavras podem se deslocar de suas posições em uma correspondência exata. Definir como 2 também permite descrições como <em>escrivaninha home office de madeira maciça</em>.</p>
<pre><code translate="no" class="language-python"><span class="hljs-comment"># Allow up to two token-position shifts when matching the phrase.</span>
f_slop = <span class="hljs-string">"PHRASE_MATCH(description, 'solid wood desk', 2)"</span>
matched = client.query(<span class="hljs-string">"ecommerce_products"</span>, <span class="hljs-built_in">filter</span>=f_slop, output_fields=[<span class="hljs-string">"sku_id"</span>, <span class="hljs-string">"title"</span>])
<button class="copy-code-btn"></button></code></pre><h2 id="3-Reranking-Products-with-Business-Signals" class="common-anchor-header">3. Reordenando Produtos com Sinais de Negócio<button data-href="#3-Reranking-Products-with-Business-Signals" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Quando duas mesas correspondem igualmente bem à consulta, a mais barata deve superar a que tem melhores avaliações?</p>
<p>Suponha que o varejista tenha treinado um modelo XGBoost para fazer essa compensação. Com o Function Chain, o Milvus prepara as entradas e executa o modelo no servidor durante a busca.</p>
<p>O modelo usa cinco entradas, incluindo a pontuação de similaridade semântica e a avaliação do cliente. O Function Chain calcula as três restantes a partir dos dados do catálogo.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_rerank_15e1daf235.png" alt="Cinco entradas para o modelo de reordenação XGBoost" class="doc-image" id="five-inputs-to-the-xgboost-reranking-model">
    <span>Cinco entradas para o modelo de reordenação XGBoost</span>
  </span>
</p>
<ul>
<li><strong>Popularidade</strong> combina cliques e vendas nos últimos 30 dias, com um peso separado para cada um.</li>
<li><strong>Afinidade de preço</strong> favorece preços mais baixos. Na demonstração, esse recurso cai linearmente para 0,5 a US$ 500 e permanece estável acima desse preço.</li>
<li><strong>Atualidade</strong> dá uma pontuação mais alta para anúncios mais recentes.</li>
</ul>
<p>As três primeiras chamadas <code translate="no">.map()</code> calculam esses recursos. A chamada final passa todas as cinco entradas para o XGBoost e escreve a previsão do modelo em <code translate="no">$score</code>.</p>
<pre><code translate="no" class="language-python"><span class="hljs-comment"># A inicialização da cadeia, o registro do modelo e a configuração da busca foram omitidos.</span>
<span class="hljs-comment"># Os pesos dos recursos e os parâmetros de decaimento seguem a configuração de treinamento do modelo.</span>
business_chain = (
    chain
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"popularity"</span>, fn.num_combine(col(<span class="hljs-string">"clicks_30d"</span>), col(<span class="hljs-string">"sales_30d"</span>), mode=<span class="hljs-string">"weighted"</span>, weights=popularity_weights))
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"price_affinity"</span>, fn.decay(col(<span class="hljs-string">"display_price_usd"</span>), function=<span class="hljs-string">"linear"</span>, **price_decay_params))
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"freshness"</span>, fn.decay(col(<span class="hljs-string">"release_epoch"</span>), function=<span class="hljs-string">"exp"</span>, **freshness_decay_params))
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"$score"</span>, fn.xgboost(col(<span class="hljs-string">"$score"</span>), col(<span class="hljs-string">"rating"</span>), col(<span class="hljs-string">"popularity"</span>), col(<span class="hljs-string">"price_affinity"</span>), col(<span class="hljs-string">"freshness"</span>), model_resource=<span class="hljs-string">"ecom_xgb_rerank"</span>))
)

business_results = client.search(**search_args, function_chains=business_chain)[<span class="hljs-number">0</span>]
<button class="copy-code-btn"></button></code></pre>
<p>Quando classificada apenas pela similaridade semântica, a mesa de US$ 7.999 (SKU 101) vem em primeiro lugar.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_desk_reranking_14a7c358fc.gif" alt="Classificações de mesas por similaridade semântica e após reordenação XGBoost" class="doc-image" id="desk-rankings-by-semantic-similarity-and-after-xgboost-reranking">
    <span>Classificações de mesas por similaridade semântica e após reordenação XGBoost</span>
  </span>
</p>
<p>Quando o XGBoost leva em conta preço, avaliações de clientes e outros sinais de negócio, essa mesa cai para o sexto lugar, e a mesa de US$ 155,90 (SKU 102) passa do segundo para o primeiro lugar.</p>
<h3 id="How-Function-Chain-Makes-Ranking-Logic-Easier-to-Maintain" class="common-anchor-header">Como o Function Chain Facilita a Manutenção da Lógica de Classificação</h3><p>No fluxo de trabalho nativo de Learning to Rank do Elasticsearch, a solicitação de busca referencia o modelo implantado por ID. Para verificar como um recurso como popularidade é calculado, os desenvolvedores precisam consultar o modelo de consulta (query template) na configuração do modelo.</p>
<p>Com o Milvus, os desenvolvedores podem ver como cliques e vendas são combinados em uma pontuação de popularidade e como essa pontuação é passada para o XGBoost, tudo dentro do mesmo Function Chain. Isso torna a lógica de classificação mais fácil de entender e manter. A reordenação XGBoost com Function Chain está integrada ao Milvus de código aberto.</p>
<h2 id="4-Building-Brand-Filters-with-Search-Aggregation" class="common-anchor-header">4. Construindo Filtros de Marca com Agregação de Busca<button data-href="#4-Building-Brand-Filters-with-Search-Aggregation" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Na página de resultados para <em>mesa compacta de nogueira escura</em>, a barra lateral ajuda os compradores a comparar marcas antes de restringir a busca. Cada nome de marca aparece ao lado de uma contagem de correspondências e um preço inicial.</p>
<p>A lista de produtos mostra as mesas mais bem classificadas, enquanto os filtros de marca resumem um conjunto mais amplo de candidatos. Para a barra lateral, executamos uma busca vetorial separada sobre as fotos dos produtos usando os mesmos filtros de categoria e atributo. <code translate="no">SearchAggregation</code> agrupa os candidatos por marca.</p>
<p>Neste exemplo, <code translate="no">TopHits(size=2)</code> mantém até dois candidatos por marca.</p>
<pre><code translate="no" class="language-python">brand_agg = SearchAggregation(
    fields=[<span class="hljs-string">"brand"</span>], size=4,
    metrics={<span class="hljs-string">"sku_count"</span>: {<span class="hljs-string">"count"</span>: <span class="hljs-string">"*"</span>}, <span class="hljs-string">"min_price"</span>: {<span class="hljs-string">"min"</span>: <span class="hljs-string">"display_price_usd"</span>}, <span class="hljs-string">"avg_price"</span>: {<span class="hljs-string">"avg"</span>: <span class="hljs-string">"display_price_usd"</span>}},
    order=[{<span class="hljs-string">"sku_count"</span>: <span class="hljs-string">"desc"</span>}, {<span class="hljs-string">"min_price"</span>: <span class="hljs-string">"asc"</span>}],
    top_hits=TopHits(size=2, <span class="hljs-built_in">sort</span>=[{<span class="hljs-string">"rating_stars"</span>: <span class="hljs-string">"desc"</span>}, {<span class="hljs-string">"_score"</span>: <span class="hljs-string">"desc"</span>}]),
)
agg_resp = client.search(<span class="hljs-string">"ecommerce_products"</span>, [query_text_vec], anns_field=<span class="hljs-string">"image_vec"</span>, filter=base_filter, <span class="hljs-built_in">limit</span>=20, search_aggregation=brand_agg)
<button class="copy-code-btn"></button></code></pre>
<p>Para a Timbermark, o menor dos dois preços se torna o preço inicial que os compradores veem na barra lateral.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_brand_filter_dd423b2cb2.png" alt="Brand filters with matching product counts and starting prices" class="doc-image" id="brand-filters-with-matching-product-counts-and-starting-prices">
    <span>Filtros de marca com contagens de produtos correspondentes e preços iniciais</span>
  </span>
</p>
<h2 id="How-Milvus-Reduces-End-to-End-Search-Latency" class="common-anchor-header">Como o Milvus Reduz a Latência de Busca de Ponta a Ponta<button data-href="#How-Milvus-Reduces-End-to-End-Search-Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Em uma arquitetura tradicional de busca de e-commerce, a aplicação frequentemente busca muito mais produtos do que exibe. Ela precisa de dados sobre cada candidato para calcular contagens de facetas e preparar entradas para um serviço de pontuação separado. À medida que o conjunto de candidatos cresce, mover esses dados entre serviços consome mais do orçamento de latência.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_dataflow_2999ed0c4e.png" alt="Data flow in e-commerce search with and without server-side reranking and aggregation" class="doc-image" id="data-flow-in-e-commerce-search-with-and-without-server-side-reranking-and-aggregation">
    <span>Fluxo de dados na busca de e-commerce com e sem reordenação e agregação no lado do servidor</span>
  </span>
</p>
<p>Executar recuperação, filtragem, reordenação e agregação dentro do Milvus mantém os resultados intermediários no servidor e elimina a ida e volta para um serviço de pontuação separado.</p>
<p>Para equipes de e-commerce, o tempo economizado na transferência de dados deixa mais espaço para melhorar a qualidade da busca. Elas poderiam usar esse tempo para avaliar um conjunto mais amplo de produtos ou executar um modelo de ranqueamento mais sofisticado enquanto atingem o mesmo alvo de latência.</p>
<h2 id="References" class="common-anchor-header">Referências<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><a href="https://demos.milvus.io/function-chain-rerank/">Demonstração Interativa de Reordenação de E-Commerce</a></li>
<li><a href="https://github.com/zc277584121/milvus3-demos/tree/main/demos/function-chain-rerank">Repositório de Código-Fonte da Demonstração</a></li>
<li><a href="https://milvus.io/docs/function-chain-reference.md">Referência da Function Chain</a></li>
<li><a href="https://milvus.io/docs/keyword-match.md">Correspondência de Palavras-Chave</a>, <a href="https://milvus.io/docs/phrase-match.md">Correspondência de Frases</a></li>
<li><a href="https://milvus.io/docs/use-json-fields.md">Campos JSON</a>, <a href="https://milvus.io/docs/json-operators.md">Operadores JSON</a>, <a href="https://milvus.io/docs/json-indexing.md">Indexação JSON</a></li>
<li><a href="https://milvus.io/docs/search-aggregation.md">Referência de Agregação de Busca</a></li>
</ul>
