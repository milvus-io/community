---
id: milvus-3-0-embedding-model-migration.md
title: >-
  Comment changer les modèles d'embedding dans Milvus sans reconstruire votre
  collection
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
  Apprenez à mettre à niveau les modèles d'embedding dans Milvus 3.0 tout en
  maintenant la recherche en ligne, avec le backfill vectoriel, l'évaluation de
  la recherche, le déploiement progressif et le retour arrière.
origin: 'https://milvus.io/blog/milvus-3-0-embedding-model-migration.md'
---
<p>Mettre à niveau un modèle d'embedding signifie régénérer les vecteurs de vos documents existants pendant que les requêtes de recherche continuent d'arriver. Vous devez également évaluer le modèle de remplacement et conserver un moyen de revenir en arrière si sa qualité de récupération ou sa latence est insuffisante.</p>
<p>Milvus 3.0 vous permet d'ajouter et de supprimer des champs vectoriels en ligne. Vous pouvez garder le modèle actuel pour répondre aux requêtes pendant que vous remplissez un champ séparé avec les vecteurs du modèle de remplacement, évaluer les résultats et basculer progressivement le trafic. Ce tutoriel suit ce processus pour une base de connaissances documentaire, en passant de BGE-small-en-v1.5 à BGE-base-en-v1.5.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/milvus_3_0_embedding_model_migration_1_915cffe802.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p align="center">Figure 1. Les six étapes d'une migration de modèle d'embedding.</p>
<h2 id="Set-up-the-experiment" class="common-anchor-header">Configurer l'expérience<button data-href="#Set-up-the-experiment" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>L'exemple utilise le jeu de données SciFact de BEIR : 5 183 documents scientifiques et 300 requêtes de test avec des jugements de pertinence. Le titre et le résumé de chaque document forment un morceau de texte, stocké comme une entité. Les clés primaires, le découpage en morceaux et la préparation du texte restent identiques tout au long de la migration afin que l'évaluation isole le changement de modèle.</p>
<p>Utilisez l'environnement suivant pour reproduire l'expérience fournie :</p>
<ul>
<li>Milvus 3.0.2 et PyMilvus 3.0.2.</li>
<li>Linux x86_64, Python 3.12 et uv. Les commandes d'installation installent les dépendances épinglées.</li>
<li>Inférence CPU en FP32 via Sentence Transformers et <code translate="no">pymilvus.model</code> 0.3.4.</li>
<li>Accès réseau pour télécharger le jeu de données SciFact et les deux modèles BGE lors de la première exécution.</li>
</ul>
<p>Commencez par une instance Milvus 3.0.2 accessible. Si vous avez besoin d'une nouvelle instance, suivez la configuration Docker Compose dans le dépôt accompagnant ce tutoriel. Ensuite, récupérez le code et exécutez l'expérience :</p>
<pre><code translate="no">git <span class="hljs-built_in">clone</span> https://github.com/JackLCL/milvus-embedding-model-migration.git
<span class="hljs-built_in">cd</span> milvus-embedding-model-migration
uv venv --python 3.12 .venv

uv pip install --python .venv/bin/python <span class="hljs-string">"torch==2.14.1+cpu"</span> \
  --index-url https://download.pytorch.org/whl/cpu

uv pip install --python .venv/bin/python -r requirements.lock.txt

HF_HUB_DISABLE_XET=1 .venv/bin/python run_public.py \
  --uri http://localhost:19530 --model-cache ./models
<button class="copy-code-btn"></button></code></pre>
<p>Remplacez <code translate="no">--uri</code> par votre endpoint Milvus si nécessaire. Le script télécharge les données et exécute la migration complète dans une collection de test dédiée, y compris l'évaluation, le basculement du trafic, les vérifications de retour arrière et la suppression de l'ancien champ.</p>
<p>Une exécution réussie se termine avec le statut <code translate="no">0</code>. Vérifiez <code translate="no">artifacts/LATEST_SUCCESS</code> pour le répertoire d'exécution et confirmez que son <code translate="no">summary.json</code> contient <code translate="no">"success": true</code>.</p>
<p>Les extraits ci-dessous expliquent les étapes implémentées par le script. Vous n'avez pas besoin de les exécuter à nouveau après l'avoir lancé. Ils partagent le même client, les mêmes instances de modèles et le même nom de collection. Les exemples HTTP à l'étape 5 illustrent l'interface du script ; l'exécution automatisée contrôle elle-même ces requêtes.</p>
<h2 id="Step-1-Build-retrieval-with-the-current-model" class="common-anchor-header">Étape 1 Construire la récupération avec le modèle actuel<button data-href="#Step-1-Build-retrieval-with-the-current-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><table>
<thead>
<tr><th><strong>Rôle</strong></th><th><strong>Modèle</strong></th><th><strong>Dimensions</strong></th></tr>
</thead>
<tbody>
<tr><td>Modèle actuel</td><td>BAAI/bge-small-en-v1.5</td><td>384</td></tr>
<tr><td>Modèle de remplacement</td><td>BAAI/bge-base-en-v1.5</td><td>768</td></tr>
</tbody>
</table>
<p align="center">Tableau 1. Modèles d'embedding et leurs dimensions de sortie.</p>
<p>Les deux modèles acceptent jusqu'à 512 jetons par entrée ; les entrées plus longues sont tronquées. Les métriques de récupération rapportées utilisent cette limite et la préparation du texte décrite ci-dessus.</p>
<h3 id="Initialize-the-models-and-client" class="common-anchor-header">Initialiser les modèles et le client</h3><p>Chargez les deux modèles avec <code translate="no">SentenceTransformerEmbeddingFunction</code>. Le code épingle leurs révisions via <code translate="no">MODEL_REVISIONS</code> dans le dépôt. Tout au long du tutoriel, <code translate="no">model_a</code>, <code translate="no">vector_a</code> et la route <code translate="no">"A"</code> font référence à BGE-small-en-v1.5 ; leurs homologues B font référence à BGE-base-en-v1.5.</p>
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
<p>L'instruction de requête est configurée une fois via <code translate="no">query_instruction</code>. Utilisez <code translate="no">encode_queries()</code> pour le texte des requêtes et <code translate="no">encode_documents()</code> pour le texte des documents ; ces méthodes appliquent les paramètres d'instruction appropriés.</p>
<h3 id="Create-the-collection-and-insert-documents" class="common-anchor-header">Créer la collection et insérer les documents</h3><p>La collection initiale stocke l'ID du document, le titre, le texte source et le vecteur du modèle actuel :</p>
<table>
<thead>
<tr><th><strong>Champ</strong></th><th><strong>Type</strong></th><th><strong>Contenu</strong></th></tr>
</thead>
<tbody>
<tr><td>id</td><td>Clé primaire VARCHAR</td><td>ID du document SciFact, inchangé pendant la migration</td></tr>
<tr><td>title</td><td>VARCHAR</td><td>Titre du document renvoyé dans les résultats de recherche</td></tr>
<tr><td>text</td><td>VARCHAR</td><td>Titre, nouvelle ligne et résumé utilisés comme entrée d'embedding</td></tr>
<tr><td>vector_a</td><td>FLOAT_VECTOR à 384 dimensions</td><td>Embedding généré par BGE-small-en-v1.5</td></tr>
</tbody>
</table>
<p align="center">Tableau 2. Champs de la collection initiale.
</p><pre><code translate="no" class="language-sql">schema = client.create_schema(auto_id=<span class="hljs-literal">False</span>, enable_dynamic_field=<span class="hljs-literal">False</span>)
schema.add_field(<span class="hljs-string">"id"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">64</span>, is_primary=<span class="hljs-literal">True</span>)
schema.add_field(<span class="hljs-string">"title"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">2048</span>)
schema.add_field(<span class="hljs-string">"text"</span>, DataType.VARCHAR, max_length=<span class="hljs-number">65535</span>)
schema.add_field(<span class="hljs-string">"vector_a"</span>, DataType.FLOAT_VECTOR, dim=<span class="hljs-number">384</span>)

client.create_collection(name, schema=schema, consistency_level=<span class="hljs-string">"Strong"</span>)
<button class="copy-code-btn"></button></code></pre>
<p>L'assistant <code translate="no">load_data()</code> du dépôt télécharge le corpus complet depuis BEIR. Convertissez chaque document en une entité, générez son embedding avec le modèle actuel et insérez les enregistrements par lots :</p>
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
<p>Créez un index HNSW sur <code translate="no">vector_a</code> et chargez la collection. L'assistant créera également l'index du champ de remplacement à l'étape 2.</p>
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
<p>La collection est prête pour les recherches qui encodent les requêtes avec BGE-small-en-v1.5 et ciblent <code translate="no">vector_a</code>. Gardez cette paire pour répondre aux requêtes pendant la préparation du modèle de remplacement.</p>
<h2 id="Step-2-Add-the-replacement-vector-field" class="common-anchor-header">Étape 2 Ajouter le champ vectoriel de remplacement<button data-href="#Step-2-Add-the-replacement-vector-field" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>BGE-small-en-v1.5 produit des vecteurs à 384 dimensions ; BGE-base-en-v1.5 produit des vecteurs à 768 dimensions. Le modèle de remplacement a donc besoin de son propre champ et de son propre index. Écrire ses vecteurs dans <code translate="no">vector_a</code> échouerait à la validation des dimensions. Même lorsque les dimensions correspondent, les embeddings de modèles différents ne devraient généralement pas partager un espace de récupération.</p>
<p>Conservez <code translate="no">vector_a</code>, puis ajoutez <code translate="no">vector_b</code> et créez son index :</p>
<pre><code translate="no" class="language-bash">client.add_collection_field(
    name,
    field_name=<span class="hljs-string">"vector_b"</span>,
    data_type=DataType.FLOAT_VECTOR,
    dim=<span class="hljs-number">768</span>,
    nullable=<span class="hljs-literal">True</span>,
)
create_vector_index(<span class="hljs-string">"vector_b"</span>)
<button class="copy-code-btn"></button></code></pre>
<p>Les champs ajoutés doivent utiliser <code translate="no">nullable=True</code>. Les enregistrements existants n'ont pas encore de vecteur de modèle de remplacement, Milvus représente donc cette valeur comme <code translate="no">NULL</code>. L'ajout du champ n'exécute pas d'inférence d'embedding ; l'application doit calculer et écrire les vecteurs. Les requêtes utilisent toujours le modèle actuel et <code translate="no">vector_a</code>.</p>
<h2 id="Step-3-Backfill-the-replacement-vectors" class="common-anchor-header">Étape 3 Remplir les vecteurs de remplacement<button data-href="#Step-3-Backfill-the-replacement-vectors" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Lisez le texte source par lots, encodez-le avec BGE-base-en-v1.5 et écrivez les vecteurs dans <code translate="no">vector_b</code> en utilisant les clés primaires existantes. Définissez <code translate="no">partial_update=True</code> pour préserver le titre, le texte source et les valeurs <code translate="no">vector_a</code> omises de chaque opération d'upsert.</p>
<p>Si un autre système détient le texte source, récupérez-le là-bas et faites-le correspondre aux enregistrements Milvus par clé primaire.</p><pre><code translate="no" class="language-python">iterator = client.query_iterator(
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
<p>Après le premier lot, l’exemple inclut <code translate="no">vector_b</code> dans les champs chargés et actualise le chargement. L’expérience source vérifie que les enregistrements remplis lors du backfill peuvent être récupérés via ce champ, tandis que les enregistrements dont <code translate="no">vector_b</code> est encore <code translate="no">NULL</code> sont exclus des recherches sur ce champ.</p>
<p>L’évaluation utilise un corpus fixe. Dans une application en production, vous devez également synchroniser les documents créés ou modifiés pendant le backfill. Maintenez les vecteurs du modèle actuel à jour pendant toute la fenêtre de rollback, et confirmez que les vecteurs du modèle de remplacement ont bien rattrapé leur retard avant de basculer le trafic.</p>
<h2 id="Step-4-Validate-the-backfill-and-compare-retrieval" class="common-anchor-header">Étape 4 Valider le backfill et comparer la récupération<button data-href="#Step-4-Validate-the-backfill-and-compare-retrieval" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Avant d’envoyer du trafic vers le modèle de remplacement, confirmez que tous les vecteurs requis ont été écrits, que la synchronisation incrémentale est terminée, que le nouvel index est prêt et que <code translate="no">vector_b</code> est chargé. Recherchez dans le nouveau champ pour vérifier la récupération. Le script complet vérifie également le texte stocké et les vecteurs, enregistrement par enregistrement. Continuez à utiliser le modèle actuel si l’un des contrôles échoue.</p>
<p>L’extrait suivant effectue un flush de la collection, actualise le chargement et attend jusqu’à 180 secondes que l’index du champ de remplacement soit prêt :</p>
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
<p>Un état d’index prêt ne confirme pas en soi que chaque document possède un vecteur de remplacement. Effectuez les vérifications du backfill avant d’évaluer ou de basculer le trafic.</p>
<h3 id="Evaluate-both-models-on-the-same-queries" class="common-anchor-header">Évaluer les deux modèles sur les mêmes requêtes</h3><p>L’expérience compare deux métriques sur l’ensemble des 300 requêtes de test SciFact :</p>
<ul>
<li><strong>Recall@10</strong> mesure la proportion de documents pertinents récupérés dans les 10 premiers résultats.</li>
<li><strong>nDCG@10</strong> prend en compte à la fois la pertinence et la position dans le classement de ces résultats.</li>
</ul>
<p>Les deux métriques sont moyennées sur toutes les requêtes. Encodez chaque requête avec le modèle qui a généré les vecteurs de documents du champ cible. Pour le modèle de remplacement, appelez <code translate="no">encode_queries()</code> avec le texte brut de la requête ; il applique l’instruction configurée à l’initialisation, ne préfixez donc pas l’instruction une nouvelle fois.</p>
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
<p>Pour la référence, encodez les mêmes requêtes avec <code translate="no">model_a</code> et recherchez dans <code translate="no">vector_a</code>. Le script complet calcule les métriques et enregistre les jugements de pertinence, les identifiants de documents récupérés et les résultats par requête, ce qui vous permet d’inspecter les améliorations et les régressions individuelles.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/milvus_3_0_embedding_model_migration_2_b2ef943fcd.png" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p align="center">Figure 2. Qualité de la récupération sur SciFact avant et après la mise à niveau du modèle.
</p><p>Dans l’expérience source, Recall@10 est passé de 0.8362 à 0.8742, et nDCG@10 de 0.7127 à 0.7404. Ces résultats valent pour ce corpus, cet ensemble de requêtes et cette configuration. Évaluez le modèle de remplacement sur votre propre charge de travail avant de basculer le trafic de production.</p>
<h2 id="Step-5-Shift-traffic-and-retain-rollback" class="common-anchor-header">Étape 5 Basculer le trafic et conserver le rollback<button data-href="#Step-5-Shift-traffic-and-retain-rollback" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Une fois la validation réussie, envoyez une petite part des requêtes au modèle de remplacement. Surveillez la qualité de la récupération, la latence et les taux d’erreur avant d’augmenter cette part. Pendant la période d’observation, gardez le modèle actuel disponible pour l’inférence et maintenez ses vecteurs de documents à jour.</p>
<p>Liez chaque modèle à son champ de vecteurs cible comme une version de récupération. Résolvez cette paire au début d’une requête et utilisez-la pour l’encodage de la requête et la recherche, afin qu’un changement de route par défaut ne puisse pas modifier la configuration d’une requête en cours d’exécution.</p>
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
<p>L’interface HTTP de l’expérience accepte une version explicite. Définir <code translate="no">version</code> sur <code translate="no">"B"</code> sélectionne BGE-base-en-v1.5 et <code translate="no">vector_b</code> :</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/search \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"query":"0-dimensional biomaterials show inductive properties.","version":"B"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>Le serveur HTTP ne s’exécute que pendant que le script d’expérience est actif. Ces commandes illustrent son interface ; des changements manuels de routage pendant une exécution automatisée peuvent interférer avec l’expérience.</p>
<p>L’expérience vérifie le routage mixte avec 30 requêtes : 6 utilisent le modèle de remplacement et 24 le modèle actuel. Cela vérifie le comportement du routage en cas de faible concurrence ; cela n’établit pas la disponibilité en production ni ne mesure la qualité de la récupération avec de vrais utilisateurs.</p>
<p>En production, attribuez le trafic de manière cohérente par utilisateur, locataire ou session. Lorsque le déploiement progressif passe la validation, définissez la version de récupération de remplacement comme valeur par défaut :</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/route \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"version":"B"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>Si la qualité de la récupération, la latence ou les taux d’erreur sont inférieurs aux attentes pendant la période d’observation, ramenez les requêtes suivantes vers le modèle actuel :</p>
<pre><code translate="no" class="language-bash">curl http://localhost:8080/route \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"version":"A"}'</span>
<button class="copy-code-btn"></button></code></pre>
<p>Conservez les deux champs de vecteurs, corrigez le problème et répétez la validation de l’étape 4 avant de réessayer la bascule.</p>
<h2 id="Step-6-Remove-the-old-vector-field" class="common-anchor-header">Étape 6 Supprimer l’ancien champ de vecteurs<button data-href="#Step-6-Remove-the-old-vector-field" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Après la période d’observation, confirmez que le rollback n’est plus nécessaire. Routez toutes les requêtes vers le modèle de remplacement, cessez d’écrire les vecteurs du modèle actuel et attendez que toutes les requêtes en cours d’exécution utilisant le modèle actuel soient terminées. Supprimez ensuite <code translate="no">vector_a</code> :</p>
<pre><code translate="no" class="language-bash">client.drop_collection_field(name, field_name=<span class="hljs-string">"vector_a"</span>)
<span class="hljs-built_in">print</span>(client.describe_collection(name))
<span class="hljs-built_in">print</span>(client.list_indexes(name))
<button class="copy-code-btn"></button></code></pre>
<p>Vérifiez que <code translate="no">describe_collection()</code> ne liste plus <code translate="no">vector_a</code> et que <code translate="no">list_indexes()</code> ne liste plus <code translate="no">vector_a_hnsw</code>. Dans l’expérience source, la suppression a retiré le champ et son index associé tout en préservant <code translate="no">vector_b</code>, les identifiants de documents, les titres et le texte source. Les nouveaux enregistrements contenant uniquement les vecteurs du modèle de remplacement sont restés interrogeables.</p>
<p>La suppression du champ met fin au chemin de rollback simple : modifier uniquement la route ne peut plus restaurer la récupération via le modèle actuel. L’expérience utilise un intervalle d’observation fixe sous faible concurrence ; un déploiement en production a besoin d’un comptage des requêtes ou d’un mécanisme de drainage pour confirmer que les requêtes de l’ancienne version sont terminées.</p>
<p>L’espace physique dans le stockage objet est récupéré plus tard par des processus en arrière-plan. Pendant la migration, prévoyez du budget pour les deux ensembles de vecteurs et d’index, ainsi que le coût supplémentaire d’inférence d’embedding.</p>
<h2 id="Complete-the-migration" class="common-anchor-header">Finaliser la migration<button data-href="#Complete-the-migration" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>La migration est terminée lorsque les recherches utilisent BGE-base-en-v1.5 avec <code translate="no">vector_b</code>, que les nouvelles écritures alimentent ce champ et que l’ancien champ et l’index inutilisé ont été supprimés. Garder les deux versions de récupération disponibles pendant le backfill, l’évaluation et le déploiement vous laisse le temps de valider le remplacement avant de vous y engager. Utilisez la même séquence avec un corpus et un ensemble de requêtes représentatifs lorsque vous planifiez votre propre mise à niveau de modèle.</p><h2 id="References" class="common-anchor-header">Références<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p><a href="https://github.com/JackLCL/milvus-embedding-model-migration">Instructions complètes pour l'expérience et la reproduction</a></p>
<p><a href="https://github.com/milvus-io/milvus-model">Bibliothèque d'intégration de modèles Milvus</a></p>
<p><a href="https://github.com/beir-cellar/beir">BEIR et le jeu de données SciFact</a></p>
<p><a href="https://huggingface.co/BAAI/bge-base-en-v1.5">Spécifications du modèle BGE et instructions d'utilisation</a></p>
<p><a href="https://milvus.io/docs/add-fields-to-an-existing-collection.md">Modifications du schéma de collection dans Milvus</a></p>
<p><a href="https://milvus.io/docs/upsert-entities.md">Mises à jour partielles dans Milvus</a></p>
