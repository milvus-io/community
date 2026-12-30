---
id: ecommerce-search-with-milvus.md
title: >-
  Как создать поисковую систему электронной коммерции производственного уровня с
  помощью Milvus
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
  Узнайте, как создать готовую к продакшену поисковую систему электронной
  коммерции на базе Milvus, используя мультимодальный поиск, фильтрацию,
  реранжирование и агрегацию.
origin: 'https://milvus.io/blog/ecommerce-search-with-milvus.md'
---
<p>Электронная коммерция — один из самых требовательных сценариев использования поисковых систем, требующий широкого набора возможностей. С одной стороны, покупатели ожидают находить нужные товары за долю секунды, даже в каталоге из миллионов позиций. С другой — продавцы хотят помогать покупателям находить то, что им нужно, а также показывать товары, которые они хотят продвигать. Решение о том, какие товары показывать и в каком порядке, означает оценку релевантности, цены, рейтингов покупателей и множества других бизнес-факторов.</p>
<p>Масштабное выполнение этих требований ставит перед командами поиска в электронной коммерции четыре ключевые задачи. Milvus решает их, объединяя поиск, фильтрацию, переранжирование и агрегацию в одном движке.</p>
<table>
<thead>
<tr><th><strong>Задача поиска в электронной коммерции</strong></th><th><strong>Как помогает Milvus</strong></th></tr>
</thead>
<tbody>
<tr><td>Покупатели часто выражают свои желания всего несколькими ключевыми словами или загруженным фото.</td><td><strong>Мультимодальный поиск</strong> позволяет покупателям искать фотографии товаров по тексту или изображению. Для текстовых запросов гибридный поиск также может сопоставлять ключевые слова в названиях товаров.</td></tr>
<tr><td>Часто требуются строгие правила фильтрации, чтобы исключить товары из неправильной категории или с неподходящими атрибутами.</td><td><strong>Фильтры по атрибутам и тексту</strong> могут ограничивать результаты по категории, задавать ограничение по ширине или требовать наличия фразы в описании товара.</td></tr>
<tr><td>Ранжирование часто включает сложные бизнес-правила, которые учитывают релевантность наряду с ценой, оценками покупателей и датой размещения.</td><td><strong>Function Chain</strong> вычисляет бизнес-сигналы и передает их модели ранжирования вместе с оценкой релевантности.</td></tr>
<tr><td>Количество брендов и начальные цены должны отражать текущие фильтры покупателя.</td><td><strong>Агрегация поиска</strong> группирует отфильтрованные кандидаты по бренду и вычисляет количество и минимальную цену для каждой группы.</td></tr>
</tbody>
</table>
<p>Давайте посмотрим, что произойдет, когда покупатель вводит <em>компактный темный ореховый стол</em> в поисковую строку на базе Milvus на сайте мебельного магазина.</p>
<h2 id="1-Searching-Product-Photos-and-Titles" class="common-anchor-header">1. Поиск по фотографиям и названиям товаров<button data-href="#1-Searching-Product-Photos-and-Titles" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Рассмотрим <em>Timbermark Custom Walnut Studio Desk</em> (SKU 101) в каталоге магазина. В его названии есть <em>walnut</em> и <em>desk</em>, но оно мало говорит о том, насколько темная отделка. Именно здесь помогает фотография товара.</p>
<p>Модель в стиле CLIP отображает текст и изображения в общее векторное пространство, поэтому покупатели могут искать по одному и тому же индексу фотографий товаров с помощью описания или загруженного изображения.</p>
<p>В нашем примере мы кодируем фотографии товаров при загрузке каталога, а текст покупателя — во время поиска. Milvus сравнивает вектор запроса с эмбеддингами фотографий и использует BM25 для поиска по названиям товаров.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_example_3eef614c4f.PNG" alt="Product photo and title retrieval for a compact dark walnut desk" class="doc-image" id="product-photo-and-title-retrieval-for-a-compact-dark-walnut-desk">
    <span>Поиск по фотографии товара и названию для компактного темного орехового стола</span>
  </span>
</p>
<p>BM25 и косинусное сходство используют разные шкалы оценки. Слияние по обратным рангам (RRF) объединяет результаты на основе того, какое место занимает каждый товар в двух списках.</p><pre><code translate="no" class="language-python">schema = client.create_schema(auto_id=<span class="hljs-literal">False</span>)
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
<h2 id="2-Filtering-by-Category-Product-Attributes-and-Text" class="common-anchor-header">2. Фильтрация по категории, атрибутам товара и тексту<button data-href="#2-Filtering-by-Category-Product-Attributes-and-Text" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Поиск в электронной коммерции часто требует точной фильтрации по категории товара и таким атрибутам, как размер и материал. Milvus поддерживает несколько способов применения этих фильтров при поиске, в зависимости от того, как информация о товаре хранится в каталоге.</p>
<table>
<thead>
<tr><th><strong>Фильтр</strong></th><th><strong>Сценарий использования</strong></th><th><strong>Пример</strong></th></tr>
</thead>
<tbody>
<tr><td>Скалярный</td><td>Категории и теги</td><td><code translate="no">category == "desk"</code></td></tr>
<tr><td>JSON</td><td>Характеристики товара</td><td><code translate="no">specs["width_cm"] &lt;= 120</code></td></tr>
<tr><td><code translate="no">TEXT_MATCH</code></td><td>Ключевые слова в описаниях</td><td><code translate="no">TEXT_MATCH(description, "walnut")</code></td></tr>
<tr><td><code translate="no">PHRASE_MATCH</code></td><td>Фразы в описаниях</td><td><code translate="no">PHRASE_MATCH(description, "solid wood desk", 2)</code></td></tr>
</tbody>
</table>
<p>Предположим, у покупателя есть только 120 см пространства для стола. Если размеры хранятся в JSON-поле, простой фильтр диапазона по ширине исключит всё, что шире.</p>
<p>С материалом немного сложнее. Некоторые продавцы указывают его в отдельном поле, а другие упоминают его только в описании товара.</p>
<p>Для покупателя, который ищет <em>solid wood desk</em>, ключевой фильтр может вернуть <em>laminate desk with solid wood legs</em>. В описании есть все три слова, но <em>solid wood</em> относится только к ножкам. Фразовый фильтр также проверяет порядок слов и расстояния между ними, поэтому в этом примере он исключает такую позицию.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_phrase_match_46a03a5dff.png" alt="Keyword and phrase matching for solid wood desks" class="doc-image" id="keyword-and-phrase-matching-for-solid-wood-desks">
    <span>Сопоставление по ключевым словам и фразам для столов из цельного дерева</span>
  </span>
</p>
<p>Параметр <code translate="no">slop</code> ограничивает, насколько далеко слова могут сдвигаться от своих позиций при точном совпадении. Если задать его равным 2, это также допустит такие описания, как <em>solid wood home office desk</em>.</p>
<pre><code translate="no" class="language-python"><span class="hljs-comment"># Allow up to two token-position shifts when matching the phrase.</span>
f_slop = <span class="hljs-string">"PHRASE_MATCH(description, 'solid wood desk', 2)"</span>
matched = client.query(<span class="hljs-string">"ecommerce_products"</span>, <span class="hljs-built_in">filter</span>=f_slop, output_fields=[<span class="hljs-string">"sku_id"</span>, <span class="hljs-string">"title"</span>])
<button class="copy-code-btn"></button></code></pre><h2 id="3-Reranking-Products-with-Business-Signals" class="common-anchor-header">3. Ранжирование товаров с помощью бизнес-сигналов<button data-href="#3-Reranking-Products-with-Business-Signals" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Когда два стола одинаково хорошо соответствуют запросу, должен ли более дешевый опережать тот, у которого лучшие отзывы?</p>
<p>Предположим, что ритейлер обучил модель XGBoost для принятия такого компромиссного решения. С помощью Function Chain Milvus подготавливает входные данные и запускает модель на сервере во время поиска.</p>
<p>Модель использует пять входных данных, включая оценку семантической близости и рейтинг покупателей. Остальные три Function Chain вычисляет на основе данных каталога.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_rerank_15e1daf235.png" alt="Five inputs to the XGBoost reranking model" class="doc-image" id="five-inputs-to-the-xgboost-reranking-model">
    <span>Пять входных данных для модели повторного ранжирования XGBoost</span>
  </span>
</p>
<ul>
<li><strong>Популярность</strong> объединяет клики и продажи за последние 30 дней, с отдельным весом для каждого.</li>
<li><strong>Ценовая привлекательность</strong> благоприятствует более низким ценам. В демо-версии этот показатель линейно снижается до 0,5 при цене $500 и остается неизменным выше этой цены.</li>
<li><strong>Новизна</strong> присваивает более новым объявлениям более высокую оценку.</li>
</ul>
<p>Первые три вызова <code translate="no">.map()</code> вычисляют эти признаки. Финальный вызов передает все пять входных данных в XGBoost и записывает предсказание модели в <code translate="no">$score</code>.</p>
<pre><code translate="no" class="language-python"><span class="hljs-comment"># Chain initialization, model registration, and search setup are omitted.</span>
<span class="hljs-comment"># Feature weights and decay parameters follow the model's training configuration.</span>
business_chain = (
    chain
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"popularity"</span>, fn.num_combine(col(<span class="hljs-string">"clicks_30d"</span>), col(<span class="hljs-string">"sales_30d"</span>), mode=<span class="hljs-string">"weighted"</span>, weights=popularity_weights))
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"price_affinity"</span>, fn.decay(col(<span class="hljs-string">"display_price_usd"</span>), function=<span class="hljs-string">"linear"</span>, **price_decay_params))
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"freshness"</span>, fn.decay(col(<span class="hljs-string">"release_epoch"</span>), function=<span class="hljs-string">"exp"</span>, **freshness_decay_params))
    .<span class="hljs-built_in">map</span>(<span class="hljs-string">"$score"</span>, fn.xgboost(col(<span class="hljs-string">"$score"</span>), col(<span class="hljs-string">"rating"</span>), col(<span class="hljs-string">"popularity"</span>), col(<span class="hljs-string">"price_affinity"</span>), col(<span class="hljs-string">"freshness"</span>), model_resource=<span class="hljs-string">"ecom_xgb_rerank"</span>))
)

business_results = client.search(**search_args, function_chains=business_chain)[<span class="hljs-number">0</span>]
<button class="copy-code-btn"></button></code></pre>
<p>При ранжировании только по семантической близости стол за $7,999 (SKU 101) занимает первое место.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_desk_reranking_14a7c358fc.gif" alt="Desk rankings by semantic similarity and after XGBoost reranking" class="doc-image" id="desk-rankings-by-semantic-similarity-and-after-xgboost-reranking">
    <span>Ранжирование столов по семантической близости и после повторного ранжирования XGBoost</span>
  </span>
</p>
<p>Когда XGBoost учитывает цену, рейтинги покупателей и другие бизнес-сигналы, этот стол опускается на шестое место, а стол за $155,90 (SKU 102) перемещается со второго на первое.</p>
<h3 id="How-Function-Chain-Makes-Ranking-Logic-Easier-to-Maintain" class="common-anchor-header">Как Function Chain упрощает поддержку логики ранжирования</h3><p>В нативном рабочем процессе Learning to Rank в Elasticsearch поисковый запрос ссылается на развернутую модель по идентификатору. Чтобы проверить, как рассчитывается такой признак, как популярность, разработчикам нужно найти его шаблон запроса в конфигурации модели.</p>
<p>С помощью Milvus разработчики могут видеть, как клики и продажи объединяются в оценку популярности и как эта оценка передается в XGBoost, все в рамках одной Function Chain. Это делает логику ранжирования более понятной и простой в сопровождении. Повторное ранжирование XGBoost с помощью Function Chain встроено в Milvus с открытым исходным кодом.</p>
<h2 id="4-Building-Brand-Filters-with-Search-Aggregation" class="common-anchor-header">4. Создание фильтров по бренду с помощью агрегации поиска<button data-href="#4-Building-Brand-Filters-with-Search-Aggregation" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>На странице результатов по запросу <em>компактный письменный стол из тёмного ореха</em> боковая панель помогает покупателям сравнивать бренды перед уточнением поиска. Каждое название бренда отображается вместе с количеством совпадений и начальной ценой.</p>
<p>Список товаров показывает столы с наивысшим рейтингом, а фильтры по брендам обобщают более широкий пул кандидатов. Для боковой панели мы выполняем отдельный векторный поиск по фотографиям товаров с использованием тех же фильтров по категориям и атрибутам. <code translate="no">SearchAggregation</code> группирует кандидатов по брендам.</p>
<p>В этом примере <code translate="no">TopHits(size=2)</code> сохраняет до двух кандидатов на каждый бренд.</p>
<pre><code translate="no" class="language-python">brand_agg = SearchAggregation(
    fields=[<span class="hljs-string">"brand"</span>], size=4,
    metrics={<span class="hljs-string">"sku_count"</span>: {<span class="hljs-string">"count"</span>: <span class="hljs-string">"*"</span>}, <span class="hljs-string">"min_price"</span>: {<span class="hljs-string">"min"</span>: <span class="hljs-string">"display_price_usd"</span>}, <span class="hljs-string">"avg_price"</span>: {<span class="hljs-string">"avg"</span>: <span class="hljs-string">"display_price_usd"</span>}},
    order=[{<span class="hljs-string">"sku_count"</span>: <span class="hljs-string">"desc"</span>}, {<span class="hljs-string">"min_price"</span>: <span class="hljs-string">"asc"</span>}],
    top_hits=TopHits(size=2, <span class="hljs-built_in">sort</span>=[{<span class="hljs-string">"rating_stars"</span>: <span class="hljs-string">"desc"</span>}, {<span class="hljs-string">"_score"</span>: <span class="hljs-string">"desc"</span>}]),
)
agg_resp = client.search(<span class="hljs-string">"ecommerce_products"</span>, [query_text_vec], anns_field=<span class="hljs-string">"image_vec"</span>, filter=base_filter, <span class="hljs-built_in">limit</span>=20, search_aggregation=brand_agg)
<button class="copy-code-btn"></button></code></pre>
<p>Для Timbermark меньшая из двух цен становится начальной ценой, которую покупатели видят на боковой панели.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_brand_filter_dd423b2cb2.png" alt="Brand filters with matching product counts and starting prices" class="doc-image" id="brand-filters-with-matching-product-counts-and-starting-prices">
    <span>Фильтры по брендам с количеством совпадений и начальными ценами</span>
  </span>
</p>
<h2 id="How-Milvus-Reduces-End-to-End-Search-Latency" class="common-anchor-header">Как Milvus снижает сквозную задержку поиска<button data-href="#How-Milvus-Reduces-End-to-End-Search-Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>В традиционной архитектуре поиска для электронной коммерции приложение часто загружает гораздо больше товаров, чем отображает. Ему нужны данные по каждому кандидату для расчёта количества фасетов и подготовки входных данных для отдельного сервиса скоринга. По мере роста пула кандидатов передача этих данных между сервисами занимает всё большую часть бюджета задержки.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/ecommerce_dataflow_2999ed0c4e.png" alt="Data flow in e-commerce search with and without server-side reranking and aggregation" class="doc-image" id="data-flow-in-e-commerce-search-with-and-without-server-side-reranking-and-aggregation">
    <span>Поток данных в поиске электронной коммерции с серверным реранжированием и агрегацией и без них</span>
  </span>
</p>
<p>Выполнение поиска, фильтрации, реранжирования и агрегации внутри Milvus сохраняет промежуточные результаты на сервере и устраняет необходимость обращаться к отдельному сервису скоринга.</p>
<p>Для команд электронной коммерции время, сэкономленное на передаче данных, оставляет больше возможностей для улучшения качества поиска. Они могут использовать это время для оценки более широкого набора товаров или запуска более сложной модели ранжирования, укладываясь в тот же целевой уровень задержки.</p>
<h2 id="References" class="common-anchor-header">Ссылки<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><a href="https://demos.milvus.io/function-chain-rerank/">Интерактивная демонстрация реранжирования для электронной коммерции</a></li>
<li><a href="https://github.com/zc277584121/milvus3-demos/tree/main/demos/function-chain-rerank">Исходный репозиторий демонстрации</a></li>
<li><a href="https://milvus.io/docs/function-chain-reference.md">Справочник по цепочкам функций</a></li>
<li><a href="https://milvus.io/docs/keyword-match.md">Совпадение по ключевым словам</a>, <a href="https://milvus.io/docs/phrase-match.md">Совпадение по фразам</a></li>
<li><a href="https://milvus.io/docs/use-json-fields.md">JSON-поля</a>, <a href="https://milvus.io/docs/json-operators.md">JSON-операторы</a>, <a href="https://milvus.io/docs/json-indexing.md">JSON-индексирование</a></li>
<li><a href="https://milvus.io/docs/search-aggregation.md">Справочник по агрегации поиска</a></li>
</ul>
