---
id: jevs-cheap-decisions-make-semantic-caching-worth-another-try.md
title: >-
  Jevs günstige Entscheidungen machen semantisches Caching einen weiteren
  Versuch wert
author: 'James Luan, CTO of Zilliz'
date: 2026-10-12T00:00:00.000Z
cover: assets.zilliz.com/jevs_cheap_decisions_semantic_caching_cover_08494007d4.jpg
tag: Tutorials
recommend: false
publishToMedium: true
tags: 'Milvus, vector database'
meta_keywords: 'Jev, GPTCache, semantic caching, LLM caching'
meta_title: |
  Jev’s Cheap Decisions Make Semantic Caching Worth Another Try
desc: >-
  Zilliz-CTO James Luan untersucht GPTCache erneut mit Jev und testet, ob
  kostengünstige Antwortprüfungen falsche Cache-Treffer reduzieren können und
  semantisches Caching einen weiteren Versuch wert machen.
origin: >-
  https://milvus.io/blog/jevs-cheap-decisions-make-semantic-caching-worth-another-try.md
---
<p>Als TypeSafe AI am 15. September <a href="https://typesafe.ai/blog/introducing-system-one-models-and-jev">Jev</a> veröffentlichte, dachte ich an ein Projekt, das unser Team 2023 gestartet hatte: GPTCache.</p>
<p>Jev nimmt eine Informationsmenge und einen Satz definierter Fragen entgegen und liefert strukturierte Entscheidungen: ein Ja oder Nein, eine Auswahl oder einen Wert mit Wahrscheinlichkeiten. Der <a href="https://docs.typesafe.ai/models">ausgewiesene Preis</a> liegt bei 0,042 US-Dollar pro Million Input-Tokens; für Output wird nichts berechnet.</p>
<p>Wir haben <a href="https://github.com/zilliztech/GPTCache">GPTCache</a> entwickelt, um eine bereits beantwortete Frage zu finden, die einer neuen Anfrage semantisch ähnlich ist, und dann die Antwort wiederzuverwenden, anstatt ein großes Sprachmodell erneut aufzurufen. Das Projekt zog mehr als 8.200 GitHub-Sterne an, hinterließ uns aber auch ein schwieriges Problem: Zwei Fragen können ähnlich genug sein, um gemeinsam abgerufen zu werden, während sie dennoch unterschiedliche Antworten erfordern.</p>
<p>Wir hatten erwogen, ein weiteres Modell einzusetzen, um jede zwischengespeicherte Antwort vor ihrer Rückgabe zu prüfen. Das Problem war die Wirtschaftlichkeit. Ein Cache existiert, um teure Modellaufrufe zu vermeiden. Einen teuren Aufruf zur Validierung jedes Treffers hinzuzufügen, könnte einen Großteil der Einsparungen zunichtemachen.</p>
<p>Jev machte diesen Kompromiss wieder testenswert. Ich wollte herausfinden, ob eine kostengünstige Wiederverwendungsprüfung die Fehler abfangen kann, die die Ähnlichkeitssuche übersehen hatte.</p>
<custom-h1>Die Herausforderungen, vor denen GPTCache steht</custom-h1><p>Anfang 2023 nutzte fast unser gesamtes Team GPT. Zwei Muster wurden schnell offensichtlich: Die Aufrufe waren teuer, und viele Fragen wiederholten sich.</p>
<p>„Wie setze ich mein Passwort zurück?" und „Was soll ich tun, wenn ich mein Passwort vergessen habe?" sind unterschiedliche Cache-Schlüssel, benötigen aber oft dieselbe Antwort. Gleiches gilt für viele FAQs. Als Team, das Vektordatenbanken entwickelt, wussten wir bereits, wie man semantisch ähnliche Inhalte findet. Warum diese Fähigkeit nicht nutzen, um die wiederholte Erzeugung derselben Antwort zu vermeiden?</p>
<p>Wir starteten GPTCache im März. Bis April war es unter der Überschrift „Halbiere deine LLM-API-Kosten um das Zehnfache" auf <a href="https://news.ycombinator.com/item?id=35471071">Hacker News</a> und wurde bald in LangChain integriert.</p>
<p>Je vielfältiger die Arbeitslasten wurden, desto schwieriger waren die Grenzen der Ähnlichkeit zu ignorieren:</p>
<ul>
<li>Ein Benutzer fragt ausschließlich nach Code, aber die zwischengespeicherte Antwort enthält zwei Absätze Erklärung. Ein nachgelagertes Programm kann diese möglicherweise nicht parsen.</li>
<li>Ein Benutzer bittet um zehn Sätze, die auf „Gaming" enden, aber die zwischengespeicherte Antwort endet mit kleingeschriebenem „gaming". Die Bedeutung ist nahe; die angeforderte Ausgabe ist dennoch falsch.</li>
<li>Eine Frage zu Blutdruckmedikamenten, die in Großbritannien erhältlich sind, ähnelt einer allgemeinen Frage zu diesen Medikamenten, aber die regionale Einschränkung verändert, was in die Antwort gehört.</li>
<li>Zwei Anfragen sind identisch, aber die zwischengespeicherte Antwort endet bei „Hier sind die Schritte." Eine exakte Übereinstimmung kann eine unvollständige Antwort nicht brauchbar machen.</li>
</ul>
<p>Wir versuchten, einen Reranker hinzuzufügen, um die Beziehung zwischen den Anfragen zu bewerten. Aber ein Vergleich von Frage zu Frage prüft nicht, ob die Antwort vollständig ist, dem geforderten Format folgt, zur relevanten Region oder Version passt oder aktuell bleibt. Unser <a href="https://github.com/zilliztech/GPTCache#-how-does-it-work">README</a> räumt ein, dass semantische Cache-Treffer falsch-positive Ergebnisse erzeugen können.</p>
<p>Wir mussten entscheiden, ob diese bestimmte Antwort die Anfrage vor uns erfüllen konnte.</p>
<custom-h1>Können wir die Antwort prüfen, bevor wir sie wiederverwenden?</custom-h1><p>Für dieses Experiment behielt ich den Abrufprozess bei und fügte einen Entscheidungsschritt unmittelbar vor der Rückgabe einer zwischengespeicherten Antwort ein. Jev erhielt die aktuelle Anfrage, die zwischengespeicherte Anfrage, die zwischengespeicherte Antwort und die verfügbaren Zeitinformationen. Ich bat es, fünf Dimensionen zu bewerten:</p>
<ul>
<li><strong>Aufgabe:</strong> Löst die Antwort die Aufgabe, die der Benutzer jetzt stellt? Eine machbare Lösung erfüllt keine Anfrage nach der optimalen Lösung.</li>
<li><strong>Einschränkungen:</strong> Stimmen Bedingungen wie Region, Version und Menge noch überein? Eine Anfrage nach Zeichenketten, die einen Ausdruck enthalten, unterscheidet sich von einer nach Zeichenketten, die mit ihm beginnen.</li>
<li><strong>Ausgabe:</strong> Ist die Antwort vollständig und erfüllt sie die Anforderungen an Sprache, Format, Groß-/Kleinschreibung und reine Codeausgabe?</li>
<li><strong>Aktualität:</strong> Hängt die Antwort von Informationen ab, die sich geändert haben könnten? Übersetzungen tun das meist nicht; ein aktueller Preis schon.</li>
<li><strong>Kontext:</strong> Sind die Informationen verfügbar, die zur Beantwortung der Anfrage benötigt werden? Wenn ein Benutzer darum bittet, „den obigen Code" zu ändern, und dieser Code fehlt, kann eine Antwort aus einem anderen Gespräch diese Lücke nicht füllen.</li>
</ul>
<p>Ich verwendete den niedrigsten der fünf Werte, um zu entscheiden, ob eine Wiederverwendung erlaubt wird. Ein hoher Wert für die Aufgabenübereinstimmung kann einen verfehlten Ausgabeanforderung nicht ausgleichen. Die Antwort geht direkt an den Benutzer, daher muss jede wesentliche Bedingung erfüllt sein.</p>
<p>Die Prüfung bewertet nur die Wiederverwendung; sie verifiziert nicht unabhängig die Fakten, Berechnungen oder den Code in der zwischengespeicherten Antwort.</p>
<custom-h1>Jev auf die Probe gestellt</custom-h1><p>Ich verwendete 1.536 Beispiele aus den Datensätzen <a href="https://huggingface.co/datasets/vCache/SemBenchmarkLmArena">LmArena</a> und <a href="https://huggingface.co/datasets/vCache/SemBenchmarkSearchQueries">SearchQueries</a> von vCache. Jedes Beispiel enthielt eine aktuelle Anfrage, eine zwischengespeicherte Anfrage und eine zwischengespeicherte Antwort. Ich behielt 384 Beispiele für die Schwellenwertauswahl zurück und 1.152 für den zurückgehaltenen Test. Der Cache blieb während des gesamten Prozesses unverändert: keine neuen Einträge und keine Verdrängungen.</p>
<p>Der Vergleich umfasste Jev, <a href="https://huggingface.co/convaiinnovations/laya">Laya</a> und die GPTCache-Reranker-Basislinie. Laya ist ein offenes Modell mit 421 Millionen Parametern, basierend auf ModernBERT-large.</p>
<p>Jev und Laya bewerteten dieselben fünf Dimensionen und konnten die Antwort und die Zeitinformationen einsehen. Ich musste Layas Anweisungen erheblich kürzen, um brauchbare Ergebnisse zu erhalten. Der Reranker erhielt nur die aktuelle und die zwischengespeicherte Anfrage und verwendete einen Cross-Encoder, um deren Relevanz zu bewerten. Ich verglich die Ähnlichkeit zwischen den Anfragen, während ich zugleich die Antwort selbst prüfte.</p>
<p>In der ersten Runde verwendete ich feste Schwellenwerte von 0,70 für Jev, 0,60 für Laya und 0,80 für den Reranker. Ich schloss vier Beispiele mit unsicheren Kennzeichnungen aus den Berechnungen von Präzision und Recall aus.</p>
<table>
<thead>
<tr><th><strong>Methode</strong></th><th><strong>Korrekte Wiederverwendung</strong></th><th><strong>Falsche Wiederverwendung</strong></th><th><strong>Übersehene wiederverwendbare Antworten</strong></th><th><strong>Präzision</strong></th><th><strong>Recall</strong></th></tr>
</thead>
<tbody>
<tr><td>Jev</td><td>364</td><td>1</td><td>141</td><td>99,7 %</td><td>72,1 %</td></tr>
<tr><td>Laya</td><td>318</td><td>361</td><td>187</td><td>46,8 %</td><td>63,0 %</td></tr>
<tr><td>Reranker</td><td>401</td><td>477</td><td>104</td><td>45,7 %</td><td>79,4 %</td></tr>
</tbody>
</table>
<p>Hier ist Präzision der Anteil der akzeptierten Antworten, die wiederverwendbar waren; Recall ist der Anteil der wiederverwendbaren Antworten, die die Methode akzeptierte.</p>
<p>Der Reranker holte die meisten wiederverwendbaren Antworten zurück, ließ aber auch 477 falsche Wiederverwendungen zu. Ähnlichkeit allein unterschied nicht zwischen den Antworten, die die aktuelle Anfrage erfüllten, und denen, die es nicht taten.</p>
<p>Laya reduzierte die falschen Wiederverwendungen auf 361, nachdem es Zugriff auf die Antwort erhalten hatte, aber seine Präzision lag immer noch bei nur 46,8 %. Jev akzeptierte 364 wiederverwendbare Antworten und nur eine falsche Wiederverwendung, während es 141 Antworten ablehnte, die hätten wiederverwendet werden können.</p>
<p>Für einen Cache ist das ein Kompromiss, den ich einzugehen bereit bin. Ein Fehltreffer bedeutet, für eine weitere Generierung zu bezahlen. Ein falscher Treffer bedeutet, dem Benutzer eine Antwort zu geben, die nicht zur Anfrage passt.</p>
<p>Ich musste noch wissen, ob der Schwellenwert bei neuen Anfragen Bestand haben würde. Ein Modell kann seine Fehler reduzieren, indem es einfach mehr Antworten ablehnt. Damit dies in einem laufenden System nützlich ist, musste ein anhand einer Menge von Beispielen gewählter Schwellenwert auch bei einer anderen funktionieren.</p>
<p>Für die zweite Runde verwendete ich nur die 384 Kalibrierungsbeispiele, um Schwellenwerte zu wählen, die mindestens 99 % Wiederverwendungspräzision anstreben. Diese Schwellenwerte wandte ich dann ohne Anpassung auf die verbleibenden 1.152 Beispiele an.</p>
<table>
<thead>
<tr><th><strong>Methode</strong></th><th><strong>Schwellenwertauswahl anhand von 384 Beispielen</strong></th><th><strong>Korrekte Wiederverwendung im Testset</strong></th><th><strong>Falsche Wiederverwendung im Testset</strong></th></tr>
</thead>
<tbody>
<tr><td>Jev</td><td>Gewählter Schwellenwert von 0,80</td><td>227</td><td>0</td></tr>
<tr><td>Laya</td><td>Gewählter Schwellenwert akzeptierte 3 Antworten, alle korrekt</td><td>10</td><td>6</td></tr>
<tr><td>Reranker</td><td>Kein Schwellenwert erreichte das Ziel, während er Beispiele akzeptierte</td><td>0</td><td>0</td></tr>
</tbody>
</table>
<p>Jevs gewählter Schwellenwert ließ sich auf den zurückgehaltenen Test übertragen: 227 korrekte Wiederverwendungen und keine beobachteten falschen Wiederverwendungen. Layas nicht. Seine perfekte Präzision bei gerade einmal drei Kalibrierungsbeispielen wurde im Testset zu zehn korrekten und sechs falschen Wiederverwendungen. Der Reranker konnte das Ziel nur erreichen, indem er alles ablehnte.</p>
<p>Das ist das Verhalten, das ich von einem Cache benötige: Ein anhand vergangener Beispiele gewählter Schwellenwert muss bei neuen Anfragen brauchbar bleiben. Jev hat das über diese beiden Partitionen hinweg getan. Ich würde einen Wert von 0,80 nicht als universelle 80-prozentige Wahrscheinlichkeit der Korrektheit lesen oder annehmen, dass zukünftige Arbeitslasten keine falschen Cache-Treffer haben würden.</p>
<custom-h1>Die Regel ändern, ohne neu zu trainieren</custom-h1><p>Ein Beispiel lehrte mich so viel wie die aggregierten Ergebnisse.</p>
<p>Meine erste Aktualitätsregel behandelte fehlende Zeitinformationen als Risiko. Das ist bei Preisen, Nachrichten oder Lagerbeständen sinnvoll. Ohne zu wissen, wann eine Antwort erzeugt wurde, kann es schwierig sein zu beurteilen, ob sie noch aktuell ist.</p>
<p>Aber die Regel lehnte auch eine hypothetische Frage ab: „Wenn du einen beliebigen Gegenstand in Gold verwandeln könntest, welchen würdest du wählen, um seinen Wert zu maximieren?" Die Frage hing nicht vom heutigen Datum oder von aktuellen Ereignissen ab. Doch ohne Zeitstempel erhielt sie leicht einen niedrigen Aktualitätswert.</p>
<p>Der Fehler lag in meiner Regel. Fehlende Zeitinformationen bedeuten nicht, dass Zeitinformationen notwendig sind.</p>
<p>Ich änderte die Prüfung so, dass sie zuerst fragt, ob die Antwort von externen Fakten abhängt, die sich im Laufe der Zeit ändern. Nur dann soll sie bewerten, ob die Informationen aktuell genug sind. Wenn die Aufgabe unabhängig von der Zeit ist, besteht die Aktualitätsprüfung. Mit der überarbeiteten Regel erzielte das hypothetische Beispiel 0,92 und wurde zur Wiederverwendung akzeptiert.</p>
<p>Ich fügte keine Trainingsdaten hinzu und trainierte das Modell nicht neu. Ich änderte die Regel, und die Entscheidung änderte sich mit ihr.</p>
<p>Die Wiederverwendungskriterien ändern sich mit der Anfrage. Eine machbare Lösung kann inakzeptabel werden, wenn der Benutzer nach einer optimalen fragt. „Enthält" und „beginnt mit" mögen ähnlich aussehen, erfordern aber unterschiedliche Ausgaben. Eine Anfrage benötigt möglicherweise aktuelle Informationen; eine andere funktioniert möglicherweise mit einer Antwort von vor Monaten.</p>
<p>Bei einem herkömmlichen Klassifikator bedeutet die Änderung der Entscheidungskriterien oft, Beispiele zu sammeln und neu zu trainieren oder feinzutunen. Hier konnte ich die schriftliche Regel ändern und das neue Verhalten anhand von Gegenbeispielen testen.</p>
<p>Laya hatte in meinem Setup mit den vollständigen Anweisungen zu kämpfen. Keines der 48 geschichteten Beispiele erreichte einen Wert von 0,70. Selbst eine Übersetzungsanfrage mit der Kandidatenantwort „Bonjour." konnte die Aktualitätsprüfung nicht bestehen, obwohl die Regeln ausdrücklich besagten, dass Übersetzungen normalerweise keine aktuellen Informationen erfordern. Das Kürzen der Anweisungen erzeugte die obigen Hauptergebnisse, aber der Schwellenwert bewahrte seine Kalibrierungspräzision auf den zurückgehaltenen Daten weiterhin nicht.</p>
<p>Für die Cache-Wiederverwendung benötige ich eine konsistente Anwendung der Regeln hinter dem Wert.</p>
<custom-h1>Lohnt sich die zusätzliche Prüfung?</custom-h1><p>Ich maß auch die Entscheidungslatenz. Jevs Remote-API lag in meinen Tests bei einer medianen Latenz von 0,79 Sekunden, einschließlich Netzwerk- und Wartezeit. Laya lief lokal auf einem M4 Pro mit einem Median von 0,27 Sekunden. Ich ließ den Reranker in CPU-Stapeln laufen, daher war sein Timing nicht direkt vergleichbar.</p>
<p>Zusätzliche 0,79 Sekunden sind im Anfragepfad von Bedeutung. Ich würde sie gegen die Kosten und die Latenz der Generierung abwägen, die dadurch vermieden wird. Eine kurze Antwort von einem schnellen Modell bietet einen anderen Kompromiss als eine Argumentationsaufgabe, die Tausende von Tokens erzeugt.</p>
<custom-h1>Wo ich Jevs kostengünstige Entscheidungen als Nächstes ausprobieren würde</custom-h1><p>Als wir 2023 GPTCache bauten, wollten wir einen unnötigen Modellaufruf vermeiden. Mit Reasoning-Modellen und Agenten kann unnötige Arbeit viel mehr kosten. Eine Reasoning-Antwort kann Tausende oder Zehntausende von Tokens erzeugen. Ein Agent kann viele Modellaufrufe tätigen, um eine einzige Aufgabe abzuschließen.</p>
<p>Vorzeitige Beendigung ist eine weitere Stelle, an der ich es ausprobieren würde. Nachdem ein Reasoning-Modell 3.000 Tokens erzeugt hat, könnte ein Entscheidungsschritt bewerten, ob es genügend Informationen hat, um abzuschließen, oder ob es vom Kurs abgekommen ist. Früher konnte die Prüfung, ob fortgefahren werden soll, selbst einen teuren Modellaufruf erfordern. Eine kostengünstige Prüfung macht die vorzeitige Beendigung testenswert.</p>
<p>Ich sehe eine ähnliche Gelegenheit im Betrieb. Autoscaling stützt sich üblicherweise auf CPU-Auslastung, Abfragen pro Sekunde und Warteschlangenlänge. Diese Signale beschreiben nicht alles über die Arbeitslast. Ein Stapel teurer hybrider Suchen unterscheidet sich von einfachen Punktabfragen. Fehler, die durch einen ungesunden Knoten verursacht werden, unterscheiden sich von Fehlern, die durch schlechte Client-Parameter verursacht werden. Ein Support-Ticket eines Kunden über ein Ereignis in der nächsten Woche kann ein Grund sein, Kapazität im Voraus zu planen.</p>
<p>Für diese Fälle würde ich das Modell bitten, die Anfragen, Protokolle oder Tickets zu lesen und eine Entscheidung zurückzugeben, auf die das System reagieren kann. Diese Aufgaben erfordern oft nicht das Erzeugen eines Analyseberichts.</p>
<p>Berechtigungen, Ressourcengrenzen und Sicherheitsregeln gehören weiterhin in Code. Der Teil, der die Interpretation von Inhalten erfordert, ist der Ort, an dem ich ein kostengünstigeres Entscheidungsmodell in Betracht ziehen würde.</p>
<p>Ich habe GPTCache erneut aufgesucht, weil das Prüfen einer Antwort billig genug geworden war, um es zu versuchen. Die Experimente gaben mir einen viel klareren Kompromiss: Jev reduzierte die falschen Wiederverwendungen in diesen Tests erheblich, lehnte aber einige gültige Treffer ab und erhöhte die Latenz. Das ist ein nützlicher Ausgangspunkt für ein Design, das wir nur schwer zum Funktionieren gebracht hatten.</p>
<p>Da Reasoning- und Agenten-Arbeitslasten wachsen, erwarte ich, dass diese Entscheidung wertvoller wird: zu wissen, wann ein teurer Modellaufruf tatsächlich notwendig ist.</p>
