---
id: milvus-community-highlights-faq-202612.md
title: "Milvus Community Highlights and FAQ | December 2026"
author: Jael Gu
date: 2026-12-30
cover: assets.zilliz.com/milvus_community_highlights_faq_202612_7ed6d4e8d7.jpg
tag: Engineering
recommend: false
publishToMedium: true
tags: Milvus, filtered search, consistency levels, replica scaling, Milvus Backup, vector database
meta_title: "Milvus Community Highlights and FAQ | December 2026"
desc: "Explore 12 questions from the Milvus community about filtered search, write performance, consistency, replica scaling, backups, storage migration, and local builds."
origin: https://milvus.io/blog/milvus-community-highlights-faq-202612.md
---

Why does fetching a single vector take so much CPU? And if you’ve just restored 250 million vectors, can you bring over only the rows added since the backup?

Those are two of the 12 questions we picked from December’s Milvus community discussions. We also look at what happens when you read a row right after inserting it and how to limit search slowdowns when scaling back after a traffic spike.

Bring your own questions to the [Milvus Community Slack](https://milvus.io/slack) or [book a Milvus Office Hours session](https://milvus.io/office-hours) to walk through your setup with the team.

## Search & Filtering

### 1. How do I debug a heavily filtered search that doesn’t return an item I expected?

A row I expected in the top K is missing. Should I keep a separate FLAT collection for comparison, or compute the exact results offline? Would a small random sample be enough?

For a single missing hit, start with the live collection. For repeatable recall tests, we’d usually compute the baseline offline. A live FLAT mirror adds the work of keeping up with inserts, upserts, and deletes.

1. **Check visibility and filtering.** With Strong consistency, query `id == 42` first, then add the original filter, for example `id == 42 and (region == "EU" and price < 100)`. If the first query returns nothing, check the collection, partition, and write history. If only the second comes back empty, compare the stored values with the filter. Account for any writes between reads.
2. **Check the cutoff.** Score the stored vector against the query using the same metric. For [L2](https://milvus.io/docs/metric.md), compare squared distances. Lower is better for L2, higher for cosine similarity and inner product. Beating the last returned hit warrants investigation. Other missing rows might still outrank this one.
3. **Establish the exact top K.** Freeze the data and use the same query vector, filter, metric, and K. If you need to sample, start with queries. Downsampling candidate rows can change both the cutoff and the index structure. For simple filters, score all matching rows offline. For complex filters, use [QueryIterator](https://milvus.io/docs/get-and-scalar-query.md) to retrieve candidates or build a temporary [FLAT index](https://milvus.io/docs/flat.md) on the frozen data.

If the row falls outside the exact top K, check its score and any ties at the cutoff. If it ranks comfortably inside, compare recall across filter selectivities. Vary the search budget, such as HNSW’s `ef`, and test [iterative filtering](https://milvus.io/docs/filtered-search.md) separately.

### 2. Why is a single-row lookup slow when I return the raw vector?

Our collection has tens of millions of rows. We filter on a string field with `item_key == "sample_001"`, set `limit=1`, and return the raw vector. Why does this use so much QueryNode CPU even though we don’t run a similarity search? Should we change the scalar index or the vector index?

**Check the scalar index on `item_key` first.** A vector index won’t speed up the string comparison. There are two places where this query can spend time.

- **Finding the row.** `limit=1` caps how many rows Milvus returns. Milvus may still evaluate the filter across multiple segments and merge the results. Check how many segments the query touches and whether they have a usable scalar index on `item_key`. An [inverted index](https://milvus.io/docs/inverted.md) can help with frequent equality lookups. If `item_key` is the collection’s primary key, you can use [`get(ids=...)`](https://milvus.io/docs/get-and-scalar-query.md) directly.
- **Returning the raw vector.** A 512-dimensional Float32 vector is only 2 KiB, but a cache miss can require reading and decoding a much larger block. Even with a warm cache, copying, serializing, and transferring the vector adds work. The vector index can affect this step because some indexes retain the raw vectors, while others require Milvus to [fetch them separately](https://github.com/milvus-io/milvus/blob/v2.6.28/internal/core/src/segcore/ChunkedSegmentSealedImpl.cpp#L2453-L2472).

If the scalar index already covers the relevant segments, check cache hits and object storage reads for a representative range of keys. If storage reads stay low but CPU usage remains high, profile filter evaluation, result assembly, and serialization before changing indexes.

### 3. How can I tell whether my switch from Parquet to Vortex took effect?

After I selected Vortex in Storage V3, my HNSW benchmark showed almost identical QPS and latency on the same data. Why didn’t the reported 25× speedup for random reads translate into faster searches?

**Check the format of the segments in your benchmark.** Milvus 3.0 added [Vortex as an option for Storage V3](https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/reference/architecture/storage-v3.md#L22-L31). Confirm that `common.storage.useLoonFFI` is enabled. If you changed `dataNode.storage.format` to `vortex`, restart the components that write or compact the data so they pick up this [startup setting](https://github.com/milvus-io/milvus/blob/v3.0.7/pkg/util/paramtable/component_param.go#L8545-L8550). Existing Parquet files keep their format until rewritten.

On an isolated test cluster, write the data to a fresh collection. Compare the [Prometheus segment count](https://github.com/milvus-io/milvus/blob/v3.0.7/pkg/metrics/datacoord_metrics.go#L45-L57) before the write and after the data has flushed. Look for an increase in `milvus_datacoord_segment_num{segment_state="Flushed",segment_format="vortex"}`. This count spans collections. On a shared cluster, check the [format recorded for each column group](https://github.com/milvus-io/milvus/blob/v3.0.7/internal/flushcommon/syncmgr/pack_writer_v3.go#L398-L406) in the benchmark segments’ metadata.

The [Loon benchmark](https://milvus.io/blog/why-we-built-loon-a-storage-engine-for-ai-data-that-never-stops-changing.md#What-the-benchmark-shows) found Vortex about 25× faster than Parquet with 1 MB row groups when fetching 1,000 random rows from a local file of 40,000 rows. An in-memory [HNSW search](https://milvus.io/docs/hnsw.md) returning only IDs and scores may spend very little time reading files. To measure the difference, ingest the same data into two fresh collections, one per format. Keep index settings, queries, and concurrency fixed. At similar recall, compare p95 latency and storage reads with IDs and scores alone, then with a text field included. Look for a difference when the search actually reads from storage.

### 4. Why is Milvus still scanning raw vectors when the index task says `Finished`?

We store 20 vectors per row in a `StructArray`. One sealed segment has only 500 rows but 10,000 vectors. Is that enough for Milvus to build the index? Could a missing index explain why searches slow down when a new segment comes online?

**Milvus can mark the task as finished after skipping a small segment.** A single search can use an index on one segment and scan raw vectors on another. The [indexing threshold](https://milvus.io/docs/configure_indexcoord.md) (`indexCoord.segment.minSegmentNumRowsToEnableIndex`) defaults to **1,024**. In this example, the key question is whether Milvus counts the 500 rows, the 10,000 vectors, or both.

- **Before Milvus 2.6.19**, the [threshold check counted rows](https://github.com/milvus-io/milvus/blob/v2.6.18/internal/datacoord/task_index.go#L176-L189). With only 500 rows, Milvus skips the build. Without a [temporary index](https://github.com/milvus-io/milvus/blob/v2.6.16/internal/core/src/segcore/ChunkedSegmentSealedImpl.cpp#L2402-L2414) for this vector array, the QueryNode scans the raw vectors.
- **[Milvus 2.6.19](https://github.com/milvus-io/milvus/blob/v2.6.19/internal/datacoord/task_index.go#L211-L242) introduced a vector count check** for element-level indexes. An estimate of 10,000 vectors clears the threshold. For a `MAX_SIM` metric, the effective row count must also qualify, so 500 rows still fall short.

To investigate the spike, look at **when searches slow down**.

- **Only the first searches are slow.** If storage reads fall as latency recovers, check cache behavior and warmup. Warming data won’t create an index.
- **Repeated searches stay CPU-intensive.** Check whether the field’s index was built and loaded on the new segment. If tracing is enabled, the [search trace](https://github.com/milvus-io/milvus/blob/v2.6.16/internal/core/src/segcore/ChunkedSegmentSealedImpl.cpp#L873-L915) shows `finish_searching_vector_index` for an index search and `finish_searching_vector_data` for a raw vector scan.
- **Existing searches slow down before the new segment serves traffic.** Check whether loading the segment competes with queries for CPU, disk, or network bandwidth.

## Writes & Consistency

### 5. Why is my insert throughput so low when I send one row at a time?

I wait for each `insert()` to finish before sending the next row. What does that tell me about my cluster’s write capacity? When I send several batches at once, throughput jumps. Does each row get acknowledged sooner, too?

With one request in flight, your insert rate mostly reflects how long the client waits for each response. To estimate the cluster’s capacity, gradually increase the number of concurrent requests and track both throughput and latency. **You can write more rows per second even if each row takes just as long or longer to get acknowledged.**

Suppose each request takes 100 ms, with no retries or pauses. One row per request gives you 10 rows per second. At the same request latency, batches of 10 give you 100 rows per second. Four such batches in flight give you 400. The first row of each batch also waits for the others to arrive.

Vary batch size and concurrency one at a time. Track successful rows per second and p99 time from each row’s arrival at the client to acknowledgment. If throughput levels off while p99 climbs, check for queueing.

To find out where a row spends that time, measure the wait for the batch to fill, the `insert()` call, and any separate `flush()` call. If filling a batch takes too long, send it when it reaches either a row limit or a time limit.

### 6. Why was Session slower than Strong in my read-after-insert test?

I insert a row and immediately look it up by ID. I expected Strong to take longer because it requires more recent data. But in my test, Session took longer. Shortening `proxy.timeTickInterval` helped Session and Bounded (with `common.gracefulTime=0`) but barely affected Strong. Can Strong trigger a TimeTick on demand?

Yes, in some cases. **Strong has a stricter freshness requirement, but that doesn’t guarantee a longer wait.** [Strong](https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/reference/tune_consistency.md#L25-L43) must account for writes from all clients up to the start of the read. Session only needs to cover the latest write the client has tracked for that collection.

If you wait for the insert to succeed and read in the same session, **both levels must include that write**. If the row isn’t visible yet, the Session read [waits for Milvus to catch up](https://github.com/milvus-io/milvus/blob/v3.0.5/internal/querynodev2/delegator/delegator.go#L1196-L1246). A separate reader that hasn’t tracked the insert can still see older data with Session.

Milvus periodically signals which writes are visible. That signal is called a [TimeTick](https://milvus.io/docs/time_sync.md). Session may wait for the next one. Bounded usually allows some recent writes to be missing, but setting the grace period to zero removes that flexibility. A [shorter interval](https://github.com/milvus-io/milvus/blob/v3.0.5/internal/streamingnode/server/wal/interceptors/timetick/inspector/impls.go#L65-L85) can reduce the wait in both cases.

Starting with Milvus 2.6, [Strong reads](https://github.com/milvus-io/milvus/blob/v2.6.0/internal/querynodev2/delegator/delegator.go#L922-L942) can [request a TimeTick on demand](https://github.com/milvus-io/milvus/blob/v2.6.0/internal/streamingnode/server/wal/adaptor/wal_adaptor.go#L110-L122) when the [streaming service](https://milvus.io/docs/streaming_service.md) is enabled. That could explain why shortening the interval had little effect on Strong in your test. This optimization requires [local access to the shard’s write-ahead log](https://github.com/milvus-io/milvus/blob/v3.0.5/internal/streamingnode/client/handler/handler_client_impl.go#L45-L68). In Standalone, the query and streaming components run together. In a distributed cluster, local access depends on shard placement.

For a more representative comparison, repeat the test under your usual write load. If a short delay in visibility is acceptable, include Bounded with its default grace period.

### 7. Why do Bounded searches time out when Kafka looks healthy?

When our searches time out, we see Kafka fetch timeouts against the same broker. The broker logs look clean, other consumers keep reading, and searches recover when the affected consumer reconnects. How can we tell where the stall occurred and whether it also explains a pause in writes?

**One stalled consumer can hold up searches even while Kafka serves other clients.** With [Bounded consistency](https://milvus.io/docs/tune_consistency.md), Milvus can tolerate some lag. Once a channel falls behind by more than `common.gracefulTime`, searches that need that channel must wait for it to catch up. That wait can exceed the request deadline.

If tracing is enabled, look for a long [`Delegator-waitTSafe` span](https://github.com/milvus-io/milvus/blob/v3.0.7/internal/querynodev2/delegator/delegator.go#L1209-L1255) in the search trace. It shows how long the QueryNode waited for the channel’s [safe timestamp](https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/reference/tune_consistency.md#L15-L19) to reach the point required by the read.

- **Why the same broker?** If your collection has one shard, the same broker may keep appearing because it leads the relevant Kafka partition. The broker ID alone won’t tell you where the failure occurred.
- **Where should I look first?** Check whether another consumer kept reading that same partition during the timeout. If so, start with the affected consumer’s connection and host. If several consumers stalled together, check the broker and shared network path.
- **Trace writes separately.** Compare application sends and retries with incoming requests and errors at the Milvus Proxy. If the gap in writes began earlier or lasted longer than the search failures, investigate both timelines before assigning a common cause.

Check the value of `common.gracefulTime` in your deployment. It controls how stale the data may be, independently of the request timeout. [Milvus 2.6.28](https://github.com/milvus-io/milvus/blob/v2.6.28/configs/milvus.yaml#L1098) and [3.0.7](https://github.com/milvus-io/milvus/blob/v3.0.7/configs/milvus.yaml#L1244) raised the default from 5 to 60 seconds. A larger window can keep searches running through a brief stall if your application can tolerate older results.

## Scaling Under Load

### 8. How can we reduce latency spikes when removing replicas?

We keep each replica in its own resource group. Adding replicas before a traffic spike works well. But when we call `load_collection()` with fewer replicas to cut costs off-peak, latency jumps and throughput drops.

For a loaded collection, use [`alter_collection_properties()`](https://milvus.io/docs/resource_group.md#A-good-practice-to-manage-cluster-scaling) to update the replica count and resource groups together. Switching to this API resolved the slowdown in this case.

You can also [reduce the replica count with `load_collection()`](https://github.com/milvus-io/milvus/blob/v3.0.7/tests/integration/replicas/load/load_test.go#L525-L537), but its behavior varies by release. On Milvus 3.0.7, the version used here, scaling down this way can put the collection back into `Loading`. **Neither method guarantees steady latency or throughput.**

Before scaling down, check that the groups you plan to keep can serve every shard. [Milvus 2.6.25](https://github.com/milvus-io/milvus/blob/v2.6.25/internal/coordinator/restful_replica.go#L61-L111) and [3.0.2](https://github.com/milvus-io/milvus/blob/v3.0.2/internal/coordinator/restful_replica.go#L59-L109) added per-group readiness reporting. On MixCoord, call `GET /management/replica/loadconfig/compliance?output=per_resource_group` and look for `Ready` on each group. [A group can be ready](https://github.com/milvus-io/milvus/blob/v3.0.7/internal/coordinator/restful_replica.go#L206-L230) even if your collection’s replicas are in different groups than you intended.

Check the current placement with [`client.describe_replica(collection_name="products")`](https://github.com/milvus-io/pymilvus/blob/v3.0.5/pymilvus/milvus_client/milvus_client.py#L2709-L2728). Load-test the groups you plan to keep at your expected QPS and target p99 latency. For example, to scale from three replicas to two, keep one replica in each of `rg_a` and `rg_b`.

```python
client.alter_collection_properties(
    collection_name="products",
    properties={
        "collection.replica.number": "2",
        "collection.resource_groups": "rg_a,rg_b",
    },
)
```

After the change, run `client.describe_replica(collection_name="products")` again. Check that the two replicas’ [`resource_group` values](https://github.com/milvus-io/pymilvus/blob/v3.0.5/pymilvus/client/types.py#L635-L637) are `rg_a` and `rg_b`. Wait for throughput and latency to stabilize before removing QueryNodes.

## Backup & Migration

### 9. My backup failed with `segment … has no insert logs`. Did I lose data?

I can see the segment in etcd, but I can’t find its insert logs in object storage. Why did `milvus-backup check` pass, and what should I check next?

**This error alone doesn’t tell you whether data was lost.** Milvus Backup raises it when it [expects insert logs for a segment but finds none](https://github.com/zilliztech/milvus-backup/blob/v0.6.4/core/backup/coll_dml_task.go#L623-L635). A level-zero (L0) segment holds deletes. If the tool identifies it correctly, missing insert logs won’t trigger this error. [`milvus-backup check`](https://github.com/zilliztech/milvus-backup/blob/v0.6.4/app/check.go#L127-L203) tests storage access with temporary objects. It doesn’t verify every segment’s files.

First, compare the source endpoint, bucket, and `rootPath` with the running Milvus configuration. Check the source bucket separately from the backup destination. Even a valid bucket can have the wrong prefix. Then run `show segment --segment=123456 --detail` in Birdwatcher, replacing the example ID with the one in the error.

- **If Birdwatcher shows L0**, check whether Milvus Backup [received the correct segment level](https://github.com/zilliztech/milvus-backup/blob/v0.6.4/core/backup/coll_dml_task.go#L289-L301). A missing or incorrect level can make it expect insert logs for a delete-only segment.
- **If it’s an active, regular segment**, verify that each referenced object exists and the backup identity can read it. If objects are missing, preserve the metadata and storage version history. Avoid deleting etcd entries or creating empty files.

After resolving the issue, repeat the backup and restore it in isolation. Check known primary keys, field values, and whether deleted records stay deleted.

### 10. We restored 250 million vectors. Can we copy just the rows added since the backup?

The source kept accepting writes after our initial backup. Can we apply just those changes to the restored collection without dropping it or running another full restore?

**Milvus Backup can’t apply just the changes since a Milvus 2.6 binlog backup.** A [Milvus 3.0 snapshot](https://github.com/zilliztech/milvus-backup/blob/v0.6.2/README.md#L105-L109) also captures a single point in time.

You can keep the restored collection if you have a reliable record of which writes the backup missed, including writes made during the restore.

- **If you know which rows were added**, replay those inserts from your application. Preserve the original primary keys and guard against [duplicate inserts](https://github.com/milvus-io/milvus-docs/blob/v2.6.x/site/en/userGuide/insert-and-delete/insert-update-delete.md#L15) on retries. If the target uses AutoID, first check [whether it accepts source IDs](https://github.com/milvus-io/milvus-docs/blob/v2.6.x/site/en/userGuide/collections/modify-collection.md#L423-L425). If existing rows changed too, replay inserts, upserts, and deletes in their original order.
- **If you can’t tell which writes the backup includes**, take a fresh backup. Pause writes before starting and keep them paused through cutover unless you can capture subsequent changes. If space allows, [restore under a new name](https://github.com/zilliztech/milvus-backup/blob/v0.6.2/README.md#L64-L80) and validate the replacement before dropping anything.
- **For ongoing replication**, plan for [Milvus CDC](https://milvus.io/docs/milvus_cdc_overview.md) before taking the backup. Use a backup that includes the [required replication metadata](https://github.com/zilliztech/milvus-backup/blob/v0.6.4/docs/user_guide/secondary_restore.md#L5-L17) and configure a fresh standby. Keep CDC stopped until the [secondary restore](https://github.com/zilliztech/milvus-backup/blob/v0.6.4/docs/user_guide/secondary_restore.md#L19-L27) succeeds, then start replication from the resulting checkpoints. Enabling CDC after an ordinary restore won’t automatically fill the earlier gap.

### 11. Can we move from MinIO to Azure Blob Storage without another full restore?

Restoring our data takes a long time. Can we copy the objects from MinIO to Azure and change the Milvus storage settings?

**We’d avoid copying the live MinIO bucket and switching endpoints.** The files and cluster metadata can reflect different points in time. On Milvus 2.6, you can reuse a valid backup, but the target still needs to import the data.

- **Binlog backups (Milvus 2.6).** The [Milvus Backup transfer guide](https://github.com/zilliztech/milvus-backup/blob/v0.6.4/docs/user_guide/transfer.md#L7-L19) lists Azure as unsupported for streaming transfers. **Staging a backup in Azure is an unverified workaround.** If you evaluate it, copy the full backup, including its metadata, to a separate container in the target Azure account. Test a representative restore in isolation with your exact versions and storage settings. Verify row counts, known records, and search results before planning a cutover.
- **Snapshot backups (Milvus 3.0).** The default restore [copies files and reuses existing indexes](https://github.com/zilliztech/milvus-backup/blob/v0.6.2/core/restore/coll_plan.go#L64-L72) when the backup and target use the same storage service. If the target can read the snapshot from another service, [`--strategy=import_snap`](https://github.com/zilliztech/milvus-backup/blob/v0.6.2/README.md#L105-L109) imports the rows again. It doesn’t reuse the index files. Add [`--rebuild_index`](https://github.com/zilliztech/milvus-backup/blob/v0.6.2/core/restore/coll_ddl_task.go#L415-L451) to recreate indexes from the backup metadata. For `import_snap`, use [Milvus Backup v0.6.2](https://github.com/zilliztech/milvus-backup/blob/v0.6.2/core/restore/coll_plan.go#L519-L543) or later and check the snapshot’s data segments. A target running [Milvus 3.0.4–3.0.6](https://github.com/milvus-io/milvus/blob/v3.0.6/internal/datacoord/bulkimport/snapshot.go#L349-L363) requires Storage V3 data segments. For Storage V2 or mixed V2/V3 snapshots, use [Milvus 3.0.7 or later](https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/release_notes.md#L149).

For a slow binlog restore, time file transfer, import, and index building separately. In this case, adding DataNodes sped up the restore. Try that if imports are waiting for [DataNode task slots](https://github.com/milvus-io/milvus/blob/v2.6.28/configs/milvus.yaml#L937-L938) and storage has spare bandwidth.

## Building Milvus

### 12. Why is my local Milvus build taking days and using so much disk space?

I need to build Milvus from source. The build has already used tens of gigabytes of disk space and `make` is still working through the dependencies. Do I need all those packages, or can I skip this step?

**Keep the dependency step on a clean build.** Conan selects the packages your build needs. The [Milvus build script](https://github.com/milvus-io/milvus/blob/v2.6.28/scripts/3rdparty_build.sh#L147-L162) can compile a package locally if a prebuilt binary is unavailable. That’s why the package count can stay unchanged even while the build is making progress.

- **Check what’s growing.** Measure bytes downloaded separately from the Conan cache, C++ build output, Go module cache, and builder image. Check the build log to see whether the same download keeps retrying or the compiler is working through a large package.
- **Check resources inside the build environment.** If you build in a VM or container, check how much CPU and memory it can use. The [core build script](https://github.com/milvus-io/milvus/blob/v2.6.28/scripts/core_build.sh#L19-L32) uses the detected CPU count by default. If a single job is running with idle cores and spare memory, increase parallelism gradually.
- **For repeat builds**, preserve the caches. Use [`make SKIP_3RDPARTY=1`](https://github.com/milvus-io/milvus/blob/v2.6.28/DEVELOPMENT.md#L211-L227) only after the required dependencies have been installed and you’ve confirmed they still match the build.

## See you in 2027

To everyone in the Milvus community, thank you for all the ways you contributed throughout 2026, from asking questions and sharing ideas to writing code and helping each other.

We’re grateful to build Milvus with you. Happy New Year!
