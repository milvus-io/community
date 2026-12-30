---
id: agent-memory-dreaming-retrieval.md
title: >-
  Mémoire des agents après l'essai « Dreaming » d'Anthropic : ce qui change pour
  la récupération
author: James Luan
date: 2026-11-26T00:00:00.000Z
cover: assets.zilliz.com/agent_memory_after_c5533aa574.png
tag: Tutorials
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: >-
  agent memory, claude dreaming, agent memory vs rag, memory for ai agents,
  agent memory vector database, claude managed agents memory
meta_title: |
  Agent Memory and Dreaming: What It Means for Retrieval
desc: >-
  L'essai d'Anthropic sur la mémoire des agents divise la mémoire en quatre
  couches et montre que les wikis organisés associés à la recherche surpassent
  la recherche seule. Ce que cela signifie pour les piles de récupération.
origin: 'https://milvus.io/blog/agent-memory-dreaming-retrieval.md'
---
<p><strong>La mémoire d’agent</strong> est ce qu’un agent apprend de son propre travail et conserve entre les sessions. L’essai d’Anthropic du 6 novembre 2026 la divise en quatre couches (transcriptions, notes, représentations, contexte injecté) plus un passage hors ligne de « rêve » qui les organise. Son résultat principal pour les concepteurs de systèmes de recherche : une mémoire organisée combinée à la recherche a obtenu un score plus élevé que la recherche seule.</p>
<p><em>Dernière mise à jour : novembre 2026</em></p>
<h2 id="Key-takeaways" class="common-anchor-header">Points clés à retenir<button data-href="#Key-takeaways" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li>L’essai d’Anthropic « <a href="https://www.anthropic.com/research/components-of-agent-memory">Les composants de la mémoire d’agent</a> » (6 novembre 2026) définit une hiérarchie de mémoire à quatre couches et exclut les mises à jour de poids, l’apprentissage en contexte et la compaction de la « mémoire d’agent ».</li>
<li>Sur un corpus documentaire d’environ 350 000 fichiers, un wiki rêvé associé à la recherche a satisfait 61 % des critères notés, contre 53 % pour la recherche seule, et a utilisé environ 20 000 tokens de moins par question (Anthropic, 6 novembre 2026).</li>
<li>La recherche n’a pas disparu. La meilleure configuration de l’essai conservait une couche de recherche sous les couches organisées.</li>
<li>Le rêve est une véritable API : un traitement asynchrone sur un magasin de mémoire et de 1 à 100 sessions passées, en aperçu de recherche sur l’API Claude (<a href="https://platform.claude.com/docs/en/managed-agents/dreams">Documentation Anthropic</a>, consultée le 19 novembre 2026).</li>
<li>Si vous construisez le vôtre, Milvus peut être le seul magasin : une collection d’événements en ajout seul que vous fouillez pour les détails, une collection wiki que vous interrogez pour l’orientation, et un traitement Spark qui reconstruit le wiki hors ligne. La conception est décrite ci-dessous.</li>
</ul>
<h2 id="What-did-Anthropic-actually-publish" class="common-anchor-header">Qu’est-ce qu’Anthropic a réellement publié ?<button data-href="#What-did-Anthropic-actually-publish" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Anthropic a publié un essai d’ingénierie, et non un nouveau modèle. Rédigé par Lance Martin et daté du 6 novembre 2026, il explique comment les fonctionnalités de mémoire de Claude s’assemblent et rapporte des expériences sur plusieurs référentiels. La fonctionnalité de rêve elle-même avait été annoncée plus tôt, à Code with Claude en mai 2026 (<a href="https://siliconangle.com/?p=748056">SiliconANGLE, 6 mai 2026</a>) ; l’essai de novembre est ce qui a rendu publics la conception et les chiffres.</p>
<p>Sa définition est volontairement étroite : ni ajustement fin, ni apprentissage en contexte, ni compaction (résumés qui remplacent les tours plus anciens dans une fenêtre de contexte vierge).</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-1.png" alt="A four-layer pyramid: transcripts at the base, then memory notes, memory representations such as a wiki, and injected context at the top, with a dreaming process that reads transcripts and rewrites the upper layers" class="doc-image" id="a-four-layer-pyramid:-transcripts-at-the-base,-then-memory-notes,-memory-representations-such-as-a-wiki,-and-injected-context-at-the-top,-with-a-dreaming-process-that-reads-transcripts-and-rewrites-the-upper-layers">
    <span>Une pyramide à quatre couches : les transcriptions à la base, puis les notes de mémoire, les représentations de mémoire telles qu’un wiki, et le contexte injecté au sommet, avec un processus de rêve qui lit les transcriptions et réécrit les couches supérieures</span>
  </span>

<em>Figure 1. La hiérarchie de mémoire décrite dans l’essai d’Anthropic. Les largeurs des couches sont illustratives.</em></p>
<h2 id="What-are-the-four-layers-of-agent-memory" class="common-anchor-header">Quelles sont les quatre couches de la mémoire d’agent ?<button data-href="#What-are-the-four-layers-of-agent-memory" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Les quatre couches vont du brut et volumineux à l’organisé et compact. De bas en haut :</p><ol>
<li><strong>Transcriptions.</strong> Un journal d’événements consultable de ce que l’agent a fait.</li>
<li><strong>Notes de mémoire.</strong> Observations saillantes que l’agent écrit pendant une session, généralement sous forme de fichiers dans un dossier ou un espace mémoire.</li>
<li><strong>Représentations de mémoire.</strong> Formes structurées construites à partir de notes, comme un wiki de pages liées.</li>
<li><strong>Contexte injecté.</strong> Une petite couche chargée dans chaque nouvelle session afin que l’agent n’ait jamais à la rechercher. L’essai note que la mémoire automatique de Claude Code ne charge que les 200 premières lignes ou 25 Ko de <code translate="no">MEMORY.md</code>.</li>
</ol>
<p><strong>Le rêve</strong> est le processus qui relie les couches. Entre les sessions, Claude relit les transcriptions et les notes existantes, corrige les notes qui se sont révélées erronées, construit des représentations et promeut ce qui compte dans le contexte injecté. L’essai attribue l’idée aux recherches sur le calcul pendant le sommeil menées par Letta et l’UC Berkeley (<a href="https://arxiv.org/abs/2504.13171">arXiv 2504.13171</a>).</p>
<h2 id="Does-curated-memory-beat-search" class="common-anchor-header">La mémoire organisée bat-elle la recherche ?<button data-href="#Does-curated-memory-beat-search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Dans les tâches propres à l’essai, la mémoire organisée associée à la recherche bat la recherche seule, et la mémoire organisée seule l’a parfois fait aussi. Les chiffres ci-dessous proviennent d’Anthropic, tirés de l’essai du 6 novembre ; l’essai ne publie pas d’intervalles de confiance, et certaines comparaisons proviennent d’un petit nombre d’exécutions.</p>
<table>
<thead>
<tr><th>Tâche (Anthropic, 6 nov. 2026)</th><th>Recherche seule</th><th>Mémoire organisée</th><th>Mémoire + recherche</th></tr>
</thead>
<tbody>
<tr><td>Documents Stainless, ~350K fichiers (~420M jetons), 25 questions</td><td>53 %</td><td>48 % (wiki après 128 sessions de rêve ; 13 % au début)</td><td><strong>61 %</strong>, ~20K jetons de moins par question</td></tr>
<tr><td>Tâche de fusion Harvey LAB, questions multi-documents</td><td>73 %</td><td><strong>87 %</strong> (wiki)</td><td>non rapporté</td></tr>
<tr><td>Tâche de base de données CL-Bench, récompense moyenne Opus 5.5</td><td>0.655 (sans mémoire)</td><td><strong>0.838</strong> (avec mémoire)</td><td>n/a</td></tr>
</tbody>
</table><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-2.png" alt="Horizontal bar chart drawn to scale: on Stainless docs, wiki before dreaming 13%, wiki after 128 dreams 48%, search alone 53%, wiki plus search 61%; on Harvey LAB, search alone 73%, wiki 87%" class="doc-image" id="horizontal-bar-chart-drawn-to-scale:-on-stainless-docs,-wiki-before-dreaming-13%,-wiki-after-128-dreams-48%,-search-alone-53%,-wiki-plus-search-61%;-on-harvey-lab,-search-alone-73%,-wiki-87%">
    <span>Diagramme à barres horizontales à l'échelle : sur la documentation Stainless, wiki avant le rêve 13%, wiki après 128 rêves 48%, recherche seule 53%, wiki plus recherche 61%; sur Harvey LAB, recherche seule 73%, wiki 87%</span>
  </span>

<em>Figure 2. Scores rapportés dans l'essai d'Anthropic, à l'échelle.</em></p>
<h2 id="Is-agent-memory-the-same-as-RAG" class="common-anchor-header">La mémoire d'agent est-elle la même que le RAG ?<button data-href="#Is-agent-memory-the-same-as-RAG" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Non, mais ils partagent l'étape de récupération. <a href="https://zilliz.com/learn/Retrieval-Augmented-Generation">RAG</a> récupère à partir d'un corpus écrit par quelqu'un d'autre ; la mémoire de l'agent récupère ce que l'agent a écrit sur son propre travail, et ajoute un chemin d'écriture et une étape de curation.</p><p>L’essai garde la recherche dans le tableau (transcriptions consultables et recherche dans le meilleur résultat Stainless) mais ne dit <strong>pas</strong> comment fonctionne cette recherche. Il mentionne la recherche de fichiers, de texte et de transcriptions, et ne mentionne jamais les embeddings ni la recherche vectorielle. Les magasins de mémoire gérés par Anthropic sont montés dans le bac à sable de l’agent en tant que répertoire sous <code translate="no">/mnt/memory/</code> et lus avec les outils de fichiers standard de l’agent (<a href="https://platform.claude.com/docs/en/managed-agents/memory">documentation sur la mémoire</a>, consultée le 19 novembre 2026). Ainsi, toute affirmation selon laquelle « Anthropic utilise la recherche vectorielle pour la mémoire » doit être considérée comme non étayée.</p><h2 id="How-do-you-build-agent-memory-on-Milvus" class="common-anchor-header">Comment construire la mémoire d’un agent sur Milvus ?<button data-href="#How-do-you-build-agent-memory-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Les mémoires gérées d’Anthropic sont des fichiers dans un bac à sable. Une mémoire auto-construite n’a pas besoin de fichiers du tout : Milvus peut être le seul stockage, pour l’historique brut et pour le wiki organisé. La conception ci-dessous utilise deux collections et deux façons de les rechercher : <strong>rechercher dans le wiki pour l’orientation, grep dans le journal des événements pour les détails.</strong> Il s’agit d’une conception de référence, pas d’un système benchmarké ; les seuils appelés points de départ nécessitent un réglage sur vos propres données.</p>
<h3 id="Architecture" class="common-anchor-header">Architecture</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-3.png" alt="Architecture: an agent session searches a memory_wiki collection (an alias pointing to the live version) for direction and greps a memory_events collection for exact details, and appends turns, tool calls and notes to memory_events; an offline Spark dream job reads a snapshot of memory_events, bulk imports a new wiki version, and switches the alias" class="doc-image" id="architecture:-an-agent-session-searches-a-memory_wiki-collection-(an-alias-pointing-to-the-live-version)-for-direction-and-greps-a-memory_events-collection-for-exact-details,-and-appends-turns,-tool-calls-and-notes-to-memory_events;-an-offline-spark-dream-job-reads-a-snapshot-of-memory_events,-bulk-imports-a-new-wiki-version,-and-switches-the-alias">
    <span>Architecture : une session d’agent recherche dans une collection memory_wiki (un alias pointant vers la version en direct) pour s’orienter, et fait un grep dans une collection memory_events pour obtenir des détails exacts, et ajoute des tours, des appels d’outils et des notes à memory_events ; une tâche de rêve Spark hors ligne lit un instantané de memory_events, importe en masse une nouvelle version du wiki et bascule l’alias.</span>
  </span>

<em>Figure 3. Deux collections, deux façons de rechercher, une seule tâche hors ligne. Conceptuel.</em></p>
<ul>
<li><strong><code translate="no">memory_events</code></strong> est la base brute : chaque tour, appel d’outil et note, en ajout uniquement. C’est la source de vérité.</li>
<li><strong><code translate="no">memory_wiki</code></strong> est ce que produit le rêve : une page par sujet plus quelques faits injectés. Les sessions le lisent via un <a href="https://milvus.io/docs/manage-aliases.md">alias</a> qui pointe vers la version actuelle.</li>
<li><strong>En ligne</strong>, une session ajoute à <code translate="no">memory_events</code>, recherche dans le wiki pour trouver le bon sujet, et fait un grep dans les événements pour des détails exacts.</li>
<li><strong>Hors ligne</strong>, une tâche de rêve lit un instantané de <code translate="no">memory_events</code>, construit une nouvelle version du wiki comme nouvelle collection, et bascule l’alias. Les sessions n’attendent jamais.</li>
</ul>
<h3 id="Schema-two-collections" class="common-anchor-header">Schéma : deux collections</h3><p><code translate="no">memory_events</code>, écrit en ligne, jamais modifié :</p>
<table>
<thead>
<tr><th>Champ</th><th>Type</th><th>Objectif</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">event_id</code></td><td>VARCHAR, clé primaire</td><td>Unique par événement</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR, <a href="https://milvus.io/docs/use-partition-key.md">clé de partition</a></td><td>Un locataire par agent ou utilisateur ; chaque requête filtre dessus</td></tr>
<tr><td><code translate="no">session_id</code></td><td>VARCHAR</td><td>Session à laquelle appartient l’événement</td></tr>
<tr><td><code translate="no">created_at</code></td><td>INT64</td><td>Millisecondes epoch ; fenêtres temporelles et ordre</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">turn</code>, <code translate="no">tool_call</code> ou <code translate="no">note</code></td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR, analyseur et correspondance activés</td><td>Le contenu ; entrée pour BM25, correspondance par mots-clés (<code translate="no">TEXT_MATCH</code> nécessite à la fois <code translate="no">enable_analyzer</code> et <code translate="no">enable_match</code>) et correspondance par sous-chaîne</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td>Embedding de <code translate="no">text</code></td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>Généré par la <a href="https://milvus.io/docs/full-text-search.md">fonction BM25</a> de Milvus à partir de <code translate="no">text</code></td></tr>
<tr><td><code translate="no">meta</code></td><td><a href="https://milvus.io/docs/json-field-overview.md">JSON</a></td><td>Nom de l’outil, code de sortie, chemins de fichiers, codes d’erreur</td></tr>
</tbody>
</table>
<p><code translate="no">memory_wiki_&lt;run&gt;</code>, écrit par une exécution de rêve, en lecture seule ensuite :</p><table>
<thead>
<tr><th>Champ</th><th>Type</th><th>Objectif</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">page_id</code></td><td>VARCHAR, clé primaire</td><td>Stable par sujet, donc une page conserve son id à travers les versions</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR, clé de partition</td><td>Même frontière de locataire que les événements</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">wiki</code> (une page thématique) ou <code translate="no">injected</code> (un court fait chargé au démarrage de la session)</td></tr>
<tr><td><code translate="no">title</code>, <code translate="no">text</code></td><td>VARCHAR</td><td>La page ; <code translate="no">text</code> a l'analyseur activé</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>vecteurs</td><td>Embedding et BM25 de la page, pour la recherche hybride</td></tr>
<tr><td><code translate="no">source_event_ids</code></td><td>TABLEAU de VARCHAR</td><td>Événements sur lesquels la page s'appuie : le chemin du résumé jusqu'aux preuves</td></tr>
<tr><td><code translate="no">support_count</code>, <code translate="no">session_count</code>, <code translate="no">last_seen_at</code></td><td>INT64</td><td>Combien de preuves, issues de combien de sessions, et leur fraîcheur</td></tr>
<tr><td><code translate="no">dream_run_id</code></td><td>VARCHAR</td><td>Quelle exécution a produit cette version</td></tr>
</tbody>
</table>
<p>Index : un index vectoriel sur <code translate="no">dense</code> et un index inversé sparse sur <code translate="no">sparse</code> dans les deux collections ; sur <code translate="no">memory_events</code>, un <a href="https://milvus.io/docs/ngram.md">index NGRAM</a> sur <code translate="no">text</code> pour les correspondances partielles, et des index scalaires sur <code translate="no">kind</code> et <code translate="no">created_at</code>.</p>
<p>Pourquoi deux collections plutôt qu'une avec un champ de couche :</p>
<ul>
<li><strong>Cycles de vie différents.</strong> Les événements arrivent un par un, toute la journée. Le wiki est recalculé en masse. Les garder séparés signifie qu'une réécriture de dream ne concurrence jamais les écritures en direct.</li>
<li><strong>Publication et rollback atomiques.</strong> Chaque exécution écrit une nouvelle collection wiki complète ; l'alias n'est déplacé qu'après la réussite des vérifications, et la version précédente reste disponible pour le rollback.</li>
<li><strong>Le journal brut reste immuable.</strong> Rien dans <code translate="no">memory_events</code> ne doit être marqué ou réécrit après un dream. Les événements absorbés par une page sont enregistrés une seule fois, dans <code translate="no">source_event_ids</code>.</li>
<li><strong>Cela correspond à la façon dont les moteurs par lots écrivent dans Milvus.</strong> L'import en masse d'une nouvelle collection est le résultat naturel d'un job Spark, et bien moins coûteux que des mises à jour ligne par ligne.</li>
</ul>
<h3 id="Write-path" class="common-anchor-header">Chemin d'écriture</h3><p>Seul <code translate="no">memory_events</code> est écrit en ligne. Chaque tour et appel d'outil devient une ligne (les sorties d'outil longues sont découpées en morceaux), et une note est une ligne avec <code translate="no">kind = note</code>. Votre application calcule <code translate="no">dense</code> au moment de l'écriture ; Milvus calcule le vecteur BM25 et maintient l'index NGRAM, de sorte qu'un nouveau code d'erreur ou chemin de fichier est interrogeable par grep dès que la ligne arrive. Les notes ne sont pas dédupliquées à l'écriture ; c'est le travail du dream job, ce qui maintient le chemin critique comme une simple insertion.</p>
<h3 id="Search-the-wiki-for-direction-grep-for-details" class="common-anchor-header">Recherche : le wiki pour l'orientation, grep pour les détails</h3><p>Les deux collections répondent à des questions différentes, et un agent utilise les deux.</p>
<p><strong>Cherchez dans le wiki pour l'orientation.</strong> « Que savons-nous des versions ? » ou « qu'est-ce qui est lié à cet échec ? » est une question sémantique. Une <a href="https://milvus.io/docs/multi-vector-search.md">recherche hybride</a> sur <code translate="no">memory_wiki</code> (dense plus BM25, fusionnée avec le <a href="https://milvus.io/docs/rrf-ranker.md">classement RRF</a>) renvoie les pages thématiques appropriées, et les autres pages les plus proches montrent ce qui est lié. Chaque résultat contient <code translate="no">source_event_ids</code> : là où se trouvent les preuves.</p>
<p><strong>Grep les événements pour les détails.</strong> « Qu'a exactement imprimé le signataire ? » ou « quelle commande l'a corrigé ? » nécessite le texte original, pas un résumé. Sur <code translate="no">memory_events</code>, il s'agit de filtrage, pas de similarité :</p>
<ul>
<li><a href="https://milvus.io/docs/keyword-match.md">correspondance de mots-clés</a> (<code translate="no">TEXT_MATCH</code>) pour des jetons entiers tels que <code translate="no">E1042</code> ;</li>
<li>les motifs <code translate="no">LIKE</code>, accélérés par l'index NGRAM, pour des fragments comme une partie d'un chemin ou d'un nom de fonction ;</li>
<li>les <a href="https://milvus.io/docs/json-field-overview.md">filtres JSON</a> sur <code translate="no">meta</code>, par exemple uniquement les appels d'outil échoués ;</li>
<li>les intervalles de temps et <code translate="no">session_id</code>, renvoyés dans l'ordre chronologique.</li>
</ul>
<p><strong>Combinez-les.</strong> Une récupération typique recherche d'abord dans le wiki, puis fait un grep uniquement dans les événements que cette page cite, ou les sessions qui les entourent. Le wiki indique à l'agent où chercher ; grep lit ce qui s'est réellement passé. Si le wiki n'a encore rien (un sujet plus récent que le dernier rêve), l'agent fait un grep et une recherche hybride directement dans les événements récents. Les faits injectés ne sont pas du tout recherchés ; ils sont chargés au début de la session avec un simple filtre sur <code translate="no">kind == "injected"</code>.</p><p>Cela reflète la meilleure configuration de l'essai : une mémoire organisée au-dessus, avec une recherche sur la matière première en dessous. Un résumé peut être obsolète ou erroné ; les événements sont ce qui s'est réellement passé. Nous n'avons pas encore mesuré la contribution de chaque partie sur de véritables transcriptions d'agents, considérez donc cette répartition comme un point de départ à tester sur votre propre charge de travail.</p>
<h3 id="Running-dreaming-offline-with-Spark" class="common-anchor-header">Exécuter le dreaming hors ligne avec Spark</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-4.png" alt="One dream run as a Spark job: read an events snapshot and the current wiki, cluster per agent, analyze topics, write pages with an LLM, verify each claim against the cited events, then bulk import a new wiki collection and switch the alias" class="doc-image" id="one-dream-run-as-a-spark-job:-read-an-events-snapshot-and-the-current-wiki,-cluster-per-agent,-analyze-topics,-write-pages-with-an-llm,-verify-each-claim-against-the-cited-events,-then-bulk-import-a-new-wiki-collection-and-switch-the-alias">
    <span>Une exécution de rêve en tant que tâche Spark : lire un instantané des événements et le wiki actuel, regrouper par agent, analyser les sujets, écrire des pages avec un LLM, vérifier chaque affirmation par rapport aux événements cités, puis importer en masse une nouvelle collection wiki et basculer l'alias.</span>
  </span>

<em>Figure 4. Une exécution de rêve en tant que tâche Spark. Conceptuel.</em></p>
<p>Le rêve est un travail par lots sur une grande table, ce à quoi Spark est destiné. Le <a href="https://milvus.io/docs/integrate_with_spark.md">connecteur Spark pour Milvus</a> lit une collection dans un DataFrame et réécrit les DataFrames via l'import en masse, y compris vers Zilliz Cloud, avec une configuration Databricks documentée. Une exécution :</p><ol>
<li><strong>Lecture.</strong> Charger un instantané de <code translate="no">memory_events</code> depuis la dernière exécution, ainsi que la version actuelle du wiki, dans des DataFrames. La tâche travaille sur une copie figée, afin que les sessions en direct continuent d'écrire.</li>
<li><strong>Regroupement.</strong> Pour chaque agent, regrouper les vecteurs d'événements avec Spark MLlib (par exemple k-means). Les événements proches d'une page wiki existante se rattachent au sujet de cette page au lieu d'en créer un nouveau ; les identifiants de pages restent ainsi stables.</li>
<li><strong>Analyse.</strong> Noter chaque sujet selon sa taille, sa récence et le nombre de sessions impliquées. Trouver les notes quasi dupliquées, ainsi que les paires proches mais contradictoires, comme deux correctifs différents pour la même erreur ; l'ordre chronologique et les preuves déterminent laquelle est à jour.</li>
<li><strong>Rédaction des pages.</strong> Pour chaque sujet modifié, appeler un LLM depuis les exécuteurs pour rédiger ou mettre à jour une page : ce qui est vrai actuellement, la marche à suivre, les échecs connus. Chaque affirmation cite les identifiants d'événements dont elle est issue.</li>
<li><strong>Vérification.</strong> Vérifier chaque affirmation par rapport aux événements qu'elle cite, avec le même grep qu'exécuterait un agent. Les affirmations sans preuve sont supprimées. C'est l'étape « corriger les notes par rapport aux transcriptions » que décrit l'essai.</li>
<li><strong>Publication.</strong> Générer les embeddings des pages, reporter les pages inchangées, écrire le résultat sous forme de nouvelle collection <code translate="no">memory_wiki_&lt;run&gt;</code> par import en masse, vérifier les nombres de lignes et quelques requêtes connues, puis basculer l'alias. Conserver la version précédente pour la restauration. Les faits les plus utilisés au fil des sessions deviennent des lignes <code translate="no">injected</code>, dans le cadre d'un budget fixe (l'équivalent chez Claude Code correspond aux 200 premières lignes ou 25 Ko de <code translate="no">MEMORY.md</code>).</li>
</ol>
<p>Planifiez-le chaque nuit, ou après un nombre défini de nouvelles sessions par agent. Chaque exécution ne recalcule que les agents ayant de nouveaux événements ; tout le reste est reporté. Tout moteur capable de lire un instantané de collection et d'importer en masse une nouvelle collection suit le même modèle ; nous utilisons Spark ici parce que son connecteur Milvus est public et documenté.</p>
<p>Surveillez la taille de ce que vous générez. Sur une tâche Harvey de l'essai d'Anthropic, le wiki a atteint 1,77 fois la taille de son corpus source ; plafonnez donc la longueur des pages et suivez le ratio wiki-événements par agent.</p><h2 id="Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="common-anchor-header">Faut-il utiliser le rêve géré d'Anthropic ou construire le vôtre ?<button data-href="#Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Utilisez le rêve géré si vous exécutez déjà Claude Managed Agents et souhaitez une curation sans posséder de pipeline. Construisez le vôtre si vous avez besoin d'un modèle différent, de votre propre recherche ou d'un contrôle sur le traitement des données. Les éléments qui permettent de trancher, extraits de la <a href="https://platform.claude.com/docs/en/managed-agents/dreams">documentation sur les rêves</a> d'Anthropic en date du 19 novembre 2026 :</p>
<table>
<thead>
<tr><th>Question</th><th>Rêve géré (Anthropic)</th><th>Construction personnalisée (par ex. Milvus + un job de rêve Spark)</th></tr>
</thead>
<tbody>
<tr><td>Statut</td><td>Aperçu de recherche ; accès sur demande</td><td>Ce que vous déployez</td></tr>
<tr><td>Entrées</td><td>Un store de mémoire plus 1 à 100 sessions</td><td>Tout ce que vous journalisez</td></tr>
<tr><td>Sortie</td><td>Un nouveau store de mémoire ; l'entrée n'est jamais modifiée</td><td>Votre choix ; conservez les anciennes versions pour le rollback</td></tr>
<tr><td>Durée d'exécution</td><td>De quelques minutes à quelques heures, asynchrone</td><td>Dépend de votre job</td></tr>
<tr><td>Coût</td><td>Tarifs standard de tokens pour le modèle choisi</td><td>Tokens du modèle plus stockage d'index et calcul</td></tr>
<tr><td>Gestion des données</td><td>Non éligible au ZDR sauf pour les agents gérés auto-hébergés ; non éligible à la HIPAA</td><td>Votre infrastructure, votre politique</td></tr>
<tr><td>Recherche dans la mémoire</td><td>Outils de fichiers dans le bac à sable ; aucun index vectoriel documenté</td><td>Recherche hybride sur le wiki, grep (mot-clé, sous-chaîne, filtres JSON) sur les événements</td></tr>
</tbody>
</table>
<p>La documentation contient également une recette de cookbook pour exécuter votre propre rêve. Les deux peuvent se combiner : un rêve géré ou exécuté par vos soins organise la mémoire, et Milvus rend chaque couche consultable.</p><h2 id="Try-it" class="common-anchor-header">Essayez-le<button data-href="#Try-it" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Prototypez le design complet sur <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a> dans Docker, ou sur un <a href="https://cloud.zilliz.com/signup">cluster Zilliz Cloud gratuit</a> (Zilliz Cloud est Milvus géré). Milvus Lite est trop limité ici : le design repose sur un index NGRAM et sur l'import en masse via Spark, qui nécessitent un déploiement serveur. Pour la base de données, voir <a href="https://github.com/milvus-io/milvus">Milvus sur GitHub</a> ; pour la tâche hors ligne, le <a href="https://milvus.io/docs/integrate_with_spark.md">guide du connecteur Spark</a>.</p>
<h2 id="FAQ" class="common-anchor-header">FAQ<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-agent-memory" class="common-anchor-header">Qu'est-ce que la mémoire d'agent ?</h3><p>La mémoire d'agent est la connaissance qu'un agent IA tire de son propre travail et conserve au fil des sessions. L'essai d'Anthropic du 6 novembre 2026 l'organise en quatre couches : les transcriptions consultables, les notes de mémoire rédigées par l'agent, les représentations structurées telles qu'un wiki, et un petit contexte injecté chargé au début de chaque session. Cela exclut le fine-tuning, l'apprentissage en contexte et la compaction.</p>
<h3 id="What-is-Claude-dreaming" class="common-anchor-header">Qu'est-ce que le rêve de Claude ?</h3><p>Le rêve est un processus hors ligne dans lequel Claude passe en revue les transcriptions de sessions passées et un magasin de mémoire existant, puis produit un magasin réorganisé : les doublons fusionnés, les entrées obsolètes ou contradictoires remplacées, et de nouvelles connaissances ajoutées. Dans l'API Claude, il s'agit d'une tâche asynchrone portant sur un magasin de mémoire et 1 à 100 sessions, en aperçu de recherche à compter de novembre 2026. Le magasin d'entrée n'est jamais modifié.</p>
<h3 id="Does-agent-memory-replace-RAG-or-vector-search" class="common-anchor-header">La mémoire d'agent remplace-t-elle la RAG ou la recherche vectorielle ?</h3><p>Pas selon les propres résultats d'Anthropic. Sur un corpus documentaire d'environ 350 000 fichiers, un wiki rêvé plus la recherche a satisfait 61 % des critères évalués contre 53 % pour la recherche seule, et le wiki seul a atteint 48 %. La mémoire organisée réduit la quantité de recherches que l'agent doit effectuer, mais le meilleur résultat conserve une couche de recherche sur le matériau brut.</p>
<h3 id="How-do-I-build-agent-memory-on-Milvus" class="common-anchor-header">Comment construire une mémoire d'agent sur Milvus ?</h3><p>Utilisez deux collections. Une collection <code translate="no">memory_events</code> à ajout uniquement conserve chaque tour, appel d'outil et note ; les agents y effectuent des recherches pour en extraire les détails exacts grâce à la correspondance de mots-clés, à la correspondance de sous-chaînes et aux filtres JSON. Une collection <code translate="no">memory_wiki</code> contient une page par sujet ; les agents la recherchent avec une recherche hybride dense et BM25 pour trouver une direction et des sujets connexes. Une tâche Spark hors ligne regroupe les événements, écrit et vérifie les pages wiki, les importe en masse comme nouvelle version de la collection et bascule un alias, afin que les sessions ne soient jamais bloquées et que chaque version puisse être restaurée.</p>
