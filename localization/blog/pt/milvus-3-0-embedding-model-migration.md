---
id: milvus-3-0-embedding-model-migration.md
title: Como trocar modelos de embedding no Milvus sem reconstruir sua coleção
author: Jack Li
date: 2026-10-22T00:00:00.000Z
cover: >-
  assets.zilliz.com/cms-cn/How_to_Switch_Embedding_Models_cover_image_1f20d44e26.jpg
tag: Engineering
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus 3.0, embedding model migration, RAG retrieval, vector field updates,
  embedding model evaluation
meta_title: |
  How to Switch Embedding Models in Milvus Without Rebuilding Your Collection
desc: >-
  Aprenda como atualizar modelos de embedding no Milvus 3.0 mantendo a busca
  online, com backfill de vetores, avaliação de recuperação, implantação gradual
  e rollback.
origin: 'https://milvus.io/blog/milvus-3-0-embedding-model-migration.md'
---
<p>Atualizar um modelo de incorporação significa regenerar os vetores dos seus documentos existentes enquanto as solicitações de busca continuam chegando. Você também precisa avaliar o modelo substituto e manter uma forma de reverter se a qualidade de recuperação ou a latência ficarem abaixo do esperado.</p>
<p>O Milvus 3.0 permite adicionar e remover campos vetoriais online. Você pode manter o modelo atual atendendo às consultas enquanto preenche um campo separado com os vetores do modelo substituto, avaliar os resultados e, gradualmente, alternar o tráfego. Este tutorial segue esse processo para uma base de conhecimento de documentos, atualizando de BGE-small-en-v1.5 para BGE-base-en-v1.5.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/milvus_3_0_embedding_model_migration_1_915cffe802.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p align="center">Figura 1. As seis etapas de uma migração de modelo de incorporação.</p>
<h2 id="Set-up-the-experiment" class="common-anchor-header">Configurar o experimento<button data-href="#Set-up-the-experiment" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>O exemplo usa o conjunto de dados SciFact do BEIR: 5.183 documentos científicos e 300 consultas de teste com julgamentos de relevância. O título e o resumo de cada documento formam um único trecho de texto, armazenado como uma entidade. As chaves primárias, o particionamento do texto e a preparação do texto permanecem os mesmos durante toda a migração, para que a avaliação isole a mudança de modelo.</p>
<p>Use o seguinte ambiente para reproduzir o experimento fornecido:</p>
<ul>
<li>Milvus 3.0.2 e PyMilvus 3.0.2.</li>
<li>Linux x86_64, Python 3.12 e uv. Os comandos de configuração instalam as dependências fixadas.</li>
<li>Inferência em CPU com FP32 por meio de Sentence Transformers e <code translate="no">pymilvus.model</code> 0.3.4.</li>
<li>Acesso à rede para baixar o conjunto de dados SciFact e os dois modelos BGE na primeira execução.</li>
</ul>
<p>Comece com uma instância do Milvus 3.0.2 acessível. Se precisar de uma nova instância, siga a configuração do Docker Compose no repositório acompanhante. Em seguida, obtenha o código e execute o experimento:</p>
<pre><code translate="no">git <span class="hljs-built_in">clone</span> https://github.com/JackLCL/milvus-embedding-model-migration.git
<span class="hljs-built_in">cd</span> milvus-embedding-model-migration
uv venv --python 3.12 .venv

uv pip install --python .venv/bin/python <span class="hljs-string">"torch==2.14.1+cpu"</span> \
  --index-url https://download.pytorch.org/whl/cpu

uv pip install --python .venv/bin/python -r requirements.lock.txt

HF_HUB_DISABLE_XET=1 .venv/bin/python run_public.py \
  --uri http://localhost:19530 --model-cache ./models
<button class="copy-code-btn"></button></code></pre>
<p>Substitua <code translate="no">--uri</code> pelo endpoint do seu Milvus, se necessário. O script baixa os dados e executa a migração completa em uma coleção de teste dedicada, incluindo avaliação, alternância de tráfego, verificações de reversão e remoção do campo antigo.</p>
<p>Uma execução bem-sucedida termina com o status <code translate="no">0</code>. Verifique <code translate="no">artifacts/LATEST_SUCCESS</code> para o diretório da execução e confirme se o <code translate="no">summary.json</code> contém <code translate="no">"success": true</code>.</p>
<p>Os trechos abaixo explicam as etapas implementadas pelo script. Você não precisa executá-los novamente após rodá-lo. Eles compartilham o mesmo cliente, instâncias de modelo e nome de coleção. Os exemplos HTTP na Etapa 5 ilustram a interface do script; a execução automatizada controla essas solicitações por conta própria.</p>
<h2 id="Step-1-Build-retrieval-with-the-current-model" class="common-anchor-header">Etapa 1: Construir a recuperação com o modelo atual<button data-href="#Step-1-Build-retrieval-with-the-current-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th><strong>Função</strong></th><th><strong>Modelo</strong></th><th><strong>Dimensões</strong></th></tr>
</thead>
<tbody>
<tr><td>Modelo atual</td><td>BAAI/bge-small-en-v1.5</td><td>384</td></tr>
<tr><td>Modelo substituto</td><td>BAAI/bge-base-en-v1.5</td><td>768</td></tr>
</tbody>
</table>
<p>Tabela 1. Modelos de incorporação e suas dimensões de saída.</p>
<p>Ambos os modelos aceitam até 512 tokens por entrada; entradas mais longas são truncadas. As métricas de recuperação relatadas usam esse limite e a preparação de texto descrita acima.</p>
<h3 id="Initialize-the-models-and-client" class="common-anchor-header">Inicializar os modelos e o cliente</h3><p>Carregue ambos os modelos com <code translate="no">SentenceTransformerEmbeddingFunction</code>. O código fixa suas revisões por meio de <code translate="no">MODEL_REVISIONS</code> no repositório. Ao longo do tutorial, <code translate="no">model_a</code>, <code translate="no">vector_a</code> e a rota <code translate="no">"A"</code> referem-se ao BGE-small-en-v1.5; suas contrapartes B referem-se ao BGE-base-en-v1.5.</p>
<pre><code translate="no" class="language-python"><span class="hljs-keyword">import</span> torch
<span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> DataType, MilvusClient
<span class="hljs-keyword">from</span> pymilvus.model.dense <span class="hljs-keyword">import</span> SentenceTransformerEmbeddingFunction
<span class="hljs-keyword">from</span> run_public <span class="hljs-keyword">import</span> MODEL_REVISIONS

torch.set_num_threads(<span class="hljs-number">2</span>)

client = MilvusClient(uri=<span class="hljs-string">"http://localhost:19530"</span>)
name = <span class="hljs-string">"scifact_model_upgrade"</span>
prefix = <span class="hljs-string">"Represent this sentence for searching relevant passages: "</span>

options = <span class="hljs-built_in">dict</span>(
    device=<span class="hljs-string">"cpu"</span>,
    batch_size=<span class="hljs-number">8</span>,
    normalize_embeddings=<span class="hljs-literal">True</span>,
    query_instruction=prefix,
    doc_instruction=<span class="hljs-string">""</span>,
    cache_folder=<span class="hljs-string">"./models"</span>,
)

model_a = SentenceTransformerEmbeddingFunction(
    model_name=<span class="hljs-string">"BAAI/bge-small-en-v1.5"</span>,
    revision=MODEL_REVISIONS[<span class="hljs-string">"A"</span>],
    **options,
)

model_b = SentenceTransformerEmbeddingFunction(
    model_name=<span class="hljs-string">"BAAI/bge-base-en-v1.5"</span>,
    revision=MODEL_REVISIONS[<span class="hljs-string">"B"</span>],
    **options,
)

model_a.model.max_seq_length = <span class="hljs-number">512</span>
model_b.model.max_seq_length = <span class="hljs-number">512</span>
<button class="copy-code-btn"></button></code></pre>
<p>A instrução de consulta é configurada uma vez por meio de <code translate="no">query_instruction</code>. Use <code translate="no">encode_queries()</code> para texto de consulta e <code translate="no">encode_documents()</code> para texto de documento; esses métodos aplicam as configurações de instrução apropriadas.</p>
<h3 id="Create-the-collection-and-insert-documents" class="common-anchor-header">Criar a coleção e inserir documentos</h3><p>A coleção inicial armazena o ID do documento, título, texto original e o vetor do modelo atual:</p>
<table>
<thead>
<tr><th><strong>Campo</strong></th><th><strong>Tipo</strong></th><th><strong>Conteúdo</strong></th></tr>
</thead>
<tbody>
<tr><td>id</td><td>Chave primária VARCHAR</td><td>ID do documento SciFact, inalterado durante a migração</td></tr>
<tr><td>title</td><td>VARCHAR</td><td>Título do documento retornado nos resultados de busca</td></tr>
<tr><td>text</td><td>VARCHAR</td><td>Título, nova linha e resumo usados como entrada da incorporação</td></tr>
<tr><td>vector_a</td><td>FLOAT_VECTOR com 384 dimensões</td><td>Incorporação gerada por BGE-small-en-v1.5</td></tr>
</tbody>
</table>
<p align="center">Tabela 2. Campos iniciais da coleção.
</p><pre><code translate="no" class="language-sql">schema = client.create_schema(auto_id=<span class="hljs-literal">False</span>, enable_dynamic_field=<span class="hljs-literal">False</span>)
schema.add_field(<span class="hljs-string">"id"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">64</span>, is_primary=<span class="hljs-literal">True</span>)
schema.add_field(<span class="hljs-string">"title"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">2048</span>)
schema.add_field(<span class="hljs-string">"text"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">65535</span>)
schema.add_field(<span class="hljs-string">"vector_a"</span>, DataType.FLOAT_VECTOR, dim=<span class="hljs-number">384</span>)

client.create_collection(name, schema=schema, consistency_level=<span class="hljs-string">"Strong"</span>)
<button class="copy-code-btn"></button></code></pre>
<p>O auxiliar <code translate="no">load_data()</code> do repositório baixa o corpus completo do BEIR. Converta cada documento em uma entidade, gere sua incorporação com o modelo atual e insira os registros em lotes:</p>
<pre><code translate="no" class="language-sql"><span class="hljs-keyword">from</span> run_public <span class="hljs-keyword">import</span> load_data

docs, queries, qrels = load_data()

rows = [
    {
        <span class="hljs-string">"id"</span>: d[<span class="hljs-string">"_id"</span>],
        <span class="hljs-string">"title"</span>: d[<span class="hljs-string">"title"</span>],
        <span class="hljs-string">"text"</span>: d[<span class="hljs-string">"title"</span>] + <span class="hljs-string">"\n"</span> + d[<span class="hljs-string">"text"</span>],
    }
    <span class="hljs-keyword">for</span> d <span class="hljs-keyword">in</span> docs
]

<span class="hljs-keyword">for</span> start <span class="hljs-keyword">in</span> <span class="hljs-built_in">range</span>(<span class="hljs-number">0</span>, <span class="hljs-built_in">len</span>(rows), <span class="hljs-number">32</span>):
    batch = rows[start:start + <span class="hljs-number">32</span>]
    vectors = model_a.encode_documents([r[<span class="hljs-string">"text"</span>] <span class="hljs-keyword">for</span> r <span class="hljs-keyword">in</span> batch])
    client.insert(
        name,
        data=[
            {**r, <span class="hljs-string">"vector_a"</span>: v.tolist()}
            <span class="hljs-keyword">for</span> r, v <span class="hljs-keyword">in</span> <span class="hljs-built_in">zip</span>(batch, vectors)
        ],
    )
<button class="copy-code-btn"></button></code></pre>
<p>Crie um índice HNSW em <code translate="no">vector_a</code> e carregue a coleção. O auxiliar também criará o índice do campo substituto na Etapa 2.</p>
<pre><code translate="no" class="language-python"><span class="hljs-function">def <span class="hljs-title">create_vector_index</span>(<span class="hljs-params">field</span>):
    <span class="hljs-keyword">params</span></span> = client.prepare_index_params()
    <span class="hljs-keyword">params</span>.add_index(
        field_name=field,
        index_name=field + <span class="hljs-string">"_hnsw"</span>,
        index_type=<span class="hljs-string">"HNSW"</span>,
        metric_type=<span class="hljs-string">"COSINE"</span>,
        <span class="hljs-keyword">params</span>={<span class="hljs-string">"M"</span>: <span class="hljs-number">16</span>, <span class="hljs-string">"efConstruction"</span>: <span class="hljs-number">100</span>},
    )
    client.create_index(name, index_params=<span class="hljs-keyword">params</span>)

client.flush(name)
create_vector_index(<span class="hljs-string">"vector_a"</span>)
client.load_collection(name)
<button class="copy-code-btn"></button></code></pre>
<p>A coleção está pronta para buscas que codificam consultas com BGE-small-en-v1.5 e segmentam <code translate="no">vector_a</code>. Mantenha esse par atendendo às solicitações enquanto prepara o modelo substituto.</p>
<h2 id="Step-2-Add-the-replacement-vector-field" class="common-anchor-header">Etapa 2: Adicionar o campo vetorial substituto<button data-href="#Step-2-Add-the-replacement-vector-field" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>BGE-small-en-v1.5 produz vetores de 384 dimensões; BGE-base-en-v1.5 produz vetores de 768 dimensões. Portanto, o modelo substituto precisa de seu próprio campo e índice. Escrever seus vetores em <code translate="no">vector_a</code> falharia na validação de dimensão. Mesmo quando as dimensões coincidem, as incorporações de modelos diferentes geralmente não devem compartilhar o mesmo espaço de recuperação.</p>
<p>Mantenha <code translate="no">vector_a</code> e adicione <code translate="no">vector_b</code>, criando seu índice:</p>
<pre><code translate="no" class="language-bash">client.add_collection_field(
    name,
    field_name=<span class="hljs-string">"vector_b"</span>,
    data_type=DataType.FLOAT_VECTOR,
    dim=<span class="hljs-number">768</span>,
    nullable=<span class="hljs-literal">True</span>,
)
create_vector_index(<span class="hljs-string">"vector_b"</span>)
<button class="copy-code-btn"></button></code></pre>
<p>Campos adicionados devem usar <code translate="no">nullable=True</code>. Os registros existentes ainda não têm vetor do modelo substituto, então o Milvus representa esse valor como <code translate="no">NULL</code>. Adicionar o campo não executa inferência de incorporação; a aplicação deve calcular e escrever os vetores. As consultas ainda usam o modelo atual e <code translate="no">vector_a</code>.</p>
<h2 id="Step-3-Backfill-the-replacement-vectors" class="common-anchor-header">Etapa 3: Preencher retroativamente os vetores substitutos<button data-href="#Step-3-Backfill-the-replacement-vectors" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Leia o texto original em lotes, codifique-o com BGE-base-en-v1.5 e escreva os vetores em <code translate="no">vector_b</code> usando as chaves primárias existentes. Defina <code translate="no">partial_update=True</code> para preservar o título, o texto original e os valores de <code translate="no">vector_a</code> omitidos em cada upsert.</p>
<p>Se outro sistema armazenar o texto original, recupere-o lá e associe-o aos registros do Milvus pela chave primária.</p><pre><code translate="no" class="language-python">iterator = client.query_iterator(
    name,
    <span class="hljs-built_in">filter</span>=<span class="hljs-string">""</span>,
    output_fields=[<span class="hljs-string">"id"</span>, <span class="hljs-string">"text"</span>],
    batch_size=<span class="hljs-number">32</span>,
    consistency_level=<span class="hljs-string">"Strong"</span>,
)

first_batch = <span class="hljs-literal">True</span>

<span class="hljs-keyword">try</span>:
    <span class="hljs-keyword">while</span> <span class="hljs-literal">True</span>:
        batch = iterator.<span class="hljs-built_in">next</span>()
        <span class="hljs-keyword">if</span> <span class="hljs-keyword">not</span> batch:
            <span class="hljs-keyword">break</span>

        vectors = model_b.encode_documents([r[<span class="hljs-string">"text"</span>] <span class="hljs-keyword">for</span> r <span class="hljs-keyword">in</span> batch])
        client.upsert(
            name,
            data=[
                {<span class="hljs-string">"id"</span>: r[<span class="hljs-string">"id"</span>], <span class="hljs-string">"vector_b"</span>: v.tolist()}
                <span class="hljs-keyword">for</span> r, v <span class="hljs-keyword">in</span> <span class="hljs-built_in">zip</span>(batch, vectors)
            ],
            partial_update=<span class="hljs-literal">True</span>,
        )

        <span class="hljs-keyword">if</span> first_batch:
            client.flush(name)
            client.load_collection(
                name,
                load_fields=[<span class="hljs-string">"id"</span>, <span class="hljs-string">"title"</span>, <span class="hljs-string">"text"</span>, <span class="hljs-string">"vector_a"</span>, <span class="hljs-string">"vector_b"</span>],
            )
            client.refresh_load(name)
            first_batch = <span class="hljs-literal">False</span>
<span class="hljs-keyword">finally</span>:
    iterator.close()
<button class="copy-code-btn"></button></code></pre>
<p>Após o primeiro lote, o exemplo inclui <code translate="no">vector_b</code> nos campos carregados e atualiza o carregamento. O experimento de origem verifica que registros preenchidos retroativamente podem ser recuperados por meio desse campo, enquanto registros cujo <code translate="no">vector_b</code> ainda é <code translate="no">NULL</code> são excluídos das buscas nele.</p>
<p>A avaliação usa um corpus fixo. Em um aplicativo em produção, você também deve sincronizar documentos criados ou alterados durante o backfill. Mantenha os vetores do modelo atual atualizados durante toda a janela de rollback e confirme que os vetores do modelo substituto alcançaram o estado esperado antes de mudar o tráfego.</p>
<h2 id="Step-4-Validate-the-backfill-and-compare-retrieval" class="common-anchor-header">Etapa 4 Validar o backfill e comparar a recuperação<button data-href="#Step-4-Validate-the-backfill-and-compare-retrieval" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Antes de enviar tráfego para o modelo substituto, confirme que todos os vetores necessários foram gravados, a sincronização incremental está completa, o novo índice está pronto e <code translate="no">vector_b</code> está carregado. Pesquise no novo campo para verificar a recuperação. O script completo também verifica o texto armazenado e os vetores, registro por registro. Continue usando o modelo atual se alguma verificação falhar.</p>
<p>O trecho a seguir descarrega a coleção, atualiza o carregamento e aguarda até 180 segundos para que o índice do campo substituto termine:</p>
<pre><code translate="no" class="language-python"><span class="hljs-keyword">import</span> time

client.flush(name)
client.refresh_load(name)

deadline = time.monotonic() + <span class="hljs-number">180</span>
<span class="hljs-keyword">while</span> <span class="hljs-literal">True</span>:
    state = client.describe_index(name, <span class="hljs-string">"vector_b_hnsw"</span>)
    <span class="hljs-keyword">if</span> (
        state.get(<span class="hljs-string">"state"</span>) == <span class="hljs-string">"Finished"</span>
        <span class="hljs-keyword">and</span> state.get(<span class="hljs-string">"pending_index_rows"</span>, <span class="hljs-number">0</span>) == <span class="hljs-number">0</span>
    ):
        <span class="hljs-keyword">break</span>
    <span class="hljs-keyword">if</span> time.monotonic() &gt; deadline:
        <span class="hljs-keyword">raise</span> TimeoutError(<span class="hljs-built_in">str</span>(state))
    time.sleep(<span class="hljs-number">1</span>)
<button class="copy-code-btn"></button></code></pre>
<p>Um estado de índice pronto, por si só, não confirma que todo documento possui um vetor substituto. Conclua as verificações de backfill antes de avaliar ou mudar o tráfego.</p>
<h3 id="Evaluate-both-models-on-the-same-queries" class="common-anchor-header">Avalie ambos os modelos nas mesmas consultas</h3><p>O experimento compara duas métricas em todas as 300 consultas de teste do SciFact:</p>
<ul>
<li><strong>Recall@10</strong> mede a proporção de documentos relevantes recuperados nos 10 principais resultados.</li>
<li><strong>nDCG@10</strong> leva em conta tanto a relevância quanto a posição no ranking dentro desses resultados.</li>
</ul>
<p>Ambas as métricas são calculadas como média nas consultas. Codifique cada consulta com o modelo que gerou os vetores de documentos do campo de destino. Para o modelo substituto, chame <code translate="no">encode_queries()</code> com o texto bruto da consulta; ele aplica a instrução configurada durante a inicialização, portanto não a prefixe novamente.</p>
<pre><code translate="no" class="language-python">query_ids = <span class="hljs-built_in">sorted</span>(qrels, key=<span class="hljs-built_in">int</span>)
query_vectors_b = model_b.encode_queries([
    queries[qid] <span class="hljs-keyword">for</span> qid <span class="hljs-keyword">in</span> query_ids
])
results_b = client.search(
    name,
    anns_field=<span class="hljs-string">"vector_b"</span>,
    data=[v.tolist() <span class="hljs-keyword">for</span> v <span class="hljs-keyword">in</span> query_vectors_b],
    limit=<span class="hljs-number">10</span>,
    search_params={<span class="hljs-string">"metric_type"</span>: <span class="hljs-string">"COSINE"</span>, <span class="hljs-string">"params"</span>: {<span class="hljs-string">"ef"</span>: <span class="hljs-number">128</span>}},
    consistency_level=<span class="hljs-string">"Strong"</span>,
)
<button class="copy-code-btn"></button></code></pre>
<p>Para a linha de base, codifique as mesmas consultas com <code translate="no">model_a</code> e pesquise em <code translate="no">vector_a</code>. O script completo calcula as métricas e salva os julgamentos de relevância, os IDs dos documentos recuperados e os resultados por consulta, permitindo que você inspecione melhorias e regressões individuais.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/milvus_3_0_embedding_model_migration_2_b2ef943fcd.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p align="center">Figura 2. Qualidade de recuperação no SciFact antes e depois da atualização do modelo.
</p><p>No experimento de origem, o Recall@10 aumentou de 0,8362 para 0,8742, e o nDCG@10 aumentou de 0,7127 para 0,7404. Esses resultados se aplicam a este corpus, conjunto de consultas e configuração. Avalie o modelo substituto na sua própria carga de trabalho antes de mover o tráfego de produção.</p>
<h2 id="Step-5-Shift-traffic-and-retain-rollback" class="common-anchor-header">Etapa 5 Mudar o tráfego e manter o rollback<button data-href="#Step-5-Shift-traffic-and-retain-rollback" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Quando a validação passar, envie uma pequena parcela das solicitações para o modelo substituto. Monitore a qualidade da recuperação, a latência e as taxas de erro antes de aumentar essa parcela. Durante o período de observação, mantenha o modelo atual disponível para inferência e os vetores dos seus documentos atualizados.</p>
<p>Vincule cada modelo ao seu campo de vetor de destino como uma versão de recuperação. Resolva esse par no início de uma solicitação e use-o tanto para a codificação da consulta quanto para a busca, para que uma alteração na rota padrão não possa mudar a configuração de uma solicitação no meio da execução.</p>
<pre><code translate="no" class="language-python">routes = {
    <span class="hljs-string">"A"</span>: (model_a, <span class="hljs-string">"vector_a"</span>),
    <span class="hljs-string">"B"</span>: (model_b, <span class="hljs-string">"vector_b"</span>),
}

<span class="hljs-keyword">def</span> <span class="hljs-title function_">search</span>(<span class="hljs-params">question, version</span>):
    model, field = routes[version]  <span class="hljs-comment"># Fix the model-field pair at request start.</span>
    vector = model.encode_queries([question])[<span class="hljs-number">0</span>].tolist()
    <span class="hljs-keyword">return</span> client.search(
        name,
        data=[vector],
        anns_field=field,
        limit=<span class="hljs-number">10</span>,
        output_fields=[<span class="hljs-string">"title"</span>],
        search_params={<span class="hljs-string">"metric_type"</span>: <span class="hljs-string">"COSINE"</span>, <span class="hljs-string">"params"</span>: {<span class="hljs-string">"ef"</span>: <span class="hljs-number">128</span>}},
        consistency_level=<span class="hljs-string">"Strong"</span>,
    )
<button class="copy-code-btn"></button></code></pre>
<p>A interface HTTP do experimento aceita uma versão explícita. Definir <code translate="no">version</code> como <code translate="no">"B"</code> seleciona BGE-base-en-v1.5 e <code translate="no">vector_b</code>:</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/search \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"query":"0-dimensional biomaterials show inductive properties.","version":"B"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>O servidor HTTP roda apenas enquanto o script do experimento está ativo. Esses comandos ilustram a interface dele; alterações manuais de rota durante uma execução automatizada podem interferir no experimento.</p>
<p>O experimento verifica o roteamento de versão mista com 30 solicitações: 6 usam o modelo substituto e 24 usam o modelo atual. Isso verifica o comportamento do roteamento sob baixa concorrência; não estabelece disponibilidade em produção nem mede a qualidade da recuperação com usuários reais.</p>
<p>Em produção, atribua tráfego de forma consistente por usuário, locatário ou sessão. Quando a implantação gradual passar pela validação, torne a versão de recuperação substituta a padrão:</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/route \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"version":"B"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>Se a qualidade da recuperação, a latência ou as taxas de erro ficarem abaixo do esperado durante o período de observação, roteie as solicitações subsequentes de volta para o modelo atual:</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/route \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"version":"A"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>Mantenha ambos os campos de vetor, resolva o problema e repita a validação da Etapa 4 antes de tentar a troca novamente.</p>
<h2 id="Step-6-Remove-the-old-vector-field" class="common-anchor-header">Etapa 6 Remover o campo de vetor antigo<button data-href="#Step-6-Remove-the-old-vector-field" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Após o período de observação, confirme que o rollback não é mais necessário. Roteie todas as solicitações para o modelo substituto, pare de gravar vetores do modelo atual e aguarde a conclusão de todas as solicitações em andamento que usam o modelo atual. Em seguida, remova <code translate="no">vector_a</code>:</p>
<pre><code translate="no" class="language-bash">client.drop_collection_field(name, field_name=<span class="hljs-string">"vector_a"</span>)
<span class="hljs-built_in">print</span>(client.describe_collection(name))
<span class="hljs-built_in">print</span>(client.list_indexes(name))
<button class="copy-code-btn"></button></code></pre>
<p>Verifique se <code translate="no">describe_collection()</code> não lista mais <code translate="no">vector_a</code> e se <code translate="no">list_indexes()</code> não lista mais <code translate="no">vector_a_hnsw</code>. No experimento de origem, a remoção excluiu o campo e seu índice associado, preservando <code translate="no">vector_b</code>, os IDs dos documentos, os títulos e o texto-fonte. Novos registros com apenas os vetores do modelo substituto permaneceram pesquisáveis.</p>
<p>Remover o campo encerra o caminho simples de rollback: apenas mudar a rota não pode mais restaurar a recuperação do modelo atual. O experimento usa um intervalo de observação fixo sob baixa concorrência; uma implantação em produção precisa de contagem de solicitações ou de um mecanismo de drenagem para confirmar que as solicitações de versões antigas foram concluídas.</p>
<p>O espaço físico no armazenamento de objetos é recuperado mais tarde por processos em segundo plano. Durante a migração, planeje o orçamento para ambos os conjuntos de vetores e índices, além do custo adicional de inferência de embeddings.</p>
<h2 id="Complete-the-migration" class="common-anchor-header">Concluir a migração<button data-href="#Complete-the-migration" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>A migração está completa quando as buscas usam BGE-base-en-v1.5 com <code translate="no">vector_b</code>, novas gravações preenchem esse campo e o campo e o índice não utilizados foram removidos. Manter ambas as versões de recuperação disponíveis durante o backfill, a avaliação e a implantação gradual dá a você tempo para validar o substituto antes de se comprometer com ele. Use a mesma sequência com um corpus e um conjunto de consultas representativos ao planejar sua própria atualização de modelo.</p><h2 id="References" class="common-anchor-header">Referências<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><a href="https://github.com/JackLCL/milvus-embedding-model-migration">Instruções completas do experimento e de reprodução</a></p>
<p><a href="https://github.com/milvus-io/milvus-model">Biblioteca de integração de modelos do Milvus</a></p>
<p><a href="https://github.com/beir-cellar/beir">BEIR e o conjunto de dados SciFact</a></p>
<p><a href="https://huggingface.co/BAAI/bge-base-en-v1.5">Especificações do modelo BGE e instruções de consulta</a></p>
<p><a href="https://milvus.io/docs/add-fields-to-an-existing-collection.md">Alterações de esquema de coleção do Milvus</a></p>
<p><a href="https://milvus.io/docs/upsert-entities.md">Atualizações parciais do Milvus</a></p>
