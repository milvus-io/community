---
id: hyperbolic-search-on-zilliz-cloud.md
title: Busca Hiperbólica na Zilliz Cloud
author: Simon Hearne
date: 2026-10-13T00:00:00.000Z
cover: assets.zilliz.com/cover_hyperbolic_search_on_zilliz_cloud_8fe27353f2.jpg
tag: Tutorials
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: 'hyperbolic embeddings, Zilliz Cloud, AUTOINDEX, latency, capacity'
meta_title: |
  Hyperbolic Search on Zilliz Cloud
desc: >-
  Com uma inversão de sinal no momento da consulta e centralização na ingestão,
  o Zilliz Cloud pesquisa embeddings hiperbólicos com um recall@10 de cerca de
  0,98 em aproximadamente 4 ms.
origin: 'https://milvus.io/blog/hyperbolic-search-on-zilliz-cloud.md'
---
<p><em>Esta é a parte 3 de uma série de quatro partes sobre embeddings hiperbólicos em busca vetorial: como pesquisá-los no Milvus e no Zilliz Cloud com produto interno simples, e quando vale a pena usá-los. Este post mede recall, capacidade e latência no Zilliz Cloud.
<a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">Parte 1</a> explica por que o produto interno simples funciona,
<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">a parte 2</a> o executa no Milvus, e
<a href="https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md">a parte 4</a> compara um modelo hiperbólico com o CLIP.</em></p>
<p>Uma rápida recapitulação da <a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">parte 1</a>. Cada embedding hiperbólico consiste em 513 números em uma superfície em forma de tigela, o <em>hiperboloide de Lorentz</em>. O primeiro número é a <strong>altura</strong> do ponto na tigela,<sup class="footnote-ref"><a href="#fn1" id="fnref1">[1]</a></sup> que aumenta com seu <em>raio</em>, a distância do centro:</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_bowl_height_985401d3d3.png" alt="The curve is the bowl seen side-on: move away from the center in any direction (horizontal axis) and the height, the first number, rises (vertical axis). The vertical axis starts at 3.1, which exaggerates the curve; every point is at least 3.16 high, which is why raw heights all sit around 3.2." class="doc-image" id="the-curve-is-the-bowl-seen-side-on:-move-away-from-the-center-in-any-direction-(horizontal-axis)-and-the-height,-the-first-number,-rises-(vertical-axis).-the-vertical-axis-starts-at-3.1,-which-exaggerates-the-curve;-every-point-is-at-least-3.16-high,-which-is-why-raw-heights-all-sit-around-3.2.">
    <span>A curva é a tigela vista de lado: afaste-se do centro em qualquer direção (eixo horizontal) e a altura, o primeiro número, sobe (eixo vertical). O eixo vertical começa em 3,1, o que exagera a curva; todo ponto tem pelo menos 3,16 de altura, e é por isso que as alturas brutas ficam todas em torno de 3,2.</span>
  </span>
</p>
<p>A busca hiperbólica pode então ser executada em qualquer banco de dados que ofereça busca por produto interno simples e sem normalização. Inverta o sinal da altura da consulta e os principais resultados do banco de dados serão exatamente os principais resultados hiperbólicos. Subtraia a altura média do corpus de cada documento armazenado (<em>centralização</em>), e os vetores serão indexados bem, sem rerank. No Milvus auto-hospedado, isso permitiu que o HNSW alcançasse um recall@10 de 0,996 (<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">parte 2</a>).</p>
<p>Este post investiga o que os mesmos vetores fazem em um serviço gerenciado: cerca de 1,28 milhão de imagens do ImageNet,<sup class="footnote-ref"><a href="#fn2" id="fnref2">[2]</a></sup> incorporadas como vetores de 513 dimensões pelo Hyper3-CLIP V1 (<a href="https://huggingface.co/hyper3labs/hyper3-clip-v1"><code translate="no">hyper3labs/hyper3-clip-v1</code></a>). Quanto recall, quanta capacidade e qual a velocidade?</p>
<p>Em resumo: com centralização, uma única busca alcança um recall@10 de cerca de 0,98 em cerca de 4 ms; uma shortlist com rerank chega a 0,999 com um pouco mais de latência; e um cluster de 1 CU comporta pelo menos 2,8 milhões desses vetores.</p>
<h2 id="A-managed-index" class="common-anchor-header">Um índice gerenciado<button data-href="#A-managed-index" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>No Zilliz Cloud, você não escolhe um tipo de índice nem ajusta o <code translate="no">ef</code> do HNSW nem o <code translate="no">nprobe</code> do IVF. O serviço escolhe e gerencia o índice para você (<em>AUTOINDEX</em>) e expõe um único <code translate="no">level</code> de busca, de 1 a 10: níveis mais altos buscam com mais afinco, para melhor recall em troca de alguma latência. Você também escolhe um <em>build level</em> quando o índice é construído, o que troca capacidade de armazenamento por precisão (<a href="https://docs.zilliz.com/docs/tune-index-build-level">Tune Index Build Level</a>).</p>
<p>Usamos a construção <a href="https://docs.zilliz.com/docs/tune-index-build-level">precision-first</a> (<code translate="no">build_level=2</code>) em um cluster Dedicado <a href="https://docs.zilliz.com/docs/cu-types-explained">otimizado para desempenho</a> em <code translate="no">aws-eu-west-1</code>. Usando a Estratégia A da <a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">parte 2</a> (um vetor de 513 números por imagem, pesquisado por produto interno), carregamos os vetores brutos e os centralizados lado a lado e pedimos a cada um os 10 principais resultados com <code translate="no">level=10</code>. Também pedimos <em>shortlists</em> mais amplas e verificamos quantos dos verdadeiros top 10 cada shortlist continha, já que uma shortlist é a base com a qual uma etapa de rerank trabalharia. Cada ± é um intervalo de confiança de 95%.</p>
<table>
<thead>
<tr><th></th><th>bruto</th><th>centralizado</th><th>ganho</th></tr>
</thead>
<tbody>
<tr><td>recall@10</td><td>0.853 ± 0.010</td><td>0.982 ± 0.003</td><td><strong>+0.130</strong></td></tr>
<tr><td>verdadeiros top 10 encontrados em uma shortlist de 50 resultados</td><td>0.881 ± 0.009</td><td>0.991 ± 0.003</td><td>+0.110</td></tr>
<tr><td>… em uma shortlist de 200 resultados</td><td>0.923 ± 0.007</td><td>0.996 ± 0.002</td><td>+0.072</td></tr>
<tr><td>… em uma shortlist de 1.000 resultados</td><td>0.980 ± 0.004</td><td>mais de 0.999</td><td>+0.020</td></tr>
</tbody>
</table>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_cloud_shortlist_9cd5562b84.png" alt="Further right is a bigger shortlist (log scale); higher means more of the true top 10 inside it. Centered (blue) starts near the top with a plain 10-result search; raw (orange) needs a 1,000-result shortlist, and a rerank, to come close." class="doc-image" id="further-right-is-a-bigger-shortlist-(log-scale);-higher-means-more-of-the-true-top-10-inside-it.-centered-(blue)-starts-near-the-top-with-a-plain-10-result-search;-raw-(orange)-needs-a-1,000-result-shortlist,-and-a-rerank,-to-come-close.">
    <span>Mais à direita é uma shortlist maior (escala log); mais acima significa mais dos verdadeiros top 10 dentro dela. A versão centralizada (azul) começa perto do topo com uma busca simples de 10 resultados; a bruta (laranja) precisa de uma shortlist de 1.000 resultados, e de um rerank, para chegar perto.</span>
  </span>
</p>
<p>A centralização é tão importante em um índice gerenciado quanto no Milvus auto-hospedado. Com vetores brutos, o serviço perde 0,147 dos verdadeiros top 10; com centralização, perde 0,018. Isso representa <strong>88% menos falhas</strong>, e os vetores centralizados alcançam um recall@10 de 0,982 em uma única requisição. Com centralização, uma busca de 10 resultados já equivale ao que os vetores brutos conseguem com uma shortlist de 1.000 resultados.</p>
<p>As pontuações retornadas pelo serviço também são precisas. Depois que o deslocamento constante da centralização é removido, elas normalmente ficam a menos de 0,000011 da pontuação exata de Lorentz, <strong>cerca de dez vezes menor</strong> do que a diferença típica entre o 10º e o 11º resultados, então a ordem se mantém.</p>
<h2 id="Capacity" class="common-anchor-header">Capacidade<button data-href="#Capacity" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Escolhemos a construção precision-first em um tipo de cluster otimizado para desempenho, que troca densidade de dados por recall e latência ideais. Os clusters do Zilliz Cloud são dimensionados em <em>CUs</em> (unidades de computação, a unidade de capacidade do cluster do serviço). Em um cluster novo de 1 CU otimizado para desempenho, contendo apenas a coleção centralizada, os 1,28 milhão de embeddings consumiram 34,2% da capacidade do cluster.</p>
<p>Mantendo-se um <em>watermark</em> de 80% (uma margem de segurança que deixa espaço para crescimento e trabalho em segundo plano), isso dá pelo menos 2,8 milhões de embeddings por CU. A <a href="https://zilliz.com/pricing">calculadora de preços</a> transforma isso em um custo mensal para sua região e tamanho do corpus.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_capacity_9d716aad99.png" alt="One CU drawn as a bar from 0 to 100%. Gray is the empty cluster's overhead, dark blue our 1.28 million vectors, and pale blue the headroom left before the 80% watermark (orange line)." class="doc-image" id="one-cu-drawn-as-a-bar-from-0-to-100%.-gray-is-the-empty-cluster's-overhead,-dark-blue-our-1.28-million-vectors,-and-pale-blue-the-headroom-left-before-the-80%-watermark-(orange-line).">
    <span>Uma CU representada como uma barra de 0 a 100%. O cinza é a sobrecarga do cluster vazio, o azul escuro são nossos 1,28 milhão de vetores, e o azul claro é a folga restante antes do watermark de 80% (linha laranja).</span>
  </span>
</p>
<p>Conjuntos de dados maiores se beneficiam da otimização em escala, portanto trate isso como uma capacidade mínima conservadora. Campos e índices adicionais também consumirão uma pequena quantidade de capacidade, por isso sempre recomendamos implantar um cluster de prova de conceito para medir a capacidade real para seus requisitos.</p>
<h2 id="Latency" class="common-anchor-header">Latência<button data-href="#Latency" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Executamos o benchmark a partir de uma instância EC2 c7i.large (uma pequena máquina virtual da AWS) em <code translate="no">eu-west-1a</code>, a mesma região da AWS que o cluster. Isso importa mais do que qualquer ajuste. Apenas abrir uma conexão leva 1,48 ms dentro da região (mediana), contra 15,04 ms de um laptop no Reino Unido: <strong>dez vezes mais tempo antes de qualquer busca ser executada</strong>. Do laptop, todas as configurações mediram de 16 a 17 ms e pareceram iguais.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_connect_time_80383ea734.png" alt="Shorter is better. From the laptop, opening a connection alone takes longer than any search we measured, enough to hide the differences between configurations, so we benchmarked in-region." class="doc-image" id="shorter-is-better.-from-the-laptop,-opening-a-connection-alone-takes-longer-than-any-search-we-measured,-enough-to-hide-the-differences-between-configurations,-so-we-benchmarked-in-region.">
    <span>Menor é melhor. A partir do laptop, somente abrir uma conexão leva mais tempo do que qualquer busca que medimos, o suficiente para esconder as diferenças entre as configurações; por isso, fizemos o benchmark dentro da região.</span>
  </span>
</p>
<p>Comparamos a Estratégia A centralizada com a Estratégia B da <a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">parte 2</a>, que armazena a direção de 512 números mais a altura e o raio como campos escalares, busca candidatos com uma busca por cosseno e os reordena exatamente. O cosseno sozinho encontra apenas 0,745 dos verdadeiros top 10, porque ignora a distância de cada item ao centro, mas 200 candidatos contêm mais de 0,999 deles, então o rerank recupera quase todo o verdadeiro top 10.</p>
<p>Os valores abaixo foram medidos dentro da região: 500 consultas, top 10, 3 repetições, com as primeiras 50 consultas descartadas como aquecimento. Todas as coleções usam a construção precision-first, e todas as configurações rodaram na mesma sessão. <em>p50</em> é a latência mediana; <em>QPS</em> é consultas por segundo, e <em>peak QPS</em> é a maior vazão que medimos. As medianas mudavam de uma execução para outra, então rodamos cada configuração quatro vezes, com uma consulta por vez: p50 é a mediana dessas quatro execuções, e recall e peak QPS vêm da primeira.</p>
<table>
<thead>
<tr><th>configuração</th><th>recall@10</th><th>p50</th><th>peak QPS</th></tr>
</thead>
<tbody>
<tr><td>A centralizado, level=10</td><td>0.977</td><td>3.75 ms</td><td>1,698</td></tr>
<tr><td>A centralizado, level=5</td><td>0.888</td><td>3.26 ms</td><td>2,345</td></tr>
<tr><td>B, 200 candidatos, level=1</td><td>0.995</td><td>4.37 ms</td><td>1,314</td></tr>
<tr><td>B, 1.000 candidatos, level=1</td><td>0.999</td><td>6.61 ms</td><td>384</td></tr>
</tbody>
</table>
<p>Os dois designs trocam recall por velocidade. A centralizado com <code translate="no">level=10</code> alcança um recall@10 de 0,977 em 3,75 ms, com a maior vazão entre todas as configurações com recall acima de 0,9, e foi o mais estável: sua mediana variou apenas entre 3,67 e 3,80 ms nas quatro execuções. B com 200 candidatos encontra mais, 0,995, em 4,37 ms, porém de forma menos estável: sua mediana variou de 3,80 a 5,19 ms, e sua vazão de pico é 23% menor. Aumentar o level de B para 10 eleva o recall para 0,999 com cerca de 0,9 ms a mais na mediana; 1.000 candidatos também dão 0,999, com cerca de 2,2 ms a mais. O rerank em si é barato: dentro da região, levou 0,15 ms sobre 200 candidatos e 0,51 ms sobre 1.000.</p>
<h3 id="Rerank-inside-Zilliz-Cloud" class="common-anchor-header">Rerank dentro do Zilliz Cloud</h3><p>O rerank da Estratégia B também pode ser executado no banco de dados, como uma cadeia de funções (a <a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">parte 2</a> traz o código). Sua aplicação então envia uma única requisição e recebe de volta o top 10 hiperbólico, sem precisar de código de rerank próprio. Testamos cadeias de funções no Milvus 3.0.1, portanto certifique-se de que sua implantação do Zilliz esteja executando a versão 3.0.1 ou posterior.</p>
<p>Medimos isso na mesma sessão, na mesma coleção, comparando com B com rerank na aplicação, ambos com <code translate="no">level=10</code>:</p>
<table>
<thead>
<tr><th>configuração</th><th>recall@10</th><th>p50</th><th>peak QPS</th></tr>
</thead>
<tbody>
<tr><td>B, rerank na aplicação, 200 candidatos</td><td>0.999</td><td>5.27 ms</td><td>1,211</td></tr>
<tr><td>B, rerank no banco de dados, 200 candidatos</td><td>0.999</td><td>4.70 ms</td><td>1,124</td></tr>
<tr><td>B, rerank na aplicação, 1.000 candidatos</td><td>0.999</td><td>8.05 ms</td><td>370</td></tr>
<tr><td>B, rerank no banco de dados, 1.000 candidatos</td><td>mais de 0.999</td><td>6.47 ms</td><td>660</td></tr>
</tbody>
</table>
<p>Ambas as formas retornam os mesmos resultados: o mesmo top 10 para 499 das 500 consultas com 200 candidatos, e 497 das 500 com 1.000. Com 200 candidatos, as duas abordagens são próximas. O rerank no banco de dados teve a mediana mais baixa, 4,70 ms contra 5,27 ms, mas as medianas se sobrepuseram de uma execução para outra (4,63 a 5,64 ms no banco de dados; 4,67 a 6,10 ms na aplicação), e sua vazão de pico foi 7% menor. Com 1.000 candidatos, em que a aplicação, se fizesse o rerank, receberia e reordenaria 1.000 resultados por consulta, o rerank no banco de dados foi mais rápido em todas as execuções (6,41 a 7,39 ms contra 7,67 a 8,89 ms), com 1,8 vezes a vazão de pico.</p><p>Isso depende do nível, de uma forma que ainda não explicamos. No <code translate="no">level=1</code>, o rerank no banco de dados foi mais lento em todas as execuções, cerca de 1,1 ms na mediana com 200 candidatos e 1,6 ms com 1.000. Dentro do banco, a latência foi menor no <code translate="no">level=5</code> com 200 candidatos (4,11 ms) e maior nesse nível com 1.000 (10,14 ms), em todas as execuções. Experimente alguns níveis no seu próprio cluster.</p>
<h2 id="Against-a-plain-cosine-index" class="common-anchor-header">Contra um índice cosseno simples<button data-href="#Against-a-plain-cosine-index" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Quanto custa a busca hiperbólica em comparação com uma configuração convencional? Carregamos 1,28 milhão de vetores de imagem CLIP ViT-B/16<sup class="footnote-ref"><a href="#fn3" id="fnref3">[3]</a></sup> (512 dimensões, buscados com cosseno, mesma construção precision-first) no mesmo cluster. Medimos o tempo deles na mesma execução da Estratégia A centralizada, usando consultas de texto CLIP reais. A revocação de cada modelo é medida contra seu próprio top 10 exato.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_cloud_level_recall_29a72d764a.png" alt="Cada linha segue um modelo conforme o nível de busca aumenta (da esquerda para a direita); a altura é a revocação, e o rótulo de cada ponto é a latência mediana. As latências coincidem em todos os níveis, então uma busca custa o mesmo para ambos. A linha hiperbólica começa mais abaixo e precisa do nível 10 para se aproximar do CLIP." class="doc-image" id="each-line-follows-one-model-as-the-search-level-rises-(left-to-right);-height-is-recall,-and-the-label-by-each-dot-is-its-median-latency.-the-latencies-match-at-every-level,-so-a-search-costs-the-same-for-both.-the-hyperbolic-line-starts-lower-and-needs-level-10-to-approach-clip.">
    <span>Cada linha segue um modelo conforme o nível de busca aumenta (da esquerda para a direita); a altura é a revocação, e o rótulo de cada ponto é a latência mediana. As latências coincidem em todos os níveis, então uma busca custa o mesmo para ambos. A linha hiperbólica começa mais abaixo e precisa do nível 10 para se aproximar do CLIP.</span>
  </span>
</p>
<table>
<thead>
<tr><th>nível</th><th>hiperbólico, A centralizado</th><th>p50</th><th>CLIP, cosseno</th><th>p50</th></tr>
</thead>
<tbody>
<tr><td>1</td><td>0,682</td><td>3,42 ms</td><td>0,972</td><td>3,40 ms</td></tr>
<tr><td>5</td><td>0,888</td><td>3,57 ms</td><td>0,990</td><td>3,56 ms</td></tr>
<tr><td>10</td><td>0,977</td><td>4,01 ms</td><td>0,995</td><td>4,01 ms</td></tr>
</tbody>
</table>
<p>No mesmo <code translate="no">level</code>, uma busca custa o mesmo: um produto interno de 513 dimensões não é mais lento que um cosseno de 512 dimensões. A diferença é o quão difíceis os vetores são de navegar. O CLIP atinge um recall@10 de 0,972 no <code translate="no">level=1</code>; os vetores hiperbólicos centralizados precisam de <code translate="no">level=10</code> para a mesma revocação.</p>
<p>Os vetores hiperbólicos nem sempre são os mais difíceis de navegar. Os autores do HypRAG<sup class="footnote-ref"><a href="#fn4" id="fnref4">[4]</a></sup> indexaram seu modelo de texto, HyTE-FH, e uma baseline plana, EucBERT, com o HNSW do Faiss, e relatam que os vetores hiperbólicos com inversão de sinal foram encontrados de forma mais confiável (recall@10 0,906 contra 0,891) e mais rápido. Eles não centralizam, e não medimos a centralização nos vetores deles. Os modelos, dados e índice deles diferem dos nossos, então os dois resultados não conflitam: a facilidade de navegar pelos vetores depende do modelo que os gerou. Meça os seus.</p>
<h2 id="Takeaway" class="common-anchor-header">Conclusão<button data-href="#Takeaway" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><strong>A centralização também é essencial no índice gerenciado.</strong> Sem ela, o Zilliz Cloud perde mais de um vizinho verdadeiro em cada sete; com ela, o serviço atinge um recall@10 de 0,982 em uma única solicitação, sem rerank, em cerca de 4 ms por busca.</li>
<li><strong>A capacidade é previsível.</strong> Um cluster de 1 CU comporta pelo menos 2,8 milhões desses vetores de 513 dimensões com um watermark de 80%.</li>
<li><strong>O que o hiperbólico custa.</strong> Comparado a um índice cosseno CLIP simples no mesmo cluster, cada busca em um determinado nível custa o mesmo. Igualar a revocação do CLIP custa 0,61 ms a mais na mediana e 23% menor throughput de pico (ainda acima de 2.000 QPS no pequeno cluster de teste).</li>
</ul>
<p>Qual configuração implantar depende do que você mais precisa. Use a construção precision-first para qualquer uma das opções e centralize os documentos para a Estratégia A.</p>
<table>
<thead>
<tr><th>Objetivo</th><th>Configuração</th><th>Parâmetro</th><th>recall@10</th></tr>
</thead>
<tbody>
<tr><td>mais simples; menor e mais estável latência; maior throughput</td><td>A, centralizado</td><td><code translate="no">level=10</code></td><td>0,977</td></tr>
<tr><td>maior revocação</td><td>B, 200 candidatos, rerank no aplicativo</td><td><code translate="no">level=10</code></td><td>0,999</td></tr>
<tr><td>maior revocação, sem código de rerank no aplicativo</td><td>B, 200 candidatos, rerank no banco de dados</td><td><code translate="no">level=10</code>, Milvus 3.0.1 ou posterior</td><td>0,999</td></tr>
</tbody>
</table>
<p>A estratégia de pré-seleção e rerank compra cerca de 0,02 a mais de revocação ao custo de alguma latência e throughput, e os dois locais de rerank retornam o mesmo top 10 para 499 de 500 consultas. Observe que a configuração <code translate="no">level</code> da busca é um parâmetro definido no momento da solicitação, então você pode experimentar diferentes níveis sem reconstruir o índice.</p>
<p><a href="https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md">Parte 4</a> pergunta se o ranking hiperbólico vale a pena.</p>
<hr class="footnotes-sep">
<section class="footnotes">
<ol class="footnotes-list">
<li id="fn1" class="footnote-item"><p>Artigos e código chamam esse número de <em>coordenada de tempo</em>. O modelo de Lorentz empresta sua matemática da relatividade especial, onde uma coordenada é tempo e as demais são espaço; nada aqui envolve tempo. Nesta série, o nome sobrevive apenas no nome do campo <code translate="no">h_time</code>, na Estratégia B da parte 2. <a href="#fnref1" class="footnote-backref">↩</a></p>
</li>
<li id="fn2" class="footnote-item"><p>Deng, Jia; Dong, Wei; Socher, Richard; et al. (2009). <a href="https://doi.org/10.1109/CVPR.2009.5206848">“ImageNet: A Large-Scale Hierarchical Image Database”</a>. <em>2009 IEEE Conference on Computer Vision and Pattern Recognition</em>. pp. 248–255. <a href="https://doi.org/10.1109/CVPR.2009.5206848">doi:10.1109/CVPR.2009.5206848</a>. <a href="#fnref2" class="footnote-backref">↩</a></p>
</li>
<li id="fn3" class="footnote-item"><p>Radford, Alec; Kim, Jong Wook; Hallacy, Chris; et al. (2021). <a href="https://arxiv.org/abs/2103.00020">“Learning Transferable Visual Models From Natural Language Supervision”</a>. <em>Proceedings of the 38th International Conference on Machine Learning</em>. PMLR. Vol. 139. pp. 8748–8763. <a href="https://arxiv.org/abs/2103.00020">arXiv:2103.00020</a>. <a href="#fnref3" class="footnote-backref">↩</a></p>
</li>
<li id="fn4" class="footnote-item"><p>Madhu, Hiren; Bui, Ngoc; Maatouk, Ali; et al. (2026). <a href="https://arxiv.org/abs/2602.07739">“HypRAG: Hyperbolic Dense Retrieval for Retrieval Augmented Generation”</a>. <a href="https://arxiv.org/abs/2602.07739">arXiv:2602.07739</a>. <a href="#fnref4" class="footnote-backref">↩</a></p>
</li>
</ol>
</section>
