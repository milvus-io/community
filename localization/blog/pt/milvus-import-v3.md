---
id: milvus-import-v3.md
title: 'Milvus Import V3: Importações em Massa Mais Rápidas, Menos Solicitações de I/O'
author: Zheng Guan
date: 2026-12-30T00:00:00.000Z
cover: assets.zilliz.com/milvus_import_v3_cover_3a04c6970e.jpg
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, bulk import, vector database'
meta_keywords: >-
  Milvus Import V3, Milvus bulk import, partition key, Parquet import,
  multi-tenancy
meta_title: |
  Milvus Import V3: Faster Bulk Imports Across Many Partitions
desc: >-
  Milvus Import V3 reduziu o tempo de importação em 79% em nosso teste com 64
  partições. Veja como funciona e como atualizar.
origin: 'https://milvus.io/blog/milvus-import-v3.md'
---
<p>Por que o Milvus demora mais para importar os mesmos arquivos Parquet quando você adiciona partições?</p>
<p>Se você usa <code translate="no">tenant_id</code> como <a href="https://milvus.io/docs/use-partition-key.md">chave de partição</a>, pode ter visto isso acontecer. Você verifica o job, e a contagem de linhas importadas corresponde ao total. Minutos depois, o status ainda diz <code translate="no">Importing</code>. Com arquivos e partições suficientes, o job pode até falhar.</p>
<p>Começamos a ver esses problemas à medida que as importações cresciam de alguns gigabytes para centenas de gigabytes. Nessa altura, muitas equipes já usavam dezenas ou até centenas de partições em uma única <a href="https://milvus.io/docs/multi_tenancy.md">coleção multi-tenant</a>. No Import V3, redesenhamos o pipeline de importação em massa para resolver esses problemas. A partir do Milvus 3.0.7, o Import V3 é ativado por padrão assim que seu cluster atende aos requisitos de versão. Veja o que há de novo:</p>
<ul>
<li><p><strong>Importações em massa mais rápidas.</strong> O Import V3 gasta menos tempo lendo os arquivos de origem e reduz a espera após a última linha ser gravada. Em nosso teste com dois shards e 64 partições, ele reduziu o tempo de importação em 79%, de cerca de 84 minutos para 18 minutos. Mesmo com uma única partição, a mesma importação levou 23% menos tempo.</p></li>
<li><p><strong>Menos segmentos pequenos e menos solicitações de armazenamento.</strong> Escrevemos dados em lotes maiores, produzindo menos segmentos pequenos e enviando menos solicitações ao object storage. Se seu provedor de armazenamento cobra por solicitação, isso também pode reduzir sua fatura.</p></li>
<li><p><strong>Melhor suporte para importações grandes e com múltiplas partições.</strong> Em nossos testes, o Import V3 concluiu jobs que antes falhavam em contagens mais altas de partições, usando os mesmos arquivos de entrada e recursos de cluster.</p></li>
</ul>
<p>Você pode continuar usando os mesmos arquivos e chamadas de API. O Import V3 faz parte do Milvus de código aberto, e seu <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/docs/design-docs/design_docs/20260921-import-v3-reshard-design.md">documento de design</a> no GitHub cobre todas as etapas em detalhes.</p>
<h2 id="What-Changed-from-Import-V2-to-Import-V3" class="common-anchor-header">O que mudou do Import V2 para o Import V3<button data-href="#What-Changed-from-Import-V2-to-Import-V3" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Chamamos o pipeline de importação em massa no Milvus 2.x de <em>Import V2</em>. Ele funcionava bem quando as importações eram pequenas e as coleções tinham poucas partições. À medida que ambos cresceram, tivemos que repensar como organizávamos e gravávamos os dados.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Área</th><th>Import V2</th><th>Import V3</th><th>O que isso significa para você</th></tr>
</thead>
<tbody>
<tr><td>Planejamento de segmentos</td><td>Cada tarefa grava seus próprios segmentos</td><td>Os segmentos são planejados entre tarefas</td><td>Menos segmentos pequenos</td></tr>
<tr><td>Armazenamento de objetos</td><td>Gravações pequenas e frequentes</td><td>Gravações maiores e em lote</td><td>Menos solicitações de armazenamento</td></tr>
<tr><td>Classificação</td><td>Classificar e reescrever segmentos após a importação</td><td>Mesclar fragmentos pré-classificados</td><td>Menos espera após a última linha ser gravada</td></tr>
<tr><td>Leituras de arquivos Parquet</td><td>Duas leituras completas</td><td>Uma verificação de rodapé e uma leitura completa</td><td>Uma passagem a menos pelos dados de origem</td></tr>
<tr><td>Metadados</td><td>Estatísticas para cada arquivo e bucket</td><td>Contagens de linhas por arquivo, intervalos de IDs e atribuições de fragmentos</td><td>Importações grandes evitam um limite de tamanho de metadados</td></tr>
<tr><td>Recursos do DataNode</td><td>Menor uso de memória</td><td>Maior uso de memória e arquivos temporários em disco</td><td>Reserve memória extra e espaço em disco local</td></tr>
</tbody>
</table>
</div>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig1_import_v2_vs_v3_pipeline_eca17babe3.jpg" alt="Import V2 reads each Parquet file twice and rewrites every segment. Import V3 reads each file once, groups and sorts rows during Reshard, and merges the sorted fragments into segments" class="doc-image" id="import-v2-reads-each-parquet-file-twice-and-rewrites-every-segment.-import-v3-reads-each-file-once,-groups-and-sorts-rows-during-reshard,-and-merges-the-sorted-fragments-into-segments">
    <span>O Import V2 lê cada arquivo Parquet duas vezes e reescreve cada segmento. O Import V3 lê cada arquivo uma vez, agrupa e classifica as linhas durante o Reshard e mescla os fragmentos classificados em segmentos</span>
  </span>
</p>
<h3 id="Multiple-Tasks-Can-Now-Contribute-to-One-Segment" class="common-anchor-header">Várias Tarefas Agora Podem Contribuir para um Único Segmento</h3><p>No V3, separamos o trabalho de ler os arquivos de origem da decisão de quais linhas vão para cada segmento. Isso torna o tempo de importação menos sensível ao número de partições.</p>
<p><strong>Então, por que demorava mais para importar os mesmos arquivos em uma coleção com mais partições no V2?</strong> No V2, o DataCoord agrupava os arquivos de origem por tamanho e atribuía cada grupo a uma tarefa de importação separada. Cada tarefa lia seus arquivos e gravava seus próprios segmentos.</p>
<p>A parte complicada é que um segmento só pode conter linhas pertencentes ao mesmo shard e à mesma partição. Chamamos essa combinação de <em>bucket</em>. Linhas do mesmo bucket podem estar espalhadas por centenas de arquivos de origem.</p>
<p>Digamos que três tarefas de importação tenham dados para os mesmos quatro buckets. Mesmo que um segmento por bucket fosse suficiente, o V2 grava pelo menos 12 segmentos.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig2_v2_three_tasks_twelve_segments_a37ca90b4b.png" alt="Cada uma das três tarefas escreve um segmento separado para cada um dos quatro buckets" class="doc-image" id="three-tasks-each-write-a-separate-segment-for-each-of-four-buckets">
    <span>Cada uma das três tarefas escreve um segmento separado para cada um dos quatro buckets</span>
  </span>
</p>
<p>Com mais partições, cada tarefa tem mais buckets para os quais escrever. Seu buffer de escrita é dividido entre esses buckets, deixando menos espaço para cada um. Como resultado, a tarefa descarrega lotes menores com mais frequência. A mesma quantidade de dados pode acabar em muito mais segmentos e exigir muito mais requisições de escrita.</p>
<p>Buffers maiores ou menos tarefas não resolveriam isso. O problema era o momento: o V2 atribuía linhas aos buckets apenas enquanto cada tarefa estava escrevendo, depois que os arquivos de origem já haviam sido divididos entre tarefas que nunca viam as linhas umas das outras.</p>
<p>No V3, as tarefas ainda leem seus arquivos em paralelo. Mas, em vez de escrever diretamente em segmentos, elas produzem arquivos intermediários chamados <em>fragmentos</em>.</p>
<p>Durante o <strong>Reshard</strong>, cada DataNode agrupa linhas por bucket enquanto lê os arquivos de origem. Quando o buffer de um bucket se enche, o DataNode ordena as linhas pela chave primária, codifica-as e envia o fragmento em segundo plano enquanto continua lendo.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig3_reshard_group_by_bucket_69d6ee38e0.gif" alt="Linhas de três arquivos são agrupadas por bucket e ordenadas pela chave primária" class="doc-image" id="rows-from-three-files-are-grouped-by-bucket-and-sorted-by-primary-key">
    <span>Linhas de três arquivos são agrupadas por bucket e ordenadas pela chave primária</span>
  </span>
</p>
<p>Se você já usou MapReduce, reconhecerá o shuffle e a ordenação aqui, com o bucket como chave de agrupamento.</p>
<p>Após o último upload, cada tarefa escreve um <em>manifesto</em> listando o bucket, a contagem de linhas e o tamanho de cada fragmento. Somente então o DataCoord marca a tarefa como concluída.</p>
<p>Durante o <strong>Planning</strong>, o DataCoord coleta os manifestos de todas as tarefas, agrupa os fragmentos por bucket e soma seus tamanhos para determinar os limites dos segmentos.</p>
<p>Por exemplo, <strong>oito fragmentos de 128 MB do mesmo bucket podem preencher um segmento de 1 GB</strong>, mesmo que três tarefas diferentes os tenham produzido.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig4_planning_fragments_into_segments_376c529f10.gif" alt="Três tarefas produzem 11 fragmentos para o bucket B. Oito vão para o primeiro segmento e três para o próximo" class="doc-image" id="three-tasks-produce-11-fragments-for-bucket-b.-eight-go-into-the-first-segment-and-three-into-the-next">
    <span>Três tarefas produzem 11 fragmentos para o bucket B. Oito vão para o primeiro segmento e três para o próximo</span>
  </span>
</p>
<p>O DataCoord atribui um ID exclusivo a cada segmento planejado. Ele nunca divide um fragmento nem o compartilha entre segmentos. Um fragmento maior que o alvo ganha seu próprio segmento.</p>
<p>Dessa forma, a quantidade de dados em cada bucket determina como dimensionamos os segmentos, independentemente de quantas tarefas leem os arquivos de origem.</p>
<h3 id="No-Separate-Sort-and-Rewrite" class="common-anchor-header">Sem Ordenação e Reescrita Separadas</h3><p>Esses fragmentos têm outra vantagem. Eles já estão ordenados pela chave primária, a ordem que o Milvus precisa para indexação e busca.</p>
<p>Isso nos traz de volta a outra pergunta do início. <strong>Por que um trabalho de importação ainda mostra <code translate="no">Importing</code> quando a contagem de linhas importadas corresponde ao total?</strong></p>
<p>No V2, escrevemos segmentos não ordenados. Depois que a última linha era escrita, ainda precisávamos ler cada segmento novamente, ordená-lo pela chave primária e escrevê-lo no armazenamento de objetos outra vez. Chamamos essa etapa de <em>SortCompaction</em>.</p>
<p>A ordenação em si levou apenas alguns segundos em nossos testes. A maior parte do tempo foi gasta em mover dados. E quanto mais segmentos pequenos produzíamos, mais vezes tínhamos que repetir esse processo.</p>
<p>No V3, cada tarefa de <strong>Import</strong> recebe uma lista de fragmentos ordenados e os mescla em um único segmento usando uma <em>mesclagem k-way</em>.</p>
<p>Comparamos a próxima linha em cada fragmento e escrevemos aquela com a menor chave primária. Isso nos permite produzir um segmento ordenado sem carregar o segmento inteiro na memória.</p>
<p>Por padrão, mesclamos até 128 fragmentos por vez. Para grupos maiores, mesclamos em etapas e mantemos os resultados intermediários no disco local. Lemos cada fragmento do armazenamento de objetos apenas uma vez e excluímos os arquivos temporários quando terminamos.</p>
<p>Também reutilizamos o gravador de segmentos padrão para atribuir carimbos de data/hora (timestamps), coletar estatísticas da chave primária, construir filtros Bloom, dividir valores <code translate="no">TEXT</code> grandes em objetos separados e registrar frequências de termos para BM25.</p>
<p><strong>A ordenação e reescrita separadas não existem mais.</strong> Um trabalho ainda pode mostrar <code translate="no">Importing</code> enquanto aguarda a conclusão da construção dos índices.</p>
<h3 id="One-Full-Read-per-Parquet-File" class="common-anchor-header">Uma Leitura Completa por Arquivo Parquet</h3><p>Planejar os segmentos após o Reshard também nos poupa trabalho no início de uma importação.</p>
<p>No V2, líamos cada arquivo de origem duas vezes. Na primeira passagem, contávamos as linhas e os bytes em cada bucket para que o DataCoord pudesse planejar os segmentos. Mantínhamos essas estatísticas, descartávamos as linhas e líamos o arquivo novamente durante a importação.</p>
<p>No V3, obtemos a distribuição real dos dados a partir dos manifestos de fragmentos. Tudo o que precisamos durante o <strong>PreImport</strong> é a contagem total de linhas de cada arquivo.</p>
<p>Para arquivos Parquet e NumPy, podemos obter isso a partir do rodapé e do cabeçalho do arquivo, respectivamente. Arquivos JSON e CSV ainda exigem uma varredura completa para contar as linhas.</p>
<p><strong>Por que ainda precisamos do PreImport, afinal?</strong></p><p>O Milvus atribui um ID interno a cada linha. Com o AutoID ativado, ele também gera a chave primária. Se uma tarefa falhar e outro DataNode tentar novamente, ambos precisam atribuir os mesmos IDs às mesmas linhas.</p>
<p>Saber a contagem de linhas nos permite reservar um intervalo fixo de IDs para cada arquivo antes de o Reshard começar. Registramos esses intervalos no log de write-ahead (WAL) e nos metadados do job, para que cada nova tentativa use os mesmos IDs.</p>
<h3 id="Fewer-Failures-for-Large-Imports" class="common-anchor-header">Menos Falhas para Importações Grandes</h3><p>Eliminar as estatísticas por bucket também resolveu outro problema que encontramos com importações grandes.</p>
<p>Na V2, o DataCoord armazenava essas estatísticas no etcd, o armazenamento de metadados do Milvus. O tamanho da tabela de estatísticas crescia com o número de arquivos de origem multiplicado pelo número de buckets. Em nosso teste com 128 partições, a tabela excedeu o limite de 2 MB para uma única solicitação ao etcd, e a importação falhou.</p>
<p>Isso significava que adicionar partições por si só podia fazer uma importação falhar, mesmo que o conjunto de dados permanecesse exatamente o mesmo.</p>
<p>A V3 elimina essa tabela. O DataCoord só precisa rastrear a contagem de linhas e o intervalo de IDs de cada arquivo, junto com o mapeamento entre segmentos e fragmentos. Isso remove uma causa de falha ao importar dados em centenas de partições.</p>
<p><strong>Mas o que acontece se um nó falhar durante uma mesclagem?</strong></p>
<p>Outro nó pode tentar a mesclagem novamente usando o mesmo plano de segmentos. O DataCoord ignora resultados atrasados de tentativas anteriores, evitando envios duplicados. Erros de entrada, como um arquivo que não corresponde ao schema da coleção, ainda fazem o job inteiro falhar. O Milvus não fará commit de uma importação parcial.</p>
<h3 id="A-Fixed-Buffer-Budget-as-Partition-Counts-Grow" class="common-anchor-header">Um Orçamento Fixo de Buffer à Medida que o Número de Partições Cresce</h3><p>Mais partições também significam mais buckets para armazenar em buffer durante o Reshard. Quanta memória isso consome?</p>
<p>Nossa meta padrão para um fragmento é 128 MB. Com dois shards e 1.024 partições, temos 2.048 buckets. Se armazenássemos 128 MB em buffer para cada bucket de uma vez, <strong>uma única tarefa precisaria de 256 GB de memória.</strong></p>
<p>Em vez disso, damos a cada tarefa de Reshard um orçamento fixo de memória para armazenar linhas em buffer. Desde que os dados caibam e o nó tenha memória livre suficiente, tudo permanece na memória.</p>
<p>Quando a tarefa atinge seu orçamento, ela despeja o buffer do maior bucket no disco local. Escolher o maior libera mais espaço enquanto mantém os buffers menores na memória.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig5_reshard_memory_budget_spill_44755ad994.gif" alt="Neste exemplo, 24 buckets compartilham um orçamento de memória de 2 GB. O maior buffer é despejado no disco local primeiro" class="doc-image" id="in-this-example,-24-buckets-share-a-2-gb-memory-budget.-the-largest-buffer-spills-to-local-disk-first">
    <span>Neste exemplo, 24 buckets compartilham um orçamento de memória de 2 GB. O maior buffer é despejado no disco local primeiro</span>
  </span>
</p>
<p>Assim que a tarefa termina de ler seus arquivos de origem, ela relê as linhas despejadas, classifica-as junto com as linhas restantes e grava os fragmentos. Os arquivos temporários são excluídos após o uso e limpos na reinicialização.</p>
<p>O DataNode também verifica a memória disponível após cada lote e pode despejar mais cedo se a memória estiver baixa.</p>
<p>Para controlar quantas tarefas são executadas simultaneamente, o DataCoord e o DataNode usam a mesma estimativa de memória para cada tarefa. Quando os recursos estão escassos, novas tarefas aguardam.</p>
<p><strong>A Importação V3 troca memória por menos solicitações de I/O.</strong> Em nosso benchmark em DataNodes com 32 GB de memória, a V3 atingiu um pico de 26–30 GB por nó, em comparação com 11–26 GB para a V2. Como o orçamento de buffer de cada tarefa é fixo, esse pico não cresceu conforme fomos de 1 a 1.024 partições. Você também precisará de algum espaço em disco local para as linhas despejadas.</p>
<h2 id="Bulk-Import-Benchmarks-Across-10-Configurations" class="common-anchor-header">Benchmarks de Importação em Massa em 10 Configurações<button data-href="#Bulk-Import-Benchmarks-Across-10-Configurations" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Testamos a Importação V2 e V3 no mesmo conjunto de dados e cluster. Em 10 configurações, variamos apenas o número de shards e partições.</p>
<table>
<thead>
<tr><th>Configuração do teste</th><th>Valor</th></tr>
</thead>
<tbody>
<tr><td>Tamanho do conjunto de dados</td><td>Cerca de 111 GB</td></tr>
<tr><td>Número de linhas</td><td>Cerca de 38 milhões</td></tr>
<tr><td>Arquivos de origem</td><td>1.100 arquivos Parquet, enviados como 11 jobs de importação</td></tr>
<tr><td>Schema</td><td>13 campos, incluindo um campo <code translate="no">FLOAT16_VECTOR</code> de 512 dimensões com um índice <code translate="no">FLAT</code></td></tr>
<tr><td>DataNodes</td><td>10, cada um com 8 núcleos de CPU e 32 GB de memória</td></tr>
<tr><td>Shards</td><td>1 ou 2</td></tr>
<tr><td>Partições</td><td>1 a 1.024, usando uma chave de partição</td></tr>
<tr><td>Tamanho alvo do segmento</td><td>1 GB</td></tr>
<tr><td>Tempo de importação</td><td>De ponta a ponta, do envio até <code translate="no">Completed</code>, incluindo a construção do índice</td></tr>
</tbody>
</table>
<h3 id="79-Less-Import-Time-at-64-Partitions" class="common-anchor-header">79% Menos Tempo de Importação com 64 Partições</h3><p>Com dois shards e 64 partições, a Importação V3 reduziu o tempo de importação em 79%, de cerca de 84 minutos para cerca de 18 minutos.</p><div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Shards × partições</th><th>Importação V2</th><th>Importação V3</th><th>Tempo economizado</th></tr>
</thead>
<tbody>
<tr><td>1 × 1</td><td>835 s</td><td>643 s</td><td>23%</td></tr>
<tr><td>2 × 64</td><td>5.058 s</td><td>1.069 s</td><td>79%</td></tr>
<tr><td>2 × 128</td><td>Falhou</td><td>1.075 s</td><td>—</td></tr>
<tr><td>2 × 1.024</td><td>Falhou</td><td>1.036 s</td><td>—</td></tr>
</tbody>
</table>
</div>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig6_import_time_10_configs_c98a681ed7.png" alt="Tempo de importação em todas as 10 configurações. As barras listradas são estimativas para as duas importações V2 que falharam" class="doc-image" id="import-time-across-all-10-configurations.-the-striped-bars-are-estimates-for-the-two-v2-imports-that-failed">
    <span>Tempo de importação em todas as 10 configurações. As barras listradas são estimativas para as duas importações V2 que falharam</span>
  </span>
</p>
<p>Em todas as 10 configurações, a Importação V3 concluiu cada importação em aproximadamente 10–18 minutos, mesmo com o número de partições aumentando de 1 para 1.024. Nas oito configurações em que a V2 foi concluída, a V3 reduziu o tempo de importação em 14% a 79%. Com 128 e 1.024 partições, a V2 não conseguiu concluir a importação. A V3 terminou ambas as importações em menos de 18 minutos.</p>
<p>O teste com 64 partições também mostrou o quão fragmentados os dados podiam ficar. Na V2, os 1.100 arquivos foram divididos em mais de uma dúzia de tarefas de importação, e cada tarefa escrevia em todos os 128 buckets. Dada a distribuição dos dados e nosso tamanho alvo de segmento de 1 GB, cada bucket precisava de apenas um ou dois segmentos, cerca de 200 no total. A V3 gravou 256, dois por bucket. A V2 produziu cerca de 2.000, com média de apenas 64 MB cada.</p>
<h3 id="98-Fewer-Object-Storage-Requests" class="common-anchor-header">98% Menos Solicitações de Armazenamento de Objetos</h3><p>Apesar da diferença nos tempos de importação, ambas as versões transferiram aproximadamente a mesma quantidade de dados. Cada uma leu cerca de 130 GB e gravou cerca de 215 GB.</p>
<p>A diferença foi o número de solicitações necessárias. Com dois shards e 64 partições, o total caiu de <strong>cerca de 2,17 milhões de solicitações para 43.000</strong>, uma redução de cerca de 98%. A V2 gravou seus dados em pequenos lotes em 2.000 segmentos e depois releu e regravou cada segmento durante a SortCompaction. A V3 gravou fragmentos de até 128 MB e leu cada um apenas uma vez, durante a mesclagem.</p><div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Shards × partições</th><th>Tipo de solicitação</th><th>Importação V2</th><th>Importação V3</th><th>Redução</th></tr>
</thead>
<tbody>
<tr><td>1 × 1</td><td>Leitura</td><td>115,000</td><td>18,000</td><td>84%</td></tr>
<tr><td>1 × 1</td><td>Gravação</td><td>77,000</td><td>23,000</td><td>70%</td></tr>
<tr><td>2 × 64</td><td>Leitura</td><td>1,300,000</td><td>21,000</td><td>98%</td></tr>
<tr><td>2 × 64</td><td>Gravação</td><td>870,000</td><td>22,000</td><td>97%</td></tr>
</tbody>
</table>
</div>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/milvus_import_v3_fig7_s3_requests_10_configs_27cdc27956.png" alt="Solicitações de leitura S3 (à esquerda) e solicitações de gravação (à direita). As barras listradas mostram estimativas para as duas importações V2 com falha" class="doc-image" id="s3-read-requests-(left)-and-write-requests-(right).-the-striped-bars-show-estimates-for-the-two-failed-v2-imports">
    <span>Solicitações de leitura S3 (à esquerda) e solicitações de gravação (à direita). As barras listradas mostram estimativas para as duas importações V2 com falha</span>
  </span>
</p>
<p>Em nossos testes com dois shards, à medida que aumentamos a contagem de partições de 4 para 64, as solicitações de leitura da V3 subiram de 17,000 para 21,000, enquanto as solicitações de gravação permaneceram estáveis em cerca de 22,000.</p>
<p>Com 1,024 partições, a V3 fez mais solicitações de leitura e gravação do que com 64: cerca de 104,000 leituras e 59,000 gravações. Um segmento não pode abranger buckets, então 2,048 buckets significaram pelo menos 2,048 segmentos, a maioria deles bem abaixo de 1 GB. Mesmo assim, as duas importações terminaram em aproximadamente o mesmo tempo.</p>
<h2 id="Enable-and-Verify-Import-V3" class="common-anchor-header">Ativar e verificar a Importação V3<button data-href="#Enable-and-Verify-Import-V3" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>A partir do <a href="https://milvus.io/docs/release_notes.md#v307">Milvus 3.0.7</a>, a Importação V3 é ativada automaticamente assim que o seu cluster atende aos requisitos de versão. Você pode continuar usando os mesmos arquivos e chamadas de API.</p>
<h3 id="Upgrading-to-Import-V3" class="common-anchor-header">Atualizando para a Importação V3</h3><p><strong>Antes de atualizar, verifique a memória disponível e o espaço em disco local em cada DataNode.</strong> As configurações padrão devem funcionar para a maioria das implantações.</p><ul>
<li><p><strong>Memória.</strong> Com <code translate="no">reshardResidentBucketCap</code> definido como 16 e <code translate="no">fragmentSizeInMB</code> definido como 128, cada tarefa Reshard tem um orçamento de buffer de 2 GB (16 × 128 MB). Incluindo buffers de gravação e margem de segurança, estimamos <strong>5–6 GB de memória por tarefa</strong>.</p></li>
<li><p><strong>Disco local.</strong> Em um teste separado, importamos 40 GB de dados em 128 buckets em nós com 8 GB e 16 GB de memória. Os jobs foram concluídos com sucesso, gravando cerca de 40–55 GB de dados temporários no disco. Verifique o uso do disco com sua própria carga de trabalho antes de dimensionar o volume.</p></li>
</ul><p><strong>Para uma atualização padrão, deixe <code translate="no">dataCoord.import.enableImportV3</code> definido como <code translate="no">auto</code>.</strong> Assim que todos os DataNodes, StreamingNodes e DataCoords online estiverem executando Milvus 3.0.7 ou posterior por um minuto, as novas importações de arquivos usam V3. Os trabalhos já em andamento continuam com sua versão original.</p>
<blockquote>
<p><strong>Importante.</strong> A ativação é unilateral. Depois que o Import V3 estiver ativo, você não poderá voltar para V2 nem fazer downgrade para uma versão incompatível. Se você precisar permanecer no V2 por enquanto, defina <code translate="no">dataCoord.import.enableImportV3</code> como <code translate="no">false</code> antes que o V3 seja ativado.</p>
</blockquote>
<p>Se as importações em massa fizerem parte do seu fluxo de trabalho de produção, verifique a compatibilidade de versões e execute uma importação representativa em um cluster de teste antes de atualizar.</p>
<p>A seguinte configuração força o V3 e ignora a verificação de versão. Use-a somente depois de confirmar que todos os DataNodes, StreamingNodes e DataCoords suportam V3.</p>
<pre><code translate="no" class="language-yaml">dataCoord:
  <span class="hljs-keyword">import</span>:
    enableImportV3: <span class="hljs-literal">true</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Run-and-Verify-an-Import" class="common-anchor-header">Executar e Verificar uma Importação</h3><p><strong>Se você já usa importação em massa</strong>, execute seu script existente em uma coleção de teste. Mantenha os arquivos, a contagem de shards, a contagem de partições e as configurações de índice iguais para que você possa comparar os tempos de importação antes e depois da atualização.</p>
<p><strong>Se você está começando com importação em massa</strong>, crie uma coleção, <a href="https://milvus.io/docs/prepare-source-data.md">prepare seus dados</a> para corresponder ao schema e faça o upload dos arquivos para o armazenamento de objetos. Depois, <a href="https://milvus.io/docs/import-data.md">envie um trabalho de importação</a>.</p>
<p>De qualquer forma, salve o ID do trabalho e use-o para verificar duas coisas.</p>
<ol>
<li><p><strong>Qual versão foi executada?</strong> Nos logs do DataCoord, procure o ID do seu trabalho junto de <code translate="no">import v3 planning packed segment plans</code>. No Milvus 3.0.7 e 3.0.8, esta <a href="https://github.com/milvus-io/milvus/blob/v3.0.7/internal/datacoord/bulkimport/v3_planning.go#L144-L154">mensagem INFO</a> confirma que o trabalho atingiu o planejamento V3. A própria API de progresso não informa a versão da importação.</p></li>
<li><p><strong>A importação foi bem-sucedida?</strong> <a href="https://milvus.io/docs/import-data.md#Check-import-progress">Verifique o progresso da importação</a> e aguarde o <code translate="no">Completed</code>. Verifique a contagem de linhas e compare o tempo decorrido com a sua execução anterior. Se o trabalho retornar <code translate="no">Failed</code>, verifique o campo <code translate="no">reason</code>.</p></li>
</ol>
<p>Se as suas importações ficaram mais lentas ou começaram a falhar conforme você adicionou mais partições, atualize um cluster de teste para o Milvus 3.0.7 ou posterior e execute uma delas novamente. Adoraríamos saber como funcionou para você. Compartilhe seus números de antes e depois com a <a href="https://milvus.io/community">comunidade Milvus</a>.</p>
