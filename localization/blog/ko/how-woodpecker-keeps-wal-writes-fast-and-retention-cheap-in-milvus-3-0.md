---
id: how-woodpecker-keeps-wal-writes-fast-and-retention-cheap-in-milvus-3-0.md
title: 우드페커가 Milvus 3.0에서 WAL 쓰기 속도를 유지하고 보존 비용을 절감하는 방법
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
  Milvus 3.0의 Woodpecker Service 모드가 빠른 WAL 쓰기를 로그 보존과 분리하는 방법을 살펴보세요. 직접 복제, 로컬
  읽기, 객체 스토리지를 통해 말이죠.
origin: >-
  https://milvus.io/blog/how-woodpecker-keeps-wal-writes-fast-and-retention-cheap-in-milvus-3-0.md
---
<p>WAL(Write-ahead logging)은 항상 내구성(durability), 지연 시간(latency), 비용(cost)이라는 세 가지 목표 사이에서 균형을 맞추는 작업이었습니다.</p>
<p>Kafka, Pulsar, BookKeeper와 같은 기존의 분산 로그 시스템은 데이터베이스와 스트리밍 플랫폼의 기반 구성 요소가 되었습니다. 이들은 안정적인 복제와 확장 가능한 영속성을 제공하지만, 많은 시스템이 데이터 센터 시대의 가정을 기반으로 설계되었습니다. 클라우드 배포를 지원하도록 발전해 왔지만, 복제 트래픽, 로컬 보존, 그리고 복구는 여전히 상당한 비용 요소로 남아 있습니다.</p>
<p>클라우드 환경은 다른 종류의 제약 조건을 도입합니다. 가용 영역(AZ)에 걸쳐 실행되는 데이터베이스는 복제의 정확성만 고려할 수 없습니다. 교차 AZ 네트워크 트래픽은 운영 비용에 직접적인 영향을 미칩니다. 로컬 SSD 용량은 객체 스토리지에 비해 비쌉니다. 복구와 확장은 노드가 동적으로 교체될 수 있는 환경에서 효율적으로 작동해야 합니다.</p>
<p>이 문제로 인해 우리는 클라우드 배포를 위해 설계된 Milvus의 네이티브 WAL 서비스인 <strong>Woodpecker</strong>를 구축하게 되었습니다. 단일 배포의 RocksMQ부터 분산 클러스터의 Kafka와 Pulsar에 이르기까지, Milvus는 WAL 아키텍처를 지속적으로 발전시켜 왔습니다. Woodpecker는 BookKeeper와 같은 분산 로그 시스템에서 교훈을 얻었지만, 클라우드 스토리지와 네트워킹을 중심으로 데이터 경로를 재설계했습니다.</p>
<p>Milvus는 두 가지 Woodpecker 모드를 지원합니다:</p>
<ul>
<li><strong>임베디드 모드(Milvus 2.6+에서 사용 가능):</strong> 최소한의 인프라 오버헤드를 위해 최적화되었습니다.</li>
<li><strong>서비스 모드(Milvus 3.0+에서 사용 가능):</strong> 인프라 비용을 낮게 유지하면서 낮은 지연 시간을 제공하도록 설계되었습니다.</li>
</ul>
<p>이 글은 임베디드 쓰기 경로부터 시작하여, 서비스 모드가 쓰기 지연 시간을 줄이고 스토리지 및 교차 AZ 네트워크 비용을 어떻게 제어하는지 살펴봅니다.</p>
<h2 id="Embedded-mode-writes-directly-to-object-storage" class="common-anchor-header">임베디드 모드는 객체 스토리지에 직접 씁니다<button data-href="#Embedded-mode-writes-directly-to-object-storage" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>임베디드 경로는 의도적으로 작게 설계되었습니다. Milvus 내부의 Woodpecker 클라이언트는 쓰기를 메모리에 수집하고 배치를 객체 스토리지로 플러시합니다. Etcd는 로그 메타데이터를 보유합니다. 클라이언트와 스토리지 사이에 전용 로그 서버가 없습니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/How_Woodpecker_Keeps_WAL_1_c3d01c8a9e.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>그림 1. 임베디드 모드는 Milvus 내부에 쓰기를 버퍼링하고 배치를 객체 스토리지로 직접 전송합니다.</em></p>
<p>개별 쓰기의 지연 시간보다 처리량을 중시하는 워크로드의 경우, 이는 경제적인 구성입니다. 별도의 메시징 클러스터에 대한 컴퓨팅 및 운영 비용을 제거합니다. WAL은 여전히 메모리를 소비하고 스토리지 및 요청 비용이 발생하지만, 실행해야 하는 추가 인프라는 매우 적습니다.</p>
<p>배칭 창(batching window)이 한계를 설정합니다. 쓰기는 해당 배치가 객체 스토리지에 도달할 때까지 완료될 수 없습니다. 이 대기 시간을 줄이려면 쓰기를 승인할 다른 위치가 필요하며, 이것이 <strong>Woodpecker 서비스 모드</strong>가 제공하는 기능입니다.</p>
<h2 id="Service-mode-completes-writes-on-replicated-LogStores" class="common-anchor-header">서비스 모드는 복제된 LogStore에서 쓰기를 완료합니다<button data-href="#Service-mode-completes-writes-on-replicated-LogStores" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>서비스 모드는 Woodpecker 클라이언트와 객체 스토리지 사이에 LogStore 복제본을 배치합니다. 클라이언트는 복제본에 쓰고 쿼럼(quorum)을 기다린 다음, 로그가 객체 스토리지에 업로드되기 전에 추가(append)를 완료할 수 있습니다. 이를 통해 객체 스토리지 업로드가 쓰기의 승인 경로에서 벗어나게 됩니다.</p>
<p>
  <span class="img-wrapper">
    <img translate="no" src="https://assets.zilliz.com/cms-cn/How_Woodpecker_Keeps_WAL_2_454b2f4476.PNG" alt="" class="doc-image" id="">
    <span></span>
  </span>
</p>
<p><em>그림 2. LogStore 복제본이 새 쓰기를 승인하고, 롤링된 세그먼트는 공유 객체 스토리지에 업로드됩니다.</em></p>
<p>복제본을 추가하면 자체적인 비용이 발생합니다. Woodpecker는 클라이언트가 복제를 직접 조정하고, 읽기에는 가까운 복제본을 선택하며, 완료된 세그먼트를 로컬 디스크에서 신속하게 이동시키도록 함으로써 이러한 비용을 제한합니다.</p>
<h3 id="The-client-coordinates-replication-in-one-round-trip" class="common-anchor-header">클라이언트는 한 번의 왕복(round trip)으로 복제를 조정합니다</h3><p>브로커 중개 쓰기 경로에서 클라이언트는 먼저 페이로드를 브로커 또는 리더에게 전송합니다. 해당 노드는 이를 복제본에 전달하고 필요한 승인을 기다립니다. 초기 홉(hop)은 복제 작업 이전에 발생하며 자체적으로 가용 영역 경계를 교차할 수 있습니다.</p>
<p>Woodpecker는 클라이언트 주도 복제(client-driven replication)를 사용합니다. 클라이언트는 페이로드를 복제본에 직접 병렬로 전송하고 승인을 수집합니다. 쿼럼 복제는 한 번의 네트워크 왕복(RTT)만 소요되며, 브로커나 리더를 통한 추가 전달 단계를 피합니다.</p>
<p>세 개의 가용 영역(AZ)에 세 개의 복제본이 있고 클라이언트가 그중 하나의 AZ에 있는 경우, 두 개의 페이로드 사본이 AZ 경계를 교차합니다. 브로커 중개 경로는 동일한 복제 전송에 더해 초기 클라이언트-브로커 전송이 추가로 발생할 수 있습니다. 직접 복제는 복제본 수를 줄이지 않으면서 추가 홉을 제거합니다.</p>
<h3 id="Readers-choose-a-nearby-replica-and-access-it-directly" class="common-anchor-header">리더는 가까운 복제본을 선택하고 직접 액세스합니다</h3><p>로그가 AZ 전역에 복제본을 가지게 되면, 리더는 필요한 데이터를 가까운 곳에서 찾는 경우가 많습니다. 원격 브로커를 통해 요청을 보내면 로컬 복제본이 처리할 수 있는 상황에서도 네트워크 홉이 추가되고 잠재적으로 교차 AZ 비용이 발생합니다.</p>
<p>Woodpecker의 클라이언트는 토폴로지 정보를 사용하여 가장 가까운 사용 가능한 복제본을 선택하고 직접 읽습니다. 리더의 AZ에 적격 복제본이 있으면 읽기는 로컬에 유지됩니다. 로컬 복제본이 요청을 처리할 수 없는 경우 클라이언트는 원격 복제본으로 대체할 수 있습니다.</p>
<h3 id="Segment-rolling-keeps-retained-history-off-local-disks" class="common-anchor-header">세그먼트 롤링은 보존된 기록을 로컬 디스크에서 이동시킵니다</h3><p>LogStore 복제본은 쓰기를 빠르게 수용할 수 있는 장소를 제공합니다. 수 시간 또는 수 일 분량의 로그 데이터를 그곳에 보관하면 객체 스토리지가 피하려고 했던 스토리지 비용이 다시 발생하게 됩니다.</p>
<p>Woodpecker는 로그 스트림을 세그먼트로 나누고 각 세그먼트의 수명 주기를 추적합니다. 여기에는 데이터가 로컬에 보관되는지 또는 객체 스토리지에 보관되는지 여부도 포함됩니다. 세그먼트가 롤링되면 완료된 세그먼트를 전체로 업로드할 수 있습니다. 해당 상태는 데이터가 어디에 있는지 식별하므로, 객체 스토리지로 이동하는 것은 로그의 정상적인 수명 주기의 일부입니다.</p><p>이것은 주로 로컬 디스크에서 관리되는 로그 아래에 원격 계층을 추가하는 것과 다릅니다. 이러한 설계는 두 저장소 간의 매핑과 메타데이터를 유지해야 합니다. Woodpecker는 세그먼트 수준에서 배치를 관리하고 롤링된 세그먼트를 즉시 업로드하므로, 로컬 디스크는 최근 쓰기와 아직 업로드가 완료되지 않은 세그먼트를 보관하게 됩니다.</p>
<p>보존 기간은 높은 처리량에서도 중요합니다. 1 GB/s에서 업로드를 단 1시간만 지연해도 복제 전에 로컬 디스크에 3.6 TB의 논리적 데이터가 남습니다(십진 단위 기준). 세그먼트를 지속적으로 롤링하면 업로드가 수집 속도를 따라잡을 수 있습니다. 업로드 처리량도 여전히 중요합니다. 업로드가 지연되면 대기 중인 세그먼트가 계속 로컬 공간을 차지하기 때문입니다.</p>
<h3 id="A-failed-node-does-not-require-copying-its-entire-log-history" class="common-anchor-header">실패한 노드는 전체 로그 기록을 복사할 필요가 없습니다<button data-href="#A-failed-node-does-not-require-copying-its-entire-log-history" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h3><p>노드가 대용량 보존 로그를 소유한 경우, 이를 교체하려면 생존 노드에서 해당 기록을 복사해야 할 수 있습니다. 이 작업은 그들의 디스크 및 네트워크 대역폭을 두고 경합하며 교차 AZ 비용이 발생할 수 있습니다. 여러 노드를 동시에 교체하면 훨씬 더 큰 복사 작업이 발생하며, 스팟 인스턴스가 회수될 수 있는 상황에서는 특히 위험합니다.</p>
<p>Woodpecker는 보존된 세그먼트를 공유 객체 스토리지에 유지합니다. 장애 조치 시 생존 복제본이 미전송 로그 데이터를 업로드할 수 있으므로, 복제본 복구가 교체 노드에 전체 로그 기록을 복사하는 것을 기다리지 않고 진행될 수 있습니다.</p>
<p>따라서 보존 스토리지는 객체 스토리지를 통해 확장되며, 복구는 노드 간 복사를 통해 전체 기록을 재구축할 때 발생하는 대역폭 병목을 피할 수 있습니다. 대규모 노드 교체 시에도 해당 기록을 다시 복사할 때 발생하는 디스크 및 네트워크 급증을 피할 수 있습니다. 로컬 복제본은 최근 쓰기를 담당하며, 그 디스크가 전체 보존 기간을 감당할 필요는 없습니다.</p>
<h2 id="Millisecond-writes-with-lower-network-and-retention-costs" class="common-anchor-header">더 낮은 네트워크 및 보존 비용으로 밀리초 단위 쓰기<button data-href="#Millisecond-writes-with-lower-network-and-retention-costs" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>대표적인 AZ에 걸친 3-복제본 배포에서 Service 모드는 동일한 하드웨어에서 쓰기 지연 시간을 밀리초 범위로 유지하며, 로컬 디스크 복제본 3개를 사용하는 기존 WAL과 크기 기준으로 비슷합니다. 절감 효과는 더 이상 추가 네트워크 홉이나 복제 디스크의 장기 저장이 필요 없는 바이트에서 비롯됩니다.</p>
<h3 id="Cross-AZ-traffic" class="common-anchor-header">AZ 간 트래픽</h3><p>각 AZ에 복제본 하나씩 있는 3-AZ 배포에서 클라이언트가 그중 하나의 AZ에 있다고 가정해 보겠습니다. 브로커 또는 리더가 어느 AZ에든 동일하게 위치할 수 있다면, 초기 쓰기 홉은 2/3의 확률로 AZ 경계를 넘습니다. 이후 복제에서 AZ 간 페이로드 복사 2회가 추가됩니다. 읽기의 경우, 비교는 읽는 클라이언트의 AZ를 선호하지 않고 복제본을 선택한다고 가정합니다.</p>
<table>
<thead>
<tr><th><strong>경로</strong></th><th><strong>브로커 중개 기준</strong></th><th><strong>Woodpecker Service 모드</strong></th></tr>
</thead>
<tbody>
<tr><td>쓰기</td><td>평균 2 + 2/3회의 AZ 간 페이로드 복사</td><td>AZ 간 페이로드 복사 2회</td></tr>
<tr><td>읽기</td><td>평균적으로 읽기의 2/3가 AZ를 교차함</td><td>적격한 동일 AZ 복제본이 있으면 로컬 읽기</td></tr>
</tbody>
</table>
<p>쓰기 경로는 예상되는 페이로드 전송 1회의 2/3, 즉 기준의 AZ 간 페이로드 트래픽의 25%를 절약합니다. 읽기 경로에서는 로컬 선호 덕분에 기준 방식의 원격 읽기가 발생시키는 전송을 피할 수 있습니다.</p>
<p>일정한 20 MB/s로 쓰는 경우 30일 한 달에 51,840 GB의 쓰기가 발생합니다(십진 단위). AZ 간 전송의 각 끝단에서 $0.01/GB의 전송 요금을 가정하면 쓰기 경로 절감액은 다음과 같습니다.</p>
<p>51,840 GB × <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.02</mn><mi mathvariant="normal">/</mi><mi>G</mi><mi>B</mi><mo>×</mo><mn>2</mn><mi mathvariant="normal">/</mi><mn>3</mn><mo>=</mo></mrow><annotation encoding="application/x-tex">0.02/GB × 2/3 =</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">0.02/</span><span class="mord mathnormal" style="margin-right:0.05017em;">GB</span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mbin">×</span><span class="mspace" style="margin-right:0.2222em;"></span></span><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">2/3</span><span class="mspace" style="margin-right:0.2778em;"></span><span class="mrel">=</span></span></span></span>월 691.20</p>
<p>읽기 역시 20 MB/s를 유지하고 모두 로컬 복제본을 사용할 수 있다면, 같은 계산으로 피한 읽기 트래픽에서 월 $691.20이 추가로 절약됩니다. 이 수치는 명시된 토폴로지와 라우팅 가정을 나타냅니다. 다른 복제본 배치와 라우팅 정책을 사용하면 비교 결과가 달라집니다.</p>
<h3 id="Retained-storage" class="common-anchor-header">보존 스토리지</h3><p>일정한 20 MB/s는 72시간 동안 5,184 GB의 논리적 로그 데이터를 생성합니다. 이 용량을 gp3 복제본 3개에 보존하려면 15,552 GB의 프로비저닝 용량이 필요합니다. 동일한 기록을 S3 Standard에 보존하면 논리적 복사본 1개로 청구됩니다. 예시 요율인 <span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><semantics><mrow><mn>0.12</mn><mi mathvariant="normal">/</mi><mi>G</mi><mi>B</mi><mo>−</mo><mi>m</mi><mi>o</mi><mi>n</mi><mi>t</mi><mi>h</mi><mi>f</mi><mi>o</mi><mi>r</mi><mi>g</mi><mi>p</mi><mn>3</mn><mi>a</mi><mi>n</mi><mi>d</mi></mrow><annotation encoding="application/x-tex">0.12/GB-month for gp3 and</annotation></semantics></math></span><span class="katex-html" aria-hidden="true"><span class="base"><span class="strut" style="height:1em;vertical-align:-0.25em;"></span><span class="mord">0.12/</span><span class="mord mathnormal" style="margin-right:0.05017em;">GB</span><span class="mspace" style="margin-right:0.2222em;"></span><span class="mbin">−</span><span class="mspace" style="margin-right:0.2222em;"></span></span><span class="base"><span class="strut" style="height:0.8889em;vertical-align:-0.1944em;"></span><span class="mord mathnormal">m</span><span class="mord mathnormal">o</span><span class="mord mathnormal">n</span><span class="mord mathnormal">t</span><span class="mord mathnormal" style="margin-right:0.10764em;">f</span><span class="mord mathnormal" style="margin-right:0.02778em;">or</span><span class="mord mathnormal" style="margin-right:0.03588em;">g</span><span class="mord mathnormal">p</span><span class="mord">3</span><span class="mord mathnormal">an</span><span class="mord mathnormal">d</span></span></span></span>S3 Standard의 0.023/GB-month를 적용하면 다음과 같습니다.</p>
<table>
<thead>
<tr><th><strong>스토리지 방식</strong></th><th><strong>보존 스토리지 용량</strong></th><th><strong>월간 용량 비용</strong></th></tr>
</thead>
<tbody>
<tr><td>gp3 복제본 3개</td><td>15,552 GB</td><td>$1,866.24</td></tr>
<tr><td>S3 Standard의 논리적 복사본 1개</td><td>5,184 GB</td><td>$119.23</td></tr>
</tbody>
</table>이러한 요율에서 용량 비용 차이는 월 약 $1,747이며, gp3 레플리카 3개는 논리적 GB당 대략 15.7배 더 비쌉니다. 해당 요율은 현재 AWS 견적이 아닌 예시 수치이며, 실제 가격은 지역과 시기에 따라 달라집니다.<p>보존되는 볼륨은 수집, 보존 설정 및 소비자 진행 상황에 따라 달라집니다. 또한 서비스 모드에는 LogStore 컴퓨팅, 최근 데이터 및 보류 중인 업로드를 위한 로컬 용량, 객체 스토리지 요청도 필요합니다. 이 표는 두 스토리지 매체에 동일한 기록을 유지하는 비용을 구분하여 보여줍니다.</p>
<h2 id="Deploy-Service-mode-with-the-Milvus-Helm-chart" class="common-anchor-header">Milvus Helm 차트로 서비스 모드 배포하기<button data-href="#Deploy-Service-mode-with-the-Milvus-Helm-chart" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><p>서비스 모드는 분산 Milvus 배포에서 전용 파드로 실행되며 다른 Milvus 구성 요소와 독립적으로 확장할 수 있습니다. Milvus Helm 리포지토리가 구성된 상태에서 다음 명령으로 이 기능을 활성화할 수 있습니다.</p>
<pre><code translate="no" class="language-bash">helm upgrade -i my-release zilliztech/milvus \
  --<span class="hljs-built_in">set</span> image.all.tag=v3.0.3 \
  --<span class="hljs-built_in">set</span> streaming.enabled=<span class="hljs-literal">true</span> \
  --<span class="hljs-built_in">set</span> streaming.woodpecker.embedded=<span class="hljs-literal">false</span> \
  --<span class="hljs-built_in">set</span> woodpecker.enabled=<span class="hljs-literal">true</span> \
  --<span class="hljs-built_in">set</span> woodpecker.image.tag=v0.1.46
<button class="copy-code-btn"></button></code></pre>
<p><code translate="no">streaming.woodpecker.embedded=false</code>는 Milvus를 임베디드 경로에서 전환하며, <code translate="no">woodpecker.enabled=true</code>는 차트가 전용 서비스를 배포하도록 지시합니다. 위의 이미지 쌍은 <a href="https://milvus.io/docs/woodpecker.md">Woodpecker 배포 가이드</a>의 권장 사항을 따릅니다.</p>
<p>이 차트는 Milvus와 함께 WAL 서비스를 배포하므로 별도의 Kafka 또는 Pulsar 클러스터를 설치하고 유지 관리할 필요가 없습니다. 그러면 LogStore 용량을 Milvus의 다른 구성 요소와 독립적으로 쓰기 워크로드에 맞게 조정할 수 있습니다.</p>
<custom-h1>쓰기 워크로드에서 Woodpecker를 사용해 보세요</custom-h1><p>Woodpecker의 두 모드는 쓰기 확인이 이루어지는 위치가 서로 다릅니다. 임베디드 모드는 배치가 객체 스토리지에 도달할 때까지 대기하며 전용 WAL 인프라를 최소한으로 유지합니다. 서비스 모드는 복제본을 통해 쓰기를 확인한 다음 객체 스토리지를 보존 및 복구에 사용합니다. 직접 복제와 로컬 읽기는 추가 서비스가 불필요한 네트워크 홉을 유발하지 않도록 합니다.</p>
<p>워크로드에 AZ 전반의 낮은 쓰기 지연 시간이 필요하다면 Milvus 3.0에서 Woodpecker 서비스 모드를 사용해 보세요. <a href="https://milvus.io/docs/woodpecker.md">Woodpecker 문서</a>에는 배포 및 튜닝 방법이 나와 있으며, <a href="https://milvus.io/docs/release_notes.md">Milvus 3.0 릴리스 노트</a>는 전반적인 릴리스 내용을 다룹니다. 수집 속도, 지연 시간 요구 사항 또는 배포 토폴로지에 대해 팀과 논의하려면 <a href="https://discord.com/invite/8uyFbECzPX">Milvus Discord 커뮤니티</a>에 참여하세요.</p>
<custom-h1></custom-h1>
