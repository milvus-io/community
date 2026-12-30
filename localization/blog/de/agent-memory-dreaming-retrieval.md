---
id: agent-memory-dreaming-retrieval.md
title: >-
  Agentenspeicher nach Anthropics „Dreaming“-Essay: Was sich für das Retrieval
  ändert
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
  Anthropics Essay über Agentenspeicher unterteilt den Speicher in vier Ebenen
  und zeigt, dass kuratierte Wikis plus Suche besser abschneiden als Suche
  allein. Was das für Retrieval-Stacks bedeutet.
origin: 'https://milvus.io/blog/agent-memory-dreaming-retrieval.md'
---
<p><strong>Agentenspeicher</strong> ist das, was ein Agent aus seiner eigenen Arbeit lernt und über Sitzungen hinweg behält. Anthropics Essay vom 6. November 2026 unterteilt ihn in vier Ebenen (Transkripte, Notizen, Repräsentationen, injizierter Kontext) plus einen Offline-„Dreaming“-Durchlauf, der sie kuratiert. Das wichtigste Ergebnis für Entwickler von Retrieval-Systemen: Kuratierter Speicher in Kombination mit Suche erzielte bessere Ergebnisse als Suche allein.</p>
<p><em>Zuletzt aktualisiert: November 2026</em></p>
<h2 id="Key-takeaways" class="common-anchor-header">Die wichtigsten Erkenntnisse<button data-href="#Key-takeaways" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li>Anthropics Essay „<a href="https://www.anthropic.com/research/components-of-agent-memory">The components of agent memory</a>“ (6. Nov. 2026) definiert eine vierstufige Speicherhierarchie und schließt Gewichtsaktualisierungen, In-Context-Lernen und Kompaktierung aus dem „Agentenspeicher“ aus.</li>
<li>Bei einem Dokumentationskorpus mit etwa 350.000 Dateien erfüllte ein „geträumtes“ Wiki plus Suche 61 % der bewerteten Kriterien, gegenüber 53 % bei reiner Suche, und verbrauchte etwa 20.000 Token weniger pro Frage (Anthropic, 6. Nov. 2026).</li>
<li>Suche bleibt unverzichtbar. Die beste Konfiguration im Essay behielt eine Suchebene unter den kuratierten Ebenen bei.</li>
<li>Dreaming ist eine echte API: ein asynchroner Job über einen Speicher-Store und 1 bis 100 vergangene Sitzungen, in der Research-Preview der Claude-API (<a href="https://platform.claude.com/docs/en/managed-agents/dreams">Anthropic-Dokumentation</a>, abgerufen am 19. Nov. 2026).</li>
<li>Wenn Sie Ihr eigenes System bauen, kann Milvus der einzige Speicher sein: eine Append-only-Event-Collection, die Sie per grep nach Details durchsuchen, eine Wiki-Collection, die Sie nach Orientierung durchsuchen, und ein Spark-Job, der das Wiki offline neu aufbaut. Das Design finden Sie unten.</li>
</ul>
<h2 id="What-did-Anthropic-actually-publish" class="common-anchor-header">Was hat Anthropic tatsächlich veröffentlicht?<button data-href="#What-did-Anthropic-actually-publish" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Anthropic hat einen technischen Essay veröffentlicht, kein neues Modell. Geschrieben von Lance Martin und datiert auf den 6. November 2026, erklärt er, wie Claudes Speicherfunktionen zusammenspielen, und berichtet über Experimente mit mehreren Benchmarks. Die Dreaming-Funktion selbst wurde bereits früher angekündigt, auf der Code with Claude im Mai 2026 (<a href="https://siliconangle.com/?p=748056">SiliconANGLE, 6. Mai 2026</a>); der November-Essay hat das Design und die Zahlen der Öffentlichkeit zugänglich gemacht.</p>
<p>Die Definition ist bewusst eng gefasst: kein Fine-Tuning, kein In-Context-Lernen und keine Kompaktierung (Zusammenfassungen, die ältere Gesprächsrunden in einem neuen Kontextfenster ersetzen).</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-1.png" alt="A four-layer pyramid: transcripts at the base, then memory notes, memory representations such as a wiki, and injected context at the top, with a dreaming process that reads transcripts and rewrites the upper layers" class="doc-image" id="a-four-layer-pyramid:-transcripts-at-the-base,-then-memory-notes,-memory-representations-such-as-a-wiki,-and-injected-context-at-the-top,-with-a-dreaming-process-that-reads-transcripts-and-rewrites-the-upper-layers">
    <span>Eine vierschichtige Pyramide: Transkripte an der Basis, dann Speicher-Notizen, Speicher-Repräsentationen wie ein Wiki und injizierter Kontext an der Spitze, mit einem Dreaming-Prozess, der Transkripte liest und die oberen Ebenen neu schreibt</span>
  </span>

<em>Abbildung 1. Die in Anthropics Essay beschriebene Speicherhierarchie. Die Ebenenbreiten sind illustrativ.</em></p>
<h2 id="What-are-the-four-layers-of-agent-memory" class="common-anchor-header">Was sind die vier Ebenen des Agentenspeichers?<button data-href="#What-are-the-four-layers-of-agent-memory" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Die vier Ebenen reichen von roh und groß bis kuratiert und klein. Von unten:</p><ol>
<li><strong>Transkripte.</strong> Ein durchsuchbares Ereignisprotokoll darüber, was der Agent getan hat.</li>
<li><strong>Notizen zum Gedächtnis.</strong> Wichtige Beobachtungen, die der Agent während einer Sitzung aufschreibt, normalerweise Dateien in einem Gedächtnisordner oder -speicher.</li>
<li><strong>Gedächtnisrepräsentationen.</strong> Strukturierte Formen, die aus Notizen aufgebaut werden, wie ein Wiki mit verlinkten Seiten.</li>
<li><strong>Injizierter Kontext.</strong> Eine kleine Ebene, die in jede neue Sitzung geladen wird, sodass der Agent nie danach suchen muss. Der Aufsatz merkt an, dass der automatische Speicher von Claude Code nur die ersten 200 Zeilen oder 25 KB von <code translate="no">MEMORY.md</code> lädt.</li>
</ol>
<p><strong>Träumen</strong> ist der Prozess, der die Ebenen verbindet. Zwischen den Sitzungen liest Claude Transkripte und vorhandene Notizen erneut, korrigiert Notizen, die sich als falsch erwiesen haben, baut Repräsentationen auf und befördert Wichtiges in den injizierten Kontext. Der Aufsatz schreibt die Idee der Forschung zum Schlafzeit-Computing von Letta und UC Berkeley zu (<a href="https://arxiv.org/abs/2504.13171">arXiv 2504.13171</a>).</p>
<h2 id="Does-curated-memory-beat-search" class="common-anchor-header">Schlägt kuratiertes Gedächtnis die Suche?<button data-href="#Does-curated-memory-beat-search" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>In den eigenen Aufgaben des Aufsatzes schlug kuratiertes Gedächtnis plus Suche die Suche allein, und kuratiertes Gedächtnis allein tat dies manchmal auch. Die Zahlen unten stammen von Anthropic, aus dem Aufsatz vom 6. November; der Aufsatz veröffentlicht keine Konfidenzintervalle, und einige Vergleiche stammen aus einer kleinen Anzahl von Läufen.</p>
<table>
<thead>
<tr><th>Aufgabe (Anthropic, 6. Nov. 2026)</th><th>Suche allein</th><th>Kuratiertes Gedächtnis</th><th>Kuratiert + Suche</th></tr>
</thead>
<tbody>
<tr><td>Stainless-Dokumente, ~350K Dateien (~420M Tokens), 25 Fragen</td><td>53%</td><td>48% (Wiki nach 128 Traum-Sitzungen; 13% zu Beginn)</td><td><strong>61%</strong>, ~20K weniger Tokens pro Frage</td></tr>
<tr><td>Harvey-LAB-Fusionsaufgabe, Multidokument-Fragen</td><td>73%</td><td><strong>87%</strong> (Wiki)</td><td>nicht berichtet</td></tr>
<tr><td>CL-Bench-Datenbankaufgabe, Opus 5.5 durchschnittliche Belohnung</td><td>0,655 (ohne Gedächtnis)</td><td><strong>0,838</strong> (mit Gedächtnis)</td><td>n. z.</td></tr>
</tbody>
</table>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-2.png" alt="Horizontal bar chart drawn to scale: on Stainless docs, wiki before dreaming 13%, wiki after 128 dreams 48%, search alone 53%, wiki plus search 61%; on Harvey LAB, search alone 73%, wiki 87%" class="doc-image" id="horizontal-bar-chart-drawn-to-scale:-on-stainless-docs,-wiki-before-dreaming-13%,-wiki-after-128-dreams-48%,-search-alone-53%,-wiki-plus-search-61%;-on-harvey-lab,-search-alone-73%,-wiki-87%">
    <span>Horizontales Balkendiagramm maßstabsgetreu: bei Stainless-Dokumenten, Wiki vor dem Träumen 13%, Wiki nach 128 Träumen 48%, Suche allein 53%, Wiki plus Suche 61%; bei Harvey LAB, Suche allein 73%, Wiki 87%</span>
  </span>

<em>Abbildung 2. Berichtete Werte aus Anthropics Aufsatz, maßstabsgetreu dargestellt.</em></p>
<p>Zwei Einschränkungen aus demselben Aufsatz: Bei einer anderen Harvey-Aufgabe wuchs das Wiki auf das 1,77-Fache seines Quellkorpus (203 KB gegenüber 115 KB), und die Aufzeichnung nur von Fehlern reduzierte den CL-Bench-Gewinn von Opus 5 um 0,234. Was der Agent zu schreiben wählt, ist entscheidend.</p>
<h2 id="Is-agent-memory-the-same-as-RAG" class="common-anchor-header">Ist Agentengedächtnis dasselbe wie RAG?<button data-href="#Is-agent-memory-the-same-as-RAG" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Nein, aber sie teilen sich den Abrufschritt. <a href="https://zilliz.com/learn/Retrieval-Augmented-Generation">RAG</a> ruft aus einem Korpus ab, den jemand anderes geschrieben hat; Agentengedächtnis ruft aus dem ab, was der Agent über seine eigene Arbeit geschrieben hat, und fügt einen Schreibpfad und einen Kuratierungsschritt hinzu.</p>
<p>Der Aufsatz behält die Suche im Bild (durchsuchbare Transkripte und Suche beim besten Stainless-Ergebnis), sagt aber <strong>nicht</strong>, wie diese Suche funktioniert. Er erwähnt Datei-, Text- und Transkriptsuche und erwähnt nie Einbettungen oder Vektorsuche. Die verwalteten Gedächtnisspeicher von Anthropic werden als Verzeichnis unter <code translate="no">/mnt/memory/</code> in die Sandbox des Agenten eingebunden und mit den Standard-Agent-Dateiwerkzeugen gelesen (<a href="https://platform.claude.com/docs/en/managed-agents/memory">Gedächtnisdokumentation</a>, abgerufen am 19. Nov. 2026). Behandeln Sie daher jede Behauptung, „Anthropic verwendet Vektorsuche für das Gedächtnis“, als unbelegt.</p><pre><code class="language-html"><h2 id="How-do-you-build-agent-memory-on-Milvus" class="common-anchor-header">Wie baut man ein Agenten-Gedächtnis auf Milvus auf?<button data-href="#How-do-you-build-agent-memory-on-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Anthropics verwaltete Memory-Speicher sind Dateien in einer Sandbox. Ein selbst gebautes Gedächtnis braucht überhaupt keine Dateien: Milvus kann der einzige Speicher sein – sowohl für den Rohverlauf als auch für das kuratierte Wiki. Der Entwurf unten verwendet zwei Collections und zwei Arten, sie zu durchsuchen: <strong>Durchsuche das Wiki zur Orientierung, grep das Ereignisprotokoll nach Details.</strong> Es handelt sich um einen Referenzentwurf, kein benchmarktes System; Schwellenwerte, die als Startpunkte bezeichnet werden, müssen an deinen eigenen Daten angepasst werden.</p>
<h3 id="Architecture" class="common-anchor-header">Architektur</h3></code></pre><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-3.png" alt="Architecture: an agent session searches a memory_wiki collection (an alias pointing to the live version) for direction and greps a memory_events collection for exact details, and appends turns, tool calls and notes to memory_events; an offline Spark dream job reads a snapshot of memory_events, bulk imports a new wiki version, and switches the alias" class="doc-image" id="architecture:-an-agent-session-searches-a-memory_wiki-collection-(an-alias-pointing-to-the-live-version)-for-direction-and-greps-a-memory_events-collection-for-exact-details,-and-appends-turns,-tool-calls-and-notes-to-memory_events;-an-offline-spark-dream-job-reads-a-snapshot-of-memory_events,-bulk-imports-a-new-wiki-version,-and-switches-the-alias">
    <span>Architektur: Eine Agent-Sitzung durchsucht eine memory_wiki-Collection (einen Alias, der auf die Live-Version zeigt) nach Orientierung und durchsucht eine memory_events-Collection mit grep nach genauen Details; sie hängt Turns, Tool-Aufrufe und Notizen an memory_events an. Ein Offline-Spark-Dream-Job liest einen Snapshot von memory_events, importiert per Massenimport eine neue Wiki-Version und wechselt den Alias.</span>
  </span>

<em>Abbildung 3. Zwei Collections, zwei Suchmöglichkeiten, ein Offline-Job. Konzeptionell.</em></p><ul>
<li><strong><code translate="no">memory_events</code></strong> ist die rohe Basis: jeder Turn, Tool-Aufruf und jede Notiz, append-only. Es ist die Quelle der Wahrheit.</li>
<li><strong><code translate="no">memory_wiki</code></strong> ist das, was das Träumen produziert: eine Seite pro Thema plus ein paar eingefügte Fakten. Sessions lesen es über einen <a href="https://milvus.io/docs/manage-aliases.md">Alias</a>, der auf die aktuelle Version zeigt.</li>
<li><strong>Online</strong> hängt eine Session an <code translate="no">memory_events</code> an, durchsucht das Wiki, um das richtige Thema zu finden, und durchsucht die Ereignisse per grep nach exakten Details.</li>
<li><strong>Offline</strong> liest ein Dream-Job einen Snapshot von <code translate="no">memory_events</code>, baut eine neue Wiki-Version als neue Collection auf und wechselt den Alias. Sessions warten nie darauf.</li>
</ul>
<h3 id="Schema-two-collections" class="common-anchor-header">Schema: zwei Collections</h3><p><code translate="no">memory_events</code>, online geschrieben, nie bearbeitet:</p>
<table>
<thead>
<tr><th>Feld</th><th>Typ</th><th>Zweck</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">event_id</code></td><td>VARCHAR, Primärschlüssel</td><td>Eindeutig pro Ereignis</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR, <a href="https://milvus.io/docs/use-partition-key.md">Partitionsschlüssel</a></td><td>Ein Tenant pro Agent oder Benutzer; jede Anfrage filtert darauf</td></tr>
<tr><td><code translate="no">session_id</code></td><td>VARCHAR</td><td>Session, zu der das Ereignis gehört</td></tr>
<tr><td><code translate="no">created_at</code></td><td>INT64</td><td>Epoch-Millisekunden; Zeitfenster und Sortierung</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">turn</code>, <code translate="no">tool_call</code> oder <code translate="no">note</code></td></tr>
<tr><td><code translate="no">text</code></td><td>VARCHAR, Analyzer und Match aktiviert</td><td>Der Inhalt; Eingabe für BM25, Stichwort-Match (<code translate="no">TEXT_MATCH</code> benötigt sowohl <code translate="no">enable_analyzer</code> als auch <code translate="no">enable_match</code>) und Teilstring-Match</td></tr>
<tr><td><code translate="no">dense</code></td><td>FLOAT_VECTOR</td><td>Embedding von <code translate="no">text</code></td></tr>
<tr><td><code translate="no">sparse</code></td><td>SPARSE_FLOAT_VECTOR</td><td>Erzeugt durch Milvus’ <a href="https://milvus.io/docs/full-text-search.md">BM25-Funktion</a> aus <code translate="no">text</code></td></tr>
<tr><td><code translate="no">meta</code></td><td><a href="https://milvus.io/docs/json-field-overview.md">JSON</a></td><td>Tool-Name, Exit-Code, Dateipfade, Fehlercodes</td></tr>
</tbody>
</table><p><code translate="no">memory_wiki_&lt;run&gt;</code>, von einem Dream-Run geschrieben, danach schreibgeschützt:</p><table>
<thead>
<tr><th>Feld</th><th>Typ</th><th>Zweck</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">page_id</code></td><td>VARCHAR, Primärschlüssel</td><td>Pro Thema stabil, sodass eine Seite ihre ID über Versionen hinweg behält</td></tr>
<tr><td><code translate="no">agent_id</code></td><td>VARCHAR, Partitionsschlüssel</td><td>Gleiche Mandantengrenze wie die Events</td></tr>
<tr><td><code translate="no">kind</code></td><td>VARCHAR</td><td><code translate="no">wiki</code> (eine Themenseite) oder <code translate="no">injected</code> (ein kurzer Fakt, der beim Start der Sitzung geladen wird)</td></tr>
<tr><td><code translate="no">title</code>, <code translate="no">text</code></td><td>VARCHAR</td><td>Die Seite; <code translate="no">text</code> hat den Analyzer aktiviert</td></tr>
<tr><td><code translate="no">dense</code>, <code translate="no">sparse</code></td><td>Vektoren</td><td>Einbettung und BM25 der Seite, für die Hybridsuche</td></tr>
<tr><td><code translate="no">source_event_ids</code></td><td>ARRAY von VARCHAR</td><td>Events, auf denen die Seite basiert: der Pfad von der Zusammenfassung zurück zu den Belegen</td></tr>
<tr><td><code translate="no">support_count</code>, <code translate="no">session_count</code>, <code translate="no">last_seen_at</code></td><td>INT64</td><td>Wie viele Belege, aus wie vielen Sitzungen, wie aktuell</td></tr>
<tr><td><code translate="no">dream_run_id</code></td><td>VARCHAR</td><td>Welcher Lauf diese Version erzeugt hat</td></tr>
</tbody>
</table>
<p>Indizes: ein Vektorindex auf <code translate="no">dense</code> und ein Sparse-Inverted-Index auf <code translate="no">sparse</code> in beiden Collections; auf <code translate="no">memory_events</code> ein <a href="https://milvus.io/docs/ngram.md">NGRAM-Index</a> auf <code translate="no">text</code> für Teilstring-Treffer sowie Skalarindizes auf <code translate="no">kind</code> und <code translate="no">created_at</code>.</p>
<p>Warum zwei Collections statt einer mit einem Layer-Feld:</p>
<ul>
<li><strong>Unterschiedliche Lebenszyklen.</strong> Events kommen einzeln an, den ganzen Tag. Das Wiki wird in großen Läufen neu berechnet. Die Trennung bedeutet, dass ein Dream-Rewrite nie mit Live-Writes konkurriert.</li>
<li><strong>Atomare Veröffentlichung und Rollback.</strong> Jeder Lauf schreibt eine vollständig neue Wiki-Collection; der Alias wechselt erst, wenn alle Prüfungen bestanden sind, und die vorherige Version bleibt für das Rollback erhalten.</li>
<li><strong>Das Rohprotokoll bleibt unveränderlich.</strong> Nichts in <code translate="no">memory_events</code> muss nach einem Dream markiert oder neu geschrieben werden. Welche Events eine Seite aufgenommen hat, wird genau einmal in <code translate="no">source_event_ids</code> festgehalten.</li>
<li><strong>Es entspricht der Art, wie Batch-Engines in Milvus schreiben.</strong> Der Bulk-Import einer neuen Collection ist die natürliche Ausgabe eines Spark-Jobs und weitaus günstiger als zeilenweise Aktualisierungen.</li>
</ul>
<h3 id="Write-path" class="common-anchor-header">Schreibpfad</h3><p>Nur <code translate="no">memory_events</code> wird online beschrieben. Jede Runde und jeder Tool-Aufruf wird zu einer Zeile (lange Tool-Ausgaben werden in Blöcke aufgeteilt), und eine Notiz ist eine Zeile mit <code translate="no">kind = note</code>. Ihre Anwendung berechnet <code translate="no">dense</code> zum Zeitpunkt des Schreibens; Milvus berechnet den BM25-Vektor und pflegt den NGRAM-Index, sodass ein neuer Fehlercode oder Dateipfad sofort durchsuchbar ist, sobald die Zeile eintrifft. Notizen werden beim Schreiben nicht dedupliziert; das ist die Aufgabe des Dream-Jobs, wodurch der heiße Pfad ein einfacher Insert bleibt.</p>
<h3 id="Search-the-wiki-for-direction-grep-for-details" class="common-anchor-header">Suche: das Wiki für die Richtung, Grep für Details</h3><p>Die beiden Collections beantworten unterschiedliche Fragen, und ein Agent nutzt beide.</p>
<p><strong>Das Wiki für die Richtung durchsuchen.</strong> „Was wissen wir über Releases?“ oder „Was hängt mit diesem Fehler zusammen?“ ist eine semantische Frage. Eine <a href="https://milvus.io/docs/multi-vector-search.md">Hybridsuche</a> auf <code translate="no">memory_wiki</code> (dense plus BM25, kombiniert mit dem <a href="https://milvus.io/docs/rrf-ranker.md">RRF-Ranker</a>) liefert die passenden Themenseiten, und die nächstgelegenen anderen Seiten zeigen, was damit zusammenhängt. Jeder Treffer enthält <code translate="no">source_event_ids</code>: wo die Belege liegen.</p>
<p><strong>Die Events für Details durchsuchen.</strong> „Was genau hat der Signierer ausgegeben?“ oder „Welcher Befehl hat es behoben?“ benötigt den Originaltext, keine Zusammenfassung. Auf <code translate="no">memory_events</code> ist das Filtern, keine Ähnlichkeitssuche:</p>
<ul>
<li><a href="https://milvus.io/docs/keyword-match.md">Keyword-Match</a> (<code translate="no">TEXT_MATCH</code>) für ganze Tokens wie <code translate="no">E1042</code>;</li>
<li><code translate="no">LIKE</code>-Muster, beschleunigt durch den NGRAM-Index, für Fragmente wie Teile eines Pfads oder eines Funktionsnamens;</li>
<li><a href="https://milvus.io/docs/json-field-overview.md">JSON-Filter</a> auf <code translate="no">meta</code>, zum Beispiel nur fehlgeschlagene Tool-Aufrufe;</li>
<li>Zeitbereiche und <code translate="no">session_id</code>, in Zeitreihenfolge zurückgegeben.</li>
</ul>
<p><strong>Beides kombinieren.</strong> Ein typischer Abruf durchsucht zuerst das Wiki und grept dann nur innerhalb der Events, die die Seite zitiert, oder der umliegenden Sitzungen. Das Wiki sagt dem Agenten, wo er suchen soll; Grep liest, was tatsächlich passiert ist. Wenn das Wiki noch nichts enthält (ein Thema, das neuer ist als der letzte Dream), grept der Agent und durchsucht aktuelle Events direkt per Hybridsuche. Injizierte Fakten werden gar nicht durchsucht; sie werden beim Sitzungsstart mit einem einfachen Filter auf <code translate="no">kind == "injected"</code> geladen.</p>
<p>Dies spiegelt die beste Konfiguration aus dem Essay wider: kuratiertes Gedächtnis oben, mit Suche über dem Rohmaterial darunter. Eine Zusammenfassung kann veraltet oder falsch sein; die Events sind das, was passiert ist. Wir haben noch nicht gemessen, wie viel jeder Teil zu echten Agent-Transkripten beiträgt. Behandeln Sie die Aufteilung daher als Ausgangspunkt, den Sie mit Ihrer eigenen Arbeitslast testen können.</p>
<h3 id="Running-dreaming-offline-with-Spark" class="common-anchor-header">Dreaming offline mit Spark ausführen</h3><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/master/blog/en/agent-memory-dreaming-retrieval-4.png" alt="One dream run as a Spark job: read an events snapshot and the current wiki, cluster per agent, analyze topics, write pages with an LLM, verify each claim against the cited events, then bulk import a new wiki collection and switch the alias" class="doc-image" id="one-dream-run-as-a-spark-job:-read-an-events-snapshot-and-the-current-wiki,-cluster-per-agent,-analyze-topics,-write-pages-with-an-llm,-verify-each-claim-against-the-cited-events,-then-bulk-import-a-new-wiki-collection-and-switch-the-alias">
    <span>Ein Dream-Lauf als Spark-Job: eine Ereignis-Snapshot und das aktuelle Wiki lesen, pro Agent clusteren, Themen analysieren, Seiten mit einem LLM schreiben, jede Behauptung gegen die zitierten Ereignisse prüfen, dann eine neue Wiki-Sammlung per Massenimport laden und den Alias umschalten</span>
  </span>

<em>Abbildung 4. Ein Dream-Lauf als Spark-Job. Konzeptionell.</em></p>
<p>Dreaming ist ein Batch-Job über eine große Tabelle, genau dafür ist Spark gedacht. Der <a href="https://milvus.io/docs/integrate_with_spark.md">Spark-Connector für Milvus</a> liest eine Collection in einen DataFrame und schreibt DataFrames über Massenimport zurück, auch in Zilliz Cloud, mit einer dokumentierten Databricks-Einrichtung. Ein Lauf:</p><ol>
<li><strong>Lesen.</strong> Eine Momentaufnahme von <code translate="no">memory_events</code> seit dem letzten Lauf sowie die aktuelle Wiki-Version in DataFrames laden. Der Job arbeitet auf einer festen Kopie, sodass Live-Sitzungen weiter schreiben.</li>
<li><strong>Clustern.</strong> Pro Agent die Ereignisvektoren mit Spark MLlib clusteren (zum Beispiel k-means). Ereignisse, die einer bestehenden Wiki-Seite nahe sind, werden dem Thema dieser Seite zugeordnet, statt ein neues zu beginnen, sodass Seiten-IDs stabil bleiben.</li>
<li><strong>Analysieren.</strong> Jedes Thema nach Größe, Aktualität und der Anzahl beteiligter Sitzungen bewerten. Beinahe-Duplikate von Notizen finden sowie Paare, die nahe beieinanderliegen, aber widersprüchlich sind, wie zwei verschiedene Fixes für denselben Fehler; zeitliche Reihenfolge und Belege entscheiden, was aktuell ist.</li>
<li><strong>Seiten schreiben.</strong> Für jedes geänderte Thema von den Executoren ein LLM aufrufen, um eine Seite zu schreiben oder zu aktualisieren: was jetzt zutrifft, wie man es macht, bekannte Fehler. Jede Aussage zitiert die Ereignis-IDs, aus denen sie stammt.</li>
<li><strong>Verifizieren.</strong> Jede Aussage gegen die Ereignisse prüfen, die sie zitiert, mit demselben grep, den ein Agent ausführen würde. Aussagen ohne Belege werden verworfen. Dies ist der Schritt „Notizen gegen Transkripte korrigieren“, den der Aufsatz beschreibt.</li>
<li><strong>Veröffentlichen.</strong> Die Seiten einbetten, unveränderte Seiten übernehmen, das Ergebnis als neue Collection <code translate="no">memory_wiki_&lt;run&gt;</code> per Bulk-Import schreiben, Zeilenanzahlen und ein paar bekannte Abfragen prüfen, dann den Alias umstellen. Die vorherige Version für Rollback aufbewahren. Die am häufigsten verwendeten Fakten über Sitzungen hinweg werden zu <code translate="no">injected</code>-Zeilen, innerhalb eines festen Budgets (das Äquivalent bei Claude Code sind die ersten 200 Zeilen oder 25 KB von <code translate="no">MEMORY.md</code>).</li>
</ol><p>Planen Sie es nächtlich oder nach einer festgelegten Anzahl neuer Sitzungen pro Agent ein. Jeder Durchlauf berechnet nur Agenten mit neuen Ereignissen neu; alles andere wird unverändert übernommen. Jedes System, das einen Collection-Snapshot lesen und eine neue Collection per Massenimport befüllen kann, passt in dasselbe Muster; wir verwenden hier Spark, weil sein Milvus-Connector öffentlich und dokumentiert ist.</p>
<p>Behalten Sie die Größe des Erzeugten im Auge. Bei einer Harvey-Aufgabe in Anthropics Essay wuchs das Wiki auf das 1,77-fache seines Quellkorpus an. Begrenzen Sie daher die Seitenlänge und verfolgen Sie das Verhältnis von Wiki zu Ereignissen pro Agent.</p><h2 id="Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="common-anchor-header">Sollten Sie das verwaltete Dreaming von Anthropic nutzen oder Ihr eigenes aufbauen?<button data-href="#Should-you-use-Anthropics-managed-dreaming-or-build-your-own" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Nutzen Sie verwaltetes Dreaming, wenn Sie bereits Claude Managed Agents ausführen und Kuration ohne eigene Pipeline wünschen. Bauen Sie Ihr eigenes, wenn Sie ein anderes Modell, eine eigene Suche oder Kontrolle über die Datenverarbeitung benötigen. Die entscheidenden Fakten aus der Dokumentation zu Dreams von Anthropic (Stand: 19. November 2026):</p>
<table>
<thead>
<tr><th>Frage</th><th>Verwaltetes Dreaming (Anthropic)</th><th>Selbst gebaut (z. B. Milvus + ein Spark-Dream-Job)</th></tr>
</thead>
<tbody>
<tr><td>Status</td><td>Forschungsvorschau; Zugriff auf Anfrage</td><td>Was auch immer Sie bereitstellen</td></tr>
<tr><td>Eingaben</td><td>Ein Memory Store plus 1 bis 100 Sitzungen</td><td>Alles, was Sie protokollieren</td></tr>
<tr><td>Ausgabe</td><td>Ein neuer Memory Store; die Eingabe wird nie verändert</td><td>Ihre Wahl; bewahren Sie alte Versionen für ein Rollback auf</td></tr>
<tr><td>Laufzeit</td><td>Minuten bis zu einigen Stunden, asynchron</td><td>Hängt von Ihrem Job ab</td></tr>
<tr><td>Kosten</td><td>Standard-Tokensätze für das gewählte Modell</td><td>Modell-Token plus Indexspeicher und Rechenleistung</td></tr>
<tr><td>Datenverarbeitung</td><td>Nicht für ZDR berechtigt, außer bei selbst gehosteten Managed Agents; nicht HIPAA-konform</td><td>Ihre Infrastruktur, Ihre Richtlinie</td></tr>
<tr><td>Suche über den Speicher</td><td>Datei-Tools in der Sandbox; kein Vektorindex dokumentiert</td><td>Hybride Suche im Wiki, grep (Schlüsselwort, Teilstring, JSON-Filter) auf den Ereignissen</td></tr>
</tbody>
</table>
<p>Die Dokumentation verlinkt außerdem ein Cookbook-Rezept für die Ausführung eines eigenen Dreams. Beides lässt sich kombinieren: Ein verwaltetes oder selbst ausgeführtes Dream kuratiert den Speicher, und Milvus hält jede Ebene durchsuchbar.</p><h2 id="Try-it" class="common-anchor-header">Ausprobieren<button data-href="#Try-it" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Prototypisieren Sie das vollständige Design auf <a href="https://milvus.io/docs/install_standalone-docker.md">Milvus Standalone</a> in Docker oder auf einem <a href="https://cloud.zilliz.com/signup">kostenlosen Zilliz-Cloud-Cluster</a> (Zilliz Cloud ist verwaltetes Milvus). Milvus Lite ist hierfür zu eingeschränkt: Das Design basiert auf einem NGRAM-Index und auf Spark-Massenimport, die eine Serverbereitstellung erfordern. Für die Datenbank siehe <a href="https://github.com/milvus-io/milvus">Milvus auf GitHub</a>; für den Offline-Job den <a href="https://milvus.io/docs/integrate_with_spark.md">Spark-Connector-Leitfaden</a>.</p>
<h2 id="FAQ" class="common-anchor-header">FAQ<button data-href="#FAQ" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="What-is-agent-memory" class="common-anchor-header">Was ist Agentengedächtnis?</h3><p>Agentengedächtnis ist Wissen, das ein KI-Agent aus seiner eigenen Arbeit gewinnt und über Sitzungen hinweg behält. Anthropics Essay vom 6. November 2026 organisiert es in vier Ebenen: durchsuchbare Transkripte, vom Agenten geschriebene Gedächtnisnotizen, strukturierte Darstellungen wie ein Wiki sowie ein kleiner injizierter Kontext, der zu Beginn jeder Sitzung geladen wird. Ausgenommen sind Fine-Tuning, In-Context-Lernen und Kompaktierung.</p>
<h3 id="What-is-Claude-dreaming" class="common-anchor-header">Was ist Claude-Dreaming?</h3><p>Dreaming ist ein Offline-Prozess, bei dem Claude vergangene Sitzungstranskripte und einen vorhandenen Speicher überprüft und anschließend einen neu organisierten Speicher erstellt: Duplikate werden zusammengeführt, veraltete oder widersprüchliche Einträge ersetzt und neue Erkenntnisse hinzugefügt. In der Claude-API ist es ein asynchroner Auftrag über einen Speicher und 1 bis 100 Sitzungen, der sich seit November 2026 in der Research-Preview befindet. Der Eingabespeicher wird nie verändert.</p>
<h3 id="Does-agent-memory-replace-RAG-or-vector-search" class="common-anchor-header">Ersetzt Agentengedächtnis RAG oder Vektorsuche?</h3><p>Nicht nach Anthropics eigenen Ergebnissen. Bei einem Dokumentationskorpus mit etwa 350.000 Dateien erfüllte ein per Dreaming erstelltes Wiki plus Suche 61 % der bewerteten Kriterien, gegenüber 53 % bei reiner Suche; das Wiki allein erreichte 48 %. Kuratiertes Gedächtnis reduziert, wie viel ein Agent suchen muss, aber das beste Ergebnis behielt eine Suchschicht über dem Rohmaterial.</p>
<h3 id="How-do-I-build-agent-memory-on-Milvus" class="common-anchor-header">Wie baue ich Agentengedächtnis auf Milvus?</h3><p>Verwenden Sie zwei Collections. Eine Append-only-Collection <code translate="no">memory_events</code> speichert jede Runde, jeden Tool-Aufruf und jede Notiz; Agenten durchsuchen sie mithilfe von Schlüsselwortabgleich, Substring-Abgleich und JSON-Filtern nach genauen Details. Eine Collection <code translate="no">memory_wiki</code> enthält eine Seite pro Thema; Agenten durchsuchen sie mit hybrider Dichte- und BM25-Suche, um Richtung und verwandte Themen zu finden. Ein Offline-Spark-Job clustert die Ereignisse, schreibt und verifiziert Wiki-Seiten, importiert sie per Massenimport als neue Collection-Version und wechselt einen Alias, sodass Sitzungen nie blockiert werden und jede Version zurückgerollt werden kann.</p>
