---
id: milvus-patch-roundup-307.md
title: "Milvus 3.0 Patch Roundup: What Changed Through 3.0.7"
author: Jael Gu, Philip Chen
date: 2026-12-08
cover: assets.zilliz.com/milvus_patch_roundup_cover_307_5c248e3cbb.png
tag: Engineering
recommend: false
publishToMedium: false
tags: Milvus, vector database
meta_keywords: Milvus, vector database, data lake, structarray, external collections, hybrid search, release note
meta_title: "Milvus 3.0 Patch Roundup: What Changed Through 3.0.7"
desc: "Review the Milvus 3.0.1–3.0.7 updates to StructArray, external collections, and hybrid search, along with production fixes and upgrade considerations."
origin: https://milvus.io/blog/milvus-patch-roundup-307.md
---

Milvus 3.0.1 through 3.0.7 made it easier to update and evolve StructArrays, search sparse vectors and nested records directly from external files, and tune hybrid search with weighted rank fusion and reranking. This roundup also covers fixes for missing or stale query results and a Pulsar data-loss scenario, plus faster filtering, quicker failover, index build improvements, and what to check before upgrading. You can find the full list in the [release notes](https://github.com/milvus-io/milvus-docs/blob/v3.0.x/site/en/release_notes.md).

## Update values inside a native StructArray

Milvus 3.0 introduced [StructArray](https://milvus.io/blog/milvus-3-0-structarray.md) for data with parent-child relationships. Suppose each product in a shopping catalog holds a list of variant records, each with its own SKU, image embedding, color, size, and stock count. StructArray keeps each child's data in a struct, nested as a list under the parent. An element-level filter can then require red and large to match on the same record. The same model applies to documents with multiple passages or products with multiple images.

Once you model records this way, the next question is how to keep them current. Two patches help.

- **Update one element or value ([3.0.3](https://github.com/milvus-io/milvus/releases/tag/v3.0.3)):** Partial updates can replace one existing Array element, a complete StructArray element, or one child value within a StructArray element.  For example, if a jacket sells out in the second record, replace `records[1].stock` with `0` without sending the other records.
- **Add or drop subfields ([3.0.6](https://github.com/milvus-io/milvus/releases/tag/v3.0.6)):** You can add nullable subfields to the existing `StructArray`, or drop one you’ve retired. The existing variants return NULL for this subfield until you update them. For example, after adding the subfield `material`, set it to `"gore-tex"` on the variants made with that fabric.

The SDKs have their own release versions. [PyMilvus 3.0.3](https://github.com/milvus-io/pymilvus/releases/tag/v3.0.3) added `FieldOp.path_replace()`, and the documentation at the time recommended pairing it with Milvus 3.0.6. [Go SDK 3.0.1](https://github.com/milvus-io/milvus/releases/tag/client%2Fv3.0.1) added `WithPathReplace()`.

## Search more of the data already in your external files

Milvus 3.0 introduced [External Collections](https://milvus.io/blog/milvus-3-0-external-collection.md) so teams could index and search data in object storage without first copying the source records into a native collection. Two patches expanded the kinds of fields Milvus can use from those files.

- **Precomputed sparse vectors ([3.0.4](https://github.com/milvus-io/milvus/releases/tag/v3.0.4)):** If your embedding job already writes sparse vectors to Parquet, Lance, or Vortex, Milvus can index compatible columns directly from those files. [Sparse-vector support](https://github.com/milvus-io/milvus/pull/53894)
- **Nested records ([3.0.7](https://github.com/milvus-io/milvus/releases/tag/v3.0.7)):** An external collection can map a compatible list of records to a Milvus StructArray field. Suppose each document in your Parquet file has a list of passages with text and page numbers and your application needs to return passage text and corresponding page citation. Milvus can not only deliver that, but allow you to choose which child fields to expose while preserving their order and pairing. [Nested-field mapping](https://github.com/milvus-io/milvus/blob/v3.0.7/docs/design-docs/design_docs/20261115-ordinary-external-struct.md#mapping-contract)

## Trace a hybrid result from candidate to final rank

A shopper searches for **“TrailPro 7 rain jacket.”** A keyword search puts the TrailPro first because its model name matches. A vector search favors a competing jacket described as an “all-weather shell.” Which one should the shopper see first?

Milvus 3.0 introduced [Function Chains](https://milvus.io/docs/function-chain-reference.md), which let you specify a sequence of ranking steps within a single search request. Two patches give you control over how the lists merge and where reranking happens.

![](https://assets.zilliz.com/function_chain_example_c8ba612855.PNG)

- **Weight one list more heavily ([3.0.1](https://github.com/milvus-io/milvus/releases/tag/v3.0.1)):** Milvus added weighted [reciprocal rank fusion](https://github.com/milvus-io/milvus/pull/52891). Standard RRF combines lists using each product's rank within each list. The weighted version lets you tune how much each list influences the final ranking. For a query that contains an exact model name, you can weigh the keyword list higher, so TrailPro stays on top instead of being outvoted by the "all-weather shell."
- **Rerank before and after merging ([3.0.3](https://github.com/milvus-io/milvus/releases/tag/v3.0.3)):** Milvus extended [Function Chains to hybrid search](https://github.com/milvus-io/milvus/pull/53541). You can rerank the vector matches first, merge them with the keyword matches, then apply a final reranker to the combined list. Milvus runs all of these stages in one request, so your application no longer needs code to pass intermediate results from one stage to the next.

Together, these let you decide what the shopper sees first and keep that logic inside the search request rather than in your application.

## Production fixes that can change query results

- **Primary-key lookups and field comparisons:** [3.0.6](https://github.com/milvus-io/milvus/releases/tag/v3.0.6) fixed two cases where queries could miss matching rows. One affected primary-key lookups on sorted segments. The other affected filters that compare two fields on growing segments.
- **Deleted entities during recovery:** [3.0.7](https://github.com/milvus-io/milvus/releases/tag/v3.0.7) fixed a recovery issue where out-of-order replay of deletes could leave deleted entities visible in search or query results.
- **Committed writes with Pulsar as the WAL:** [3.0.3](https://github.com/milvus-io/milvus/releases/tag/v3.0.3) fixed a channel handover scenario that could lose committed data. The fix changes the default Pulsar producer access mode to `exclusive` and requires **Pulsar 2.8.0 or later**.
- **Rolling upgrades from 2.6 to 3.0:** [3.0.6](https://github.com/milvus-io/milvus/releases/tag/v3.0.6) fixed a `count(*)` error during rolling upgrades and a separate issue where import jobs started before the upgrade could stall at 99%.

## Faster filters, quicker failover, and better index building

- **Filtering:** [3.0.2](https://github.com/milvus-io/milvus/releases/tag/v3.0.2) reduced CPU contention in the scalar filtering path. [3.0.4](https://github.com/milvus-io/milvus/releases/tag/v3.0.4) optimized `ARRAY_LENGTH` filters. In the workload reported in the release notes, throughput rose from **102 to 270 QPS**.
- **Failure recovery:** [3.0.5](https://github.com/milvus-io/milvus/releases/tag/v3.0.5) fixed coordinator crashes caused by transient etcd failures. [3.0.7](https://github.com/milvus-io/milvus/releases/tag/v3.0.7) reduced the default gRPC keepalive timeout from **20 seconds to 2 seconds**, helping Milvus detect an unreachable node and switch to a healthy replica sooner when a node loses power or network connectivity.
- **DataNode scheduling and index building:** [3.0.7](https://github.com/milvus-io/milvus/releases/tag/v3.0.7) uses estimated CPU and memory requirements to schedule DataNode tasks. It also pipelines index data preparation, building, and uploading so those stages can overlap.

## Before upgrading

- **REST and import permissions ([3.0.3](https://github.com/milvus-io/milvus/releases/tag/v3.0.3)):** If your clients use legacy REST (`/api/v1/*`) routes on the metrics port, migrate those calls to the REST v2 API or a gRPC SDK. If you import binlog backups (`backup=true`) or L0 segments, make sure the role running those jobs has the cluster-level `ImportBinlog` privilege.
- **Bounded consistency:** [3.0.7](https://github.com/milvus-io/milvus/releases/tag/v3.0.7) increases the default staleness window from **5 seconds to 60 seconds**. Review the setting if your application relies on recently written data becoming visible within the previous default window.
- **Import V3:**. [3.0.7](https://github.com/milvus-io/milvus/releases/tag/v3.0.7) enables Import V3 automatically. Once enabled, it cannot be turned off. If imports are part of your production workflow, include a representative job in your upgrade validation.

Planning an upgrade or trying one of these features? Book a [Milvus Office Hours](https://milvus.io/office-hours) session to talk through your setup, or ask a question in the community [Slack](https://milvus.io/slack).
