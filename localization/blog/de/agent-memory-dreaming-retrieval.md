---
id: agent-memory-dreaming-retrieval.md
title: >-
  Agentenspeicher nach Anthropics "Dreaming"-Aufsatz: Was sich für das Retrieval
  ändert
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
  Anthropics Essay über das Agentengedächtnis teilt das Gedächtnis in vier
  Ebenen auf und zeigt, dass kuratierte Wikis plus Suche die reine Suche
  schlagen. Was das für Retrieval-Stacks bedeutet.
origin: 'https://milvus.io/blog/agent-memory-dreaming-retrieval.md'
---
<p><strong>Agentengedächtnis</strong> ist das, was ein Agent aus seiner eigenen Arbeit lernt und über Sitzungen hinweg behält. Anthropics Essay vom 6. November 2026 unterteilt es in vier Ebenen (Transkripte, Notizen, Repräsentationen, injizierter Kontext) plus einen offline stattfindenden „Dreaming“-Durchgang, der sie kuratiert. Das Kernergebnis für Retrieval-Entwickler: Kuratiertes Gedächtnis in Kombination mit Suche schnitt besser ab als Suche allein.</p>
<p><em>Zuletzt aktualisiert: November 2026</em></p>
<h2 id="Key-takeaways" class="common-anchor-header">Wichtigste Erkenntnisse<button data-href="#Key-takeaways" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li>Anthropics Essay „<a href="https://www.anthropic.com/research/components-of-agent-memory">The components of agent memory</a>“ (6. November 2026) definiert eine Gedächtnishierarchie mit vier Ebenen und schließt Gewichts-Updates, In-Context-Lernen und Kompaktierung aus dem „Agentengedächtnis“ aus.</li>
<li>Bei einem Dokumentationskorpus mit etwa 350.000 Dateien erfüllte ein geträumtes Wiki plus Suche 61 % der bewerteten Kriterien, gegenüber 53 % bei reiner Suche, und verbrauchte etwa 20.000 Token weniger pro Frage (Anthropic, 6. November 2026).</li>
<li>Die Suche ist nicht verschwunden. Die beste Konfiguration im Essay behielt eine Suchebene unter den kuratierten Ebenen bei.</li>
<li>Dreaming ist eine echte API: ein asynchroner Job über einen Memory-Store und 1 bis 100 vergangene Sitzungen, in der Research-Vorschau der Claude-API (<a href="https://platform.claude.com/docs/en/managed-agents/dreams">Anthropic-Dokumentation</a>, abgerufen am 19. November 2026).</li>
<li>Wenn Sie ein eigenes System bauen, kann Milvus der einzige Speicher sein: eine Append-only-Event-Collection, die Sie per Grep nach Details durchsuchen, eine Wiki-Collection, die Sie zur Orientierung durchsuchen, und ein Spark-Job, der das Wiki offline neu aufbaut. Das Design finden Sie unten.</li>
</ul>
<h2 id="What-did-Anthropic-actually-publish" class="common-anchor-header">Was hat Anthropic eigentlich veröffentlicht?<button data-href="#What-did-Anthropic-actually-publish" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Anthropic veröffentlichte einen technischen Essay, kein neues Modell. Geschrieben von Lance Martin und datiert auf den 6. November 2026, erklärt er, wie Claudes Gedächtnisfunktionen zusammenpassen, und berichtet über Experimente mit mehreren Benchmarks. Das Dreaming-Feature selbst wurde bereits früher angekündigt, bei Code with Claude im Mai 2026 (<a href="https://siliconangle.com/?p=748056">SiliconANGLE, 6. Mai 2026</a>); der Essay vom November war es, der das Design und die Zahlen öffentlich machte.</p>
<p>Seine Definition ist bewusst eng gefasst: kein Fine-Tuning, kein In-Context-Lernen und keine Kompaktierung (Zusammenfassungen, die ältere Turns in einem frischen Kontextfenster ersetzen).</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-1.png" alt="A four-layer pyramid: transcripts at the base, then memory notes, memory representations such as a wiki, and injected context at the top, with a dreaming process that reads transcripts and rewrites the upper layers" class="doc-image" id="a-four-layer-pyramid:-transcripts-at-the-base,-then-memory-notes,-memory-representations-such-as-a-wiki,-and-injected-context-at-the-top,-with-a-dreaming-process-that-reads-transcripts-and-rewrites-the-upper-layers">
    <span>Eine vierschichtige Pyramide: Transkripte an der Basis, dann Gedächtnisnotizen, Gedächtnisrepräsentationen wie ein Wiki und injizierter Kontext an der Spitze, mit einem Dreaming-Prozess, der Transkripte liest und die oberen Ebenen neu schreibt</span>
  </span>

<em>Abbildung 1. Die Gedächtnishierarchie, die in Anthropics Essay beschrieben wird. Die Breiten der Ebenen sind illustrativ.</em></p>
<h2 id="What-are-the-four-layers-of-agent-memory" class="common-anchor-header">Was sind die vier Ebenen des Agentengedächtnisses?<button data-href="#What-are-the-four-layers-of-agent-memory" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Die vier Ebenen reichen von roh und groß bis kuratiert und klein. Von unten:</p>
<ol>
<li><strong>Transkripte.</strong> Ein durchsuchbares Ereignisprotokoll dessen, was der Agent getan hat.</li>
<li><strong>Gedächtnisnotizen.</strong> Wichtige Beobachtungen, die der Agent während einer Sitzung festhält, meist Dateien in einem Memory-Ordner oder -Speicher.</li>
<li><strong>Gedächtnisrepräsentationen.</strong> Strukturierte Formen, die aus Notizen erstellt werden, etwa ein Wiki aus verlinkten Seiten.</li>
<li><strong>Injizierter Kontext.</strong> Eine kleine Ebene, die in jede neue Sitzung geladen wird, sodass der Agent nie danach suchen muss. Der Essay merkt an, dass Claude Codes Auto-Memory nur die ersten 200 Zeilen oder 25 KB der <code translate="no">MEMORY.md</code> lädt.</li>
</ol>
<p><strong>Dreaming</strong> ist der Prozess, der die Ebenen verbindet. Zwischen den Sitzungen liest Claude Transkripte und vorhandene Notizen erneut, korrigiert Notizen, die sich als falsch erwiesen haben, baut Repräsentationen auf und befördert das, was wichtig ist, in den injizierten Kontext. Der Essay führt die Idee auf die Sleep-Time-Compute-Forschung von Letta und UC Berkeley zurück (<a href="https://arxiv.org/abs/2504.13171">arXiv 2504.13171</a>).</p>
<h2 id="Does-curated-memory-beat-search" class="common-anchor-header">Schlägt kuratiertes Gedächtnis die Suche?<button data-href="#Does-curated-memory-beat-search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Bei den eigenen Aufgaben des Essays schlug kuratiertes Gedächtnis plus Suche die reine Suche, und kuratiertes Gedächtnis allein schnitt manchmal ebenfalls besser ab. Die Zahlen unten stammen von Anthropic, aus dem Essay vom 6. November; der Essay veröffentlicht keine Konfidenzintervalle, und einige Vergleiche stammen aus einer geringen Anzahl von Läufen.</p>
<table>
<thead>
<tr><th>Aufgabe (Anthropic, 6. November 2026)</th><th>Nur Suche</th><th>Kuratiertes Gedächtnis</th><th>Kuratiert + Suche</th></tr>
</thead>
<tbody>
<tr><td>Stainless-Dokumentation, ~350.000 Dateien (~420 Mio. Token), 25 Fragen</td><td>53 %</td><td>48 % (Wiki nach 128 Dreaming-Sitzungen; 13 % am Anfang)</td><td><strong>61 %</strong>, ~20.000 Token weniger pro Frage</td></tr>
<tr><td>Harvey-LAB-Merger-Aufgabe, Fragen über mehrere Dokumente</td><td>73 %</td><td><strong>87 %</strong> (Wiki)</td><td>nicht berichtet</td></tr>
<tr><td>CL-Bench-Datenbankaufgabe, mittlere Belohnung von Opus 5.5</td><td>0,655 (ohne Gedächtnis)</td><td><strong>0,838</strong> (mit Gedächtnis)</td><td>keine Angabe</td></tr>
</tbody>
</table>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-2.png" alt="Horizontal bar chart drawn to scale: on Stainless docs, wiki before dreaming 13%, wiki after 128 dreams 48%, search alone 53%, wiki plus search 61%; on Harvey LAB, search alone 73%, wiki 87%" class="doc-image" id="horizontal-bar-chart-drawn-to-scale:-on-stainless-docs,-wiki-before-dreaming-13%,-wiki-after-128-dreams-48%,-search-alone-53%,-wiki-plus-search-61%;-on-harvey-lab,-search-alone-73%,-wiki-87%">
    <span>Maßstabsgetreues horizontales Balkendiagramm: bei Stainless-Dokumentation Wiki vor dem Dreaming 13 %, Wiki nach 128 Dreams 48 %, Suche allein 53 %, Wiki plus Suche 61 %; bei Harvey LAB Suche allein 73 %, Wiki 87 %</span>
  </span>

<em>Abbildung 2. Berichtete Ergebnisse aus Anthropics Essay, maßstabsgetreu dargestellt.</em></p>
<p>Zwei Einschränkungen aus demselben Essay: Bei einer anderen Harvey-Aufgabe wuchs das Wiki auf das 1,77-Fache seines Quellkorpus (203 KB gegenüber 115 KB), und das Aufzeichnen nur der Fehlschläge reduzierte den CL-Bench-Gewinn von Opus 5 um 0,234. Was der Agent zu schreiben wählt, ist entscheidend.</p>
<h2 id="Is-agent-memory-the-same-as-RAG" class="common-anchor-header">Ist Agentengedächtnis dasselbe wie RAG?<button data-href="#Is-agent-memory-the-same-as-RAG" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Nein, aber beide teilen sich den Retrieval-Schritt. <a href="https://zilliz.com/learn/Retrieval-Augmented-Generation">RAG</a> ruft Inhalte aus einem Korpus ab, das jemand anderes geschrieben hat; Agentengedächtnis ruft das ab, was der Agent über seine eigene Arbeit geschrieben hat, und fügt einen Schreibpfad und einen Kuratierungsschritt hinzu.</p>
<p>Der Essay behält die Suche im Bild (durchsuchbare Transkripte und die Suche im besten Stainless-Ergebnis), sagt aber <strong>nicht</strong>, wie diese Suche funktioniert. Er erwähnt Datei-, Text- und Transkriptsuche und erwähnt Embeddings oder Vektorsuche nie. Anthropics verwaltete Memory-Stores werden als Verzeichnis unter <code translate="no">/mnt/memory/</code> in die Sandbox des Agents eingehängt und mit den standardmäßigen Dateiwerkzeugen des Agents gelesen (<a href="https://platform.claude.com/docs/en/managed-agents/memory">Memory-Dokumentation</a>, abgerufen am 19. November 2026). Behandeln Sie daher jede Behauptung, „Anthropic verwendet Vektorsuche für das Gedächtnis“, als nicht belegt.</p>
<h2 id="How-do-you-build-agent-memory-on-Milvus" class="common-anchor-header">Wie baut man Agentengedächtnis auf Milvus?<button data-href="#How-do-you-build-agent-memory-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Anthropics verwaltete Memory-Stores sind Dateien in einer Sandbox. Ein selbst gebautes Gedächtnis braucht überhaupt keine Dateien: Milvus kann der einzige Speicher sein, für den rohen Verlauf und für das kuratierte Wiki. Das Design unten verwendet zwei Collections und zwei Möglichkeiten, sie zu durchsuchen: <strong>durchsuche das Wiki zur Orientierung, grep das Ereignisprotokoll nach Details.</strong> Es ist ein Referenzdesign, kein benchmarkbasiertes System; Schwellenwerte, die als Ausgangspunkte bezeichnet werden, müssen mit Ihren eigenen Daten justiert werden.</p>
<h3 id="Architecture" class="common-anchor-header">Architektur</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-3.png" alt="Architecture: an agent session searches a memory_wiki collection (an alias pointing to the live version) for direction and greps a memory_events collection for exact details, and appends turns, tool calls and notes to memory_events; an offline Spark dream job reads a snapshot of memory_events, bulk imports a new wiki version, and switches the alias" class="doc-image" id="architecture:-an-agent-session-searches-a-memory_wiki-collection-(an-alias-pointing-to-the-live-version)-for-direction-and-greps-a-memory_events-collection-for-exact-details,-and-appends-turns,-tool-calls-and-notes-to-memory_events;-an-offline-spark-dream-job-reads-a-snapshot-of-memory_events,-bulk-imports-a-new-wiki-version,-and-switches-the-alias">
    <span>Architektur: Eine Agent-Sitzung durchsucht eine memory_wiki-Collection (einen Alias, der auf die Live-Version zeigt) zur Orientierung und grept eine memory_events-Collection nach genauen Details und hängt Turns, Tool-Aufrufe und Notizen an memory_events an; ein offline laufender Spark-Dream-Job liest einen Schnappschuss von memory_events, importiert im Bulk-Import eine neue Wiki-Version und wechselt den Alias</span>
  </span>

<em>Abbildung 3. Zwei Collections, zwei Suchmöglichkeiten, ein Offline-Job. Konzeptionell.</em></p>
<ul>
<li><strong><code translate="no">memory_events</code></strong> ist die rohe Basis: jeder Turn, jeder Tool-Aufruf und jede Notiz, Append-only. Es ist die Quelle der Wahrheit.</li>
<li><strong><code translate="no">memory_wiki</code></strong> ist das, was Dreaming produziert: eine Seite pro Thema plus ein paar injizierte Fakten. Sitzungen lesen es über einen <a href="https://milvus.io/docs/manage-aliases.md">Alias</a>, der auf die aktuelle Version zeigt.</li>
<li><strong>Online</strong> hängt eine Sitzung an <code translate="no">memory_events</code> an, durchsucht das Wiki, um das richtige Thema zu finden, und grept die Ereignisse nach genauen Details.</li>
<li><strong>Offline</strong> liest ein Dream-Job einen Schnappschuss von <code translate="no">memory_events</code>, baut eine neue Wiki-Version als neue Collection auf und wechselt den Alias. Sitzungen warten nie darauf.</li>
</ul>
<h3 id="Schema-two-collections" class="common-anchor-header">Schema: zwei Collections</h3><p><code translate="no">memory_events</code>, online geschrieben, nie bearbeitet:</p><table>
<thead>
<tr><th>Feld</th><th>Typ</th><th>Zweck</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">event_id</code></td><td>VARCHAR, Primärschlüssel</td><td>Eindeutig pro Ereignis</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR, <a href="https://milvus.io/docs/use-partition-key.md">Partitionsschlüssel</a></td><td>Ein Mandant pro Agent oder Benutzer; jede Anfrage filtert danach</td></tr>
<tr><td><code translate="no">session_id</code></td><td>VARCHAR</td><td>Sitzung, zu der das Ereignis gehört</td></tr>
<tr><td><code translate="no">created_at</code></td><td>INT64</td><td>Epochen-Millisekunden; Zeitfenster und Reihenfolge</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">turn</code>, <code translate="no">tool_call</code> oder <code translate="no">note</code></td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR, Analyzer und Match aktiviert</td><td>Der Inhalt; Eingabe für BM25, Schlüsselwortabgleich (<code translate="no">TEXT_MATCH</code> benötigt sowohl <code translate="no">enable_analyzer</code> als auch <code translate="no">enable_match</code>) und Teilzeichenfolgenabgleich</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td>Einbettung von <code translate="no">text</code></td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>Von Milvus’ <a href="https://milvus.io/docs/full-text-search.md">BM25-Funktion</a> aus <code translate="no">text</code> erzeugt</td></tr>
<tr><td><code translate="no">meta</code></td><td><a href="https://milvus.io/docs/json-field-overview.md">JSON</a></td><td>Toolname, Exit-Code, Dateipfade, Fehlercodes</td></tr>
</tbody>
</table>
<p><code translate="no">memory_wiki_&lt;run&gt;</code>, geschrieben von einem Dream-Lauf, danach schreibgeschützt:</p>
<table>
<thead>
<tr><th>Feld</th><th>Typ</th><th>Zweck</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">page_id</code></td><td>VARCHAR, Primärschlüssel</td><td>Stabil pro Thema, sodass eine Seite ihre ID über Versionen hinweg behält</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR, Partitionsschlüssel</td><td>Gleiche Mandantengrenze wie die Ereignisse</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">wiki</code> (eine Themenseite) oder <code translate="no">injected</code> (eine kurze Tatsache, die beim Sitzungsstart geladen wird)</td></tr>
<tr><td><code translate="no">title</code>, <code translate="no">text</code></td><td>VARCHAR</td><td>Die Seite; <code translate="no">text</code> hat den Analyzer aktiviert</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>Vektoren</td><td>Einbettung und BM25 der Seite, für hybride Suche</td></tr>
<tr><td><code translate="no">source_event_ids</code></td><td>ARRAY von VARCHAR</td><td>Ereignisse, auf denen die Seite basiert: der Pfad von der Zusammenfassung zurück zum Beleg</td></tr>
<tr><td><code translate="no">support_count</code>, <code translate="no">session_count</code>, <code translate="no">last_seen_at</code></td><td>INT64</td><td>Wie viel Belegmaterial, aus wie vielen Sitzungen, wie aktuell</td></tr>
<tr><td><code translate="no">dream_run_id</code></td><td>VARCHAR</td><td>Welcher Lauf diese Version erzeugt hat</td></tr>
</tbody>
</table>
<p>Indizes: ein Vektorindex auf <code translate="no">dense</code> und ein Sparse-Invertiertindex auf <code translate="no">sparse</code> in beiden Collections; auf <code translate="no">memory_events</code> ein <a href="https://milvus.io/docs/ngram.md">NGRAM-Index</a> auf <code translate="no">text</code> für Teilzeichenfolgenabgleiche und Skalarindizes auf <code translate="no">kind</code> und <code translate="no">created_at</code>.</p>
<p>Warum zwei Collections statt einer mit einem Ebenen-Feld:</p>
<ul>
<li><strong>Unterschiedliche Lebenszyklen.</strong> Ereignisse treffen einzeln ein, den ganzen Tag. Das Wiki wird in großen Mengen neu berechnet. Sie getrennt zu halten bedeutet, dass ein Dream-Rewrite nie mit Live-Schreibvorgängen konkurriert.</li>
<li><strong>Atomare Veröffentlichung und Rollback.</strong> Jeder Lauf schreibt eine vollständig neue Wiki-Collection; der Alias wechselt erst, wenn die Prüfungen bestanden sind, und die vorherige Version bleibt für das Rollback erhalten.</li>
<li><strong>Das rohe Protokoll bleibt unveränderlich.</strong> Nichts in <code translate="no">memory_events</code> muss nach einem Dream markiert oder umgeschrieben werden. Welche Ereignisse eine Seite aufgenommen hat, wird einmal in <code translate="no">source_event_ids</code> festgehalten.</li>
<li><strong>Es entspricht der Art, wie Batch-Engines in Milvus schreiben.</strong> Der Bulk-Import einer neuen Collection ist die natürliche Ausgabe eines Spark-Jobs und weitaus günstiger als zeilenweise Aktualisierungen.</li>
</ul>
<h3 id="Write-path" class="common-anchor-header">Schreibpfad</h3><p>Nur <code translate="no">memory_events</code> wird online geschrieben. Jeder Turn und jeder Tool-Aufruf wird zu einer Zeile (lange Tool-Ausgaben werden in Blöcke aufgeteilt), und eine Notiz ist eine Zeile mit <code translate="no">kind = note</code>. Ihre Anwendung berechnet <code translate="no">dense</code> zum Schreibzeitpunkt; Milvus berechnet den BM25-Vektor und pflegt den NGRAM-Index, sodass ein neuer Fehlercode oder Dateipfad sofort durchsuchbar ist, sobald die Zeile eintrifft. Notizen werden beim Schreiben nicht dedupliziert; das ist die Aufgabe des Dream-Jobs, die den heißen Pfad als einfachen Insert hält.</p>
<h3 id="Search-the-wiki-for-direction-grep-for-details" class="common-anchor-header">Suche: das Wiki für Orientierung, grep für Details</h3><p>Die beiden Collections beantworten unterschiedliche Fragen, und ein Agent nutzt beide.</p>
<p><strong>Durchsuche das Wiki nach Orientierung.</strong> „Was wissen wir über Releases?“ oder „Was hängt mit diesem Fehler zusammen?“ ist eine semantische Frage. Eine <a href="https://milvus.io/docs/multi-vector-search.md">Hybridsuche</a> auf <code translate="no">memory_wiki</code> (dense plus BM25, kombiniert mit dem <a href="https://milvus.io/docs/rrf-ranker.md">RRF-Ranker</a>) liefert die richtigen Themenseiten, und die nächsten anderen Seiten zeigen, was damit zusammenhängt. Jeder Treffer enthält <code translate="no">source_event_ids</code>: wo sich die Belege befinden.</p>
<p><strong>Durchsuche die Events mit grep nach Details.</strong> „Was genau hat das Signaturtool ausgegeben?“ oder „welcher Befehl hat es behoben?“ benötigt den Originaltext, nicht eine Zusammenfassung. Bei <code translate="no">memory_events</code> ist das Filtern, keine Ähnlichkeitssuche:</p>
<ul>
<li><a href="https://milvus.io/docs/keyword-match.md">Schlüsselwortabgleich</a> (<code translate="no">TEXT_MATCH</code>) für ganze Tokens wie <code translate="no">E1042</code>;</li>
<li><code translate="no">LIKE</code>-Muster, beschleunigt durch den NGRAM-Index, für Fragmente wie einen Teil eines Pfads oder einen Funktionsnamen;</li>
<li><a href="https://milvus.io/docs/json-field-overview.md">JSON-Filter</a> auf <code translate="no">meta</code>, zum Beispiel nur fehlgeschlagene Tool-Aufrufe;</li>
<li>Zeitbereiche und <code translate="no">session_id</code>, in Zeitreihenfolge zurückgegeben.</li>
</ul>
<p><strong>Kombiniere sie.</strong> Ein typischer Abruf durchsucht zuerst das Wiki und durchsucht dann mit grep nur die Events, die diese Seite zitiert, oder die umgebenden Sitzungen. Das Wiki sagt dem Agenten, wo er suchen soll; grep liest, was tatsächlich passiert ist. Wenn das Wiki noch nichts hat (ein Thema neuer als der letzte Dream), durchsucht der Agent neuere Events mit grep und per Hybridsuche direkt. Injizierte Fakten werden überhaupt nicht durchsucht; sie werden beim Sitzungsstart mit einem einfachen Filter auf <code translate="no">kind == "injected"</code> geladen.</p>
<p>Dies spiegelt die beste Konfiguration des Essays wider: kuratiertes Gedächtnis oben, mit Suche über dem rohen Material darunter. Eine Zusammenfassung kann veraltet oder falsch sein; die Ereignisse sind das, was passiert ist. Wir haben noch nicht gemessen, wie viel jeder Teil zu echten Agent-Transkripten beiträgt, also betrachten Sie die Aufteilung als Ausgangspunkt, den Sie mit Ihrer eigenen Arbeitslast testen können.</p>
<h3 id="Running-dreaming-offline-with-Spark" class="common-anchor-header">Dreaming offline mit Spark ausführen</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-4.png" alt="One dream run as a Spark job: read an events snapshot and the current wiki, cluster per agent, analyze topics, write pages with an LLM, verify each claim against the cited events, then bulk import a new wiki collection and switch the alias" class="doc-image" id="one-dream-run-as-a-spark-job:-read-an-events-snapshot-and-the-current-wiki,-cluster-per-agent,-analyze-topics,-write-pages-with-an-llm,-verify-each-claim-against-the-cited-events,-then-bulk-import-a-new-wiki-collection-and-switch-the-alias">
    <span>Ein Dream-Lauf als Spark-Job: einen Events-Snapshot und das aktuelle Wiki lesen, nach Agent clustern, Themen analysieren, Seiten mit einem LLM schreiben, jede Behauptung gegen die zitierten Ereignisse prüfen, dann eine neue Wiki-Collection per Bulk-Import importieren und den Alias umstellen</span>
  </span>

<em>Abbildung 4. Ein Dream-Lauf als Spark-Job. Konzeptionell.</em></p>
<p>Dreaming ist ein Batch-Job über einer großen Tabelle, wofür Spark gedacht ist. Der <a href="https://milvus.io/docs/integrate_with_spark.md">Spark-Connector für Milvus</a> liest eine Collection in ein DataFrame und schreibt DataFrames über Bulk-Import zurück, auch in Zilliz Cloud, mit einer dokumentierten Databricks-Einrichtung. Ein Lauf:</p>
<ol>
<li><strong>Lesen.</strong> Laden Sie einen Snapshot von <code translate="no">memory_events</code> seit dem letzten Lauf plus die aktuelle Wiki-Version in DataFrames. Der Job arbeitet auf einer festen Kopie, sodass Live-Sitzungen weiter schreiben können.</li>
<li><strong>Clustern.</strong> Pro Agent die Ereignisvektoren mit Spark MLlib clustern (zum Beispiel k-means). Ereignisse, die nahe an einer bestehenden Wiki-Seite liegen, schließen sich dem Thema dieser Seite an, statt ein neues zu beginnen, sodass Seiten-IDs stabil bleiben.</li>
<li><strong>Analysieren.</strong> Bewerten Sie jedes Thema nach Größe, Aktualität und Anzahl der beteiligten Sitzungen. Finden Sie beinahe doppelte Notizen und Paare, die nahe beieinanderliegen, aber unterschiedlich sind, wie zwei verschiedene Fixes für denselben Fehler; Zeitreihenfolge und Belege entscheiden, welches aktuell ist.</li>
<li><strong>Seiten schreiben.</strong> Rufen Sie für jedes geänderte Thema von den Executoren aus ein LLM auf, um eine Seite zu schreiben oder zu aktualisieren: was jetzt wahr ist, wie man es macht, bekannte Fehler. Jede Behauptung zitiert die Ereignis-IDs, aus denen sie stammt.</li>
<li><strong>Verifizieren.</strong> Prüfen Sie jede Behauptung gegen die Ereignisse, die sie zitiert, mit demselben grep, das ein Agent ausführen würde. Behauptungen ohne Belege werden verworfen. Dies ist der Schritt „Notizen gegen Transkripte korrigieren“, den der Essay beschreibt.</li>
<li><strong>Veröffentlichen.</strong> Betten Sie die Seiten ein, übernehmen Sie unveränderte Seiten, schreiben Sie das Ergebnis als neue Collection <code translate="no">memory_wiki_&lt;run&gt;</code> per Bulk-Import, prüfen Sie Zeilenzahlen und ein paar bekannte Abfragen, und wechseln Sie dann den Alias. Behalten Sie die vorherige Version für das Rollback. Die am häufigsten verwendeten Fakten über Sitzungen hinweg werden zu <code translate="no">injected</code>-Zeilen, innerhalb eines festen Budgets (das Äquivalent von Claude Code sind die ersten 200 Zeilen oder 25 KB von <code translate="no">MEMORY.md</code>).</li>
</ol>
<p>Planen Sie es nächtlich oder nach einer festgelegten Anzahl neuer Sitzungen pro Agent. Jeder Lauf berechnet nur Agenten mit neuen Ereignissen neu; alles andere wird kopiert. Jede Engine, die einen Collection-Snapshot lesen und eine neue Collection per Bulk-Import importieren kann, passt in dasselbe Muster; wir verwenden hier Spark, weil sein Milvus-Connector öffentlich und dokumentiert ist.</p>
<p>Achten Sie auf die Größe dessen, was Sie erzeugen. Bei einer Harvey-Aufgabe in Anthropics Essay wuchs das Wiki auf das 1,77-fache seines Quellkorpus, also begrenzen Sie die Seitenlänge und verfolgen Sie das Wiki-zu-Ereignisse-Verhältnis pro Agent.</p>
<h2 id="Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="common-anchor-header">Sollten Sie Anthropics verwaltetes Dreaming nutzen oder Ihr eigenes bauen?<button data-href="#Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Nutzen Sie verwaltetes Dreaming, wenn Sie bereits Claude Managed Agents betreiben und Kuration ohne eigene Pipeline wünschen. Bauen Sie Ihr eigenes, wenn Sie ein anderes Modell, Ihre eigene Suche oder Kontrolle über die Datenverarbeitung benötigen. Die Fakten, die entscheidend sind, aus Anthropics <a href="https://platform.claude.com/docs/en/managed-agents/dreams">Dreams-Dokumentation</a> vom 19. November 2026:</p>
<table>
<thead>
<tr><th>Frage</th><th>Verwaltetes Dreaming (Anthropic)</th><th>Selbst gebaut (z. B. Milvus + ein Spark-Dream-Job)</th></tr>
</thead>
<tbody>
<tr><td>Status</td><td>Forschungsvorschau; Zugang auf Anfrage</td><td>Was auch immer Sie ausliefern</td></tr>
<tr><td>Eingaben</td><td>Ein Memory-Store plus 1 bis 100 Sitzungen</td><td>Alles, was Sie protokollieren</td></tr>
<tr><td>Ausgabe</td><td>Ein neuer Memory-Store; Eingabe wird nie verändert</td><td>Ihre Wahl; alte Versionen für das Rollback aufbewahren</td></tr>
<tr><td>Laufzeit</td><td>Minuten bis wenige Stunden, asynchron</td><td>Hängt von Ihrem Job ab</td></tr>
<tr><td>Kosten</td><td>Standard-Token-Raten für das gewählte Modell</td><td>Modell-Token plus Indexspeicher und Rechenleistung</td></tr>
<tr><td>Datenverarbeitung</td><td>Nicht für ZDR berechtigt, außer bei selbst gehosteten Managed Agents; nicht HIPAA-berechtigt</td><td>Ihre Infrastruktur, Ihre Richtlinie</td></tr>
<tr><td>Suche im Gedächtnis</td><td>Datei-Tools in der Sandbox; kein Vektorindex dokumentiert</td><td>Hybridsuche im Wiki, grep (Schlüsselwort, Teilzeichenfolge, JSON-Filter) in den Events</td></tr>
</tbody>
</table>
<p>Die Dokumentation verlinkt auch ein Cookbook-Rezept für den Betrieb eines eigenen Dream. Beides lässt sich kombinieren: Ein verwalteter oder selbst ausgeführter Dream kuratiert das Gedächtnis, und Milvus hält jede Ebene durchsuchbar.</p>
<h2 id="Try-it" class="common-anchor-header">Probieren Sie es aus<button data-href="#Try-it" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Prototypisieren Sie das vollständige Design auf <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a> in Docker oder auf einem <a href="https://cloud.zilliz.com/signup">kostenlosen Zilliz-Cloud-Cluster</a> (Zilliz Cloud ist verwaltetes Milvus). Milvus Lite ist hier zu eingeschränkt: Das Design stützt sich auf einen NGRAM-Index und auf Spark-Bulk-Import, die eine Serverbereitstellung erfordern. Für die Datenbank siehe <a href="https://github.com/milvus-io/milvus">Milvus auf GitHub</a>; für den Offline-Job den <a href="https://milvus.io/docs/integrate_with_spark.md">Spark-Connector-Leitfaden</a>.</p>
<h2 id="FAQ" class="common-anchor-header">FAQ<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-agent-memory" class="common-anchor-header">Was ist Agentengedächtnis?<button data-href="#What-is-agent-memory" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Agentengedächtnis ist Wissen, das ein KI-Agent aus seiner eigenen Arbeit gewinnt und über Sitzungen hinweg behält. Anthropics Essay vom 6. November 2026 organisiert es in vier Ebenen: durchsuchbare Transkripte, Gedächtnisnotizen, die der Agent schreibt, strukturierte Repräsentationen wie ein Wiki und einen kleinen injizierten Kontext, der zu Beginn jeder Sitzung geladen wird. Es schließt Fine-Tuning, In-Context-Lernen und Kompaktierung aus.</p><h3 id="What-is-Claude-dreaming" class="common-anchor-header">Was ist Claude Dreaming?</h3><p>Dreaming ist ein Offline-Prozess, bei dem Claude vergangene Sitzungstranskripte und einen vorhandenen Memory-Store überprüft und dann einen reorganisierten Store erzeugt: Duplikate werden zusammengeführt, veraltete oder widersprüchliche Einträge werden ersetzt und neue Erkenntnisse werden hinzugefügt. In der Claude API ist es ein asynchroner Job, der einen Memory-Store und 1 bis 100 Sitzungen verarbeitet und sich seit November 2026 in der Research Preview befindet. Der Eingabe-Store wird niemals modifiziert.</p><h3 id="Does-agent-memory-replace-RAG-or-vector-search" class="common-anchor-header">Ersetzt Agent Memory RAG oder die Vektorsuche?</h3><p>Nicht nach Anthropics eigenen Ergebnissen. Bei einem Dokumentationskorpus von etwa 350.000 Dateien erfüllte ein geträumtes Wiki plus Suche 61 % der bewerteten Kriterien, gegenüber 53 % für die Suche allein, und das Wiki allein erreichte 48 %. Kuratierter Memory reduziert, wie viel ein Agent suchen muss, aber das beste Ergebnis behielt eine Suchschicht über dem Rohmaterial bei.</p><h3 id="How-do-I-build-agent-memory-on-Milvus" class="common-anchor-header">Wie baue ich Agent Memory mit Milvus auf?</h3><p>Verwenden Sie zwei Collections. Eine Append-Only-<code translate="no">memory_events</code>-Collection enthält jeden Turn, jeden Tool-Aufruf und jede Notiz; Agenten durchsuchen sie per grep nach exakten Details mit Schlüsselwortübereinstimmung, Teilstringübereinstimmung und JSON-Filtern. Eine <code translate="no">memory_wiki</code>-Collection enthält eine Seite pro Thema; Agenten durchsuchen sie mit hybrider Dense- und BM25-Suche, um Orientierung und verwandte Themen zu finden. Ein Offline-Spark-Job clustert die Ereignisse, schreibt und verifiziert Wiki-Seiten, importiert sie massenhaft als neue Collection-Version und wechselt einen Alias, sodass Sitzungen niemals blockiert werden und jede Version zurückgerollt werden kann.</p>
