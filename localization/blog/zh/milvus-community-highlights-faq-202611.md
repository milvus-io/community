---
id: milvus-community-highlights-faq-202611.md
title: Milvus 社区亮点和常见问题 | 2026年11月
author: Jael Gu
date: 2026-11-30T00:00:00.000Z
cover: assets.zilliz.com/community_highlights_new_7689da4cf5.jpeg
tag: Engineering
recommend: false
publishToMedium: false
tags: 'Milvus, PyMilvus, QueryNode, Kubernetes, vector database'
meta_title: Milvus Community Highlights and FAQ | November 2026
desc: 关于 Milvus 3.0 升级、向量索引变更、QueryNode 容量规划与恢复、MinIO 支持以及 NGINX 和 Java 安全公告的十个社区问题。
origin: 'https://milvus.io/blog/milvus-community-highlights-faq-202611.md'
---
<p>11 月的 10 个社区 Q&amp;A 涵盖了 Milvus 3.0 升级、向量索引切换，以及如何为稳定流量和重启恢复规划 QueryNodes 容量。我们还讨论了是否继续使用 MinIO 作为对象存储，以及如何检查安全公告是否适用于你的 ingress 或随附的 Pulsar 组件。</p>
<p>有后续问题或经验要分享吗？<a href="https://milvus.io/slack">加入 Milvus Community Slack</a> 与其他用户交流心得。如果你希望与团队讨论自己的部署，<a href="https://milvus.io/office-hours">预约一次免费的 1 对 1 Milvus Office Hours 会议</a>。</p>
<h2 id="Upgrades--Migration" class="common-anchor-header">升级 &amp; 迁移<button data-href="#Upgrades--Migration" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="1-When-should-we-enable-Storage-V3-when-moving-to-Milvus-30" class="common-anchor-header">1. 迁移到 Milvus 3.0 时，我们应该何时启用 Storage V3？</h3><p>在 Milvus 3.0 中，Storage V3 为可选启用。我们根据你的升级路径推荐不同的启用时机。</p>
<ul>
<li><strong>原地升级：</strong>在升级期间保持 Storage V3 禁用，以便在验证应用行为和數據一致性时仍可回滚。只有在这些检查通过后才启用它，因为启用 V3 将关闭回滚路径。我们还建议在升级前进行备份，作为恢复选项。</li>
<li><strong>备份恢复迁移：</strong>在恢复 binlog 备份之前，在新的 Milvus 3.0 集群上启用 Storage V3。恢复过程会直接将 segment 写入 V3，因此无需额外的转换步骤。在切换之前，源集群可以继续提供服务，同时你可以验证目标集群。</li>
</ul>
<p>要启用 Storage V3，请将 <code translate="no">common.storage.useLoonFFI</code> 设置为 true。<a href="https://milvus.io/docs/storage-v3.md">Storage V3 指南</a></p>
<h3 id="2-Can-we-keep-the-old-PyMilvus-version-when-switching-from-Milvus-26-to-30" class="common-anchor-header">2. 从 Milvus 2.6 切换到 3.0 时，能否保留旧版 PyMilvus？</h3><p>大多数基本操作，包括插入、搜索、查询和 Collection 管理，在旧版客户端下应该仍然可用。尽管如此，我们鼓励团队升级到 Milvus 3.0，并建议让 SDK 与服务器版本保持一致。使用 PyMilvus 2.6.x 搭配 Milvus 2.6.x，使用 PyMilvus 3.0.x 搭配 Milvus 3.0.x。请将 SDK 升级与服务器升级一起规划，并在生产环境升级之前使用目标版本测试你应用的调用。<a href="https://github.com/milvus-io/pymilvus#compatibility">PyMilvus 兼容性表</a></p>
<h3 id="3-How-do-we-switch-the-vector-index-for-an-existing-collection" class="common-anchor-header">3. 如何为现有 Collection 切换向量索引？</h3><p>基于现有数据重建向量索引。根据是否可以暂停搜索来选择方法。</p>
<ul>
<li><strong>在维护窗口期间</strong>，释放 Collection，删除旧索引，在同一字段上创建新索引，然后重新加载 Collection。你的数据保持不变。Collection 加载完成后即可恢复搜索。异步构建（例如在 PyMilvus 中创建索引时传入 <code translate="no">sync=False</code>）可能让搜索更早恢复，但在恢复流量之前请检查延迟。搜索未建立索引的 segment 可能会较慢。<a href="https://milvus.io/api-reference/pymilvus/v3.0.x/MilvusClient/Management/create_index.md">PyMilvus 索引创建</a></li>
<li><strong>如果搜索必须保持在线</strong>，请让原始 Collection 继续提供服务，同时填充第二个 Collection，构建其索引并加载。这需要两个 Collection 的临时容量。同步所有写入和删除，验证搜索结果和延迟，然后通过将客户端使用的别名指向新 Collection 来切换流量。<a href="https://milvus.io/docs/manage-aliases.md">管理 Collection 别名</a></li>
</ul>
<h2 id="Cluster-Operations" class="common-anchor-header">集群操作<button data-href="#Cluster-Operations" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="4-When-should-I-use-Helm-vs-the-Milvus-Operator" class="common-anchor-header">4. 我应该何时使用 Helm，何时使用 Milvus Operator？</h3><p>对于 Kubernetes 上的生产部署，我们推荐使用 Milvus Operator，即使是单集群也是如此。Helm 更适合评估、变更不频繁的部署，或者已经通过基于 Helm 的 GitOps 工作流管理 Milvus 的团队。</p>
<p>Operator 运行一个控制器，持续将集群与你的 Milvus 自定义资源进行协调。例如，当租户需要更多搜索容量时，你可以增加其 QueryNode pool 的副本数，同时保持该 pool 的资源和放置设置不变。Operator 还协调滚动升级。对于 etcd 和 MinIO 等捆绑依赖项，<code translate="no">deletionPolicy</code> 和 <code translate="no">pvcDeletion</code> 可让你指定在删除 Milvus 实例时是否保留服务及其数据卷。<a href="https://github.com/zilliztech/milvus-operator/blob/main/docs/administration/scale-a-milvus-cluster.md">Operator 扩缩容指南</a></p>
<p>当你希望进行简单直接的安装，而不需要额外的 Milvus 控制器或自定义资源定义时，可以选择 Milvus Helm chart。你仍然可以通过 Helm 扩展组件和升级集群。如果你现有的流程已经处理这些变更，并且你的团队已测试其发布和恢复流程，那么 Helm 也适合生产环境。<a href="https://milvus.io/docs/upgrade_milvus_cluster-helm.md">Helm 升级指南</a></p>
<h3 id="5-With-256-vCPUs-should-we-run-4-x-64-vCPU-QueryNodes-or-8-x-32-vCPU-QueryNodes" class="common-anchor-header">5. 在 256 个 vCPU 的情况下，我们应该运行 4 x 64-vCPU QueryNodes 还是 8 x 32-vCPU QueryNodes？</h3><p>我们会首先对 8 × 32-vCPU QueryNodes 进行基准测试，前提是每个节点都有足够的内存来存放其分配到的 segments 和索引，并且其余节点有足够的容量在重启期间处理预期工作负载。较小的节点能提供更精细的扩缩容步长。使用八个节点时，重启一个 QueryNode 会暂时使该 pool 中 12.5% 的预置 vCPU 离线，而使用四个节点时则为 25%。对搜索的实际影响取决于副本放置、segment 分布和剩余容量。</p>
<p>同时也对 4 × 64-vCPU QueryNodes 进行基准测试，尤其是在 32-vCPU 节点内存紧张、而更大节点每节点提供更多 RAM 的情况下。保持数据集、索引设置、分片数、副本数和搜索工作负载相同。比较稳态下的持续 QPS 和 p99 搜索延迟。在滚动重启期间，跟踪 QPS、p99 延迟、搜索错误率和恢复时间。如果延迟差异显著，请检查 segments 的分布方式、每次搜索时每个分片领导者会联系多少个 QueryNodes，以及单个 QueryNode 是否出现内存压力或搜索排队。</p>
<h3 id="6-Can-a-persistent-volume-help-a-QueryNode-reuse-locally-cached-files-after-a-restart" class="common-anchor-header">6. 持久卷能否帮助 QueryNode 在重启后复用本地缓存文件？</h3><p>QueryNodes 默认以 Kubernetes Deployments 的形式运行。容器重启会清除 QueryNode 的内存缓存，但 <code translate="no">emptyDir</code> 卷上的文件在 Pod 的整个生命周期内都会保留。如果 Kubernetes 替换了 Pod，则新 Pod 会获得一个全新的 <code translate="no">emptyDir</code>，即使在同一节点上也是如此。</p>
<p>从 v1.3.9 开始，Milvus Operator 提供了可选的 StatefulSet 模式，为每个 QueryNode Pod 分配一个专用的 PVC。具有相同序号的替代 Pod 可以在底层存储允许的情况下重新挂载该 PVC。本地 NVMe 卷会将 Pod 绑定到其原始节点。缩容时，Operator 会删除未使用的 PVC，因此再次扩容时会配置一个新的卷。重新挂载 PVC 时，缓存复用取决于 Milvus 保留了哪些文件、新 Pod 被分配了哪些 segments，以及该 Milvus 版本和索引类型的加载器是否使用现有文件。<a href="https://github.com/zilliztech/milvus-operator/blob/v1.3.9/config/samples/milvus_querynode_statefulset.yaml#L1-L46">QueryNode StatefulSet 示例</a></p>
<h3 id="7-How-can-we-limit-search-latency-spikes-and-repeated-object-storage-reads-when-QueryNodes-restart-or-are-rescheduled" class="common-anchor-header">7. 当 QueryNodes 重启或被重新调度时，如何限制搜索延迟激增和重复的对象存储读取？</h3><p>在进行计划内的排空（drain）之前，请验证在被排空节点之外至少有一个完整且已加载的 Collection 副本可用。一个副本可能跨越多个 QueryNodes，因此剩余容量需要能够支撑预期的 QPS。Milvus v2.6.27 默认启用 <code translate="no">queryCoord.enableStoppingBalance</code>。在优雅关闭期间，请为 QueryCoord 提供健康的节点，并留出足够的时间来迁移 segments 和 channels。一次只排空一个节点，并等待 p99 搜索延迟恢复到基线后再继续。<a href="https://milvus.io/docs/replica.md">内存副本</a></p>
<p>在相同的搜索工作负载下测试三种情况：同一 Pod 中的容器重启、同一节点上的替代 Pod，以及不同节点上的替代 Pod。第三种情况还会丢失原始主机的 OS 页缓存，即使 PVC 能够重新挂载。对于每种情况，比较对象存储读取的字节数、segment 加载时间以及 p99 延迟恢复所需的时间。健康的副本可以在新 Pod 仍在下载数据时保持应用 p99 稳定。<a href="https://milvus.io/docs/configure-querynode-localdisk.md">QueryNode 本地存储</a></p>
<p>如果你使用 Tiered Storage，从 Milvus 2.6 开始支持不同层级的预热。向量索引、标量索引和标量字段默认设置为 <code translate="no">sync</code>。原始向量字段默认设置为 <code translate="no">disable</code>。当查询经常返回这些向量且首次查询延迟很重要时，可以考虑为原始向量字段使用 <code translate="no">sync</code>。这会将首次读取提前到 segment 就绪之前，增加加载时间和缓存压力，并可能获取任何查询都不会使用的数据。<a href="https://milvus.io/docs/warm-up.md">Tiered Storage 预热</a></p>
<h2 id="Dependency-Support--Security" class="common-anchor-header">依赖支持 &amp; 安全<button data-href="#Dependency-Support--Security" class="anchor-icon" translate="no">
      <svg translate="no" aria-hidden="true" focusable="false" height="20" version="1.1" viewBox="0 0 16 16" width="16">
        <path fill="#0092E4" fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path>
      </svg>
    </button></h2><h3 id="8-Given-concerns-about-MinIO-community-support-should-we-keep-using-it-with-Milvus" class="common-anchor-header">8. 考虑到对 MinIO 社区支持的担忧，我们应该继续在 Milvus 中使用它吗？</h3><p>如果 MinIO 运行良好，你无需更换。我们会在 Milvus Helm chart 中维护默认的 MinIO 镜像引用，并在镜像源发生变化时进行更新。chart 的 master 分支现在指向 <code translate="no">milvusdb/minio</code>。对于离线部署（air-gapped），请镜像你部署的 chart 版本中指定的镜像和标签。<a href="https://github.com/zilliztech/milvus-helm/blob/master/charts/minio/values.yaml">MinIO chart values</a></p>
<p>对于云部署，我们建议使用云服务商提供的托管对象存储，例如 AWS S3、Google Cloud Storage 或 Azure Blob Storage。Milvus 直接支持这些服务，让你的团队少维护一个组件。<a href="https://milvus.io/docs/object-storage.md">支持的对象存储</a></p>
<h3 id="9-Does-the-NGINX-HTTP2-vulnerability-CVE-2026-123633-affect-Milvus-SDK-calls-over-gRPC" class="common-anchor-header">9. NGINX HTTP/2 漏洞 CVE-2026-123633 是否会影响通过 gRPC 进行的 Milvus SDK 调用？</h3><p>这取决于 SDK 的连接方式。直接与 Milvus Proxy 建立 gRPC 连接会绕过 NGINX。仅提供 Layer 4 TCP 透传的网关也会绕过 NGINX 的 HTTP/2 处理。如果 NGINX 终止客户端的 HTTP/2 连接并在 Layer 7 将请求代理到 Milvus，请检查你的 ingress controller 捆绑的 NGINX 构建版本，并遵循供应商的修复指南。<a href="https://nginx.org/en/security_advisories.html">NGINX 安全公告</a> · <a href="https://my.f5.com/manage/s/article/K000163928">F5 公告</a></p>
<p>在迁移到 Envoy 期间，你可以临时通过私有连接将 SDK 流量路由到 Milvus Proxy，可以是直接连接，也可以通过内部的 Layer 4 TCP 负载均衡器。请保留 TLS、身份验证和访问控制。任何仍然可达且受影响的 NGINX 监听器仍需要修复。</p>
<h3 id="10-How-do-we-mitigate-the-Java-Base64-vulnerability-CVE-2026-114938-in-Pulsar-components-deployed-with-Milvus" class="common-anchor-header">10. 如何缓解随 Milvus 部署的 Pulsar 组件中的 Java Base64 漏洞（CVE-2026-114938）？</h3><p>请检查每个已启用的 Pulsar 组件（包括 broker、BookKeeper、proxy、AutoRecovery 和 ZooKeeper）的 JDK 供应商、具体构建版本和 CPU 特性。受影响的 Base64 解码路径要求运行在 x86-64 架构上的 JDK，并且 JVM 可用的 AVX-512 VBMI。受影响程度还取决于组件是否会解码不受信任的 Base64 输入。永久修复方法是使用包含已打补丁 JDK 的兼容 Pulsar 镜像。对于临时规避方案，请遵循你的 JDK 供应商的公告。<a href="https://linux.oracle.com/cve/CVE-2026-114938.html">Oracle CVE 公告</a> · <a href="https://access.redhat.com/security/vulnerabilities/RHSB-2026-018">Red Hat 缓解指南</a></p>
<p>如果你的供应商推荐使用某个 JVM 参数，请为受影响的组件设置 <code translate="no">JAVA_TOOL_OPTIONS</code>，如果该变量已设置，则追加该参数。请根据你的部署选择路径：</p><ul>
<li>Milvus Operator 配合集群内 Pulsar 使用 <code translate="no">spec.dependencies.pulsar.inCluster.values.&lt;component&gt;.configData.JAVA_TOOL_OPTIONS</code>。<a href="https://github.com/zilliztech/milvus-operator/blob/main/docs/CRD/milvus.md">操作符 CRD</a></li>
<li>Milvus Helm chart（内置 Pulsar v3）使用 <code translate="no">pulsarv3.&lt;component&gt;.configData.JAVA_TOOL_OPTIONS</code>。<a href="https://github.com/zilliztech/milvus-helm/blob/master/charts/milvus/values.yaml">Milvus Helm values</a></li>
</ul>
<p>滚动重启受影响的 Pod，并验证每个正在运行的 JVM 是否已应用预期的参数。</p>
