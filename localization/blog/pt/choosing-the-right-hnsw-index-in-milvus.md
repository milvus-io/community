---
id: choosing-the-right-hnsw-index-in-milvus.md
title: Escolhendo o Índice HNSW Correto no Milvus
author: Jack Li
date: 2026-11-1
cover: >-
  assets.zilliz.com/cms-cn/Choosing_the_Right_HNSW_Index_in_Milvus_cover_image_aa502ff741.png
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus HNSW, HNSW quantization, vector index benchmark, vector search
  performance, HNSW refinement
meta_title: |
  Milvus HNSW Index Comparison: SQ, PQ, PRQ, and Refinement
desc: >-
  Compare benchmarks de HNSW, SQ, PQ e PRQ do Milvus para equilibrar recall,
  latência, throughput, memória e custos de refinamento.
origin: 'https://milvus.io/blog/choosing-the-right-hnsw-index-in-milvus.md'
---
<p>O Milvus oferece HNSW, HNSW_SQ, HNSW_PQ e HNSW_PRQ para busca vetorial baseada em grafos. Todos os quatro usam um grafo hierárquico para encontrar vetores próximos, mas armazenam e comparam esses vetores de maneiras diferentes. Essas diferenças afetam o recall, o desempenho de consulta, o uso de memória e o custo de construção do índice.</p>
<p>A escolha entre eles começa com o que sua etapa de recuperação precisa entregar. Um índice que retorna resultados diretamente a uma aplicação tem requisitos diferentes de um que gera um conjunto maior de candidatos para um reordenador (reranker) a jusante. Os limites de memória e a frequência com que você reconstrói o índice também influenciam a escolha. O refinamento opcional adiciona outra consideração: um índice comprimido pode usar uma representação de maior precisão para reordenar seus candidatos, melhorando o recall a um custo adicional.</p>
<p>Para comparar essas opções, avaliamos todos os quatro tipos de índice no <strong>Milvus 2.6.17</strong> com o dataset <strong>VectorDBBench Cohere 1M</strong>. Medimos recall, throughput, latência, memória e custo de construção e, em seguida, variamos a precisão da quantização, a amplitude de busca e o refinamento. Os resultados mostram onde cada configuração testada funcionou bem e quais ajustes valeram a pena quando o recall ficou abaixo do esperado.</p>
<h2 id="How-the-four-HNSW-index-types-differ" class="common-anchor-header">Como os quatro tipos de índice HNSW diferem<button data-href="#How-the-four-HNSW-index-types-differ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>O HNSW organiza vetores em um grafo hierárquico de proximidade. A busca começa nas camadas superiores esparsas, move-se em direção a uma região promissora e expande os candidatos na camada inferior. As variantes do HNSW no Milvus compartilham essa estrutura de busca; a principal diferença é a representação vetorial usada para a construção do grafo e o cálculo de distâncias.</p>
<table>
<thead>
<tr><th><strong>Índice</strong></th><th><strong>Representação vetorial</strong></th><th><strong>Quando avaliar</strong></th></tr>
</thead>
<tbody>
<tr><td>HNSW</td><td>Vetores FP32 de precisão total</td><td>Estabelecer uma referência sem quantização vetorial.</td></tr>
<tr><td>HNSW_SQ</td><td>Menos bits por dimensão</td><td>Reduzir a memória dos vetores e comparar a perda de recall em diferentes larguras de bits.</td></tr>
<tr><td>HNSW_PQ</td><td>Índices de codebook para grupos de dimensões</td><td>Avaliar compressão mais forte com um comprimento de código configurável.</td></tr>
<tr><td>HNSW_PRQ</td><td>Aproximação PQ mais códigos residuais</td><td>Avaliar estágios adicionais de codificação quando uma aproximação PQ perde informação demais.</td></tr>
</tbody>
</table>
<p>Esses são pontos de partida para a avaliação. Dentro de cada tipo de índice quantizado, os parâmetros de codificação e as configurações opcionais de refinamento podem alterar substancialmente o resultado.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/HNSW_index_variants_in_Milvus_d2a7ab87a8.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Figura 1. As variantes de índice HNSW do Milvus compartilham a mesma estrutura de busca em grafo enquanto usam diferentes representações vetoriais. O refinamento opcional se aplica às variantes quantizadas; suas conexões de grafo não precisam corresponder ao HNSW FP32.</p>
<h3 id="HNSW-keeps-the-full-vector-representation" class="common-anchor-header">O HNSW mantém a representação vetorial completa</h3><p>Nossa configuração padrão de HNSW usa vetores FP32, sem quantização vetorial. Ela fornece uma referência para medir o que a compressão altera: a diferença de recall, o desempenho de consulta, o uso de memória e o tempo de construção.</p>
<p>Vetores de precisão total não tornam a busca HNSW exata. A travessia do grafo ainda determina quais candidatos são encontrados. Portanto, estabelecer uma referência FP32 inclui ajustar a busca no grafo, em vez de assumir que um índice não quantizado retornará todos os verdadeiros vizinhos mais próximos.</p>
<h3 id="HNSWSQ-reduces-precision-dimension-by-dimension" class="common-anchor-header">O HNSW_SQ reduz a precisão dimensão por dimensão</h3><p><strong>A quantização escalar (SQ)</strong> representa cada dimensão com menos bits. SQ8 e SQ6 usam 8 e 6 bits por dimensão, respectivamente, com intervalos estimados separadamente para cada dimensão. Elas mantêm a estrutura dimensional do vetor enquanto reduzem a precisão dos valores individuais.</p>
<p>O SQ4U, disponível no Milvus 2.6.8 e versões posteriores, usa valores inteiros sem sinal de 4 bits com um intervalo global compartilhado. Esse intervalo compartilhado o torna mais adequado para vetores normalizados ou datasets com distribuições de valores semelhantes entre as dimensões. Uma representação menor pode economizar mais espaço, mas seu efeito no recall e no throughput precisa ser medido; reduzir a largura de bits não garante uma melhoria útil de desempenho.</p>
<h3 id="HNSWPQ-compresses-groups-of-dimensions" class="common-anchor-header">O HNSW_PQ comprime grupos de dimensões</h3><p><strong>A quantização de produto (PQ)</strong> divide um vetor em m subvetores e representa cada um com um índice em um codebook aprendido. O parâmetro nbits determina o número de bits usados para cada índice do codebook. Juntos, m e nbits controlam o comprimento do código e o orçamento de aproximação.</p>
<p>Para nossos vetores de 768 dimensões, m=96 resulta em oito dimensões por subvetor. Com nbits=8, cada índice do codebook ocupa um byte, produzindo um código de 96 bytes por vetor. Isso é muito menor que a representação SQ8 de 768 bytes no mesmo teste, mas também é um orçamento de compressão diferente. A comparação entre os dois exige considerar o recall resultante, e não apenas o tamanho do índice.</p>
<h3 id="HNSWPRQ-also-encodes-the-remaining-approximation-error" class="common-anchor-header">O HNSW_PRQ também codifica o erro de aproximação restante</h3><p><strong>A quantização residual de produto (PRQ)</strong> usa estágios adicionais para codificar o erro deixado pelas aproximações anteriores. Após uma primeira aproximação PQ, outro estágio codifica seu residual. Mais estágios retêm informações adicionais e adicionam trabalho de codificação, treinamento e busca.</p>
<p>Nossa configuração PRQ usou m=96, nbits=8 e nrq=2, resultando em dois estágios de quantização e um código de 192 bytes por vetor. Sua comparação com a configuração PQ de 96 bytes mede, portanto, o efeito tanto da codificação residual quanto de um orçamento de código maior. Não é uma comparação na mesma taxa de compressão.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/Compression_Granularity_sq_vs_pq_vs_prq_e8c93fc8f7.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Figura 2. O SQ quantiza dimensões individuais, o PQ codifica grupos de dimensões e o PRQ adiciona estágios para codificar o erro residual. Os comprimentos teóricos de código excluem grafo, codebook, metadados e sobrecarga de refinamento.</p>
<p>As representações usadas neste benchmark tinham os seguintes tamanhos teóricos de payload:</p>
<table>
<thead>
<tr><th><strong>Índice</strong></th><th><strong>Representação testada</strong></th><th><strong>Bytes por vetor</strong></th></tr>
</thead>
<tbody>
<tr><td>HNSW</td><td>FP32</td><td>3.072</td></tr>
<tr><td>HNSW_SQ</td><td>SQ8 / SQ6 / SQ4U</td><td>768 / 576 / 384</td></tr>
<tr><td>HNSW_PQ</td><td>m=96, nbits=8</td><td>96</td></tr>
<tr><td>HNSW_PRQ</td><td>m=96, nbits=8, nrq=2</td><td>192</td></tr>
</tbody>
</table>
<p>Para PQ, o comprimento do código é m × nbits / 8 bytes; o PRQ multiplica esse orçamento por nrq. Esses tamanhos de payload excluem o grafo HNSW, os codebooks, os metadados e os dados opcionais de refinamento. Os arquivos de índice reais e a memória em tempo de execução são maiores.</p>
<p>A representação vetorial também pode afetar o próprio grafo. O erro de quantização pode alterar a seleção de vizinhos durante a construção e a ordenação de candidatos durante a busca; portanto, usar os mesmos parâmetros de grafo não garante conexões idênticas entre os tipos de índice.</p>
<h2 id="Where-refinement-fits-into-the-choice" class="common-anchor-header">Onde o refinamento se encaixa na escolha<button data-href="#Where-refinement-fits-into-the-choice" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>A quantização afeta as distâncias usadas para encontrar e classificar candidatos. O <strong>refinamento</strong> dá a um índice quantizado outra representação para a etapa final de classificação: o índice base recupera os candidatos, o Milvus recalcula suas distâncias usando refine_type, e a busca retorna os melhores resultados TopK após o reordenamento.</p>
<p>Essa distinção é importante ao selecionar um índice. Uma codificação base pode ser pequena o suficiente para seu orçamento de memória, mas a representação retida para o refinamento pode tornar a configuração completa muito maior.</p>
<table>
<thead>
<tr><th><strong>Parâmetro</strong></th><th><strong>Definido durante</strong></th><th><strong>Finalidade</strong></th></tr>
</thead>
<tbody>
<tr><td>refine</td><td>Construção do índice</td><td>Habilitar o refinamento e reter os dados de refinamento.</td></tr>
<tr><td>refine_type</td><td>Construção do índice</td><td>Escolher a representação usada para o reordenamento.</td></tr>
<tr><td>ef</td><td>Busca</td><td>Controlar a amplitude da busca no grafo.</td></tr>
<tr><td>refine_k</td><td>Busca</td><td>Solicitar uma contagem de candidatos de TopK multiplicado por refine_k para o refinamento.</td></tr>
</tbody>
</table>
<p>Para HNSW_SQ, a representação de refinamento deve ser mais precisa que o sq_type base. Por exemplo, SQ6 pode usar refinamento SQ8 ou FP32; SQ8 pode usar BF16, FP16 ou FP32. O FP32 fornece reordenamento de precisão total, enquanto o refinamento SQ8 ainda introduz erro de representação.</p>
<p>refine_k define a contagem de candidatos em relação ao TopK. Com TopK=100 e refine_k=4, a busca base recebe uma solicitação de até 400 candidatos, que são reordenados para retornar 100 resultados. Um conjunto maior de candidatos dá ao refinamento mais oportunidades de recuperar verdadeiros vizinhos classificados abaixo dos 100 principais iniciais. Isso também adiciona custos de recuperação, cálculo de distância e acesso à memória. Um vizinho ausente do conjunto de candidatos permanece indisponível para o reordenador.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/quantized_hnsw_search_with_refinement_4818df763b.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Figura 3. Fluxo de trabalho conceitual para recuperação HNSW quantizada e refinamento de maior precisão. A busca base solicita TopK multiplicado por refine_k candidatos, reordena-os usando refine_type e retorna os resultados TopK.</p>
<p>ef e refine_k atuam em partes diferentes desse processo. Aumentar ef amplia a busca no grafo; aumentar refine_k pede ao índice base mais candidatos para reordenar. Seus efeitos devem ser medidos em conjunto, incluindo o custo de encontrar o conjunto expandido de candidatos.</p>
<p>A representação de refinamento retida adiciona custos de armazenamento de índice e memória em tempo de execução. O refinamento FP32 exige acesso a vetores de precisão total, embora a residência física na memória dependa do mapeamento de memória, do cache de páginas, do comportamento de carregamento e dos padrões de acesso.</p>
<h2 id="What-we-benchmarked" class="common-anchor-header">O que avaliamos<button data-href="#What-we-benchmarked" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Usamos o mesmo dataset e os mesmos parâmetros de construção de grafo para comparar configurações selecionadas em todos os quatro tipos de índice. Os testes examinaram tanto os índices base quanto o custo de recuperar recall por meio do refinamento.</p>
<table>
<thead>
<tr><th><strong>Item</strong></th><th><strong>Configuração</strong></th></tr>
</thead>
<tbody>
<tr><td>Servidor e cliente</td><td>Milvus milvusdb/milvus:v2.6.17, Docker Standalone; PyMilvus 2.6.15; cliente e servidor na mesma máquina</td></tr>
<tr><td>Hardware</td><td>Máquina virtual KVM; Intel Xeon Gold 6226R @ 2,90 GHz; 16 vCPUs; 64 GB de RAM; um nó NUMA; suporte a AVX2 e AVX-512</td></tr>
<tr><td>Sistema e armazenamento</td><td>Ubuntu 20.04.6 LTS; Linux 5.15.0-139-generic; dispositivo de bloco virtual QEMU; ext4; Docker 26.1.3; sem limites adicionais de CPU, memória ou cpuset</td></tr>
<tr><td>Dataset</td><td>VectorDBBench Cohere 1M; 1 milhão de vetores armazenados; 1.000 vetores de consulta; 768 dimensões</td></tr>
<tr><td>Recuperação</td><td>COSINE; TopK=100; ef=128/256/512; refine_k=1/2/4/8 quando o refinamento foi habilitado</td></tr>
<tr><td>Configurações de índice</td><td>M=16, efConstruction=200; SQ8, SQ6 e SQ4U; PQ: m=96, nbits=8; PRQ: os mesmos parâmetros mais nrq=2</td></tr>
</tbody>
</table>
<p>M controla a conectividade do grafo, e efConstruction controla a amplitude de candidatos durante a construção. Nós os fixamos em 16 e 200 em vez de otimizar o grafo de forma independente para cada representação.</p>
<p>Calculamos o <strong>Recall@100</strong> para cada consulta como a fração de IDs de vetores retornados também presentes no top 100 de referência (ground truth) COSINE e, em seguida, calculamos a média dos resultados nas 1.000 consultas. <strong>A latência serial</strong> vem da execução sequencial dessas consultas. <strong>O pico de QPS</strong> é o maior throughput observado no teste de carga concorrente; seu P95 correspondente vem desse mesmo teste concorrente, separadamente do P95 serial.</p>
<p>As configurações principais foram testadas em níveis de concorrência de 8, 16 e 32 e executadas três vezes, com a comparação principal geralmente reportando a mediana de QPS e latência. As varreduras de parâmetros usaram níveis de concorrência de 8 e 16 e foram séries de medição separadas. Portanto, os valores para a mesma configuração podem diferir entre a comparação principal e as varreduras.</p>
<p>As medições de recursos usam estas definições:</p>
<ul>
<li><p><strong>Memória</strong> é o aumento de memória do contêiner antes e depois do carregamento da coleção, medido com docker stats --no-stream. Inclui efeitos como comportamento de alocação, metadados de segmento, cache de páginas e mapeamento de memória; não é o RSS estrito do processo Milvus.</p></li>
<li><p><strong>Artefatos de índice</strong> estimam os arquivos de índice adicionais produzidos durante a construção, excluindo o restante do uso de disco da instância.</p></li>
<li><p><strong>Tempo de construção</strong> vai de create_index até a conclusão da construção, excluindo a ingestão de dados.</p></li>
</ul>
<p>O cliente e o Milvus compartilharam uma única VM e competiram por recursos de CPU. Os resultados excluem a latência de rede entre hosts. Essas medições comparam configurações dentro deste ambiente e não devem ser usadas diretamente para dimensionar outra implantação.</p><h2 id="What-the-index-comparison-shows" class="common-anchor-header">O que a comparação de índices mostra<button data-href="#What-the-index-comparison-shows" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>A comparação principal usou ef configurado em 256. As configurações refinadas usaram FP32 e refine_k=4. Igualar o ef configurado não torna o trabalho de consulta equivalente: o refinamento pede à busca base um conjunto de candidatos maior e depois recalcula as distâncias.</p>
<p>Nas tabelas, <strong>+ FP32</strong> ou <strong>+ SQ8</strong> identifica a precisão do refinamento. Um nome de índice quantizado sozinho significa que o refinamento está desabilitado.</p>
<table>
<thead>
<tr><th><strong>Configuração</strong></th><th><strong>Recall@100</strong></th><th><strong>QPS de pico</strong></th><th><strong>Concorrência</strong></th><th><strong>P95 serial</strong><br><strong>(ms)</strong></th><th><strong>P95 no pico</strong><br><strong>(ms)</strong></th></tr>
</thead>
<tbody>
<tr><td>FP32 HNSW</td><td>0,9807</td><td>614,8</td><td>32</td><td>8,3</td><td>96,7</td></tr>
<tr><td>SQ8</td><td>0,9761</td><td>793,1</td><td>16</td><td>7,4</td><td>76,8</td></tr>
<tr><td>SQ8 + FP32</td><td>0,9881</td><td>653,6</td><td>32</td><td>9,3</td><td>89,7</td></tr>
<tr><td>SQ4U</td><td>0,8861</td><td>1.042,9</td><td>16</td><td>4,9</td><td>26,1</td></tr>
<tr><td>PQ</td><td>0,6083</td><td>1.001,4</td><td>16</td><td>6,1</td><td>26,5</td></tr>
<tr><td>PQ + FP32</td><td>0,9667</td><td>748,2</td><td>32</td><td>8,4</td><td>80,5</td></tr>
<tr><td>PRQ</td><td>0,7869</td><td>570,4</td><td>16</td><td>11,7</td><td>39,7</td></tr>
<tr><td>PRQ + FP32</td><td>0,9869</td><td>420,4</td><td>32</td><td>16,2</td><td>109,5</td></tr>
</tbody>
</table>
<p>Tabela 1. Recall e desempenho de consultas com ef configurado em 256. Cada valor de pico de QPS tem sua própria concorrência e latência P95 correspondente.</p>
<table>
<thead>
<tr><th><strong>Configuração</strong></th><th><strong>Memória</strong><br><strong>(MB)</strong></th><th><strong>Artefatos do índice</strong><br><strong>(MB)</strong></th><th><strong>Tempo de construção</strong><br><strong>(s)</strong></th></tr>
</thead>
<tbody>
<tr><td>FP32 HNSW</td><td>3.217</td><td>3.071</td><td>284,7</td></tr>
<tr><td>SQ8</td><td>1.006</td><td>874</td><td>161,5</td></tr>
<tr><td>SQ8 + FP32</td><td>3.975</td><td>3.804</td><td>193,7</td></tr>
<tr><td>SQ4U</td><td>608</td><td>508</td><td>170,7</td></tr>
<tr><td>PQ</td><td>446</td><td>236</td><td>363,3</td></tr>
<tr><td>PQ + FP32</td><td>3.422</td><td>3.166</td><td>393,9</td></tr>
<tr><td>PRQ</td><td>516</td><td>337</td><td>5.378,4</td></tr>
<tr><td>PRQ + FP32</td><td>3.508</td><td>3.266</td><td>5.337,1</td></tr>
</tbody>
</table>
<p>Tabela 2. Medições de recursos para as mesmas configurações. Memória e artefatos de índice são aumentos medidos conforme definido acima.</p>
<h3 id="SQ8-was-a-strong-first-compression-option" class="common-anchor-header">SQ8 foi uma forte primeira opção de compressão</h3><p>O SQ8 sem refinamento manteve o recall próximo ao da referência FP32: 0,9761 contra 0,9807, uma diferença de <strong>0,46 ponto percentual</strong>. Sua vazão de pico foi de 793,1 QPS contra 614,8 QPS, cerca de 1,29 vezes maior, embora os picos tenham ocorrido em diferentes níveis de concorrência.</p>
<p>O aumento de memória após o carregamento caiu de 3.217 MB para 1.006 MB, <strong>31,3% da referência FP32</strong>, ou uma redução de cerca de 68,7%. Os artefatos de índice caíram de 3.071 MB para 874 MB, e o tempo de construção caiu de 284,7 segundos para 161,5 segundos. Para uma carga de trabalho que possa aceitar a diferença de recall, o SQ8 é uma primeira configuração útil para avaliar.</p>
<p>Larguras de bits SQ menores mudaram ainda mais o equilíbrio:</p>
<table>
<thead>
<tr><th><strong>Tipo de SQ</strong></th><th><strong>Recall@100</strong></th><th><strong>QPS de pico</strong></th><th><strong>P95 / P99</strong><br><strong>(ms)</strong></th><th><strong>Memória</strong><br><strong>(MB)</strong></th><th><strong>Artefatos</strong><br><strong>(MB)</strong></th><th><strong>Construção</strong><br><strong>(s)</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ8</td><td>0,9761</td><td>793,1</td><td>7,4 / 12,7</td><td>1.006</td><td>874</td><td>161,5</td></tr>
<tr><td>SQ6</td><td>0,9563</td><td>794,9</td><td>7,9 / 15,6</td><td>828</td><td>691</td><td>182,1</td></tr>
<tr><td>SQ4U</td><td>0,8861</td><td>1.042,9</td><td>4,9 / 6,1</td><td>608</td><td>508</td><td>170,7</td></tr>
</tbody>
</table>
<p>Tabela 3. Configurações SQ sem refinamento com ef=256. A latência é serial; os tamanhos de memória e artefatos estão em MB.</p>
<p>O SQ6 economizou mais 178 MB de memória em relação ao SQ8, enquanto o recall caiu cerca de 2,0 pontos percentuais e a vazão de pico permaneceu quase inalterada. O SQ4U entregou maior vazão e menor uso de memória, com recall de 0,8861. As configurações de bits mais baixos oferecem compressão adicional, mas precisam de um requisito de qualidade que justifique essa perda ou de uma forma de recuperá-la.</p>
<h3 id="PQ-and-PRQ-made-different-compromises-for-smaller-codes" class="common-anchor-header">PQ e PRQ fizeram diferentes concessões para códigos menores</h3><p>Sem refinamento, a configuração PQ testada teve o menor aumento de memória, 446 MB, com Recall@100 de 0,6083. O orçamento de código maior do PRQ melhorou o recall para 0,7869 e usou 516 MB. Ambos foram substancialmente menores que o SQ8 neste cenário, com recall muito menor no TopK testado.</p>
<p>O custo de construção os separou ainda mais. O PQ levou 363,3 segundos para construir; o PRQ levou 5.378,4 segundos, cerca de 89,6 minutos. Os estágios adicionais do PRQ recuperaram algumas informações, mas foram caros de construir neste teste. Esse custo importa quando um índice precisa de reconstrução frequente ou precisa caber em uma janela curta de implantação.</p>
<p>Os resultados descrevem esses orçamentos de código específicos. Eles não estabelecem um teto fixo de recall para PQ nem um tempo de construção inerente ao PRQ. Alterar m, nbits ou nrq pode mudar a comparação.</p>
<h3 id="FP32-refinement-changed-the-resource-comparison" class="common-anchor-header">O refinamento FP32 mudou a comparação de recursos</h3><p>Com refine_k=4, o SQ8 com refinamento FP32 alcançou 0,9881 de Recall@100, mas seu aumento de memória subiu para 3.975 MB, acima da referência de 3.217 MB do FP32 HNSW. O PQ alcançou 0,9667 com 3.422 MB, e o PRQ alcançou 0,9869 com 3.508 MB.</p>
<p>O PRQ também manteve seu longo tempo de construção e maior latência de consulta. Com refinamento, ele entregou 420,4 QPS de pico e P95 de 109,5 ms naquele ponto de operação. O refinamento tornou possível um recall maior, mas comparar apenas os códigos base subestimaria substancialmente o custo da configuração resultante.</p>
<h2 id="Which-adjustments-recovered-recall" class="common-anchor-header">Quais ajustes recuperaram o recall<button data-href="#Which-adjustments-recovered-recall" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>A comparação base identifica os tradeoffs em um conjunto de parâmetros de busca. As varreduras a seguir testam o que mudar quando uma configuração não atinge o recall necessário.</p>
<h3 id="Widening-graph-search-helped-SQ8-more-than-the-tested-PQ-encoding" class="common-anchor-header">Ampliar a busca no grafo ajudou o SQ8 mais do que a codificação PQ testada</h3><table>
<thead>
<tr><th><strong>Configuração</strong></th><th><strong>ef=128</strong></th><th><strong>ef=256</strong></th><th><strong>ef=512</strong></th></tr>
</thead>
<tbody>
<tr><td>FP32 HNSW</td><td>0,9599</td><td>0,9812</td><td>0,9903</td></tr>
<tr><td>SQ8</td><td>0,9567</td><td>0,9762</td><td>0,9844</td></tr>
<tr><td>SQ8 + FP32</td><td>0,9874</td><td>0,9874</td><td>0,9903</td></tr>
<tr><td>SQ4U</td><td>0,8755</td><td>0,8861</td><td>0,8911</td></tr>
<tr><td>PQ</td><td>0,6068</td><td>0,6083</td><td>0,6088</td></tr>
<tr><td>PQ + FP32</td><td>0,9668</td><td>0,9668</td><td>0,9697</td></tr>
<tr><td>PRQ</td><td>0,7816</td><td>0,7869</td><td>0,7896</td></tr>
<tr><td>PRQ + FP32</td><td>0,9873</td><td>0,9873</td><td>0,9899</td></tr>
</tbody>
</table>
<p>Tabela 4. Recall@100 à medida que o ef configurado aumenta. As configurações refinadas usam FP32 e refine_k=4.</p>
<p>As configurações refinadas solicitaram 400 candidatos para reordenação em todos os pontos desta varredura. O valor do ef configurado, por si só, não descreve o custo completo de recuperação e reordenação.</p>
<p>O FP32 HNSW e o SQ8 sem refinamento continuaram ganhando recall à medida que o ef aumentava. <strong>O SQ8 alcançou 0,9844 com ef=512 sem refinamento</strong>, tornando uma busca mais ampla uma opção para superar o recall de 0,98 nessa carga de trabalho.</p>
<p>A configuração PQ testada melhorou apenas de 0,6068 para 0,6088, enquanto o PRQ melhorou de 0,7816 para 0,7896. Para essas configurações não refinadas, uma busca mais ampla nesse intervalo produziu pouco recall adicional. Esse platô é um motivo para avaliar outro orçamento de codificação ou refinamento. Ele não isola uma única causa para toda a perda de recall.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/qps_vs_ef_55ebf7c35c.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Figura 4. QPS de pico versus ef configurado na varredura de parâmetros separada. As configurações refinadas usam FP32 e refine_k=4.</p>
<p>Uma busca mais ampla geralmente reduziu a vazão. Um aumento no ef é útil quando o ganho de recall resultante vale o custo de latência e vazão.</p>
<h3 id="More-refinement-candidates-improved-recall-and-reduced-throughput" class="common-anchor-header">Mais candidatos de refinamento melhoraram o recall e reduziram a vazão</h3><p>Com o refinamento FP32 habilitado e ef configurado em 256, aumentar o refine_k produziu estes resultados de recall:</p>
<table>
<thead>
<tr><th><strong>Configuração</strong></th><th><strong>refine_k=1</strong></th><th><strong>refine_k=2</strong></th><th><strong>refine_k=4</strong></th><th><strong>refine_k=8</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ8 + FP32</td><td>0,9807</td><td>0,9807</td><td>0,9881</td><td>0,9940</td></tr>
<tr><td>PQ + FP32</td><td>0,8629</td><td>0,9322</td><td>0,9667</td><td>0,9848</td></tr>
<tr><td>PRQ + FP32</td><td>0,9704</td><td>0,9779</td><td>0,9869</td><td>0,9931</td></tr>
</tbody>
</table>
<p>Tabela 5. Recall@100 em diferentes valores de refine_k com refinamento FP32.</p>
<p>O PQ mostrou o maior ganho, subindo de 0,8629 com refine_k=1 para 0,9848 com 8. Passar mais candidatos para o refinamento FP32 melhorou substancialmente o resultado final para essa codificação.</p>
<p>O PRQ melhorou de 0,9704 para 0,9931, enquanto o QPS de pico caiu de 560,1 para 270,9 e o P95 serial subiu de 12,3 ms para 24,5 ms. O SQ8 registrou 0,9807 tanto com refine_k=1 quanto com 2 e depois alcançou 0,9940 com 8; o QPS de pico caiu de 768,6 para 443,0 ao longo da varredura.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/qps_vs_refine_k_43455a2244.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p>Figura 5. QPS de pico versus refine_k com ef configurado em 256 na varredura de parâmetros separada. Todas as três configurações usam refinamento FP32.</p>
<p>O refinamento FP32 também reduziu a lacuna de recall entre as larguras de bits SQ. Com refine_k=4 e 8, respectivamente, o Recall@100 foi:</p>
<ul>
<li><p><strong>SQ4U:</strong> 0,9830 e 0,9899.</p></li>
<li><p><strong>SQ6:</strong> 0,9875 e 0,9936.</p></li>
<li><p><strong>SQ8:</strong> 0,9881 e 0,9940.</p></li>
</ul>
<p>Essas configurações chegaram a um recall semelhante, mas manter os dados FP32 continuou caro. O aumento de memória do SQ4U subiu de 608 MB sem refinamento para 3.564 MB com refinamento FP32. A precisão mais baixa no índice base não preservou a mesma vantagem de memória quando os dados de refinamento em precisão total foram incluídos.</p>
<p>A varredura de parâmetros SQ também mostrou que codificações base de bits mais baixos podiam manter uma vantagem de vazão com refinamento FP32. Com ef configurado em 256 e refine_k=8, as configurações medidas foram:</p>
<table>
<thead>
<tr><th><strong>Configuração</strong></th><th><strong>Recall@100</strong></th><th><strong>QPS de pico</strong></th><th><strong>Memória (MB)</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ8 + FP32</td><td>0,9940</td><td>443,0</td><td>3.975</td></tr>
<tr><td>SQ6 + FP32</td><td>0,9936</td><td>460,9</td><td>3.764</td></tr>
<tr><td>SQ4U + FP32</td><td>0,9899</td><td>613,5</td><td>3.564</td></tr>
</tbody>
</table>
<p>Tabela 6. Configurações SQ com refinamento FP32 com ef configurado em 256 e refine_k=8. Os valores de QPS são da varredura de parâmetros SQ; a memória é o aumento do contêiner após o carregamento.</p>
<p>O SQ4U manteve uma vantagem de vazão, mas seu recall de 0,9899 não atingiu um mínimo estrito de 0,99. Esses são pontos de recall próximos, não uma comparação de recall igual. O SQ de bits mais baixos ainda vale a pena ser avaliado quando a vazão importa, mesmo que o refinamento FP32 absorva grande parte da economia de memória.</p>
<h3 id="Refinement-precision-offered-another-way-to-control-cost" class="common-anchor-header">A precisão do refinamento ofereceu outra forma de controlar o custo</h3><p>O FP32 é uma opção de representação de refinamento. Com ef=256 e refine_k=4, também testamos o refinamento SQ8 para SQ6 e SQ4U:</p>
<table>
<thead>
<tr><th><strong>Base + refinamento</strong></th><th><strong>Recall@100</strong></th><th><strong>QPS de pico</strong></th><th><strong>P95</strong><br><strong>(ms)</strong></th><th><strong>Memória</strong><br><strong>(MB)</strong></th><th><strong>Artefatos</strong><br><strong>(MB)</strong></th><th><strong>Construção</strong><br><strong>(s)</strong></th></tr>
</thead>
<tbody>
<tr><td>SQ6 + FP32</td><td>0,9875</td><td>656,2</td><td>9,1</td><td>3.764</td><td>3.621</td><td>216,2</td></tr>
<tr><td>SQ6 + SQ8</td><td>0,9818</td><td>661,9</td><td>9,6</td><td>1.555</td><td>1.423</td><td>192,5</td></tr>
<tr><td>SQ4U + FP32</td><td>0,9830</td><td>810,3</td><td>7,5</td><td>3.564</td><td>3.438</td><td>204,3</td></tr>
<tr><td>SQ4U + SQ8</td><td>0,9779</td><td>839,2</td><td>7,3</td><td>1.381</td><td>1.240</td><td>176,3</td></tr>
</tbody>
</table>
<p>Tabela 7. Comparação de precisão do refinamento. O P95 é a latência serial; os tamanhos de memória e artefatos estão em MB.</p>
<p>Para o SQ6, trocar o refinamento de FP32 para SQ8 reduziu o aumento de memória de 3.764 MB para <strong>1.555 MB</strong>, enquanto o recall caiu de 0,9875 para <strong>0,9818</strong>, uma diferença de 0,57 ponto percentual. O QPS de pico foi semelhante nessas medições. Essa configuração atingiu o limite de recall de 0,98 e preservou substancialmente mais da economia de memória.</p>
<p>O SQ4U com refinamento SQ8 usou 1.381 MB e alcançou recall de 0,9779. Ele pode ser útil quando esse recall for suficiente, mas não atingiu um limite estrito de 0,98 nessas configurações. Selecione a precisão do refinamento e a quantidade de candidatos juntos; a representação de maior precisão pode exceder o que a aplicação precisa e pode arcar.</p>
<h3 id="What-these-experiments-do-not-establish" class="common-anchor-header">O que estes experimentos não estabelecem</h3><p>O benchmark cobre os vetores de 768 dimensões do Cohere 1M, COSINE e TopK=100. Não varremos M, efConstruction, m, nbits ou nrq, nem testamos codificações BF16 e FP16. A VM expôs um dispositivo de bloco virtual QEMU, portanto o tipo de armazenamento físico e a contenção de E/S no nível do host não eram observáveis.</p><p>Os experimentos também excluíram filtros escalares, recuperação híbrida, inserções e exclusões contínuas, compactação, implantações em cluster e contenção multilocatária. Diferentes distribuições de vetores, dimensões, métricas, valores de TopK e hardware podem alterar os resultados. As medições restringem as configurações que valem a pena testar; elas não determinam um índice universalmente melhor.</p>
<h2 id="Matching-an-index-to-your-workload" class="common-anchor-header">Como associar um índice à sua carga de trabalho<button data-href="#Matching-an-index-to-your-workload" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>A primeira decisão é a qualidade mínima aceitável de resultados no TopK que sua aplicação realmente utiliza. Depois disso, compare as configurações completas em relação à taxa de transferência, latência sob concorrência, memória, armazenamento do índice e requisitos de janela de construção.</p>
<h3 id="For-a-full-precision-reference-start-with-HNSW" class="common-anchor-header">Para uma referência de precisão total, comece com HNSW</h3><p>Use HNSW FP32 para estabelecer recall e latência antes da quantização, varrendo o ef com M e efConstruction fixos. Isso fornece uma referência para decidir se uma configuração quantizada economiza recursos suficientes para justificar a perda de recall ou o trabalho adicional de refinamento.</p>
<p>Se a memória permitir e o requisito de recall for exigente, mantenha essa referência na comparação final. Uma configuração quantizada refinada que supera um ponto de recall FP32 pode estar realizando mais trabalho de recuperação de candidatos e reordenação; compare também o desempenho de serviço resultante.</p>
<h3 id="For-balanced-recall-and-resource-usage-evaluate-SQ8-first" class="common-anchor-header">Para um equilíbrio entre recall e uso de recursos, avalie SQ8 primeiro</h3><p>SQ8 sem refinamento é um primeiro candidato útil de compressão com base neste benchmark. Se atingir o recall exigido, sua economia de memória e tempo de construção pode tornar a configuração simples de adotar. Se o recall ficar abaixo do necessário, compare uma busca mais ampla com refinamento antes de escolher uma codificação mais complexa.</p>
<p>As seguintes configurações medidas situam-se próximas de 0,98 Recall@100 com ef=256. Elas abrangem diferentes níveis de recall e séries de medição, portanto esta é uma comparação em torno de um alvo, não um benchmark de recall igualado.</p>
<table>
<thead>
<tr><th><strong>Configuração</strong></th><th><strong>refine_k</strong></th><th><strong>Recall@100</strong></th><th><strong>Pico de QPS</strong></th><th><strong>Memória</strong><br><strong>(MB)</strong></th><th><strong>Artefatos</strong><br><strong>(MB)</strong></th></tr>
</thead>
<tbody>
<tr><td>HNSW FP32</td><td>—</td><td>0,9807</td><td>614,8</td><td>3.217</td><td>3.071</td></tr>
<tr><td>SQ8</td><td>—</td><td>0,9761</td><td>793,1</td><td>1.006</td><td>874</td></tr>
<tr><td>SQ8 + FP32</td><td>1</td><td>0,9807</td><td>768,6</td><td>3.975</td><td>3.804</td></tr>
<tr><td>SQ6 + SQ8</td><td>4</td><td>0,9818</td><td>661,9</td><td>1.555</td><td>1.423</td></tr>
<tr><td>PQ + FP32</td><td>8</td><td>0,9848</td><td>553,3</td><td>3.422</td><td>3.166</td></tr>
<tr><td>PRQ + FP32</td><td>2</td><td>0,9779</td><td>533,1</td><td>3.508</td><td>3.266</td></tr>
</tbody>
</table>
<p>Tabela 8. Configurações medidas em torno de 0,98 Recall@100 com ef=256. Os tamanhos de memória e artefatos estão em MB; os valores de QPS vêm das respectivas séries de medição.</p>
<p>Se <strong>0,9761 for suficiente</strong>, o SQ8 sem refinamento ofereceu economias substanciais e maior pico de taxa de transferência do que a referência FP32. Para um <strong>mínimo estrito de 0,98</strong>, essa linha e o PRQ com refine_k=2 não se qualificam. O SQ6 com refinamento SQ8 é outro candidato: atingiu 0,9818 usando substancialmente menos memória do que as configurações que mantêm dados de refinamento FP32.</p>
<p>Inclua também <strong>SQ8 sem refinamento com ef=512</strong>, que atingiu 0,9844 na varredura anterior. O ef=256 fixo na tabela não implica que o refinamento seja necessário para ultrapassar 0,98. Compare busca mais ampla e refinamento no recall exigido e na latência sob concorrência.</p>
<h3 id="For-tighter-memory-limits-test-the-cost-of-more-compression" class="common-anchor-header">Para limites de memória mais rígidos, teste o custo de mais compressão</h3><p>SQ6, SQ4U, PQ e PRQ oferecem opções adicionais para reduzir a representação base. Escolha os candidatos de acordo com o recall que você pode aceitar e meça se busca mais ampla ou refinamento são necessários. Inclua os dados de refinamento retidos no orçamento de memória e armazenamento.</p>
<p>Para um estágio de recuperação que alimenta um reordenador a jusante, teste a cobertura de candidatos no tamanho da lista curta realmente passada a esse modelo e avalie o pipeline completo. Esses resultados de Recall@100 não estabelecem o quão bem uma lista curta muito maior funcionará. Um modelo a jusante pode reordenar os candidatos recuperados, mas não pode recuperar um item relevante omitido pela recuperação.</p>
<h3 id="For-frequent-rebuilds-include-construction-cost-in-the-decision" class="common-anchor-header">Para reconstruções frequentes, inclua o custo de construção na decisão</h3><p>Se as reconstruções de índice forem frequentes, o custo offline de uma configuração pode descartá-la mesmo quando o desempenho em consultas for aceitável. A construção testada do PRQ levou cerca de 89,6 minutos sem refinamento, em comparação com segundos a alguns minutos para as configurações SQ e PQ neste ambiente. Inclua os orçamentos de SQ e PQ alternativos na comparação e verifique se qualquer configuração PRQ se ajusta à janela de construção real.</p>
<p>Depois de ter uma lista curta de candidatos, ajuste ef, refine_type e refine_k em relação ao recall exigido. Para PQ e PRQ, teste também os parâmetros de codificação, em vez de tratar os valores deste benchmark como padrões. Registre o QPS com sua concorrência e os P95/P99 correspondentes e, em seguida, verifique memória, artefatos de índice e tempo de construção no ambiente de destino.</p>
<p>As variantes HNSW oferecem diferentes maneiras de equilibrar precisão vetorial e custo de busca. Selecione a configuração cujo caminho completo de recuperação atenda aos requisitos de qualidade e recursos da carga de trabalho, usando estes resultados para escolher os experimentos que valem a pena executar primeiro.</p>
<h3 id="Experiment-code-and-reference-documentation" class="common-anchor-header">Código do experimento e documentação de referência</h3><ul>
<li><p>Scripts e resultados do experimento: <a href="https://github.com/JackLCL/milvus-hnsw-quantization-cohere-1m-experiments">milvus-hnsw-quantization-cohere-1m-experiments</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw.md">HNSW</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw-sq.md">HNSW_SQ</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw-pq.md">HNSW_PQ</a></p></li>
<li><p><a href="https://milvus.io/docs/v2.6.x/hnsw-prq.md">HNSW_PRQ</a></p></li>
</ul>
