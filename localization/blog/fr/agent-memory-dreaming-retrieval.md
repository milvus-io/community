---
id: agent-memory-dreaming-retrieval.md
title: >-
  Mémoire des agents : après l'essai « Dreaming » d'Anthropic, qu'est-ce qui
  change pour la récupération
author: James Luan
date: 2026-11-26T00:00:00.000Z
cover: ''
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
  Anthropic's essai sur la mémoire des agents divise la mémoire en quatre
  couches et montre que des wikis organisés plus la recherche surpassent la
  recherche seule. Ce que cela signifie pour les piles de récupération.
origin: 'https://milvus.io/blog/agent-memory-dreaming-retrieval.md'
---
<p><strong>La mémoire d'agent</strong> désigne ce qu'un agent apprend de son propre travail et conserve d'une session à l'autre. L'essai d'Anthropic du 6 novembre 2026 la divise en quatre couches (transcriptions, notes, représentations, contexte injecté) plus une passe « dreaming » hors ligne qui les organise. Son résultat principal pour les concepteurs de systèmes de recherche : la mémoire organisée combinée à la recherche a obtenu de meilleurs scores que la recherche seule.</p>
<p><em>Dernière mise à jour : novembre 2026</em></p>
<h2 id="Key-takeaways" class="common-anchor-header">Points à retenir<button data-href="#Key-takeaways" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li>L'essai d'Anthropic « <a href="https://www.anthropic.com/research/components-of-agent-memory">Les composants de la mémoire d'agent</a> » (6 novembre 2026) définit une hiérarchie de mémoire à quatre couches et exclut la mise à jour des poids, l'apprentissage en contexte et la compaction de « la mémoire d'agent ».</li>
<li>Sur un corpus de documentation d'environ 350 000 fichiers, un wiki « rêvé » associé à la recherche a satisfait 61 % des critères évalués, contre 53 % pour la recherche seule, et a utilisé environ 20 000 tokens de moins par question (Anthropic, 6 novembre 2026).</li>
<li>La recherche n'a pas disparu. La meilleure configuration de l'essai conservait une couche de recherche sous les couches organisées.</li>
<li>Le dreaming est une véritable API : une tâche asynchrone sur un stockage de mémoire et de 1 à 100 sessions passées, en avant-première de recherche sur l'API Claude (<a href="https://platform.claude.com/docs/en/managed-agents/dreams">documentation Anthropic</a>, consultée le 19 novembre 2026).</li>
<li>Si vous construisez votre propre système, Milvus peut être le seul stockage : une collection d'événements en ajout seul (append-only) que vous parcourez avec grep pour les détails, une collection wiki que vous recherchez pour l'orientation, et un job Spark qui reconstruit le wiki hors ligne. Le descriptif se trouve ci-dessous.</li>
</ul>
<h2 id="What-did-Anthropic-actually-publish" class="common-anchor-header">Qu'est-ce qu'Anthropic a réellement publié ?<button data-href="#What-did-Anthropic-actually-publish" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Anthropic a publié un essai d'ingénierie, pas un nouveau modèle. Écrit par Lance Martin et daté du 6 novembre 2026, il explique comment les fonctions de mémoire de Claude s'articulent et présente des expériences sur plusieurs benchmarks. La fonction dreaming elle-même avait été annoncée plus tôt, lors du Code with Claude en mai 2026 (<a href="https://siliconangle.com/?p=748056">SiliconANGLE, 6 mai 2026</a>) ; c'est l'essai de novembre qui a rendu publics la conception et les chiffres.</p>
<p>Sa définition est délibérément restreinte : pas de fine-tuning, pas d'apprentissage en contexte, et pas de compaction (des résumés qui remplacent les tours plus anciens dans une fenêtre de contexte neuve).</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-1.png" alt="A four-layer pyramid: transcripts at the base, then memory notes, memory representations such as a wiki, and injected context at the top, with a dreaming process that reads transcripts and rewrites the upper layers" class="doc-image" id="a-four-layer-pyramid:-transcripts-at-the-base,-then-memory-notes,-memory-representations-such-as-a-wiki,-and-injected-context-at-the-top,-with-a-dreaming-process-that-reads-transcripts-and-rewrites-the-upper-layers">
    <span>Une pyramide à quatre couches : les transcriptions à la base, puis les notes de mémoire, les représentations de mémoire comme un wiki, et le contexte injecté en haut, avec un processus de dreaming qui lit les transcriptions et réécrit les couches supérieures</span>
  </span>

<em>Figure 1. La hiérarchie de mémoire décrite dans l'essai d'Anthropic. Les largeurs de couches sont indicatives.</em></p>
<h2 id="What-are-the-four-layers-of-agent-memory" class="common-anchor-header">Quelles sont les quatre couches de la mémoire d'agent ?<button data-href="#What-are-the-four-layers-of-agent-memory" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Les quatre couches vont du brut et volumineux à l'organisé et compact. Du bas vers le haut :</p>
<ol>
<li><strong>Transcriptions.</strong> Un journal d'événements consultable de ce que l'agent a fait.</li>
<li><strong>Notes de mémoire.</strong> Observations saillantes que l'agent écrit pendant une session, généralement des fichiers dans un dossier ou un stockage de mémoire.</li>
<li><strong>Représentations de mémoire.</strong> Formes structurées construites à partir des notes, comme un wiki de pages liées.</li>
<li><strong>Contexte injecté.</strong> Une petite couche chargée dans chaque nouvelle session pour que l'agent n'ait jamais à la rechercher. L'essai note que la mémoire automatique de Claude Code ne charge que les 200 premières lignes ou 25 Ko de <code translate="no">MEMORY.md</code>.</li>
</ol>
<p><strong>Le dreaming</strong> est le processus qui relie les couches. Entre les sessions, Claude relit les transcriptions et les notes existantes, corrige les notes qui se sont révélées erronées, construit des représentations et fait remonter ce qui compte dans le contexte injecté. L'essai attribue l'idée à la recherche sur le calcul pendant le sommeil de Letta et de l'UC Berkeley (<a href="https://arxiv.org/abs/2504.13171">arXiv 2504.13171</a>).</p>
<h2 id="Does-curated-memory-beat-search" class="common-anchor-header">La mémoire organisée bat-elle la recherche ?<button data-href="#Does-curated-memory-beat-search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Sur les tâches de l'essai lui-même, la mémoire organisée plus la recherche a battu la recherche seule, et la mémoire organisée seule l'a parfois fait aussi. Les chiffres ci-dessous proviennent d'Anthropic, tirés de l'essai du 6 novembre ; l'essai ne publie pas d'intervalles de confiance, et certaines comparaisons viennent d'un petit nombre d'exécutions.</p>
<table>
<thead>
<tr><th>Tâche (Anthropic, 6 nov. 2026)</th><th>Recherche seule</th><th>Mémoire organisée</th><th>Organisée + recherche</th></tr>
</thead>
<tbody>
<tr><td>Docs Stainless, ~350K fichiers (~420M tokens), 25 questions</td><td>53 %</td><td>48 % (wiki après 128 sessions de dreaming ; 13 % au début)</td><td><strong>61 %</strong>, ~20K tokens de moins par question</td></tr>
<tr><td>Tâche de fusion Harvey LAB, questions multi-documents</td><td>73 %</td><td><strong>87 %</strong> (wiki)</td><td>non rapporté</td></tr>
<tr><td>Tâche de base de données CL-Bench, récompense moyenne Opus 5.5</td><td>0,655 (sans mémoire)</td><td><strong>0,838</strong> (avec mémoire)</td><td>N/A</td></tr>
</tbody>
</table>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-2.png" alt="Horizontal bar chart drawn to scale: on Stainless docs, wiki before dreaming 13%, wiki after 128 dreams 48%, search alone 53%, wiki plus search 61%; on Harvey LAB, search alone 73%, wiki 87%" class="doc-image" id="horizontal-bar-chart-drawn-to-scale:-on-stainless-docs,-wiki-before-dreaming-13%,-wiki-after-128-dreams-48%,-search-alone-53%,-wiki-plus-search-61%;-on-harvey-lab,-search-alone-73%,-wiki-87%">
    <span>Diagramme à barres horizontales à l'échelle : sur les docs Stainless, wiki avant dreaming 13 %, wiki après 128 dreams 48 %, recherche seule 53 %, wiki plus recherche 61 % ; sur Harvey LAB, recherche seule 73 %, wiki 87 %</span>
  </span>

<em>Figure 2. Scores rapportés dans l'essai d'Anthropic, dessinés à l'échelle.</em></p>
<p>Deux réserves du même essai : sur une autre tâche Harvey, le wiki est passé à 1,77 fois la taille de son corpus source (203 Ko contre 115 Ko), et le fait de n'enregistrer que les échecs a réduit le gain CL-Bench d'Opus 5 de 0,234. Ce que l'agent choisit d'écrire a de l'importance.</p>
<h2 id="Is-agent-memory-the-same-as-RAG" class="common-anchor-header">La mémoire d'agent est-elle la même chose que le RAG ?<button data-href="#Is-agent-memory-the-same-as-RAG" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Non, mais ils partagent l'étape de recherche. Le <a href="https://zilliz.com/learn/Retrieval-Augmented-Generation">RAG</a> effectue la recherche dans un corpus écrit par quelqu'un d'autre ; la mémoire d'agent effectue la recherche dans ce que l'agent a écrit sur son propre travail, et ajoute un chemin d'écriture et une étape de curation.</p>
<p>L'essai garde la recherche dans le tableau (transcriptions consultables, et recherche dans le meilleur résultat Stainless) mais ne dit <strong>pas</strong> comment cette recherche fonctionne. Il mentionne la recherche de fichiers, de texte et de transcriptions, et ne mentionne jamais les embeddings ni la recherche vectorielle. Les stockages de mémoire gérés d'Anthropic sont montés dans le sandbox de l'agent comme un répertoire sous <code translate="no">/mnt/memory/</code> et lus avec les outils de fichiers standard de l'agent (<a href="https://platform.claude.com/docs/en/managed-agents/memory">documentation mémoire</a>, consultée le 19 novembre 2026). Considérez donc toute affirmation selon laquelle « Anthropic utilise la recherche vectorielle pour la mémoire » comme non étayée.</p>
<h2 id="How-do-you-build-agent-memory-on-Milvus" class="common-anchor-header">Comment construire une mémoire d'agent sur Milvus ?<button data-href="#How-do-you-build-agent-memory-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Les stockages de mémoire gérés d'Anthropic sont des fichiers dans un sandbox. Une mémoire construite soi-même n'a pas besoin de fichiers du tout : Milvus peut être le seul stockage, pour l'historique brut et pour le wiki organisé. La conception ci-dessous utilise deux collections et deux façons de les rechercher : <strong>recherchez le wiki pour l'orientation, utilisez grep sur le journal d'événements pour les détails.</strong> Il s'agit d'une conception de référence, pas d'un système benchmarké ; les seuils appelés points de départ doivent être réglés sur vos propres données.</p>
<h3 id="Architecture" class="common-anchor-header">Architecture</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-3.png" alt="Architecture: an agent session searches a memory_wiki collection (an alias pointing to the live version) for direction and greps a memory_events collection for exact details, and appends turns, tool calls and notes to memory_events; an offline Spark dream job reads a snapshot of memory_events, bulk imports a new wiki version, and switches the alias" class="doc-image" id="architecture:-an-agent-session-searches-a-memory_wiki-collection-(an-alias-pointing-to-the-live-version)-for-direction-and-greps-a-memory_events-collection-for-exact-details,-and-appends-turns,-tool-calls-and-notes-to-memory_events;-an-offline-spark-dream-job-reads-a-snapshot-of-memory_events,-bulk-imports-a-new-wiki-version,-and-switches-the-alias">
    <span>Architecture : une session d'agent recherche dans une collection memory_wiki (un alias pointant vers la version en direct) pour l'orientation, et filtre avec grep sur une collection memory_events pour les détails exacts, puis ajoute des tours, des appels d'outils et des notes à memory_events ; un job de dreaming Spark hors ligne lit un instantané de memory_events, importe en masse une nouvelle version du wiki et bascule l'alias.</span>
  </span>

<em>Figure 3. Deux collections, deux façons de rechercher, un job hors ligne. Conceptuel.</em></p>
<ul>
<li><strong><code translate="no">memory_events</code></strong> est la base brute : chaque tour, appel d'outil et note, en ajout seul (append-only). C'est la source de vérité.</li>
<li><strong><code translate="no">memory_wiki</code></strong> est ce que produit le dreaming : une page par sujet plus quelques faits injectés. Les sessions le lisent via un <a href="https://milvus.io/docs/manage-aliases.md">alias</a> qui pointe vers la version courante.</li>
<li><strong>En ligne</strong>, une session ajoute des entrées à <code translate="no">memory_events</code>, recherche dans le wiki pour trouver le bon sujet, et filtre avec grep les événements pour obtenir les détails exacts.</li>
<li><strong>Hors ligne</strong>, un job de dreaming lit un instantané de <code translate="no">memory_events</code>, construit une nouvelle version du wiki comme nouvelle collection, et bascule l'alias. Les sessions n'attendent jamais.</li>
</ul>
<h3 id="Schema-two-collections" class="common-anchor-header">Schéma : deux collections</h3><p><code translate="no">memory_events</code>, écrit en ligne, jamais modifié :</p><table>
<thead>
<tr><th>Champ</th><th>Type</th><th>Objectif</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">event_id</code></td><td>VARCHAR, clé primaire</td><td>Unique par événement</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR, <a href="https://milvus.io/docs/use-partition-key.md">clé de partition</a></td><td>Un locataire par agent ou utilisateur ; chaque requête filtre sur cette clé</td></tr>
<tr><td><code translate="no">session_id</code></td><td>VARCHAR</td><td>La session à laquelle appartient l'événement</td></tr>
<tr><td><code translate="no">created_at</code></td><td>INT64</td><td>Millisecondes epoch ; fenêtres temporelles et ordre</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">turn</code>, <code translate="no">tool_call</code> ou <code translate="no">note</code></td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR, analyseur et correspondance activés</td><td>Le contenu ; entrée du BM25, correspondance par mots-clés (<code translate="no">TEXT_MATCH</code> nécessite à la fois <code translate="no">enable_analyzer</code> et <code translate="no">enable_match</code>) et correspondance par sous-chaîne</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td>Plongement (embedding) de <code translate="no">text</code></td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>Généré par la <a href="https://milvus.io/docs/full-text-search.md">fonction BM25</a> de Milvus à partir de <code translate="no">text</code></td></tr>
<tr><td><code translate="no">meta</code></td><td><a href="https://milvus.io/docs/json-field-overview.md">JSON</a></td><td>Nom de l'outil, code de sortie, chemins de fichiers, codes d'erreur</td></tr>
</tbody>
</table>
<p><code translate="no">memory_wiki_&lt;run&gt;</code>, écrit par une exécution de dream, en lecture seule ensuite :</p>
<table>
<thead>
<tr><th>Champ</th><th>Type</th><th>Objectif</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">page_id</code></td><td>VARCHAR, clé primaire</td><td>Stable par sujet, afin qu'une page conserve son identifiant entre les versions</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR, clé de partition</td><td>Même frontière de locataire que les événements</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">wiki</code> (une page thématique) ou <code translate="no">injected</code> (un fait court chargé au début de la session)</td></tr>
<tr><td><code translate="no">title</code>, <code translate="no">text</code></td><td>VARCHAR</td><td>La page ; <code translate="no">text</code> a l'analyseur activé</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>vecteurs</td><td>Plongement et BM25 de la page, pour la recherche hybride</td></tr>
<tr><td><code translate="no">source_event_ids</code></td><td>ARRAY de VARCHAR</td><td>Événements sur lesquels la page se base : le chemin du résumé jusqu'aux preuves</td></tr>
<tr><td><code translate="no">support_count</code>, <code translate="no">session_count</code>, <code translate="no">last_seen_at</code></td><td>INT64</td><td>Quantité de preuves, de combien de sessions, et leur fraîcheur</td></tr>
<tr><td><code translate="no">dream_run_id</code></td><td>VARCHAR</td><td>Quelle exécution a produit cette version</td></tr>
</tbody>
</table>
<p>Index : un index vectoriel sur <code translate="no">dense</code> et un index inversé creux sur <code translate="no">sparse</code> dans les deux collections ; sur <code translate="no">memory_events</code>, un <a href="https://milvus.io/docs/ngram.md">index NGRAM</a> sur <code translate="no">text</code> pour les correspondances par sous-chaîne, et des index scalaires sur <code translate="no">kind</code> et <code translate="no">created_at</code>.</p>
<p>Pourquoi deux collections plutôt qu'une seule avec un champ de couche :</p>
<ul>
<li><strong>Des cycles de vie différents.</strong> Les événements arrivent un par un, toute la journée. Le wiki est recalculé en masse. Les séparer signifie qu'une réécriture par dream n'entre jamais en compétition avec les écritures en direct.</li>
<li><strong>Publication atomique et rollback.</strong> Chaque exécution écrit une nouvelle collection wiki complète ; l'alias n'est basculé qu'après validation des contrôles, et la version précédente est conservée pour le rollback.</li>
<li><strong>Le journal brut reste immuable.</strong> Rien dans <code translate="no">memory_events</code> ne doit être marqué ou réécrit après un dream. Les événements absorbés par une page sont enregistrés une seule fois, dans <code translate="no">source_event_ids</code>.</li>
<li><strong>Cela correspond à la façon dont les moteurs par lots écrivent dans Milvus.</strong> L'import en masse d'une nouvelle collection est la sortie naturelle d'un job Spark, et bien moins coûteux que des mises à jour ligne par ligne.</li>
</ul>
<h3 id="Write-path" class="common-anchor-header">Chemin d'écriture</h3><p>Seul <code translate="no">memory_events</code> est écrit en ligne. Chaque tour et chaque appel d'outil devient une ligne (les sorties d'outil longues sont découpées en morceaux), et une note est une ligne avec <code translate="no">kind = note</code>. Votre application calcule <code translate="no">dense</code> au moment de l'écriture ; Milvus calcule le vecteur BM25 et maintient l'index NGRAM, de sorte qu'un nouveau code d'erreur ou chemin de fichier est recherchable dès que la ligne arrive. Les notes ne sont pas dédupliquées à l'écriture ; c'est le travail du job de dream, ce qui maintient le chemin critique comme une simple insertion.</p>
<h3 id="Search-the-wiki-for-direction-grep-for-details" class="common-anchor-header">Recherche : le wiki pour l'orientation, grep pour les détails</h3><p>Les deux collections répondent à des questions différentes, et un agent utilise les deux.</p>
<p><strong>Recherchez dans le wiki pour l'orientation.</strong> « Que savons-nous des versions ? » ou « qu'est-ce qui est lié à cet échec ? » est une question sémantique. Une <a href="https://milvus.io/docs/multi-vector-search.md">recherche hybride</a> sur <code translate="no">memory_wiki</code> (dense plus BM25, fusionnée avec le <a href="https://milvus.io/docs/rrf-ranker.md">ranker RRF</a>) renvoie les pages thématiques appropriées, et les pages voisines les plus proches montrent ce qui est lié. Chaque résultat porte <code translate="no">source_event_ids</code> : là où se trouvent les preuves.</p>
<p><strong>Utilisez grep sur les événements pour les détails.</strong> « Qu'est-ce que le signataire a exactement affiché ? » ou « quelle commande a résolu le problème ? » nécessite le texte original, pas un résumé. Sur <code translate="no">memory_events</code>, il s'agit de filtrage, pas de similarité :</p>
<ul>
<li><a href="https://milvus.io/docs/keyword-match.md">correspondance par mots-clés</a> (<code translate="no">TEXT_MATCH</code>) pour des jetons entiers tels que <code translate="no">E1042</code> ;</li>
<li>motifs <code translate="no">LIKE</code>, accélérés par l'index NGRAM, pour des fragments tels qu'une partie d'un chemin ou un nom de fonction ;</li>
<li><a href="https://milvus.io/docs/json-field-overview.md">filtres JSON</a> sur <code translate="no">meta</code>, par exemple uniquement les appels d'outil ayant échoué ;</li>
<li>plages temporelles et <code translate="no">session_id</code>, retournées dans l'ordre chronologique.</li>
</ul>
<p><strong>Combinez-les.</strong> Un rappel typique recherche d'abord dans le wiki, puis utilise grep uniquement dans les événements cités par cette page, ou dans les sessions environnantes. Le wiki indique à l'agent où chercher ; grep lit ce qui s'est réellement passé. Si le wiki n'a encore rien (un sujet plus récent que le dernier dream), l'agent utilise grep et effectue une recherche hybride directement sur les événements récents. Les faits injectés ne sont pas du tout recherchés ; ils sont chargés au début de la session avec un simple filtre sur <code translate="no">kind == "injected"</code>.</p>
<p>Cela reflète la meilleure configuration de l'essai : une mémoire organisée au-dessus, avec une recherche sur la matière brute en dessous. Un résumé peut être obsolète ou erroné ; les événements sont ce qui s'est passé. Nous n'avons pas encore mesuré la contribution de chaque partie sur de véritables transcriptions d'agents, considérez donc cette répartition comme un point de départ à tester sur votre propre charge de travail.</p>
<h3 id="Running-dreaming-offline-with-Spark" class="common-anchor-header">Exécuter le dreaming hors ligne avec Spark</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-4.png" alt="One dream run as a Spark job: read an events snapshot and the current wiki, cluster per agent, analyze topics, write pages with an LLM, verify each claim against the cited events, then bulk import a new wiki collection and switch the alias" class="doc-image" id="one-dream-run-as-a-spark-job:-read-an-events-snapshot-and-the-current-wiki,-cluster-per-agent,-analyze-topics,-write-pages-with-an-llm,-verify-each-claim-against-the-cited-events,-then-bulk-import-a-new-wiki-collection-and-switch-the-alias">
    <span>Une exécution de dream comme job Spark : lire un instantané des événements et le wiki actuel, regrouper par agent, analyser les sujets, écrire des pages avec un LLM, vérifier chaque affirmation par rapport aux événements cités, puis importer en masse une nouvelle collection wiki et basculer l'alias</span>
  </span>

<em>Figure 4. Une exécution de dream comme job Spark. Conceptuel.</em></p>
<p>Le dreaming est un job par lots sur une grande table, ce qui est précisément l'usage de Spark. Le <a href="https://milvus.io/docs/integrate_with_spark.md">connecteur Spark pour Milvus</a> lit une collection dans un DataFrame et écrit les DataFrames via l'import en masse, y compris vers Zilliz Cloud, avec une configuration Databricks documentée. Une exécution :</p>
<ol>
<li><strong>Lecture.</strong> Charger un instantané de <code translate="no">memory_events</code> depuis la dernière exécution, ainsi que la version actuelle du wiki, dans des DataFrames. Le job travaille sur une copie fixe, donc les sessions en direct continuent d'écrire.</li>
<li><strong>Regroupement.</strong> Par agent, regrouper les vecteurs d'événements avec Spark MLlib (par exemple k-means). Les événements proches d'une page wiki existante rejoignent le sujet de cette page au lieu d'en créer une nouvelle, de sorte que les identifiants de pages restent stables.</li>
<li><strong>Analyse.</strong> Noter chaque sujet selon sa taille, sa fraîcheur et le nombre de sessions impliquées. Trouver les notes quasi dupliquées, et les paires proches mais en désaccord, comme deux correctifs différents pour la même erreur ; l'ordre temporel et les preuves décident de ce qui est à jour.</li>
<li><strong>Écrire les pages.</strong> Pour chaque sujet modifié, appeler un LLM depuis les exécuteurs pour écrire ou mettre à jour une page : ce qui est vrai maintenant, comment faire, les échecs connus. Chaque affirmation cite les identifiants d'événements dont elle provient.</li>
<li><strong>Vérifier.</strong> Contrôler chaque affirmation par rapport aux événements qu'elle cite, le même grep qu'un agent exécuterait. Les affirmations sans preuve sont écartées. C'est l'étape « corriger les notes par rapport aux transcriptions » que décrit l'essai.</li>
<li><strong>Publier.</strong> Plonger les pages, reporter les pages inchangées, écrire le résultat comme une nouvelle collection <code translate="no">memory_wiki_&lt;run&gt;</code> via l'import en masse, vérifier les comptages de lignes et quelques requêtes connues, puis basculer l'alias. Conserver la version précédente pour le rollback. Les faits les plus utilisés entre les sessions deviennent des lignes <code translate="no">injected</code>, dans un budget fixe (l'équivalent de Claude Code est les 200 premières lignes ou 25 Ko de <code translate="no">MEMORY.md</code>).</li>
</ol>
<p>Planifiez-le chaque nuit, ou après un nombre défini de nouvelles sessions par agent. Chaque exécution ne recalcule que les agents ayant de nouveaux événements ; tout le reste est copié tel quel. Tout moteur capable de lire un instantané de collection et d'importer en masse une nouvelle collection s'adapte au même schéma ; nous utilisons Spark ici car son connecteur Milvus est public et documenté.</p>
<p>Surveillez la taille de ce que vous générez. Sur une tâche Harvey dans l'essai d'Anthropic, le wiki a atteint 1,77 fois la taille de son corpus source, alors limitez la longueur des pages et suivez le ratio wiki/événements par agent.</p>
<h2 id="Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="common-anchor-header">Faut-il utiliser le dreaming géré d'Anthropic ou construire le vôtre ?<button data-href="#Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Utilisez le dreaming géré si vous opérez déjà des Claude Managed Agents et souhaitez une organisation sans posséder de pipeline. Construisez le vôtre si vous avez besoin d'un modèle différent, de votre propre recherche, ou du contrôle sur le traitement des données. Les faits qui tranchent, d'après la <a href="https://platform.claude.com/docs/en/managed-agents/dreams">documentation sur les dreams</a> d'Anthropic au 19 novembre 2026 :</p>
<table>
<thead>
<tr><th>Question</th><th>Dreaming géré (Anthropic)</th><th>Auto-construit (ex. Milvus + un job Spark de dream)</th></tr>
</thead>
<tbody>
<tr><td>Statut</td><td>Aperçu de recherche ; accès sur demande</td><td>Ce que vous livrez</td></tr>
<tr><td>Entrées</td><td>Un magasin de mémoire plus 1 à 100 sessions</td><td>Tout ce que vous journalisez</td></tr>
<tr><td>Sortie</td><td>Un nouveau magasin de mémoire ; l'entrée n'est jamais modifiée</td><td>Votre choix ; conservez les anciennes versions pour le rollback</td></tr>
<tr><td>Temps d'exécution</td><td>De quelques minutes à quelques heures, asynchrone</td><td>Dépend de votre job</td></tr>
<tr><td>Coût</td><td>Tarifs standard de jetons pour le modèle choisi</td><td>Jetons du modèle plus stockage d'index et calcul</td></tr>
<tr><td>Traitement des données</td><td>Non éligible au ZDR sauf Managed Agents auto-hébergés ; non éligible HIPAA</td><td>Votre infrastructure, vos règles</td></tr>
<tr><td>Recherche sur la mémoire</td><td>Outils de fichiers dans le bac à sable ; aucun index vectoriel documenté</td><td>Recherche hybride sur le wiki, grep (mots-clés, sous-chaînes, filtres JSON) sur les événements</td></tr>
</tbody>
</table>
<p>Les documents lient également une recette de cookbook pour exécuter votre propre dream. Les deux peuvent se combiner : un dream géré ou auto-exécuté organise la mémoire, et Milvus garde chaque couche interrogeable.</p>
<h2 id="Try-it" class="common-anchor-header">Essayez<button data-href="#Try-it" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Prototypez la conception complète sur <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a> dans Docker, ou sur un <a href="https://cloud.zilliz.com/signup">cluster gratuit Zilliz Cloud</a> (Zilliz Cloud est Milvus géré). Milvus Lite est trop limité ici : la conception repose sur un index NGRAM et sur l'import en masse Spark, qui nécessitent un déploiement serveur. Pour la base de données, voir <a href="https://github.com/milvus-io/milvus">Milvus sur GitHub</a> ; pour le job hors ligne, le <a href="https://milvus.io/docs/integrate_with_spark.md">guide du connecteur Spark</a>.</p>
<h2 id="FAQ" class="common-anchor-header">FAQ<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-agent-memory" class="common-anchor-header">Qu'est-ce que la mémoire d'agent ?</h3><p>La mémoire d'agent est la connaissance qu'un agent IA acquiert de son propre travail et conserve entre les sessions. L'essai d'Anthropic du 6 novembre 2026 l'organise en quatre couches : des transcriptions interrogeables, des notes de mémoire écrites par l'agent, des représentations structurées telles qu'un wiki, et un petit contexte injecté chargé au début de chaque session. Cela exclut le fine-tuning, l'apprentissage contextuel et la compaction.</p><h3 id="What-is-Claude-dreaming" class="common-anchor-header">Qu'est-ce que le rêve de Claude ?</h3><p>Le rêve est un processus hors ligne dans lequel Claude examine les transcriptions de sessions passées et un stockage de mémoire existant, puis produit un stockage réorganisé : les doublons sont fusionnés, les entrées obsolètes ou contradictoires sont remplacées et de nouvelles informations sont ajoutées. Dans l'API Claude, il s'agit d'une tâche asynchrone portant sur un stockage de mémoire et de 1 à 100 sessions, en aperçu de recherche depuis novembre 2026. Le stockage d'entrée n'est jamais modifié.</p>
<h3 id="Does-agent-memory-replace-RAG-or-vector-search" class="common-anchor-header">La mémoire d'agent remplace-t-elle la RAG ou la recherche vectorielle ?</h3><p>Pas selon les résultats d'Anthropic eux-mêmes. Sur un corpus documentaire d'environ 350 000 fichiers, un wiki rêvé plus une recherche a répondu à 61 % des critères évalués contre 53 % pour la recherche seule, et le wiki seul a atteint 48 %. Une mémoire organisée réduit la quantité de recherche qu'un agent doit effectuer, mais le meilleur résultat a conservé une couche de recherche sur la matière première.</p>
<h3 id="How-do-I-build-agent-memory-on-Milvus" class="common-anchor-header">Comment construire une mémoire d'agent sur Milvus ?</h3><p>Utilisez deux collections. Une collection <code translate="no">memory_events</code> en ajout uniquement conserve chaque tour, appel d'outil et note ; les agents y recherchent des détails exacts grâce à la correspondance de mots-clés, la correspondance de sous-chaînes et les filtres JSON. Une collection <code translate="no">memory_wiki</code> conserve une page par sujet ; les agents y effectuent une recherche hybride dense et BM25 pour trouver une orientation et les sujets connexes. Un job Spark hors ligne regroupe les événements, écrit et vérifie les pages du wiki, les importe en masse comme nouvelle version de la collection et bascule un alias, de sorte que les sessions ne sont jamais bloquées et que chaque version peut être restaurée.</p>
