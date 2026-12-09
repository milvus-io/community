---
id: how-woodpecker-keeps-wal-writes-fast-and-retention-cheap-in-milvus-3-0.md
title: >-
  Comment Woodpecker maintient la rapidité des écritures WAL et le faible coût
  de la rétention dans Milvus 3.0
author: Zhenyuan Wei
date: 2026-9-2
cover: assets.zilliz.com/cms-cn/woodpecker_milvus_3_cover_17ea8f9006.png
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: >-
  Milvus 3.0, Woodpecker, write-ahead log, cloud-native database, vector
  database costs
meta_title: |
  Milvus 3.0 Woodpecker Service Mode for Low Latency WAL
desc: >-
  Découvrez comment le mode Woodpecker Service dans Milvus 3.0 sépare les
  écritures WAL rapides de la rétention des journaux avec la réplication
  directe, les lectures locales et le stockage d'objets.
origin: >-
  https://milvus.io/blog/how-woodpecker-keeps-wal-writes-fast-and-retention-cheap-in-milvus-3-0.md
---
<p>La journalisation par écriture anticipée (WAL) a toujours été un exercice d'équilibre entre trois objectifs : la durabilité, la latence et le coût.</p>
<p>Les systèmes de journalisation distribués traditionnels comme Kafka, Pulsar et BookKeeper sont devenus des composants fondamentaux des bases de données et des plateformes de streaming. Ils assurent une réplication fiable et une persistance extensible, mais beaucoup de ces systèmes ont été conçus autour d'hypothèses issues de l'ère des centres de données. Bien qu'ils aient évolué pour prendre en charge les déploiements cloud, le trafic de réplication, la rétention locale et la récupération restent des facteurs de coût importants.</p>
<p>Les environnements cloud introduisent un ensemble de contraintes différent. Une base de données répartie sur plusieurs zones de disponibilité doit prendre en compte bien plus que la simple exactitude de la réplication. Le trafic réseau inter-AZ affecte directement les coûts d'exploitation. La capacité SSD locale est coûteuse par rapport au stockage objet. La récupération et le passage à l'échelle doivent fonctionner efficacement dans des environnements où les nœuds peuvent être remplacés dynamiquement.</p>
<p>Ce problème nous a conduits à concevoir <strong>Woodpecker</strong>, le service WAL natif de Milvus conçu pour les déploiements cloud. De RocksMQ dans les déploiements autonomes à Kafka et Pulsar dans les clusters distribués, Milvus a continuellement fait évoluer son architecture WAL. Woodpecker s'inspire des systèmes de journalisation distribués tels que BookKeeper, mais redessine le chemin des données autour du stockage objet et des réseaux cloud.</p>
<p>Milvus prend en charge deux modes de Woodpecker :</p>
<ul>
<li><strong>Mode intégré (disponible dans Milvus 2.6+) :</strong> optimisé pour minimiser les surcoûts d'infrastructure.</li>
<li><strong>Mode service (disponible dans Milvus 3.0+) :</strong> conçu pour offrir une faible latence tout en maintenant des coûts d'infrastructure réduits.</li>
</ul>
<p>Cet article commence par le chemin d'écriture intégré, puis examine comment le mode Service réduit la latence d'écriture et maîtrise les coûts de stockage et de réseau inter-AZ.</p>
<h2 id="Embedded-mode-writes-directly-to-object-storage" class="common-anchor-header">Le mode intégré écrit directement dans le stockage objet<button data-href="#Embedded-mode-writes-directly-to-object-storage" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Le chemin intégré est volontairement minimal. Un client Woodpecker à l'intérieur de Milvus collecte les écritures en mémoire et envoie un lot vers le stockage objet. Etcd conserve les métadonnées du journal. Aucun serveur de journalisation dédié ne se trouve entre le client et le stockage.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/How_Woodpecker_Keeps_WAL_1_c3d01c8a9e.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Figure 1. Le mode intégré met en mémoire tampon les écritures dans Milvus et envoie des lots directement au stockage objet.</em></p>
<p>Pour les charges de travail qui privilégient le débit plutôt que la latence d'une écriture individuelle, cette configuration est économique. Elle élimine le coût de calcul et d'exploitation d'un cluster de messagerie séparé. Le WAL consomme toujours de la mémoire et entraîne des frais de stockage et de requêtes, mais il n'y a que très peu d'infrastructure supplémentaire à exécuter.</p>
<p>La fenêtre de regroupement fixe la limite. Une écriture ne peut pas se terminer tant que son lot n'a pas atteint le stockage objet. Réduire cette attente nécessite un autre endroit pour acquitter l'écriture, ce que propose le mode Service de Woodpecker.</p>
<h2 id="Service-mode-completes-writes-on-replicated-LogStores" class="common-anchor-header">Le mode service finalise les écritures sur des LogStores répliqués<button data-href="#Service-mode-completes-writes-on-replicated-LogStores" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Le mode service place des répliques LogStore entre le client Woodpecker et le stockage objet. Le client écrit sur les répliques, attend un quorum, et peut finaliser l'ajout au journal avant que celui-ci ne soit téléversé vers le stockage objet. Cela maintient le téléversement vers le stockage objet hors du chemin d'acquittement des écritures.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/How_Woodpecker_Keeps_WAL_2_454b2f4476.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>Figure 2. Les répliques LogStore acquittent les nouvelles écritures ; les segments finalisés sont téléversés vers le stockage objet partagé.</em></p>
<p>L'ajout de répliques engendre ses propres coûts. Woodpecker les limite en laissant le client coordonner directement la réplication, en choisissant les répliques proches pour les lectures et en déplaçant rapidement les segments finalisés hors des disques locaux.</p>
<h3 id="The-client-coordinates-replication-in-one-round-trip" class="common-anchor-header">Le client coordonne la réplication en un seul aller-retour<button data-href="#The-client-coordinates-replication-in-one-round-trip" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Dans un chemin d'écriture médiatisé par un courtier, le client envoie d'abord la charge utile à un courtier ou à un leader. Ce nœud la transmet aux répliques et attend les acquittements requis. Le premier saut précède le travail de réplication et peut lui-même franchir une frontière de zone de disponibilité.</p>
<p>Woodpecker utilise une réplication pilotée par le client. Son client envoie la charge utile directement aux répliques en parallèle et collecte leurs acquittements. La réplication par quorum prend un seul aller-retour réseau (RTT), évitant l'étape de transmission supplémentaire via un courtier ou un leader.</p>
<p>Avec trois répliques dans trois zones de disponibilité (AZ) et le client dans l'une de ces zones, deux copies de la charge utile franchissent les frontières d'AZ. Un chemin médiatisé par un courtier peut entraîner ces mêmes transferts de réplication plus le transfert initial du client vers le courtier. La réplication directe supprime ce saut supplémentaire sans réduire le nombre de répliques.</p>
<h3 id="Readers-choose-a-nearby-replica-and-access-it-directly" class="common-anchor-header">Les lecteurs choisissent une réplique proche et y accèdent directement<button data-href="#Readers-choose-a-nearby-replica-and-access-it-directly" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Une fois que le journal possède des répliques réparties sur plusieurs AZ, un lecteur dispose souvent des données dont il a besoin à proximité. Envoyer la requête via un courtier distant ajoute un saut réseau et potentiellement un coût inter-AZ, même lorsqu'une réplique locale pourrait la servir.</p>
<p>Le client Woodpecker utilise les informations de topologie pour choisir la réplique disponible la plus proche et lit directement depuis celle-ci. Lorsqu'une réplique éligible est disponible dans l'AZ du lecteur, la lecture reste locale. Le client peut se rabattre sur une réplique distante lorsque la réplique locale ne peut pas servir la requête.</p>
<h3 id="Segment-rolling-keeps-retained-history-off-local-disks" class="common-anchor-header">La rotation des segments maintient l'historique conservé hors des disques locaux<button data-href="#Segment-rolling-keeps-retained-history-off-local-disks" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Les répliques LogStore offrent un emplacement rapide pour accepter les écritures. Conserver des heures ou des jours de données de journal à cet endroit recréerait le coût de stockage que le stockage objet est censé éviter.</p>
<p>Woodpecker divise un flux de journal en segments et suit le cycle de vie de chaque segment, y compris si ses données sont conservées localement ou dans le stockage objet. Lorsqu'un segment arrive à échéance, vous pouvez téléverser le segment finalisé dans son ensemble. Son état indique où se trouvent les données ; le déplacer vers le stockage objet fait donc partie du cycle de vie normal du journal.</p>
<p>Cela diffère de l'ajout d'un niveau distant sous un journal principalement géré sur des disques locaux. Cette conception oblige à maintenir des correspondances et des métadonnées entre les deux magasins. Woodpecker gère le placement au niveau des segments et téléverse rapidement les segments finalisés, laissant les disques locaux contenir les écritures récentes et les segments dont le téléversement n'est pas encore terminé.</p>
<p>La fenêtre de rétention compte même à débit élevé. À 1 Go/s, un simple retard d'une heure des téléversements laisse 3,6 To de données logiques sur les disques locaux avant réplication, en unités décimales. La rotation continue des segments permet aux téléversements de suivre le rythme de l'ingestion. Le débit de téléversement reste important : si les téléversements prennent du retard, les segments en attente continuent d'occuper l'espace local.</p>
<h3 id="A-failed-node-does-not-require-copying-its-entire-log-history" class="common-anchor-header">Un nœud en panne ne nécessite pas la copie de tout son historique de journal<button data-href="#A-failed-node-does-not-require-copying-its-entire-log-history" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Lorsqu'un nœud possède un large journal conservé, son remplacement peut nécessiter de copier cet historique depuis les nœuds survivants. Cette opération entre en concurrence pour leur bande passante disque et réseau et peut entraîner des frais inter-AZ. Remplacer plusieurs nœuds à la fois crée une opération de copie beaucoup plus importante, ce qui est particulièrement risqué lorsque des instances spot peuvent être récupérées.</p>
<p>Woodpecker conserve les segments rétentionnés dans le stockage objet partagé. Lors d'un basculement, les répliques survivantes peuvent téléverser les données de journal en attente, afin que la récupération des répliques puisse se poursuivre sans attendre la copie de l'historique complet d'un nœud vers son remplaçant.</p>
<p>Le stockage conservé passe donc à l'échelle grâce au stockage objet, et la récupération évite le goulot d'étranglement de bande passante lié à la reconstruction d'historiques complets par copie de nœud à nœud. Les remplacements de nœuds à grande échelle évitent également les pics de disque et de réseau causés par la recopie de ces historiques. Les répliques locales restent responsables des écritures récentes ; leurs disques n'ont pas à supporter toute la période de rétention.</p>
<h2 id="Millisecond-writes-with-lower-network-and-retention-costs" class="common-anchor-header">Des écritures en quelques millisecondes avec des coûts réseau et de rétention réduits<button data-href="#Millisecond-writes-with-lower-network-and-retention-costs" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Dans un déploiement représentatif à trois répliques réparties sur plusieurs AZ, le mode Service maintient la latence d'écriture dans la plage des millisecondes sur du matériel équivalent, comparable en ordre de grandeur à un WAL traditionnel avec trois répliques sur disque local. Les économies proviennent des octets qui n'ont plus besoin d'un saut réseau supplémentaire ni d'un stockage à long terme sur des disques répliqués.</p>
<h3 id="Cross-AZ-traffic" class="common-anchor-header">Trafic inter-AZ<button data-href="#Cross-AZ-traffic" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Prenons un déploiement sur trois AZ avec une réplique par AZ et un client dans l'une de ces zones. Si le courtier ou le leader a la même probabilité de se trouver dans n'importe quelle AZ, le saut d'écriture initial franchit une frontière d'AZ avec une probabilité de 2/3. La réplication ajoute ensuite deux copies de charge utile inter-AZ. Pour les lectures, la comparaison suppose une sélection des répliques sans préférence pour l'AZ du lecteur.</p>
<table>
<thead>
<tr><th><strong>Chemin</strong></th><th><strong>Référence avec courtier</strong></th><th><strong>Mode Service de Woodpecker</strong></th></tr>
</thead>
<tbody>
<tr><td>Écriture</td><td>2 + 2/3 copies de charge utile inter-AZ en moyenne</td><td>2 copies de charge utile inter-AZ</td></tr>
<tr><td>Lecture</td><td>2/3 des lectures traversent les AZ en moyenne</td><td>Lectures locales lorsqu'une réplique éligible dans la même AZ est disponible</td></tr>
</tbody>
</table>
<p>Le chemin d'écriture économise en moyenne 2/3 d'un transfert de charge utile, soit 25 % du trafic de charge utile inter-AZ de la référence. Sur le chemin de lecture, la localité évite les transferts que les lectures distantes de la référence entraîneraient.</p>
<p>À un débit constant de 20 Mo/s, un mois de 30 jours contient 51 840 Go d'écritures (unités décimales). Avec un tarif de transfert supposé de 0,01 $/Go à chaque extrémité d'un transfert inter-AZ, l'économie sur le chemin d'écriture est :</p>
<p>51 840 Go × <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.02</mn><mi mathvariant="normal">/</mi><mi>G</mi><mi>B</mi><mo>×</mo><mn>2</mn><mi mathvariant="normal">/</mi><mn>3</mn><mo>=</mo></mrow><annotation encoding="application/x-tex">0.02/GB × 2/3 =</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">0.02/</span><span class="mord mathnormal" style="margin-right:0.05017em;">GB</span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mbin">×</span><span class="mspace" style="margin-right:0.2222em;"></span></span><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">2/3</span><span class="mspace" style="margin-right:0.2778em;"></span><span class="mrel">=</span></span></span></span>691,20 $ par mois</p>
<p>Si les lectures soutiennent également 20 Mo/s et peuvent toutes utiliser des répliques locales, le même calcul donne 691,20 $ de trafic de lecture évité par mois. Ces chiffres décrivent la topologie et les hypothèses de routage spécifiées ; d'autres placements de répliques et politiques de routage modifient la comparaison.</p>
<h3 id="Retained-storage" class="common-anchor-header">Stockage conservé<button data-href="#Retained-storage" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>Un débit constant de 20 Mo/s produit 5 184 Go de données de journal logiques sur 72 heures. Conserver ce volume sur trois répliques gp3 nécessite 15 552 Go de capacité provisionnée. Conserver le même historique en S3 Standard est facturé comme une seule copie logique. En utilisant des tarifs illustratifs de <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.12</mn><mi mathvariant="normal">/</mi><mi>G</mi><mi>B</mi><mo>−</mo><mi>m</mi><mi>o</mi><mi>n</mi><mi>t</mi><mi>h</mi><mi>f</mi><mi>o</mi><mi>r</mi><mi>g</mi><mi>p</mi><mn>3</mn><mi>a</mi><mi>n</mi><mi>d</mi></mrow><annotation encoding="application/x-tex">0.12/GB-month for gp3 and</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">0.12/</span><span class="mord mathnormal" style="margin-right:0.05017em;">GB</span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mbin">−</span><span class="mspace" style="margin-right:0.2222em;"></span></span><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord mathnormal">m</span><span class="mord mathnormal">o</span><span class="mord mathnormal">n</span><span class="mord mathnormal">t</span><span class="mord mathnormal">h</span><span class="mord mathnormal" style="margin-right:0.10764em;">f</span><span class="mord mathnormal" style="margin-right:0.02778em;">or</span><span class="mord mathnormal" style="margin-right:0.03588em;">g</span><span class="mord mathnormal">p</span><span class="mord">3</span><span class="mord mathnormal">an</span><span class="mord mathnormal">d</span></span></span></span>0,023 $/Go-mois pour S3 Standard :</p>
<table>
<thead>
<tr><th><strong>Approche de stockage</strong></th><th><strong>Volume de stockage conservé</strong></th><th><strong>Coût mensuel de capacité</strong></th></tr>
</thead>
<tbody>
<tr><td>Trois répliques gp3</td><td>15 552 Go</td><td>1 866,24 $</td></tr>
<tr><td>Une copie logique en S3 Standard</td><td>5 184 Go</td><td>119,23 $</td></tr>
</tbody>
</table>
<p>À ces tarifs, l'écart de coût de capacité est d'environ 1 747 $ par mois, les trois répliques gp3 coûtant environ 15,7 fois plus par Go logique. Ces tarifs sont illustratifs et ne constituent pas une citation AWS actuelle ; les prix réels dépendent de la région et de la date.</p><p>Le volume conservé dépend de l'ingestion, des paramètres de rétention et de la progression des consommateurs. Le mode service nécessite également du calcul LogStore, de la capacité locale pour les données récentes et les téléversements en attente, ainsi que des requêtes de stockage d'objets. Le tableau isole le coût de conservation du même historique sur les deux supports de stockage.</p>
<h2 id="Deploy-Service-mode-with-the-Milvus-Helm-chart" class="common-anchor-header">Déployer le mode Service avec le chart Helm Milvus<button data-href="#Deploy-Service-mode-with-the-Milvus-Helm-chart" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Le mode service s'exécute sous forme de pods dédiés dans un déploiement distribué de Milvus et peut être mis à l'échelle indépendamment des autres composants Milvus. Avec le dépôt Helm Milvus configuré, la commande suivante l'active :</p>
<pre><code translate="no" class="language-bash">helm upgrade -i my-release zilliztech/milvus \
  --<span class="hljs-built_in">set</span> image.all.tag=v3.0.3 \
  --<span class="hljs-built_in">set</span> streaming.enabled=<span class="hljs-literal">true</span> \
  --<span class="hljs-built_in">set</span> streaming.woodpecker.embedded=<span class="hljs-literal">false</span> \
  --<span class="hljs-built_in">set</span> woodpecker.enabled=<span class="hljs-literal">true</span> \
  --<span class="hljs-built_in">set</span> woodpecker.image.tag=v0.1.46
<button class="copy-code-btn"></button></code></pre>
<p><code translate="no">streaming.woodpecker.embedded=false</code> fait basculer Milvus hors du chemin intégré, et <code translate="no">woodpecker.enabled=true</code> indique au chart de déployer le service dédié. La paire d'images ci-dessus suit la recommandation du <a href="https://milvus.io/docs/woodpecker.md">guide de déploiement Woodpecker</a>.</p>
<p>Le chart déploie le service WAL aux côtés de Milvus, éliminant ainsi le besoin d'installer et de maintenir un cluster Kafka ou Pulsar séparé. La capacité LogStore peut ensuite être ajustée à la charge d'écriture indépendamment des autres composants de Milvus.</p>
<custom-h1>Essayez Woodpecker sur votre charge d'écriture</custom-h1><p>Les deux modes de Woodpecker placent l'accusé de réception d'écriture à des endroits différents. Le mode intégré attend qu'un lot atteigne le stockage d'objets et maintient l'infrastructure WAL dédiée au minimum. Le mode service accuse réception des écritures via les réplicas, puis utilise le stockage d'objets pour la rétention et la récupération. La réplication directe et les lectures locales empêchent le service supplémentaire d'introduire des sauts réseau inutiles.</p>
<p>Si votre charge de travail nécessite une faible latence d'écriture entre les zones de disponibilité, essayez le mode Service Woodpecker dans Milvus 3.0. La <a href="https://milvus.io/docs/woodpecker.md">documentation Woodpecker</a> couvre le déploiement et le réglage, et les <a href="https://milvus.io/docs/release_notes.md">notes de version Milvus 3.0</a> couvrent la version plus large. Pour discuter de votre taux d'ingestion, de vos exigences de latence ou de votre topologie de déploiement avec l'équipe, rejoignez la <a href="https://discord.com/invite/8uyFbECzPX">communauté Discord de Milvus</a>.</p>
<custom-h1></custom-h1>
