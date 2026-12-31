---
id: deploy-milvus-on-gke-with-milvus-operator-and-gcs.md
title: Cara Saya Menyebarkan Milvus 3.0 di GKE dengan Milvus Operator dan GCS
author: mangohero
date: 2026-12-30T00:00:00.000Z
cover: >-
  raw.githubusercontent.com/milvus-io/community/c61e65ad62860a8a531f2c2b8322da9ba845a09d/blog/assets/milvus-gke-cover.jpeg
tag: Tutorials
recommend: false
publishToMedium: false
tags: 'Milvus, Kubernetes, GKE'
meta_keywords: >-
  deploy Milvus on GKE, Milvus Operator, GCS instead of MinIO, GKE Workload
  Identity, Woodpecker WAL
meta_title: |
  How I Deployed Milvus 3.0 on GKE with Milvus Operator and GCS
desc: >-
  Saya menggunakan GCS dan Woodpecker tertanam untuk men-deploy Milvus di GKE
  tanpa menjalankan MinIO, Kafka, atau Pulsar.
origin: 'https://qiita.com/mangohero/items/cebfa6de1f79e6d44f6f'
---
<p><em>Awalnya diterbitkan dalam bahasa Jepang oleh <a href="https://qiita.com/mangohero/items/cebfa6de1f79e6d44f6f">@mangohero di Qiita</a> sebagai bagian dari <a href="https://qiita.com/advent-calendar/2026/milvus">Milvus Advent Calendar 2026</a>.</em></p>
<p>Ketika saya perlu menyiapkan pencarian vektor, saya memutuskan untuk mencoba menghosting Milvus sendiri di Google Kubernetes Engine (GKE).</p>
<p>Dengan Docker Compose, saya bisa menjalankan Milvus secara lokal dengan cepat. Tetapi begitu saya mulai berpikir tentang menerapkan klaster di Kubernetes, saya memiliki beberapa pertanyaan.</p>
<ul>
<li><p>Apakah saya harus menjalankan MinIO sendiri?</p></li>
<li><p>Apakah saya juga perlu Kafka atau Pulsar?</p></li>
<li><p>Bisakah saya menggunakan Google Cloud Storage (GCS) saja?</p></li>
</ul>
<p>Saya juga tidak ingin repot mengurus kunci JSON untuk akun layanan. Dan sejujurnya, menjalankan database di Kubernetes terdengar seperti pekerjaan yang banyak.</p>
<p>Sebagian besar aplikasi yang saya kerjakan bersifat stateless. Saya ingin menjaga daftar hal-hal yang harus saya kelola sesingkat mungkin.</p>
<p>Saya menggunakan <strong>Milvus Operator</strong> untuk mengelola klaster dan <strong>Workload Identity</strong> untuk memberikan akses ke <strong>GCS</strong>. Menggunakan GCS untuk penyimpanan dan <strong>Woodpecker</strong> untuk write-ahead log berarti saya tidak perlu menjalankan MinIO, Kafka, atau Pulsar. Saya akan memandu Anda tentang cara merangkainya di GKE, kendala yang saya alami, dan cara memeriksa koneksi dari komputer saya dengan REST API dan Python SDK.</p>
<h2 id="What-I-Built" class="common-anchor-header">Apa yang Saya Bangun<button data-href="#What-I-Built" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Inilah tampilan klaster saya.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/c61e65ad62860a8a531f2c2b8322da9ba845a09d/blog/assets/milvus-gke-architecture.png" alt="The diagram simplifies the search path. A StreamingNode doesn’t always work with the same QueryNode." class="doc-image" id="the-diagram-simplifies-the-search-path.-a-streamingnode-doesn’t-always-work-with-the-same-querynode.">
    <span>Diagram ini menyederhanakan jalur pencarian. StreamingNode tidak selalu bekerja dengan QueryNode yang sama.</span>
  </span>
</p>
<table>
<thead>
<tr><th>Komponen</th><th>Pengaturan saya</th></tr>
</thead>
<tbody>
<tr><td>Kubernetes</td><td>GKE Standard</td></tr>
<tr><td>Milvus</td><td>v3.0.6</td></tr>
<tr><td>Manajemen Deployment</td><td>Milvus Operator v1.3.15</td></tr>
<tr><td>Proxy</td><td>1</td></tr>
<tr><td>MixCoord</td><td>1</td></tr>
<tr><td>DataNode</td><td>1</td></tr>
<tr><td>StreamingNode</td><td>2</td></tr>
<tr><td>QueryNode</td><td>2</td></tr>
<tr><td>Penyimpanan objek</td><td>Google Cloud Storage</td></tr>
<tr><td>Write-ahead log (WAL)</td><td>Woodpecker dalam mode tertanam</td></tr>
<tr><td>Metadata</td><td>3 anggota etcd</td></tr>
<tr><td>Otentikasi GCS</td><td>Workload Identity</td></tr>
<tr><td>Tipe layanan</td><td>ClusterIP</td></tr>
</tbody>
</table>
<p>Saya mengunci Milvus dan Milvus Operator pada versi yang saya uji. Jika Anda penasaran mengapa saya menjalankan dua StreamingNode dan juga dua QueryNode, saya akan membahasnya di <a href="#Why-I-Also-Ran-Two-StreamingNode-Pods"><strong>Langkah 4</strong></a>.</p>
<h2 id="Why-I-Chose-This-Setup" class="common-anchor-header">Mengapa Saya Memilih Pengaturan Ini<button data-href="#Why-I-Chose-This-Setup" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="Managing-the-Deployment-with-Milvus-Operator" class="common-anchor-header">Mengelola Deployment dengan Milvus Operator</h3><p>Klaster Milvus memiliki cukup banyak bagian yang bergerak. Apakah memikirkan mengelola semua Deployment, Service, dan StatefulSet sendiri membuat Anda sedikit pusing? Saya juga merasakan hal itu.</p>
<p>Di sinilah <a href="https://github.com/zilliztech/milvus-operator">Milvus Operator</a> berperan. Setelah menginstalnya, Anda dapat mendefinisikan sumber daya kustom Kubernetes (CR) seperti berikut.</p>
<pre><code translate="no" class="language-yaml">apiVersion: milvus.io/v1beta1
kind: Milvus
metadata:
  name: my-milvus
spec:
  mode: cluster
<button class="copy-code-btn"></button></code></pre>
<p>Operator membaca CR tersebut, lalu membuat dan mengelola sumber daya Kubernetes yang dibutuhkan Milvus. Jika Anda sudah bekerja dengan Kubernetes, ini seharusnya terasa cukup familiar.</p>
<h3 id="Using-GCS-Instead-of-MinIO" class="common-anchor-header">Menggunakan GCS sebagai Pengganti MinIO</h3><p>Karena saya sudah menggunakan Google Cloud, saya ingin memakai GCS untuk penyimpanan objek. Milvus mendukung penyimpanan objek eksternal, jadi saya bisa mengarahkannya langsung ke bucket GCS. Itu menyelamatkan saya dari harus menyiapkan MinIO di dalam klaster dan memantau sisa ruang disknya.</p>
<h3 id="Skipping-Kafka-and-Pulsar-with-Woodpecker" class="common-anchor-header">Melewatkan Kafka dan Pulsar dengan Woodpecker</h3><p>Ini adalah bagian favorit saya dari keseluruhan pengaturan ini.</p><p>Milvus menggunakan write-ahead log (WAL) untuk menjaga data tetap tahan lama dan memulihkan diri dari kegagalan. Deployment terdistribusi secara tradisional menggunakan Kafka atau Pulsar untuk WAL.</p>
<p>Saya memilih <a href="https://milvus.io/docs/woodpecker.md">Woodpecker</a>, sistem WAL cloud-native. Dalam mode tertanam, Woodpecker berjalan di dalam StreamingNode dan menulis log ke penyimpanan objek. Itu berarti saya juga bisa menggunakan GCS untuk WAL.</p>
<p>Inilah yang tersisa untuk saya.</p>
<table>
<thead>
<tr><th>Komponen</th><th>Apakah saya harus menjalankannya di cluster?</th></tr>
</thead>
<tbody>
<tr><td>Milvus</td><td>Ya</td></tr>
<tr><td>etcd</td><td>Ya</td></tr>
<tr><td>MinIO</td><td>Tidak</td></tr>
<tr><td>Kafka</td><td>Tidak</td></tr>
<tr><td>Pulsar</td><td>Tidak</td></tr>
<tr><td>Server Woodpecker terpisah</td><td>Tidak</td></tr>
</tbody>
</table>
<p>Nah, itu adalah daftar yang bisa saya terima.</p>
<h2 id="Step-0-Check-Your-GKE-Cluster" class="common-anchor-header">Langkah 0. Periksa Cluster GKE Anda<button data-href="#Step-0-Check-Your-GKE-Cluster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Saya mulai dengan cluster GKE Standard yang sudah ada. Berikut yang Anda perlukan untuk mengikuti langkah-langkah ini.</p>
<ul>
<li><p>Proyek Google Cloud untuk pengujian dengan IAM Service Account Credentials API yang diaktifkan</p></li>
<li><p>Cluster GKE Standard dengan Workload Identity Federation untuk GKE yang diaktifkan</p></li>
<li><p>StorageClass <code translate="no">premium-rwo</code></p></li>
<li><p>CLI <code translate="no">gcloud</code>, <a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/cluster-access-for-kubectl?hl=en">plugin autentikasi GKE</a> (<code translate="no">gke-gcloud-auth-plugin</code>), dan <code translate="no">kubectl</code></p></li>
<li><p>Izin untuk mengonfigurasi Identity and Access Management (IAM) dan menginstal definisi sumber daya kustom (CRDs)</p></li>
</ul>
<p>Berikut adalah node pool yang saya gunakan. Jumlah node adalah total untuk setiap pool di semua zona.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Node pool</th><th>Tipe mesin</th><th>Node</th><th>Komponen</th></tr>
</thead>
<tbody>
<tr><td><code translate="no">default-pool</code></td><td><code translate="no">e2-standard-2</code></td><td>3</td><td>etcd, Proxy, MixCoord, DataNode, StreamingNode</td></tr>
<tr><td><code translate="no">milvus-query</code></td><td><code translate="no">e2-standard-4</code></td><td>2</td><td>QueryNode</td></tr>
</tbody>
</table>
</div>
<p>QueryNode menangani permintaan pencarian. Saya memberi mereka node pool sendiri agar bisa menskalakannya secara independen saat lalu lintas pencarian meningkat. Kedua pod StreamingNode masuk ke <code translate="no">default-pool</code>. Saya menggunakan anti-afinitas pod untuk menjaga mereka tetap berada di node Kubernetes yang terpisah.</p>
<p>Jika Anda hanya ingin mencoba ini, satu node pool dengan CPU dan memori yang cukup sudah memadai. Sesuaikan pengaturan <code translate="no">nodeSelector</code> di YAML pada <a href="#Step-4-Configure-the-Milvus-Cluster">Langkah 4</a> agar sesuai dengan lingkungan Anda. Anda tetap memerlukan <strong>setidaknya tiga node Kubernetes yang memenuhi syarat</strong> jika ingin menempatkan masing-masing dari tiga pod etcd pada node terpisah, seperti yang saya lakukan.</p>
<blockquote>
<p><strong>Catatan tentang biaya.</strong> Ini adalah pengaturan pengujian. Node GKE, Persistent Disk, dan GCS semuanya menimbulkan biaya. Saya merekomendasikan untuk menggunakan proyek pengujian khusus.</p>
</blockquote>
<h3 id="Set-the-Environment-Variables" class="common-anchor-header">Atur Variabel Lingkungan</h3><p>Perbarui nilai-nilai ini sesuai dengan lingkungan Anda.</p>
<pre><code translate="no" class="language-bash"><span class="hljs-built_in">export</span> PROJECT_ID=<span class="hljs-string">"your-project-id"</span>
<span class="hljs-built_in">export</span> CLUSTER_NAME=<span class="hljs-string">"your-gke-cluster"</span>
<span class="hljs-built_in">export</span> LOCATION=<span class="hljs-string">"asia-northeast1"</span>
<span class="hljs-built_in">export</span> REGION=<span class="hljs-string">"asia-northeast1"</span>
<span class="hljs-built_in">export</span> BUCKET_NAME=<span class="hljs-string">"your-unique-milvus-bucket"</span>

<span class="hljs-built_in">export</span> NAMESPACE=<span class="hljs-string">"milvus-demo"</span>
<span class="hljs-built_in">export</span> KSA_NAME=<span class="hljs-string">"milvus-runtime"</span>
<span class="hljs-built_in">export</span> GSA_NAME=<span class="hljs-string">"milvus-runtime"</span>
<span class="hljs-built_in">export</span> GSA_EMAIL=<span class="hljs-string">"<span class="hljs-variable">${GSA_NAME}</span>@<span class="hljs-variable">${PROJECT_ID}</span>.iam.gserviceaccount.com"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Jika Anda menggunakan cluster zonal, atur <code translate="no">LOCATION</code> ke nama zona.</p>
<p>Hubungkan ke GKE dan periksa konteks saat ini, node pool, zona, dan StorageClass.</p>
<pre><code translate="no" class="language-bash">gcloud container clusters get-credentials <span class="hljs-string">"<span class="hljs-variable">$CLUSTER_NAME</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$LOCATION</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<pre><code translate="no" class="language-bash">kubectl config current-context

kubectl get nodes \
  -L cloud.google.com/gke-nodepool,topology.kubernetes.io/zone

kubectl get storageclass premium-rwo
<button class="copy-code-btn"></button></code></pre><p>Jika Anda bekerja dengan beberapa kluster Kubernetes, luangkan waktu sebentar untuk memeriksa kluster mana yang sedang Anda sambungkan. Mengetahui bahwa Anda memilih kluster yang salah <em>setelah</em> men-deploy basis data bukanlah hal yang menyenangkan.</p>
<h2 id="Step-1-Install-Milvus-Operator" class="common-anchor-header">Langkah 1. Instal Operator Milvus<button data-href="#Step-1-Install-Milvus-Operator" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Saya menggunakan <code translate="no">kubectl apply</code> dengan manifest dari proyek Operator Milvus. Anda tidak perlu menginstal CLI Helm secara lokal. Tag rilis di URL mengunci Operator ke versi yang saya uji.</p>
<pre><code translate="no" class="language-bash"><span class="hljs-built_in">export</span> OPERATOR_VERSION=<span class="hljs-string">"v1.3.15"</span>

kubectl apply -f \
  <span class="hljs-string">"https://raw.githubusercontent.com/zilliztech/milvus-operator/<span class="hljs-variable">${OPERATOR_VERSION}</span>/deploy/manifests/deployment.yaml"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Tunggu Operator mulai berjalan, lalu periksa apakah Kubernetes telah mendaftarkan sumber daya Milvus.</p>
<pre><code translate="no" class="language-bash">kubectl -n milvus-<span class="hljs-keyword">operator</span> rollout status deployment/milvus-<span class="hljs-keyword">operator</span> --timeout=<span class="hljs-number">5</span>m
kubectl api-resources --api-<span class="hljs-keyword">group</span>=milvus.io
<button class="copy-code-btn"></button></code></pre>
<p>Anda akan melihat sesuatu seperti ini.</p>
<pre><code translate="no" class="language-plaintext">NAME             SHORTNAMES   APIVERSION           NAMESPACED   KIND
milvusclusters   mc,mic       milvus.io/v1alpha1   <span class="hljs-literal">true</span>         MilvusCluster
milvuses         mi           milvus.io/v1beta1    <span class="hljs-literal">true</span>         Milvus
milvusupgrades                milvus.io/v1beta1    <span class="hljs-literal">true</span>         MilvusUpgrade
<button class="copy-code-btn"></button></code></pre>
<p>Saya menggunakan sumber daya <code translate="no">Milvus</code> di bawah <code translate="no">milvus.io/v1beta1</code>. Anda dapat menemukan petunjuk instalasi lengkap di <a href="https://milvus.io/docs/install_cluster-milvusoperator.md">panduan penerapan Operator Milvus</a>.</p>
<h2 id="Step-2-Create-a-GCS-Bucket-for-Milvus" class="common-anchor-header">Langkah 2. Buat Bucket GCS untuk Milvus<button data-href="#Step-2-Create-a-GCS-Bucket-for-Milvus" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Buat bucket khusus untuk Milvus di region yang sama dengan kluster GKE Anda.</p>
<pre><code translate="no" class="language-bash">gcloud storage buckets create <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$REGION</span>"</span> \
  --uniform-bucket-level-access \
  --public-access-prevention
<button class="copy-code-btn"></button></code></pre>
<p>Saya menggunakan jalur berikut untuk data Milvus.</p>
<pre><code translate="no" class="language-plaintext"><span class="hljs-attr">gs</span>:<span class="hljs-comment">//your-unique-milvus-bucket/milvus-data/</span>
<button class="copy-code-btn"></button></code></pre>
<h2 id="Step-3-Give-Milvus-Access-to-GCS-with-Workload-Identity" class="common-anchor-header">Langkah 3. Berikan Akses Milvus ke GCS dengan Workload Identity<button data-href="#Step-3-Give-Milvus-Access-to-GCS-with-Workload-Identity" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Sekarang pod Milvus perlu cara untuk mengautentikasi ke GCS. Saya bisa membuat kunci JSON untuk akun layanan dan menyimpannya di Secret Kubernetes. Saya ingin menghindari pengelolaan kunci berumur panjang, jadi saya menggunakan Workload Identity.</p><p>
  <span class="img-wrapper">
    <img translate="no" src="https://raw.githubusercontent.com/milvus-io/community/c61e65ad62860a8a531f2c2b8322da9ba845a09d/blog/assets/milvus-gke-workload-identity.png" alt="The Milvus pod uses a Kubernetes service account linked to a Google service account. IAM controls what that Google service account can do in the bucket." class="doc-image" id="the-milvus-pod-uses-a-kubernetes-service-account-linked-to-a-google-service-account.-iam-controls-what-that-google-service-account-can-do-in-the-bucket.">
    <span>Pod Milvus menggunakan akun layanan Kubernetes yang ditautkan ke akun layanan Google. IAM mengontrol apa yang dapat dilakukan akun layanan Google tersebut di dalam bucket.</span>
  </span>
</p>
<h3 id="Check-That-Workload-Identity-Is-Enabled" class="common-anchor-header">Periksa Apakah Workload Identity Diaktifkan</h3><p>Mulailah dengan cluster.</p>
<pre><code translate="no" class="language-bash">gcloud container clusters describe <span class="hljs-string">"<span class="hljs-variable">$CLUSTER_NAME</span>"</span> \
  --location=<span class="hljs-string">"<span class="hljs-variable">$LOCATION</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --format=<span class="hljs-string">"value(workloadIdentityConfig.workloadPool)"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Jika Workload Identity diaktifkan, Anda akan melihat nama workload pool seperti contoh berikut.</p>
<pre><code translate="no" class="language-plaintext">your-project-<span class="hljs-built_in">id</span>.svc.<span class="hljs-built_in">id</span>.goog
<button class="copy-code-btn"></button></code></pre>
<p>Sekarang periksa node-node.</p>
<pre><code translate="no" class="language-bash">kubectl get nodes \
  -L iam.gke.io/gke-metadata-server-enabled
<button class="copy-code-btn"></button></code></pre>
<p>Carilah <code translate="no">true</code> pada node tempat Anda berencana menjalankan Milvus.</p>
<h3 id="Create-a-Google-Service-Account" class="common-anchor-header">Buat Akun Layanan Google</h3><pre><code translate="no" class="language-bash">gcloud iam service-accounts create <span class="hljs-string">"<span class="hljs-variable">$GSA_NAME</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --display-name=<span class="hljs-string">"Milvus Runtime"</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Grant-Access-to-the-Bucket" class="common-anchor-header">Beri Akses ke Bucket</h3><p>Pertama, izinkan akun layanan Google (GSA) membaca metadata bucket dan membuat daftar objek.</p>
<pre><code translate="no" class="language-bash">gcloud storage buckets add-iam-policy-binding <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${GSA_EMAIL}</span>"</span> \
  --role=<span class="hljs-string">"roles/storage.legacyBucketReader"</span> \
  --condition=None
<button class="copy-code-btn"></button></code></pre>
<p>Berikutnya, berikan akses baca dan tulis ke objek di bawah <code translate="no">milvus-data/</code>.</p>
<pre><code translate="no" class="language-bash">CONDITION=<span class="hljs-string">"title=milvus-data,expression=resource.name.startsWith('projects/_/buckets/<span class="hljs-variable">${BUCKET_NAME}</span>/objects/milvus-data/')"</span>

gcloud storage buckets add-iam-policy-binding <span class="hljs-string">"gs://<span class="hljs-variable">${BUCKET_NAME}</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${GSA_EMAIL}</span>"</span> \
  --role=<span class="hljs-string">"roles/storage.objectUser"</span> \
  --condition=<span class="hljs-string">"<span class="hljs-variable">$CONDITION</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Ada satu detail yang perlu diperhatikan di sini. GCS memberikan <code translate="no">storage.objects.list</code> di tingkat bucket. Bahkan dengan kondisi prefiks di atas, akun tersebut tetap dapat melihat nama objek dan metadata yang dikembalikan saat membuat daftar objek <strong>di seluruh bucket</strong>. Itulah sebabnya saya menggunakan bucket khusus untuk Milvus.</p>
<p>Lihat <a href="https://docs.cloud.google.com/storage/docs/access-control/iam?hl=en#conditions">kondisi IAM di Cloud Storage</a> untuk detailnya.</p>
<h3 id="Create-a-Kubernetes-Service-Account" class="common-anchor-header">Buat Akun Layanan Kubernetes</h3><p>Buat namespace dan akun layanan Kubernetes (KSA) yang akan digunakan oleh pod-pod Milvus.</p>
<pre><code translate="no" class="language-bash">kubectl create namespace <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span>

kubectl create serviceaccount <span class="hljs-string">"<span class="hljs-variable">$KSA_NAME</span>"</span> \
  --namespace=<span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<h3 id="Link-the-Two-Service-Accounts" class="common-anchor-header">Tautkan Kedua Akun Layanan</h3><p>Izinkan KSA untuk bertindak sebagai GSA.</p>
<pre><code translate="no" class="language-bash">gcloud iam service-accounts add-iam-policy-binding <span class="hljs-string">"<span class="hljs-variable">$GSA_EMAIL</span>"</span> \
  --project=<span class="hljs-string">"<span class="hljs-variable">$PROJECT_ID</span>"</span> \
  --role=<span class="hljs-string">"roles/iam.workloadIdentityUser"</span> \
  --member=<span class="hljs-string">"serviceAccount:<span class="hljs-variable">${PROJECT_ID}</span>.svc.id.goog[<span class="hljs-variable">${NAMESPACE}</span>/<span class="hljs-variable">${KSA_NAME}</span>]"</span> \
  --condition=None
<button class="copy-code-btn"></button></code></pre><p>Kemudian tambahkan anotasi ke KSA.</p>
<pre><code translate="no" class="language-bash">kubectl annotate serviceaccount <span class="hljs-string">"<span class="hljs-variable">$KSA_NAME</span>"</span> \
  --namespace=<span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> \
  <span class="hljs-string">"iam.gke.io/gcp-service-account=<span class="hljs-variable">${GSA_EMAIL}</span>"</span>
<button class="copy-code-btn"></button></code></pre>
<p>Itu menangani autentikasi. Saya tidak perlu membuat kunci JSON, access key, atau secret key.</p>
<p>Jika Anda masih tidak dapat mengakses GCS, lihat <a href="#I-Enabled-Workload-Identity-but-Still-Couldn%E2%80%99t-Access-GCS"><strong>"Di Mana Saya Mengalami Kendala"</strong></a> di bawah. Google juga mendokumentasikan pengaturannya di <a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/workload-identity?hl=en">Workload Identity Federation untuk GKE</a>.</p>
<h2 id="Step-4-Configure-the-Milvus-Cluster" class="common-anchor-header">Langkah 4. Konfigurasi Klaster Milvus<button data-href="#Step-4-Configure-the-Milvus-Cluster" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Akhirnya, saatnya mengonfigurasi Milvus!</p>
<p>Simpan berikut ini sebagai <code translate="no">milvus.yaml</code>. Jika Anda mengubah <code translate="no">NAMESPACE</code> atau <code translate="no">KSA_NAME</code> di <a href="#Set-the-Environment-Variables">Langkah 0</a>, perbarui <code translate="no">metadata.namespace</code> atau <code translate="no">spec.components.serviceAccountName</code> di sini agar sesuai. Jika node pool Anda memiliki nama yang berbeda, perbarui ketiga entri <code translate="no">nodeSelector</code>, termasuk yang untuk etcd. Perintah <code translate="no">sed</code> di <a href="#Step-5-Deploy-the-Cluster-and-Check-Its-Health">Langkah 5</a> hanya mengganti nama bucket.</p>
<pre><code translate="no" class="language-yaml">apiVersion: milvus.io/v1beta1
kind: Milvus
metadata:
  name: demo
  namespace: milvus-demo

spec:
  mode: cluster

  components:
    image: milvusdb/milvus:v3.0.6
    serviceAccountName: milvus-runtime

    nodeSelector:
      cloud.google.com/gke-nodepool: default-pool
      iam.gke.io/gke-metadata-server-enabled: <span class="hljs-string">"true"</span>

    proxy:
      replicas: 1
      serviceType: ClusterIP
      resources:
        requests:
          cpu: 250m
          memory: 512Mi

    mixCoord:
      replicas: 1
      resources:
        requests:
          cpu: 500m
          memory: 1Gi

    dataNode:
      replicas: 1
      resources:
        requests:
          cpu: 500m
          memory: 2Gi

    streamingNode:
      replicas: 2

      affinity:
        podAntiAffinity:
          requiredDuringSchedulingIgnoredDuringExecution:
            - topologyKey: kubernetes.io/hostname
              labelSelector:
                matchLabels:
                  app.kubernetes.io/instance: demo
                  app.kubernetes.io/component: streamingnode

      rollingUpdate:
        maxSurge: 0
        maxUnavailable: 1

      resources:
        requests:
          cpu: 500m
          memory: 2Gi

    queryNode:
      replicas: 2

      nodeSelector:
        cloud.google.com/gke-nodepool: milvus-query
        iam.gke.io/gke-metadata-server-enabled: <span class="hljs-string">"true"</span>

      affinity:
        podAntiAffinity:
          requiredDuringSchedulingIgnoredDuringExecution:
            - topologyKey: kubernetes.io/hostname
              labelSelector:
                matchLabels:
                  app.kubernetes.io/instance: demo
                  app.kubernetes.io/component: querynode

      rollingUpdate:
        maxSurge: 0
        maxUnavailable: 1

      resources:
        requests:
          cpu: <span class="hljs-string">"2"</span>
          memory: 6Gi
        limits:
          memory: 10Gi

  dependencies:
    msgStreamType: woodpecker

    woodpecker:
      external: <span class="hljs-literal">false</span>

    storage:
      external: <span class="hljs-literal">true</span>
      <span class="hljs-built_in">type</span>: S3
      endpoint: storage.googleapis.com:443

    etcd:
      inCluster:
        chartVersion: etcd-v8
        deletionPolicy: Retain
        pvcDeletion: <span class="hljs-literal">false</span>

        values:
          replicaCount: 3

          nodeSelector:
            cloud.google.com/gke-nodepool: default-pool

          podAntiAffinityPreset: hard

          pdb:
            create: <span class="hljs-literal">true</span>
            minAvailable: 2

          persistence:
            enabled: <span class="hljs-literal">true</span>
            storageClass: premium-rwo
            size: 10Gi

          resources:
            requests:
              cpu: 250m
              memory: 512Mi

  config:
    minio:
      bucketName: <span class="hljs-string">"YOUR_BUCKET_NAME"</span>
      rootPath: milvus-data
      cloudProvider: gcp
      useIAM: <span class="hljs-literal">true</span>
      useSSL: <span class="hljs-literal">true</span>

    woodpecker:
      storage:
        <span class="hljs-built_in">type</span>: minio
<button class="copy-code-btn"></button></code></pre>
<p>Itu cukup banyak YAML! Mari kita lihat lebih dekat lima bagian di dalamnya.</p>
<h3 id="Why-Does-the-Config-Say-MinIO-If-I’m-Using-GCS" class="common-anchor-header">Mengapa Konfigurasi Menyebut MinIO Jika Saya Menggunakan GCS?</h3><pre><code translate="no" class="language-yaml"><span class="hljs-attr">config</span>:
  <span class="hljs-attr">minio</span>:
    <span class="hljs-attr">cloudProvider</span>: gcp
    <span class="hljs-attr">useIAM</span>: <span class="hljs-literal">true</span>
    <span class="hljs-attr">useSSL</span>: <span class="hljs-literal">true</span>
<button class="copy-code-btn"></button></code></pre>
<p>Pertama kali saya melihat ini, saya berpikir, “Tunggu, apakah saya benar-benar membutuhkan MinIO?”</p>
<p>Milvus menggunakan bagian <code translate="no">minio</code> untuk mengonfigurasi koneksinya ke penyimpanan objek. Sedikit lebih ke atas di berkas tersebut, saya memberi tahu Operator untuk menggunakan penyimpanan eksternal.</p>
<pre><code translate="no" class="language-yaml">storage:
  external: <span class="hljs-literal">true</span>
  <span class="hljs-built_in">type</span>: S3
  endpoint: storage.googleapis.com:443
<button class="copy-code-btn"></button></code></pre>
<p>Dengan <code translate="no">external: true</code>, Operator tidak menerapkan MinIO di dalam klaster. Endpoint di sini adalah antarmuka yang kompatibel dengan S3 untuk GCS.</p>
<h3 id="How-Woodpecker-Shares-the-Same-Bucket" class="common-anchor-header">Bagaimana Woodpecker Berbagi Bucket yang Sama</h3><pre><code translate="no" class="language-yaml"><span class="hljs-attr">dependencies</span>:
  <span class="hljs-attr">msgStreamType</span>: woodpecker

  <span class="hljs-attr">woodpecker</span>:
    <span class="hljs-attr">external</span>: <span class="hljs-literal">false</span>
<button class="copy-code-btn"></button></code></pre>
<pre><code translate="no" class="language-yaml">config:
  woodpecker:
    storage:
      <span class="hljs-built_in">type</span>: minio
<button class="copy-code-btn"></button></code></pre>
<p>Ada <code translate="no">minio</code> lagi! Ini memberi tahu Woodpecker tertanam untuk menggunakan penyimpanan objek yang sama dengan Milvus. Dalam kasus saya, WAL juga masuk ke GCS.</p>
<h3 id="Why-I-Put-the-Three-etcd-Pods-on-Separate-Nodes" class="common-anchor-header">Mengapa Saya Menempatkan Tiga Pod etcd pada Node yang Terpisah</h3><p>etcd menyimpan metadata klaster, jadi saya ingin memastikan ketiga anggota berjalan pada node Kubernetes yang berbeda. Saya menggunakan anti-affinitas pod yang keras untuk itu.</p>
<pre><code translate="no" class="language-yaml">replicaCount: 3
podAntiAffinityPreset: hard
<button class="copy-code-btn"></button></code></pre>
<p>Saya juga memberikan masing-masing anggota disk persisten sendiri menggunakan StorageClass <code translate="no">premium-rwo</code>.</p>
<pre><code translate="no" class="language-yaml"><span class="hljs-attr">persistence</span>:
  <span class="hljs-attr">enabled</span>: <span class="hljs-literal">true</span>
  <span class="hljs-attr">storageClass</span>: premium-rwo
  <span class="hljs-attr">size</span>: 10Gi
<button class="copy-code-btn"></button></code></pre>
<h3 id="Why-QueryNode-Gets-Its-Own-Node-Pool" class="common-anchor-header">Mengapa QueryNode Mendapat Kumpulan Node Sendiri</h3><pre><code translate="no" class="language-yaml">queryNode:
  replicas: 2
  nodeSelector:
    cloud.google.com/gke-nodepool: milvus-query
<button class="copy-code-btn"></button></code></pre>
<p>Dengan QueryNode di kumpulannya sendiri, saya dapat memberi mereka lebih banyak sumber daya seiring meningkatnya lalu lintas pencarian tanpa harus meningkatkan skala komponen lainnya.</p>
<h3 id="Why-I-Also-Ran-Two-StreamingNode-Pods" class="common-anchor-header">Mengapa Saya Juga Menjalankan Dua Pod StreamingNode</h3><pre><code translate="no" class="language-yaml">streamingNode:
  replicas: 2
<button class="copy-code-btn"></button></code></pre>
<p>Ini adalah bagian yang saya lewatkan pada awalnya. Saya telah merencanakan dua QueryNode untuk menangani pencarian. Satu StreamingNode seharusnya sudah cukup, bukan?</p>
<p>Ternyata dalam pengaturan Milvus v3.0.6 saya, StreamingNode juga ikut serta dalam pencarian. Saya menggali <a href="https://github.com/milvus-io/milvus/blob/v3.0.6/internal/querycoordv2/utils/meta.go#L134-L170">kode QueryCoord</a> dan menemukan bahwa kode tersebut juga memeriksa berapa banyak StreamingNode yang tersedia saat menetapkan replika.</p>
<p><strong>Untuk memuat koleksi dengan dua replika dalam pengaturan ini, saya perlu setidaknya dua QueryNode dan dua StreamingNode.</strong> Kolom <code translate="no">replicas</code> di YAML saya menetapkan jumlah pod untuk setiap komponen. Anda menetapkan jumlah replika untuk koleksi secara terpisah.</p>
<p>Setiap pod StreamingNode meminta <code translate="no">500m</code> CPU dan <code translate="no">2Gi</code> memori. Totalnya menjadi satu inti CPU dan <code translate="no">4Gi</code> memori. Karena aturan anti-affinitas, saya membutuhkan dua node berbeda di <code translate="no">default-pool</code>, masing-masing dengan ruang yang cukup untuk satu pod.</p>
<p>Untuk informasi lebih lanjut tentang cara kerja pencarian, lihat <a href="https://milvus.io/docs/data_processing.md">Pemrosesan Data di Milvus</a>.</p>
<h2 id="Step-5-Deploy-the-Cluster-and-Check-Its-Health" class="common-anchor-header">Langkah 5. Terapkan Klaster dan Periksa Kesehatannya<button data-href="#Step-5-Deploy-the-Cluster-and-Check-Its-Health" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Pertama, periksa YAML dengan dry run sisi server.</p>
<pre><code translate="no" class="language-bash">sed <span class="hljs-string">"s/YOUR_BUCKET_NAME/<span class="hljs-variable">${BUCKET_NAME}</span>/g"</span> milvus.yaml |
  kubectl apply --dry-run=server --validate=strict -f -
<button class="copy-code-btn"></button></code></pre><p>Untuk resource Milvus baru, dry run yang berhasil akan terlihat seperti ini. Ini memberi tahu Anda bahwa API server menerima manifest tersebut. Pod-nya belum dijadwalkan.</p>
<pre><code translate="no" class="language-plaintext">milvus.milvus.io/demo <span class="hljs-title function_">created</span> <span class="hljs-params">(server dry run)</span>
<button class="copy-code-btn"></button></code></pre>
<p>Saya menggunakan <code translate="no">kubectl create</code> untuk deployment pertama. Jika resource Milvus dengan nama yang sama sudah ada, perintah akan berhenti dengan error dan membiarkannya apa adanya. Saya menyertakan <code translate="no">--save-config</code> sehingga saya bisa menggunakan <code translate="no">kubectl apply</code> untuk perubahan selanjutnya.</p>
<pre><code translate="no" class="language-bash">sed <span class="hljs-string">"s/YOUR_BUCKET_NAME/<span class="hljs-variable">${BUCKET_NAME}</span>/g"</span> milvus.yaml |
  kubectl create --save-config --validate=strict -f -
<button class="copy-code-btn"></button></code></pre>
<p>Sekarang Operator yang mengambil alih. Mari kita amati pod-pod yang muncul.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pods -w
<button class="copy-code-btn"></button></code></pre>
<p>Setelah beberapa saat, inilah yang saya lihat.</p>
<pre><code translate="no" class="language-plaintext">NAME                                  READY   STATUS    RESTARTS
demo-etcd-0                           1/1     Running   0
demo-etcd-1                           1/1     Running   0
demo-etcd-2                           1/1     Running   0
demo-milvus-datanode-xxxxx            1/1     Running   0
demo-milvus-mixcoord-xxxxx            1/1     Running   0
demo-milvus-proxy-xxxxx               1/1     Running   0
demo-milvus-querynode-0-xxxxx         1/1     Running   0
demo-milvus-querynode-0-yyyyy         1/1     Running   0
demo-milvus-streamingnode-xxxxx       1/1     Running   0
demo-milvus-streamingnode-yyyyy       1/1     Running   0
<button class="copy-code-btn"></button></code></pre>
<p>Menghitung Milvus dan etcd sekaligus, saya memiliki sepuluh pod, semuanya berstatus <code translate="no">Running</code>. Setelah kesepuluh pod tersebut menunjukkan <code translate="no">1/1</code> di kolom <code translate="no">READY</code>, tekan <code translate="no">Ctrl+C</code> untuk berhenti mengamati.</p>
<table>
<thead>
<tr><th>Komponen</th><th>Pod</th></tr>
</thead>
<tbody>
<tr><td>Proxy</td><td>1</td></tr>
<tr><td>MixCoord</td><td>1</td></tr>
<tr><td>DataNode</td><td>1</td></tr>
<tr><td>StreamingNode</td><td>2</td></tr>
<tr><td>QueryNode</td><td>2</td></tr>
<tr><td>etcd</td><td>3</td></tr>
<tr><td><strong>Total</strong></td><td><strong>10</strong></td></tr>
</tbody>
</table>
<p>Dan lihat itu. Tidak ada MinIO, Kafka, atau Pulsar sama sekali dalam daftar!</p>
<p>Selanjutnya, periksa status Milvus itu sendiri.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get milvuses.milvus.io
<button class="copy-code-btn"></button></code></pre>
<p>Ketika <code translate="no">STATUS</code> terbaca <code translate="no">Healthy</code>, cluster telah melewati pemeriksaan kesehatan Operator.</p>
<p>Sekarang periksa klaim volume persisten (PVC).</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pvc
<button class="copy-code-btn"></button></code></pre>
<pre><code translate="no" class="language-plaintext">NAME                STATUS   CAPACITY   ACCESS MODES   STORAGECLASS
data-demo-etcd-0    Bound    10Gi       RWO            premium-rwo
data-demo-etcd-1    Bound    10Gi       RWO            premium-rwo
data-demo-etcd-2    Bound    10Gi       RWO            premium-rwo
<button class="copy-code-btn"></button></code></pre>
<p>Di cluster saya, ketiga pod etcd adalah satu-satunya yang menggunakan volume persisten.</p>
<h2 id="Step-6-Check-Pod-Placement-and-Service-Exposure" class="common-anchor-header">Langkah 6. Periksa Penempatan Pod dan Eksposur Layanan<button data-href="#Step-6-Check-Pod-Placement-and-Service-Exposure" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Apakah pod-pod tersebut mendarat di node yang saya bayangkan?</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get pods -o wide
kubectl get nodes -L cloud.google.com/gke-nodepool,topology.kubernetes.io/zone
<button class="copy-code-btn"></button></code></pre>
<p>Saya membandingkan kolom <code translate="no">NODE</code> dalam daftar pod dengan daftar node dan memeriksa tiga hal.</p>
<ul>
<li><p>Ketiga pod etcd berjalan di tiga node berbeda di <code translate="no">default-pool</code>.</p></li>
<li><p>Kedua pod StreamingNode berjalan di dua node berbeda di <code translate="no">default-pool</code>.</p></li>
<li><p>Kedua pod QueryNode berjalan di dua node berbeda di <code translate="no">milvus-query</code>.</p></li>
</ul>
<p>Saya tidak perlu mengekspos Milvus ke luar cluster, jadi saya mengatur tipe Service ke <code translate="no">ClusterIP</code>.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get svc
<button class="copy-code-btn"></button></code></pre><pre><code translate="no" class="language-plaintext">NAME                 TYPE        EXTERNAL-IP   <span class="hljs-title function_">PORT</span><span class="hljs-params">(S)</span>
demo-etcd            ClusterIP   &lt;none&gt;        <span class="hljs-number">2379</span>/TCP,<span class="hljs-number">2380</span>/TCP
demo-etcd-headless   ClusterIP   &lt;none&gt;        <span class="hljs-number">2379</span>/TCP,<span class="hljs-number">2380</span>/TCP
demo-milvus          ClusterIP   &lt;none&gt;        <span class="hljs-number">19530</span>/TCP,<span class="hljs-number">9091</span>/TCP
<button class="copy-code-btn"></button></code></pre>
<p>Layanan yang digunakan di sini adalah <code translate="no">demo-milvus</code>. <code translate="no">TYPE</code>-nya adalah <code translate="no">ClusterIP</code>, dan <code translate="no">EXTERNAL-IP</code> menunjukkan <code translate="no">&lt;none&gt;</code>. Kubernetes belum menetapkan alamat IP eksternal untuknya.</p>
<p>Pada titik ini, Milvus berstatus <code translate="no">Healthy</code>, dan saya telah memeriksa penempatan pod, PVC etcd, serta bagaimana Service diekspos.</p>
<h2 id="Step-7-Connect-to-Milvus-from-Your-Computer" class="common-anchor-header">Langkah 7. Menghubungkan ke Milvus dari Komputer Anda<button data-href="#Step-7-Connect-to-Milvus-from-Your-Computer" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2>
<p>Saatnya melihat apakah saya benar-benar dapat terhubung dari komputer saya.</p>
<h3 id="Set-Up-Port-Forwarding" class="common-anchor-header">Menyiapkan Port Forwarding</h3>
<p>Dengan <code translate="no">kubectl port-forward</code>, saya dapat membiarkan Service tetap sebagai <code translate="no">ClusterIP</code> dan tetap terhubung ke Milvus secara lokal.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> port-forward \
  --address 127.0.0.1 \
  svc/demo-milvus \
  19530:19530
<button class="copy-code-btn"></button></code></pre>
<p>Biarkan terminal tersebut tetap terbuka dan jalankan perintah-perintah berikutnya di terminal kedua. Saya belum mengaktifkan autentikasi Milvus di lingkungan pengujian ini. Saya menggunakan REST API dan Python SDK untuk meminta daftar koleksi ke Milvus.</p>
<h3 id="Test-the-Connection-with-the-REST-API" class="common-anchor-header">Menguji Koneksi dengan REST API</h3>
<pre><code translate="no" class="language-bash">curl -sS --max-time 10 \
  -X POST \
  http://127.0.0.1:19530/v2/vectordb/collections/list \
  -H <span class="hljs-string">'Content-Type: application/json'</span> \
  -d <span class="hljs-string">'{"dbName":"default"}'</span>
<button class="copy-code-btn"></button></code></pre>
<pre><code translate="no" class="language-json">{
  <span class="hljs-string">"code"</span>: <span class="hljs-number">0</span>,
  <span class="hljs-string">"data"</span>: []
}
<button class="copy-code-btn"></button></code></pre>
<p>Kode <code translate="no">code</code> bernilai <code translate="no">0</code> berarti permintaan berhasil. Saya baru saja men-deploy Milvus, jadi database-nya masih kosong. Itulah mengapa <code translate="no">data</code> kembali sebagai array kosong.</p>
<h3 id="Test-the-Connection-with-PyMilvus" class="common-anchor-header">Menguji Koneksi dengan PyMilvus</h3>
<p>Mari kita dapatkan daftar yang sama dengan Python SDK.</p>
<blockquote>
<p>Sebagai tindakan pencegahan, saya akan memeriksa kerentanan yang diketahui dan mengunci rilis stabil tertentu yang telah digunakan tanpa masalah setidaknya selama dua minggu.</p>
</blockquote>
<p><strong>Catatan editor.</strong> <a href="https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md">Advisory keamanan PyMilvus</a> berkaitan dengan Python SDK. Server Milvus v3.0.6 yang digunakan di sini tidak terpengaruh. Untuk menghindari PyMilvus 3.0.6, perintah instalasi di edisi bahasa Inggris ini mengunci PyMilvus 3.0.7 sebagaimana direkomendasikan dalam advisory tersebut.</p>
<pre><code translate="no" class="language-bash">python -m pip install --no-cache-<span class="hljs-built_in">dir</span> --index-url https://pypi.org/simple <span class="hljs-string">"pymilvus==3.0.7"</span>
<button class="copy-code-btn"></button></code></pre>
<div style="line-break: anywhere;">
<pre><code translate="no" class="language-python"><span class="hljs-keyword">from</span> pymilvus <span class="hljs-keyword">import</span> MilvusClient

client = MilvusClient(uri=<span class="hljs-string">"http://127.0.0.1:19530"</span>, db_name=<span class="hljs-string">"default"</span>)
<span class="hljs-keyword">try</span>:
    <span class="hljs-built_in">print</span>(client.list_collections(timeout=<span class="hljs-number">10</span>))
<span class="hljs-keyword">finally</span>:
    client.close()
<button class="copy-code-btn"></button></code></pre>
</div>
<p>Saya mendapatkan <code translate="no">[]</code>, persis seperti dengan REST API. Komputer saya dapat berkomunikasi dengan Milvus di GKE!</p>
<p>Setelah selesai, kembali ke terminal pertama dan tekan <code translate="no">Ctrl+C</code> untuk menghentikan port forwarding.</p><h2 id="Where-I-Got-Stuck" class="common-anchor-header">Di Mana Saya Terjebak<button data-href="#Where-I-Got-Stuck" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="I-Enabled-Workload-Identity-but-Still-Couldn’t-Access-GCS" class="common-anchor-header">Saya Mengaktifkan Workload Identity tetapi Masih Tidak Bisa Mengakses GCS</h3><p>Mengaktifkan Workload Identity pada cluster GKE hanyalah langkah pertama. Berikut adalah semua yang harus saya periksa.</p>
<ul>
<li><p>Workload pool pada cluster GKE</p></li>
<li><p>Server metadata GKE pada setiap node pool</p></li>
<li><p>Anotasi pada akun layanan Kubernetes</p></li>
<li><p>Binding IAM pada akun layanan Google</p></li>
<li><p>Kebijakan IAM pada bucket GCS</p></li>
</ul>
<p>Sangat mudah untuk mengabaikan node pool yang Anda tambahkan kemudian.</p>
<pre><code translate="no" class="language-bash">kubectl get nodes \
  -L iam.gke.io/gke-metadata-server-enabled
<button class="copy-code-btn"></button></code></pre>
<p>Sebelum men-deploy Milvus, saya menjalankan Kubernetes Job dengan akun layanan yang sama yang akan digunakan oleh pod Milvus. Saya memintanya untuk mencoba lima operasi ini.</p>
<div style="overflow-wrap: normal;">
<table>
<thead>
<tr><th>Operasi</th><th>Izin yang diperiksa</th></tr>
</thead>
<tbody>
<tr><td>Dapatkan metadata bucket</td><td><code translate="no">storage.buckets.get</code></td></tr>
<tr><td>Buat objek</td><td><code translate="no">storage.objects.create</code></td></tr>
<tr><td>Daftarkan objek</td><td><code translate="no">storage.objects.list</code></td></tr>
<tr><td>Baca objek</td><td><code translate="no">storage.objects.get</code></td></tr>
<tr><td>Hapus objek</td><td><code translate="no">storage.objects.delete</code></td></tr>
</tbody>
</table>
</div>
<p>Menguji ini terlebih dahulu membuatnya jauh lebih mudah untuk menentukan apakah saya perlu memeriksa konfigurasi Milvus atau pengaturan IAM saya.</p>
<h3 id="My-Test-Container-Couldn’t-Find-Python" class="common-anchor-header">Kontainer Uji Saya Tidak Dapat Menemukan Python</h3><p>Saya menggunakan image kontainer Google Cloud CLI untuk menguji akses ke GCS dan langsung menemui error ini.</p>
<pre><code translate="no" class="language-plaintext"><span class="hljs-built_in">exec</span>: <span class="hljs-string">"python3"</span>: executable file not found <span class="hljs-keyword">in</span> <span class="hljs-variable">$PATH</span>
<button class="copy-code-btn"></button></code></pre>
<p>Saya mengira bahwa jika Google Cloud CLI berfungsi, tentu saya bisa menjalankan <code translate="no">python3</code>. Image tersebut memang dilengkapi dengan Python. Hanya saja direktori Python-nya tidak ada di <code translate="no">PATH</code>.</p>
<p>Saya akhirnya berhasil menjalankan Python, tetapi kemudian muncul pesan ini.</p>
<pre><code translate="no" class="language-plaintext">SSL: CERTIFICATE_VERIFY_FAILED
<button class="copy-code-btn"></button></code></pre>
<p>Saya memperbaikinya dengan mengatur <code translate="no">SSL_CERT_FILE</code> ke jalur bundle sertifikat CA di dalam kontainer.</p>
<p>Begitulah rencana untuk pemeriksaan koneksi cepat. Saya bahkan belum memulai Milvus sama sekali!</p>
<h2 id="Cleaning-Up" class="common-anchor-header">Membersihkan<button data-href="#Cleaning-Up" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Setelah selesai menguji, ingatlah untuk menghapus resource yang Anda buat.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"$NAMESPACE"</span> <span class="hljs-keyword">delete</span> milvus demo
<button class="copy-code-btn"></button></code></pre>
<p>Saya telah menaruh dua pengaturan ini di YAML untuk mencegah penghapusan data secara tidak sengaja.</p>
<pre><code translate="no" class="language-yaml"><span class="hljs-attr">deletionPolicy</span>: <span class="hljs-title class_">Retain</span>
<span class="hljs-attr">pvcDeletion</span>: <span class="hljs-literal">false</span>
<button class="copy-code-btn"></button></code></pre>
<p>Itu berarti resource etcd dan PVC akan tetap ada bahkan setelah Anda menghapus CR Milvus.</p>
<pre><code translate="no" class="language-bash">kubectl -n <span class="hljs-string">"<span class="hljs-variable">$NAMESPACE</span>"</span> get statefulset,svc,pvc
<button class="copy-code-btn"></button></code></pre>
<p>Untuk menghapus seluruh lingkungan pengujian, periksa resource etcd yang dikelola Operator, bersama dengan disk persisten, bucket GCS, pengaturan IAM, dan node GKE. Perhatikan khususnya disk-disk tersebut. Anda tetap akan ditagih untuk disk-disk itu meskipun tidak digunakan.</p><h2 id="What-I-Learned" class="common-anchor-header">Yang Saya Pelajari<button data-href="#What-I-Learned" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Melihat kembali pertanyaan-pertanyaan yang saya miliki saat memulai, beginilah cara saya akhirnya menjalankan Milvus 3.0 di GKE.</p>
<table>
<thead>
<tr><th>Yang ingin saya lakukan</th><th>Yang saya gunakan</th></tr>
</thead>
<tbody>
<tr><td>Membuat klaster lebih mudah dikelola di Kubernetes</td><td>Milvus Operator</td></tr>
<tr><td>Serahkan pengelolaan penyimpanan objek ke Google Cloud</td><td>GCS</td></tr>
<tr><td>Hindari menjalankan Kafka atau Pulsar</td><td>Embedded Woodpecker</td></tr>
<tr><td>Hindari mengelola kunci berumur panjang</td><td>Workload Identity</td></tr>
<tr><td>Skalakan pencarian secara independen</td><td>Node pool khusus untuk QueryNodes</td></tr>
<tr><td>Bersiap memuat koleksi dengan dua replika</td><td>Dua QueryNodes dan dua StreamingNodes</td></tr>
<tr><td>Jauhkan Service dari internet publik</td><td>ClusterIP</td></tr>
</tbody>
</table>
<p>Saya memulai dengan berpikir bahwa menjalankan basis data vektor terdistribusi di Kubernetes akan sangat merepotkan.</p>
<p>Setelah saya mencobanya, Milvus Operator mengurus pengelolaan komponen, dan menggunakan GCS serta Woodpecker membuat infrastruktur yang perlu saya urus jadi jauh lebih sedikit.</p>
<p>Sebelum menjalankan ini di produksi, saya masih ingin menyelesaikan pencadangan, pemantauan, autentikasi, kontrol akses jaringan, redundansi untuk setiap komponen, dan pengujian beban.</p>
<p>Tetapi untuk percobaan pertama menghosting Milvus sendiri, ini jauh lebih mudah dari yang saya duga.</p>
<p>Jika Anda ingin menjalankan basis data vektor di GKE atau sedang mempertimbangkan menghosting Milvus sendiri, semoga ini membantu!</p>
<h2 id="References" class="common-anchor-header">Referensi<button data-href="#References" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><ul>
<li><p><a href="https://milvus.io/docs">Dokumentasi Milvus</a></p></li>
<li><p><a href="https://github.com/zilliztech/milvus-operator">Milvus Operator di GitHub</a></p></li>
<li><p><a href="https://milvus.io/docs/install_cluster-milvusoperator.md">Menginstal Klaster Milvus dengan Milvus Operator</a></p></li>
<li><p><a href="https://milvus.io/docs/object_storage_operator.md">Mengonfigurasi Penyimpanan Objek dengan Milvus Operator</a></p></li>
<li><p><a href="https://milvus.io/docs/woodpecker.md">Woodpecker</a></p></li>
<li><p><a href="https://docs.cloud.google.com/kubernetes-engine/docs/how-to/workload-identity?hl=en">Federasi Identitas Workload untuk GKE</a></p></li>
</ul>
