---
id: milvus-community-highlights-faq-202611.md
title: "Milvus Community Highlights and FAQ | November 2026"
author: Jael Gu
date: 2026-11-30
cover: assets.zilliz.com/community_highlights_faq_202611_4386496aee.png
tag: Engineering
recommend: false
publishToMedium: false
tags: Milvus, PyMilvus, QueryNode, Kubernetes, vector database
meta_title: "Milvus Community Highlights and FAQ | November 2026"
desc: "Ten community questions on Milvus 3.0 upgrades, vector index changes, QueryNode sizing and recovery, MinIO support, and NGINX and Java security advisories."
origin: https://milvus.io/blog/milvus-community-highlights-faq-202611.md
---

November’s 10 community Q&As cover Milvus 3.0 upgrades, switching vector indexes, and sizing QueryNodes for steady traffic and restart recovery. We also discuss whether to keep MinIO for object storage and how to check if security advisories apply to your ingress or bundled Pulsar components.

Have a follow-up or an experience to share? [Join the Milvus Community Slack](https://milvus.io/slack) to compare notes with other users. If you’d like to talk through your own deployment with the team, [book a free 1-on-1 Milvus Office Hours session](https://milvus.io/office-hours).

## Upgrades & Migration

### 1. When should we enable Storage V3 when moving to Milvus 3.0?

Storage V3 is opt-in in Milvus 3.0. We recommend different timing depending on your upgrade path.

- **In-place upgrade:** Leave Storage V3 disabled during the upgrade so you can still roll back while you verify application behavior and data consistency. Enable it only after those checks pass, since enabling V3 closes the rollback path. We also recommend taking a backup before the upgrade as a recovery option.
- **Backup-and-restore migration:** Enable Storage V3 on the new Milvus 3.0 cluster before restoring your binlog backup. The restore writes segments directly in V3, so there’s no separate conversion step. Your source cluster can continue serving traffic while you validate the destination before cutover.

To enable Storage V3, set `common.storage.useLoonFFI` to true. [Storage V3 guide](https://milvus.io/docs/storage-v3.md)

### 2. Can we keep the old PyMilvus version when switching from Milvus 2.6 to 3.0?

Most basic operations, including insert, search, query, and collection management, should still work with an older client. That said, we encourage teams to upgrade to Milvus 3.0 and recommend matching the SDK to the server version. Use PyMilvus 2.6.x with Milvus 2.6.x and PyMilvus 3.0.x with Milvus 3.0.x. Plan the SDK upgrade alongside the server upgrade, and test your application’s calls with the target versions before upgrading in production. [PyMilvus compatibility table](https://github.com/milvus-io/pymilvus#compatibility)

### 3. How do we switch the vector index for an existing collection?

Rebuild the vector index over your existing data. Choose the approach based on whether you can pause searches.

- **During a maintenance window**, release the collection, drop the old index, create the new index on the same field, and reload the collection. Your data stays intact. Searches can resume once the collection is loaded. An asynchronous build (e.g. passing `sync=False` when creating index in PyMilvus) may let searches resume earlier, but check latency before sending traffic back. Searching unindexed segments can be slower. [PyMilvus index creation](https://milvus.io/api-reference/pymilvus/v3.0.x/MilvusClient/Management/create_index.md)
- **If search must stay online**, keep the original collection serving traffic while you populate a second collection, build its index, and load it. This requires temporary capacity for both collections. Sync any writes and deletes, verify search results and latency, then switch traffic by pointing the alias your clients use to the new collection. [Manage collection aliases](https://milvus.io/docs/manage-aliases.md)

## Cluster Operations

### 4. When should I use Helm vs. the Milvus Operator?

For production deployments on Kubernetes, we recommend the **Milvus Operator**, even for a single cluster. Helm is a lighter choice for evaluation, deployments that change infrequently, or teams that already manage Milvus through a Helm-based GitOps workflow.

The Operator runs a controller that continuously reconciles the cluster with your Milvus custom resource. For example, when a tenant needs more search capacity, you can increase the replica count for its QueryNode pool while keeping that pool’s resource and placement settings. The Operator also coordinates rolling upgrades. For bundled dependencies such as etcd and MinIO, `deletionPolicy` and `pvcDeletion` let you specify whether to retain the service and its data volumes when you delete the Milvus instance. [Operator scaling guide](https://github.com/zilliztech/milvus-operator/blob/main/docs/administration/scale-a-milvus-cluster.md)

Choose the Milvus Helm chart when you want a straightforward installation without an additional Milvus controller or custom resource definitions. You can still scale components and upgrade the cluster through Helm. If your existing pipeline already handles those changes and your team has tested its rollout and recovery procedures, Helm is a good fit for production too. [Helm upgrade guide](https://milvus.io/docs/upgrade_milvus_cluster-helm.md)

### 5. With 256 vCPUs, should we run 4 x 64-vCPU QueryNodes or 8 x 32-vCPU QueryNodes?

We’d benchmark 8 × 32-vCPU QueryNodes first, provided each node has enough memory for its assigned segments and indexes and the remaining nodes have enough capacity to handle the expected workload during a restart. Smaller nodes give you finer scaling steps. Restarting one QueryNode temporarily takes 12.5% of the pool’s provisioned vCPUs offline with eight nodes, compared with 25% with four. The actual impact on searches depends on replica placement, segment distribution, and spare capacity.

Benchmark 4 × 64-vCPU QueryNodes as well, especially if the 32-vCPU nodes are tight on memory and the larger nodes offer more RAM per node. Keep the dataset, index settings, shard count, replica count, and search workload the same. Compare sustained QPS and p99 search latency in steady state. During a rolling restart, track QPS, p99 latency, search error rate, and time to recover. If latency differs materially, check how segments are distributed, how many QueryNodes each shard leader contacts per search, and whether individual QueryNodes show memory pressure or search queueing.

### 6. Can a persistent volume help a QueryNode reuse locally cached files after a restart?

QueryNodes run as Kubernetes **Deployments by default**. A container restart clears the QueryNode’s in-memory cache, but files on an `emptyDir` volume survive for the lifetime of the pod. If Kubernetes replaces the pod, the replacement gets a fresh `emptyDir`, even on the same node.

Starting with v1.3.9, the Milvus Operator offers an **optional StatefulSet mode** that gives each QueryNode pod a dedicated PVC. A replacement pod with the same ordinal can reattach that PVC wherever the underlying storage permits. A local NVMe volume ties the pod to its original node. On scale-down, the Operator deletes the unused PVC, so scaling back up provisions a fresh volume. When a PVC is reattached, cache reuse depends on which files Milvus retained, which segments the replacement is assigned, and whether the loader for that Milvus version and index type uses the existing files. [QueryNode StatefulSet example](https://github.com/zilliztech/milvus-operator/blob/v1.3.9/config/samples/milvus_querynode_statefulset.yaml#L1-L46)

### 7. How can we limit search latency spikes and repeated object storage reads when QueryNodes restart or are rescheduled?

Before a planned drain, verify that at least one complete, loaded collection replica remains available outside the node being drained. A replica can span several QueryNodes, and the remaining capacity needs to sustain the expected QPS. Milvus v2.6.27 enables `queryCoord.enableStoppingBalance` by default. During graceful shutdown, give QueryCoord healthy destination nodes and enough time to move segments and channels. Drain one node at a time and wait for p99 search latency to return to baseline before continuing. [In-memory replicas](https://milvus.io/docs/replica.md)

Test three events under the same search workload: **a container restart in the same pod, a replacement pod on the same node, and a replacement pod on a different node**. The third case also loses the original host’s OS page cache, even when the PVC can reattach. For each event, compare **object storage bytes read, segment load time, and time for p99 latency to recover**. A healthy replica can keep application p99 steady while the replacement still downloads data. [QueryNode local storage](https://milvus.io/docs/configure-querynode-localdisk.md)

**If you use Tiered Storage**, cluster-level warmup is available from Milvus 2.6.4, with collection, field, and index overrides from 2.6.11. Vector indexes, scalar indexes, and scalar fields default to `sync`. Raw vector fields default to `disable`. Consider `sync` for a raw vector field when queries frequently return those vectors and first-query latency matters. It moves the first read ahead of segment readiness, adding load time and cache pressure and potentially fetching data no query uses. [Tiered Storage warmup](https://milvus.io/docs/warm-up.md)

## Dependency Support & Security

### 8. Given concerns about MinIO community support, should we keep using it with Milvus?

If MinIO is working well for you, there’s no need to switch. We maintain the default MinIO image reference in the Milvus Helm chart and update it when the image source changes. The chart’s master branch now points to `milvusdb/minio`. For air-gapped deployments, mirror the image and tag specified in the chart version you deploy. [MinIO chart values](https://github.com/zilliztech/milvus-helm/blob/master/charts/minio/values.yaml)

For cloud deployments, we recommend using your provider’s managed object storage, such as AWS S3, Google Cloud Storage, or Azure Blob Storage. Milvus supports these services directly, giving your team one fewer component to maintain. [Supported object storage](https://milvus.io/docs/object-storage.md)

### 9. Does the NGINX HTTP/2 vulnerability CVE-2026-123633 affect Milvus SDK calls over gRPC?

It depends on how the SDK connects. A direct gRPC connection to the Milvus Proxy bypasses NGINX. A gateway that only provides Layer 4 TCP passthrough also bypasses NGINX’s HTTP/2 processing. If NGINX terminates the client’s HTTP/2 connection and proxies requests to Milvus at Layer 7, check the NGINX build bundled with your ingress controller and follow the vendor’s remediation guidance. [NGINX security advisories](https://nginx.org/en/security_advisories.html) · [F5 advisory](https://my.f5.com/manage/s/article/K000163928)

While migrating to Envoy, you can temporarily route SDK traffic to the Milvus Proxy over a private connection, either directly or through an internal Layer 4 TCP load balancer. Keep TLS, authentication, and access controls in place. Any affected NGINX listener that remains reachable still needs remediation.

### 10. How do we mitigate the Java Base64 vulnerability (CVE-2026-114938) in Pulsar components deployed with Milvus?

Check the JDK vendor, exact build, and CPU features for each enabled Pulsar component, including the broker, BookKeeper, proxy, AutoRecovery, and ZooKeeper. The affected Base64 decoding path requires a vulnerable JDK on x86-64 with AVX-512 VBMI available to the JVM. Exposure also depends on whether the component decodes untrusted Base64 input. The permanent fix is to use a compatible Pulsar image with a patched JDK. For a temporary workaround, follow your JDK vendor’s advisory. [Oracle CVE advisory](https://linux.oracle.com/cve/CVE-2026-114938.html) · [Red Hat mitigation guidance](https://access.redhat.com/security/vulnerabilities/RHSB-2026-018)

If your vendor recommends a JVM flag, set `JAVA_TOOL_OPTIONS` for the affected component, or append the flag if the variable is already set. Use the path for your deployment:

- Milvus Operator with in-cluster Pulsar uses `spec.dependencies.pulsar.inCluster.values.<component>.configData.JAVA_TOOL_OPTIONS`. [Operator CRD](https://github.com/zilliztech/milvus-operator/blob/main/docs/CRD/milvus.md)
- Milvus Helm chart with bundled Pulsar v3 uses `pulsarv3.<component>.configData.JAVA_TOOL_OPTIONS`. [Milvus Helm values](https://github.com/zilliztech/milvus-helm/blob/master/charts/milvus/values.yaml)

Roll the affected pods and verify that each running JVM picked up the intended flag.
