---
id: what-hyperbolic-geometry-does-to-ranking.md
title: Apa yang Dilakukan Geometri Hiperbolik terhadap Peringkat
author: Simon Hearne
date: 2026-10-13T00:00:00.000Z
cover: >-
  assets.zilliz.com/cover_what_hyperbolic_geometry_does_to_ranking_63d328ae81.jpg
tag: Insights
recommend: false
publishToMedium: false
tags: 'Milvus, vector database'
meta_keywords: 'hyperbolic embeddings, Hyper3-CLIP, CLIP, ranking, ImageNet'
meta_title: |
  What Hyperbolic Geometry Does to Ranking
desc: >-
  Kapan harus mencoba model embedding hiperbolik, dan kapan CLIP sudah cukup:
  Hyper3-CLIP V1 unggul dalam mencari gambar berdasarkan keterangan, CLIP unggul
  pada istilah luas dan klasifikasi.
origin: 'https://milvus.io/blog/what-hyperbolic-geometry-does-to-ranking.md'
---
<p><em>Ini adalah bagian 4 dari seri empat bagian tentang embedding hiperbolik dalam pencarian vektor: cara
mencarinya di Milvus dan Zilliz Cloud dengan inner product biasa, dan kapan embedding tersebut layak
digunakan. Postingan ini membandingkan model hiperbolik dengan CLIP untuk melihat di mana model tersebut unggul dan di mana model tersebut kalah. <a href="https://milvus.io/blog/your-vector-database-already-speaks-hyperbolic.md">Bagian 1</a>
menjelaskan mengapa inner product biasa berfungsi, dan
<a href="https://milvus.io/blog/hyperbolic-embeddings-in-milvus.md">bagian 2</a> serta
<a href="https://milvus.io/blog/hyperbolic-search-on-zilliz-cloud.md">bagian 3</a> menjalankannya di Milvus dan
Zilliz Cloud.</em></p>
<p>Bagian 1 hingga 3 menunjukkan bahwa database vektor dapat mereproduksi peringkat model hiperbolik dengan
indeks inner-product biasa. Postingan ini menanyakan apakah peringkat tersebut layak dimiliki, menggunakan
Hyper3-CLIP V1 dari hyper³labs
(<a href="https://huggingface.co/hyper3labs/hyper3-clip-v1"><code translate="no">hyper3labs/hyper3-clip-v1</code></a>),
checkpoint yang mereka rekomendasikan; makalah Hyper3-CLIP mereka<sup class="footnote-ref"><a href="#fn1" id="fnref1">[1]</a></sup> melaporkan model saudari,
Hyper3-CLIP.</p>
<p>Singkatnya: dibandingkan dengan CLIP OpenAI, model datar dengan ukuran yang serupa, Hyper3-CLIP V1 lebih baik dalam
caption komposisional dan dalam menemukan foto yang tepat untuk sebuah caption. Model ini lebih buruk dalam
menemukan caption yang tepat untuk sebuah foto, dalam klasifikasi ImageNet, dan pada pencarian istilah luas kami,
di mana sebagian besar kerugiannya berasal dari kata-kata langka seperti "elasmobranch" yang
tidak dikenalnya. Dalam V1, penilaian dengan geometri hiperbolik penuh daripada hanya
arah saja membuat klasifikasi lebih akurat sekitar satu poin dan memberi skor sedikit lebih baik
pada metrik hierarki makalah, tetapi peringkat pencarian istilah luas menjadi lebih rendah. Model
hiperbolik layak diuji jika kueri Anda adalah caption deskriptif yang dicari
terhadap gambar. Bukti untuk pencarian luas seperti "burung" masih beragam, dan
geometrinya tidak membuat jawaban yang salah berada lebih dekat dengan jawaban yang benar: metrik hierarki
meningkat seiring dengan akurasi, dan pada kesalahannya saja Lorentz sedikit lebih buruk daripada
cosine.</p>
<p>Sebagai pengingat, Hyper3-CLIP V1 menempatkan teks dan gambar pada permukaan berbentuk mangkuk,
<em>hiperboloid Lorentz</em>, dengan konsep umum di dekat pusat dan konsep spesifik lebih jauh ke
luar. Sebagian besar pengujian di sini menggunakan ImageNet,<sup class="footnote-ref"><a href="#fn2" id="fnref2">[2]</a></sup> sekitar 1,28 juta gambar dalam 1.000
kategori yang disusun dalam hierarki "adalah jenis dari" WordNet.<sup class="footnote-ref"><a href="#fn3" id="fnref3">[3]</a></sup></p>
<h2 id="Against-a-flat-model" class="common-anchor-header">Melawan model datar<button data-href="#Against-a-flat-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Hyper3-CLIP V1 dapat menilai kecocokan dengan tiga cara dari vektor yang sama: <em>Lorentz</em> (geometri
hiperbolik penuh), <em>cosine</em> (hanya arah, mengabaikan jarak dari pusat) dan
<em>cone</em> (apakah hasil berada lebih jauh dari kueri dalam arah yang kira-kira sama,
tempat hal-hal yang lebih spesifik di bawah konsep luas berada; digunakan untuk melakukan peringkat ulang pada daftar pendek). Kami
membandingkannya dengan CLIP ViT-B/16 OpenAI.<sup class="footnote-ref"><a href="#fn4" id="fnref4">[4]</a></sup> Kerangka pengujian kami mereproduksi skor
SugarCrepe<sup class="footnote-ref"><a href="#fn5" id="fnref5">[5]</a></sup> pada kartu model V1 secara persis (0,7954 untuk V1, 0,7306 untuk CLIP).</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_scorecard_7eabaf3f34.png" alt="Each bar is one test. Bars to the right are Hyper3-CLIP V1 wins, bars to the left CLIP wins, and length is the margin in that test's own metric, so compare directions rather than lengths across rows." class="doc-image" id="each-bar-is-one-test.-bars-to-the-right-are-hyper3-clip-v1-wins,-bars-to-the-left-clip-wins,-and-length-is-the-margin-in-that-test's-own-metric,-so-compare-directions-rather-than-lengths-across-rows.">
    <span>Setiap batang adalah satu pengujian. Batang di sebelah kanan adalah kemenangan Hyper3-CLIP V1, batang di sebelah kiri adalah kemenangan CLIP, dan panjangnya adalah selisih dalam metrik pengujian itu sendiri, jadi bandingkan arahnya, bukan panjangnya, antar baris.</span>
  </span>
</p>
<table>
<thead>
<tr><th>Pengujian</th><th>Apa yang diukurnya</th><th>Penilai V1 yang dibandingkan</th></tr>
</thead>
<tbody>
<tr><td>SugarCrepe</td><td>komposisionalitas: membedakan caption yang benar dari caption dengan objek, atribut, atau relasi yang diubah ("seekor anjing di atas sofa" vs "sebuah sofa di atas anjing")</td><td>cone</td></tr>
<tr><td>COCO,<sup class="footnote-ref"><a href="#fn6" id="fnref6">[6]</a></sup> teks ke gambar</td><td>apakah foto yang benar muncul pertama untuk sebuah caption?</td><td>Lorentz</td></tr>
<tr><td>COCO, gambar ke teks</td><td>apakah caption yang benar muncul pertama untuk sebuah foto?</td><td>Lorentz</td></tr>
<tr><td>ImageNet zero-shot</td><td>mengklasifikasikan gambar ke dalam 1.000 kategori tanpa pelatihan khusus tugas (CLIP 68,64% berbanding 51,06%)</td><td>Lorentz</td></tr>
<tr><td>Penelusuran luas-ke-spesifik</td><td>menemukan setiap gambar di bawah istilah luas, seperti "burung"</td><td>cone</td></tr>
</tbody>
</table>
<p>V1 menang di tempat kartu modelnya menyatakan ia menang. Kesenjangan ImageNet perlu konteks: makalah
Hyper3-CLIP melatih semua baseline-nya, termasuk CLIP, dari awal pada
dataset yang sama (GRIT), sedangkan kami menggunakan CLIP OpenAI sendiri, yang dilatih pada sekitar 400 juta
pasangan gambar-caption. Hasil kami adalah untuk konteks, bukan vonis tentang performa model. CLIP
juga mencetak skor lebih baik pada ukuran hierarki makalah, TIE (didefinisikan di bawah), pada 1,73 berbanding
2,75 di mana lebih rendah lebih baik, sebagian karena TIE memberi penghargaan pada akurasi biasa.</p>
<p>Penelusuran luas-ke-spesifik adalah pengujian kami sendiri. Kami meminta setiap gambar di bawah istilah luas dan
memberi skor pada peringkat dengan <em>average precision</em> (AP, seberapa tinggi hasil yang relevan muncul
dalam daftar). Istilah-istilahnya adalah setiap kategori ImageNet dengan 5 hingga 300 kelas di bawahnya, 132
seluruhnya, ditetapkan sebelum penilaian.<sup class="footnote-ref"><a href="#fn7" id="fnref7">[7]</a></sup> CLIP unggul dengan 6,4 poin AP (interval kepercayaan 95%
2,1 hingga 10,8).</p>
<p>Keunggulan itu berasal dari beberapa istilah, bukan kekurangan secara umum. Untuk istilah median,
kedua model berada dalam jarak 0,3 poin, tetapi pada istilah taksonomi langka seperti "elasmobranch" dan
"bovid", setiap penilai V1 hampir tidak menemukan apa pun, sementara CLIP mencetak skor di atas 85. Kami mengubah kata
12 istilah ini menjadi bahasa Inggris sederhana, seperti "hiu atau pari" untuk "elasmobranch".<sup class="footnote-ref"><a href="#fn8" id="fnref8">[8]</a></sup>
Pada 8 di antaranya, V1 naik dari AP maksimal 33 menjadi antara 47 dan 97, sejajar dengan CLIP pada
beberapa di antaranya. Untuk kasus-kasus itu, masalahnya adalah kosakata, bukan geometri. Mamalia berkuku adalah
pengecualian: "mamalia berkuku" masih tidak menemukan apa pun untuk V1, sementara CLIP mencetak 93. Hasil V1
juga lebih bergantung pada kata-kata daripada CLIP: meminta "persenjataan" alih-alih "senjata" membuat
V1 turun dari 79 menjadi 0, sementara CLIP naik dari 29 menjadi 70.</p>
<p>hyper³labs menjalankan pengujian terkait pada dataset yang berbeda: 2.953 gambar uji COCO, tiga kueri luas
("hewan", "kendaraan", "makanan") dan 28 kategori anaknya ("anjing", "bus",
"pizza" ...), diberi skor dengan AP atas seluruh set. Ini adalah evaluasi mereka, dijalankan pada 12 September
2026; kami menjalankan ulang pemeriksaannya pada embedding yang disimpan, bukan modelnya. Kueri diketik
baik polos ("anjing") atau sebagai "a photo of ..." ("foto ..."):</p>
<table>
<thead>
<tr><th>rata-rata AP (%)</th><th>polos, luas</th><th>polos, spesifik</th><th>"a photo of", luas</th><th>"a photo of", spesifik</th></tr>
</thead>
<tbody>
<tr><td>CLIP ViT-B/16</td><td>73,64</td><td>68,21</td><td>76,81</td><td>71,25</td></tr>
<tr><td>V1 cosine</td><td>81,65</td><td>75,63</td><td>79,50</td><td>72,49</td></tr>
<tr><td>V1 Lorentz</td><td>79,94</td><td>74,79</td><td>77,70</td><td>72,26</td></tr>
<tr><td>V1 cone</td><td>81,74</td><td>75,42</td><td>79,73</td><td>72,25</td></tr>
</tbody>
</table>
<p>Di sini, setiap penilai V1 mengalahkan CLIP secara rata-rata. Selisihnya bergantung pada kata-kata: Lorentz unggul
sebesar 6,3 hingga 6,6 poin dengan kueri polos dan sebesar 0,9 hingga 1,0 dengan "a photo of". CLIP masih
memenangkan beberapa kueri individual ("makanan" polos dan "anjing", serta "hewan" dengan "a photo of"), dan
20 hasil teratasnya untuk kueri luas mencakup lebih banyak kategori anak. Pengujiannya kecil, dengan
tiga konsep luas dan tanpa interval kepercayaan, dan mengukur AP penuh pada set
multi-label, bukan AP atas 500 teratas dari 1,28 juta gambar. Hasilnya berdampingan
dengan hasil ImageNet, bukan menggantikannya. Pada kedua dataset, penilai cosine V1 mengalahkan
penilai Lorentz-nya sendiri pada kueri luas.</p>
<h2 id="What-the-geometry-itself-changes" class="common-anchor-header">Apa yang diubah oleh geometri itu sendiri<button data-href="#What-the-geometry-itself-changes" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Membandingkan penilai Lorentz V1 dengan penilai cosine-nya sendiri mengisolasi geometri: bobot
yang sama, gambar yang sama, dan satu-satunya perbedaan adalah apakah jarak dari pusat
diperhitungkan. Lorentz lebih baik pada akurasi dan pada metrik hierarki, dan lebih buruk pada
pencarian istilah luas.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_tradeoff_917e0875b8.png" alt="Each row compares Lorentz with cosine on one measure; right always means Lorentz is better, and each row has its own scale. An interval that clears zero is a real difference." class="doc-image" id="each-row-compares-lorentz-with-cosine-on-one-measure;-right-always-means-lorentz-is-better,-and-each-row-has-its-own-scale.-an-interval-that-clears-zero-is-a-real-difference.">
    <span>Setiap baris membandingkan Lorentz dengan cosine pada satu ukuran; kanan selalu berarti Lorentz lebih baik, dan setiap baris memiliki skalanya sendiri. Interval yang melewati nol adalah perbedaan nyata.</span>
  </span>
</p>
<p>Skor Lorentz menggabungkan seberapa baik arah-arah cocok, dibobot oleh seberapa jauh kedua titik
berada dari pusat, dengan istilah yang hanya bergantung pada jarak-jarak tersebut. Cosine hanya mempertahankan
kecocokan arah. Kesenjangan di bawah ini diukur pada tugas-tugas ImageNet ini; kesenjangan tersebut tidak
menjelaskan mengapa Lorentz memberi peringkat seperti yang dilakukannya.</p><blockquote>
<p><strong>Matematikanya, untuk yang penasaran</strong></p>
<p>Menulis skor dengan radius dan sudut:</p>
<p><span class="katex-display"><span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics><mrow><mo stretchy="false">⟨</mo><mi>x</mi><mo separator="true">,</mo><mi>y</mi><msub><mo stretchy="false">⟩</mo><mi>L</mi></msub><mo>=</mo><mo>−</mo><msub><mi>x</mi><mn>0</mn></msub><msub><mi>y</mi><mn>0</mn></msub><mo>+</mo><mo stretchy="false">∥</mo><mover accent="true"><mi>x</mi><mo>ˉ</mo></mover><mo stretchy="false">∥</mo><mtext> </mtext><mo stretchy="false">∥</mo><mover accent="true"><mi>y</mi><mo>ˉ</mo></mover><mo stretchy="false">∥</mo><mi>cos</mi><mo>⁡</mo><mi>θ</mi><mo separator="true">,</mo><mspace width="2em"></mspace><msub><mi>x</mi><mn>0</mn></msub><mo>=</mo><msqrt><mrow><mn>1</mn><mi mathvariant="normal">/</mi><mi>c</mi><mo>+</mo><mo stretchy="false">∥</mo><mover accent="true"><mi>x</mi><mo>ˉ</mo></mover><msup><mo stretchy="false">∥</mo><mn>2</mn></msup></mrow></msqrt></mrow><annotation encoding="application/x-tex">\langle x,y \rangle_L = -x_0 y_0 + \lVert \bar{x} \rVert \thinspace \lVert \bar{y} \rVert \cos\theta, \qquad x_0 = \sqrt{1/c + \lVert \bar{x} \rVert^2}</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mopen">⟨</span><span class="mord mathnormal">x</span><span class="mpunct">,</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal" style="margin-right:0.03588em;">y</span><span class="mclose"><span class="mclose">⟩</span><span class="msupsub"><span class="vlist-t vlist-t2"><span class="vlist-r"><span class="vlist" style="height:0.3283em;"><span style="top:-2.55em;margin-left:0em;margin-right:0.05em;"><span class="pstrut" style="height:2.7em;"></span><span class="sizing reset-size6 size3 mtight"><span class="mord mathnormal mtight">L</span></span></span></span><span class="vlist-s">​</span></span><span class="vlist-r"><span class="vlist" style="height:0.15em;"><span></span></span></span></span></span></span><span class="mspace" style="margin-right:0.2778em;"></span><span class="mrel">=</span><span class="mspace" style="margin-right:0.2778em;"></span></span><span class="base"><span class="strut" style="height:0.7778em;vertical-align:-0.1944em;"></span><span class="mord">−</span><span class="mord"><span class="mord mathnormal">x</span><span class="msupsub"><span class="vlist-t vlist-t2"><span class="vlist-r"><span class="vlist" style="height:0.3011em;"><span style="top:-2.55em;margin-left:0em;margin-right:0.05em;"><span class="pstrut" style="height:2.7em;"></span><span class="sizing reset-size6 size3 mtight"><span class="mord mtight">0</span></span></span></span><span class="vlist-s">​</span></span><span class="vlist-r"><span class="vlist" style="height:0.15em;"><span></span></span></span></span></span></span><span class="mord"><span class="mord mathnormal" style="margin-right:0.03588em;">y</span><span class="msupsub"><span class="vlist-t vlist-t2"><span class="vlist-r"><span class="vlist" style="height:0.3011em;"><span style="top:-2.55em;margin-left:-0.0359em;margin-right:0.05em;"><span class="pstrut" style="height:2.7em;"></span><span class="sizing reset-size6 size3 mtight"><span class="mord mtight">0</span></span></span></span><span class="vlist-s">​</span></span><span class="vlist-r"><span class="vlist" style="height:0.15em;"><span></span></span></span></span></span></span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mbin">+</span><span class="mspace" style="margin-right:0.2222em;"></span></span><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mopen">∥</span><span class="mord accent"><span class="vlist-t"><span class="vlist-r"><span class="vlist" style="height:0.5678em;"><span style="top:-3em;"><span class="pstrut" style="height:3em;"></span><span class="mord mathnormal">x</span></span><span style="top:-3em;"><span class="pstrut" style="height:3em;"></span><span class="accent-body" style="left:-0.2222em;"><span class="mord">ˉ</span></span></span></span></span></span></span><span class="mclose">∥</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mopen">∥</span><span class="mord accent"><span class="vlist-t vlist-t2"><span class="vlist-r"><span class="vlist" style="height:0.5678em;"><span style="top:-3em;"><span class="pstrut" style="height:3em;"></span><span class="mord mathnormal" style="margin-right:0.03588em;">y</span></span><span style="top:-3em;"><span class="pstrut" style="height:3em;"></span><span class="accent-body" style="left:-0.1944em;"><span class="mord">ˉ</span></span></span></span><span class="vlist-s">​</span></span><span class="vlist-r"><span class="vlist" style="height:0.1944em;"><span></span></span></span></span></span><span class="mclose">∥</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mop">cos</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal" style="margin-right:0.02778em;">θ</span><span class="mpunct">,</span><span class="mspace" style="margin-right:2em;"></span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord"><span class="mord mathnormal">x</span><span class="msupsub"><span class="vlist-t vlist-t2"><span class="vlist-r"><span class="vlist" style="height:0.3011em;"><span style="top:-2.55em;margin-left:0em;margin-right:0.05em;"><span class="pstrut" style="height:2.7em;"></span><span class="sizing reset-size6 size3 mtight"><span class="mord mtight">0</span></span></span></span><span class="vlist-s">​</span></span><span class="vlist-r"><span class="vlist" style="height:0.15em;"><span></span></span></span></span></span></span><span class="mspace" style="margin-right:0.2778em;"></span><span class="mrel">=</span><span class="mspace" style="margin-right:0.2778em;"></span></span><span class="base"><span class="strut" style="height:1.24em;vertical-align:-0.2561em;"></span><span class="mord sqrt"><span class="vlist-t vlist-t2"><span class="vlist-r"><span class="vlist" style="height:0.9839em;"><span class="svg-align" style="top:-3.2em;"><span class="pstrut" style="height:3.2em;"></span><span class="mord" style="padding-left:1em;"><span class="mord">1/</span><span class="mord mathnormal">c</span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mbin">+</span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mopen">∥</span><span class="mord accent"><span class="vlist-t"><span class="vlist-r"><span class="vlist" style="height:0.5678em;"><span style="top:-3em;"><span class="pstrut" style="height:3em;"></span><span class="mord mathnormal">x</span></span><span style="top:-3em;"><span class="pstrut" style="height:3em;"></span><span class="accent-body" style="left:-0.2222em;"><span class="mord">ˉ</span></span></span></span></span></span></span><span class="mclose"><span class="mclose">∥</span><span class="msupsub"><span class="vlist-t"><span class="vlist-r"><span class="vlist" style="height:0.7401em;"><span style="top:-2.989em;margin-right:0.05em;"><span class="pstrut" style="height:2.7em;"></span><span class="sizing reset-size6 size3 mtight"><span class="mord mtight">2</span></span></span></span></span></span></span></span></span></span><span style="top:-2.9439em;"><span class="pstrut" style="height:3.2em;"></span><span class="hide-tail" style="min-width:1.02em;height:1.28em;"><svg translate="no" xmlns="http://www.w3.org/2000/svg" width="400em" height="1.28em" viewBox="0 0 400000 1296" preserveAspectRatio="xMinYMin slice"><path d="M263,681c0.7,0,18,39.7,52,119
c34,79.3,68.167,158.7,102.5,238c34.3,79.3,51.8,119.3,52.5,120
c340,-704.7,510.7,-1060.3,512,-1067
l0 -0
c4.7,-7.3,11,-11,19,-11
H40000v40H1012.3
s-271.3,567,-271.3,567c-38.7,80.7,-84,175,-136,283c-52,108,-89.167,185.3,-111.5,232
c-22.3,46.7,-33.8,70.3,-34.5,71c-4.7,4.7,-12.3,7,-23,7s-12,-1,-12,-1
s-109,-253,-109,-253c-72.7,-168,-109.3,-252,-110,-252c-10.7,8,-22,16.7,-34,26
c-22,17.3,-33.3,26,-34,26s-26,-26,-26,-26s76,-59,76,-59s76,-60,76,-60z
M1001 80h400000v40h-400000z"></path></svg></span></span></span><span class="vlist-s">​</span></span><span class="vlist-r"><span class="vlist" style="height:0.2561em;"><span></span></span></span></span></span></span></span></span></span></p>
<p>Suku pertama hanya bergantung pada kedua radius, bukan sudut <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mi>θ</mi></mrow><annotation encoding="application/x-tex">\theta</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.6944em;"></span><span class="mord mathnormal" style="margin-right:0.02778em;">θ</span></span></span></span>, dan menjadi semakin negatif seiring bertambahnya radius dokumen. Suku kedua adalah kecocokan arah, yang dibobot oleh kedua radius. Penskors kosinus hanya mempertahankan <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mi>cos</mi><mo>⁡</mo><mi>θ</mi></mrow><annotation encoding="application/x-tex">\cos\theta</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:0.6944em;"></span><span class="mop">cos</span><span class="mspace" style="margin-right:0.1667em;"></span><span class="mord mathnormal" style="margin-right:0.02778em;">θ</span></span></span></span>.</p>
</blockquote>
<p><strong>Pencarian istilah luas.</strong> Pada 132 istilah luas, Lorentz mencetak 2,2 poin AP di bawah kosinus (interval kepercayaan 95% 1,7 hingga 2,8) dan lebih rendah pada 97 di antaranya. Kedua penskor membangun kueri mereka dari templat prompt dengan cara yang sedikit berbeda, tetapi memberikan kosinus kueri Lorentz hanya mengubah AP-nya sebesar 0,01 poin.<sup class="footnote-ref"><a href="#fn9" id="fnref9">[9]</a></sup></p>
<p><strong>Metrik hierarki.</strong> Makalah Hyper3-CLIP mengukur seberapa jauh klasifikasi yang salah berada dari jawaban yang benar dalam pohon WordNet: menyebut husky sebagai malamute adalah kesalahan yang lebih baik daripada menyebutnya teko teh.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/hyperbolic_mistake_tree_be39491bfb.png" alt="Tidak semua jawaban yang salah sama salahnya. Tebakan yang berada dekat dalam pohon (malamute) adalah kesalahan yang lebih baik daripada yang jauh (teko teh)." class="doc-image" id="not-all-wrong-answers-are-equally-wrong.-a-guess-that-lands-close-in-the-tree-(malamute)-is-a-better-mistake-than-one-far-away-(teapot).">
    <span>Tidak semua jawaban yang salah sama salahnya. Tebakan yang berada dekat dalam pohon (malamute) adalah kesalahan yang lebih baik daripada yang jauh (teko teh).</span>
  </span>
</p>
<p>Kami menggunakan lima metrik dari makalah tersebut, dengan definisi dari penulisnya, pada 50.000 gambar validasi ImageNet.</p>
<blockquote>
<p><strong>Lima metrik hierarki</strong></p>
<p>Setiap metrik membandingkan tebakan dengan kebenaran dalam pohon “adalah jenis dari” WordNet.</p>
<ul>
<li><strong>TIE</strong> (kesalahan akibat pohon): jumlah langkah melalui pohon dari tebakan ke kebenaran. Semakin rendah semakin baik.</li>
<li><strong>LCA</strong> (nenek moyang bersama terendah): berapa banyak nenek moyang tebakan (kategori yang lebih luas di atasnya) yang tidak dimiliki bersama oleh kebenaran, ditambah satu. Semakin rendah semakin baik.</li>
<li><strong>J</strong> (Jaccard): tumpang tindih antara dua himpunan nenek moyang, sebagai bagian dari semua nenek moyang salah satu dari keduanya. Semakin tinggi semakin baik.</li>
<li><strong>H-P</strong> (presisi hierarkis): bagian dari nenek moyang tebakan yang dimiliki bersama oleh kebenaran. Semakin tinggi semakin baik.</li>
<li><strong>H-R</strong> (recall hierarkis): bagian dari nenek moyang kebenaran yang dimiliki bersama oleh tebakan. Semakin tinggi semakin baik.</li>
</ul>
</blockquote>
<table>
<thead>
<tr><th>Penskors Hyper3-CLIP V1</th><th>akurasi top-1 (%)</th><th>TIE ↓</th><th>LCA ↓</th><th>J ↑</th><th>H-P ↑</th><th>H-R ↑</th></tr>
</thead>
<tbody>
<tr><td>V1 Lorentz</td><td>51.06</td><td>2.755</td><td>1.888</td><td>0.841</td><td>0.892</td><td>0.892</td></tr>
<tr><td>V1 kosinus</td><td>50.14</td><td>2.791</td><td>1.903</td><td>0.839</td><td>0.890</td><td>0.891</td></tr>
</tbody>
</table>
<p>Lorentz meningkatkan akurasi top-1 dari 50,14% menjadi 51,06% (interval kepercayaan 95% untuk peningkatan, 0,72 hingga 1,11 poin) dan memperbaiki kelima metrik. Jawaban yang benar mencetak sempurna pada setiap metrik, sehingga metrik-metrik ini menggabungkan akurasi dengan lokasi kesalahan. Jika hanya melihat kesalahan masing-masing penskor, kesalahan kosinus berada sedikit lebih dekat: 5.598 langkah pohon dibanding 5.629, selisih 0,031 (interval kepercayaan 95% 0,012 hingga 0,049). Itu adalah kumpulan gambar yang berbeda, jadi hal ini tidak meniadakan keuntungan keseluruhan. Kedua efeknya kecil: sekitar 1,3% pada TIE secara keseluruhan, dan sekitar 0,55% pada kesalahan.</p>
<h2 id="When-to-consider-a-hyperbolic-model" class="common-anchor-header">Kapan mempertimbangkan model hiperbolik<button data-href="#When-to-consider-a-hyperbolic-model" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Pada satu model dan satu koleksi gambar utama, bukti mengarah ke sini:</p>
<ul>
<li><strong>Layak diuji</strong> jika kueri Anda adalah keterangan deskriptif yang dicari terhadap gambar, atau bergantung pada bagaimana objek, atribut, dan relasi digabungkan (“seekor anjing di atas sofa”). Itulah pengujian yang dimenangkan V1.</li>
<li><strong>Belum terbukti</strong> untuk pencarian istilah luas (“tunjukkan semua burung”). CLIP menang pada 132 istilah ImageNet kami, V1 menang pada tiga konsep COCO milik hyper³labs, dan di dalam V1, mengabaikan jarak dari pusat menghasilkan skor lebih baik daripada menggunakannya. Sebagian besar keunggulan CLIP berasal dari kata-kata teknis yang jarang, jadi jika pengguna Anda mencari dengan kosakata spesialis, uji V1 pada kata-kata tersebut terlebih dahulu.</li>
<li><strong>Tidak berdasarkan bukti ini</strong> untuk klasifikasi zero-shot terhadap model yang dilatih pada jauh lebih banyak data: CLIP milik OpenAI memimpin di ImageNet dengan 17,6 poin.</li>
</ul>
<p>Jika Anda mengadopsi salah satunya, pertahankan skor hiperbolik untuk poin akurasinya, tetapi jangan mengandalkannya untuk membuat kesalahan yang tersisa berada lebih dekat dengan jawaban yang benar.</p>
<p>Basis data bukanlah penghalang: bagian 1 hingga 3 menjalankan vektor-vektor ini pada indeks hasil kali dalam biasa di Milvus dan Zilliz Cloud. Mencoba model hiperbolik berarti menyandikan ulang koleksi Anda, tetapi setelah itu selesai, skor Lorentz dan kosinus berasal dari embedding yang sama, sehingga Anda dapat membandingkan kedua geometri pada kueri Anda sendiri.</p>
<h2 id="Limits" class="common-anchor-header">Keterbatasan<button data-href="#Limits" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>Hasil ini mencakup satu model, Hyper3-CLIP V1, bukan model Hyper3-CLIP yang ada di makalah. Tes dari umum-ke-spesifik adalah desain kami, bukan desain dari makalah, dan perbandingan hierarki dilakukan antara dua penskor pada V1, bukan terhadap baseline dari makalah, jadi tidak ada satu pun dari ini yang menguji klaim hierarki makalah. Demi kecepatan, uji pengambilan ImageNet menyandikan gambar dalam fp16 dan menghitung geometrinya dalam fp32, yang sesuai dengan penyandian fp32 penuh dengan tumpang tindih top-10 sebesar 0,999. COCO dan SugarCrepe sepenuhnya menggunakan fp32 dan merupakan angka yang perlu dibandingkan dengan karya yang dipublikasikan; metrik hierarki juga menggunakan penyandian fp32.</p>
<hr class="footnotes-sep">
<section class="footnotes">
<ol class="footnotes-list">
<li id="fn1" class="footnote-item"><p>Mahmood, Matin; Rueda-Toicen, Antonio; ElBassat, Mohamed; et al. (2026). <a href="https://arxiv.org/abs/2608.29313">“Hyper3-CLIP: Hierarchy-Conditioned Hyperbolic Vision-Language Training”</a>. <a href="https://arxiv.org/abs/2608.29313">arXiv:2608.29313</a>. <a href="#fnref1" class="footnote-backref">↩</a></p>
</li>
<li id="fn2" class="footnote-item"><p>Deng, Jia; Dong, Wei; Socher, Richard; et al. (2009). <a href="https://doi.org/10.1109/CVPR.2009.5206848">“ImageNet: A Large-Scale Hierarchical Image Database”</a>. <em>2009 IEEE Conference on Computer Vision and Pattern Recognition</em>. pp. 248–255. <a href="https://doi.org/10.1109/CVPR.2009.5206848">doi:10.1109/CVPR.2009.5206848</a>. <a href="#fnref2" class="footnote-backref">↩</a></p>
</li>
<li id="fn3" class="footnote-item"><p>Miller, George A. (1995). <a href="https://doi.org/10.1145/219717.219748">“WordNet: A Lexical Database for English”</a>. <em>Communications of the ACM</em>. 38 (11): 39–41. <a href="https://doi.org/10.1145/219717.219748">doi:10.1145/219717.219748</a>. <a href="#fnref3" class="footnote-backref">↩</a></p>
</li>
<li id="fn4" class="footnote-item"><p>Radford, Alec; Kim, Jong Wook; Hallacy, Chris; et al. (2021). <a href="https://arxiv.org/abs/2103.00020">“Learning Transferable Visual Models From Natural Language Supervision”</a>. <em>Proceedings of the 38th International Conference on Machine Learning</em>. PMLR. Vol. 139. pp. 8748–8763. <a href="https://arxiv.org/abs/2103.00020">arXiv:2103.00020</a>. <a href="#fnref4" class="footnote-backref">↩</a></p>
</li>
<li id="fn5" class="footnote-item"><p>Hsieh, Cheng-Yu; Zhang, Jieyu; Ma, Zixian; et al. (2023). <a href="https://arxiv.org/abs/2306.14610">“SugarCrepe: Fixing Hackable Benchmarks for Vision-Language Compositionality”</a>. <em>Advances in Neural Information Processing Systems 36</em>, Datasets and Benchmarks Track. <a href="https://arxiv.org/abs/2306.14610">arXiv:2306.14610</a>. <a href="#fnref5" class="footnote-backref">↩</a></p>
</li>
<li id="fn6" class="footnote-item"><p>Lin, Tsung-Yi; Maire, Michael; Belongie, Serge; et al. (2014). <a href="https://arxiv.org/abs/1405.0312">“Microsoft COCO: Common Objects in Context”</a>. <em>Computer Vision – ECCV 2014</em>. Lecture Notes in Computer Science. Vol. 8693. pp. 740–755. <a href="https://doi.org/10.1007/978-3-319-10602-1_48">doi:10.1007/978-3-319-10602-1_48</a>. <a href="https://arxiv.org/abs/1405.0312">arXiv:1405.0312</a>. <a href="#fnref6" class="footnote-backref">↩</a></p>
</li>
<li id="fn7" class="footnote-item"><p>Versi sebelumnya menggunakan 14 istilah umum yang kami pilih secara manual. Dengan penilaian ulang dengan cara yang sama, 14 istilah tersebut memberikan kesimpulan yang berlawanan: penskor kerucut V1 unggul 5,9 poin (interval kepercayaan 95% 0,5 hingga 12,0). Daftar pendek pilihan manual dapat berubah hasilnya bergantung pada detail pengujian, jadi kami menetapkan daftar tersebut berdasarkan aturan. <a href="#fnref7" class="footnote-backref">↩</a></p>
</li>
<li id="fn8" class="footnote-item"><p>Kami menjalankan ulang pencarian yang sama dengan satu parafrase bahasa Inggris sederhana sebagai pengganti setiap istilah, dinilai terhadap gambar yang sama. Kami memilih 12 istilah tersebut karena V1 gagal pada istilah-istilah itu, jadi ini menjelaskan kegagalan-kegagalan tersebut tetapi tidak menilai ulang perbandingan 132 istilah. Dua parafrase, “alat untuk mengikat benda bersama” dan “burung yang diburu untuk olahraga”, juga gagal untuk CLIP, jadi keduanya tidak memberi tahu apa pun tentang V1. <a href="#fnref8" class="footnote-backref">↩</a></p>
</li>
<li id="fn9" class="footnote-item"><p>Setiap kueri merata-ratakan beberapa templat perintah (“foto seekor burung”, “gambar seekor burung” …). Kueri Lorentz merata-ratakan keluaran mentah 512-angka model untuk setiap templat dan menempatkan rata-rata tersebut pada hiperboloid, sebagaimana ditentukan oleh penulis model. Kueri kosinus mengikuti konvensi CLIP yang umum: skala vektor setiap templat ke panjang 1, rata-ratakan, lalu skala ulang. Kedua versi terpisah 0,4° rata-rata, dan menjalankan ulang kosinus pada versi Lorentz menggeser AP sebesar 0,01 poin, dengan semua perbedaan pada bagian ini tetap berlaku. <a href="#fnref9" class="footnote-backref">↩</a></p>
</li>
</ol>
</section>
