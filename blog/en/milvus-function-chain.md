---
id: milvus-function-chain.md
title: >
 Milvus Function Chain: Search and Rerank with Your Business Logic in a Single Request
author: Cheney Zhang
date: 2026-12-28
cover:  https://assets.zilliz.com/Milvus_Function_Chain_Cover_1600_42e7247765.png
tag: Engineering
recommend: false
publishToMedium: true
tags: Milvus, vector database
meta_keywords: Milvus Function Chain, vector search reranking, business signal ranking, XGBoost reranking, time decay ranking
meta_title: >
 Milvus Function Chain: Search and Rerank in One Request
desc: >
 Milvus 3.0 Function Chain runs reranking logic, from freshness decay to an XGBoost model, inside a single search request.
origin: https://milvus.io/blog/milvus-function-chain.md
---


Suppose someone searches for "a dark wood desk for a small office." Vector search returns several desks whose photos and descriptions fit the query. However, the closest match might be well outside the shopper's budget, or have enough poor reviews to make them hesitate.

![Figure 2: Semantic search results for "Dark wood desk for a small office." The strongest semantic match costs $7,999 and sold 10 units in 30 days.](https://assets.zilliz.com/Milvus_Function_Chain_image3_903e4f5ffa.png)



The closest semantic match is not always the best result for the business. Price, sales, and customer ratings all affect which desk should appear first. The same problem shows up in an enterprise knowledge base, where a document's version, last update, and source can matter as much as semantic relevance.

Some of these requirements belong in a filter. If the shopper sets a maximum price or a minimum rating, you can exclude products outside those limits. Ranking is different: several items may qualify, and signals such as price preference, ratings, and sales decide their order.

Developers have often handled that ranking in the application. They retrieve candidates from the vector database, compute features for each one, call a ranking model, and reorder the results. If you've ever pulled a much larger top-K from Milvus just to re-sort it by rating or listing date in your own code, you know the cost: extra data transfer, an extra service to maintain, and candidates that never make it into the top-K at all. **Milvus 3.0 introduces Function Chain, which brings feature computation, score combination, and model reranking into the search request itself.** You can apply business ranking during search without maintaining a separate ranking workflow in your application. It works alongside filters in the same search request: the filter narrows the candidates, and Function Chain decides their order.

![Figure 3: With Function Chain, Milvus retrieves candidates, computes business features, scores them with XGBoost, and returns reranked results, all in one request.](https://assets.zilliz.com/Milvus_Function_Chain_image2_b619a424c7.png)


**Moving Reranking into the Database**

When you ask for the top three results, the first three might be A, B, and C by semantic similarity alone. Once you factor in product attributes, the top three might be E, C, and A. If the application receives only A, B, and C, it never gets a chance to score E.

Running the ranking logic inside the database lets you apply those signals to a larger pool before it is narrowed down to the results the application receives. A better-fit item like E can then make the cut. The application also has fewer candidates to transfer and fewer steps to coordinate.

Start with a simple example: **reranking candidates by combining semantic relevance with item freshness**. A raw listing timestamp only records when an item was listed. It doesn't sit on the same scale as a similarity score, and it can't express how quickly older items should lose weight. So the example uses `decay` to turn the listing timestamp into a `freshness` score between 0 and 1, then uses `num_combine` to weight semantic relevance at 0.8 and `freshness` at 0.2.

```python
import time
from pymilvus import FunctionChain, FunctionChainStage
from pymilvus.function_chain import col, fn

# Convert the timestamp into a freshness feature.
freshness_expr = fn.decay(
    col("release_epoch"),
    function="exp",
    origin=int(time.time()),
    scale=180 * 86400,
    decay=0.5,
)

# Combine semantic relevance with freshness.
ranking_expr = fn.num_combine(
    col("$score"),
    col("freshness"),
    mode="weighted",
    weights=[0.8, 0.2],
)

chain = (
    # Apply freshness scoring early so it can influence
    # which products make it into the final Top-K.
    FunctionChain(FunctionChainStage.L0_RERANK)
    .map("freshness", freshness_expr)
    .map("$score", ranking_expr)
)

# Run the chain as part of the search request.
results = client.search(**search_args, function_chains=chain)
```

The two `.map()` calls do different jobs. The first applies exponential decay to `release_epoch` and stores the result in `freshness`. With the scale set to 180 days, an item listed 180 days ago gets a freshness score of 0.5.

The second `.map()` reads the original `$score` and the newly computed `freshness`, takes their weighted sum, and writes it back to `$score`. Because the chain runs at the L0 stage, Milvus then re-sorts the candidates by the new `$score` on its own.

`freshness` exists only within the chain, so you don't need to store it in the collection ahead of time. To add another ranking signal, add another `.map()` step and reuse features computed earlier in the chain.

Before setting weights, check the score range and ranking direction of your vector search results, especially when using different [distance metrics](https://milvus.io/docs/metric.md).

**What Function Chain Can Compute**

Beyond `decay` and `num_combine`, Function Chain also supports rounding and model-based scoring:

| Capability | How to use it | Stages |
| --- | --- | --- |
| Combine numeric signals (`num_combine`) | Combine clicks and sales into a popularity score, or assign different weights to relevance and quality scores. | L0, L1, L2 |
| Apply decay (`decay`) | Convert time, distance, or price preferences into continuous scores. The farther a result is from the preferred value, the lower its score. | L0, L1, L2 |
| Round numeric values (`round_decimal`) | Round values to the number of decimal places the next calculation needs. | L0, L1, L2 |
| Score with XGBoost (`xgboost`) | Score candidates with a trained XGBoost model over multiple structured features, capturing relationships that fixed weights can't easily express. | L0 |
| Rerank text (`rerank_model`) | Use a supported reranking service to assess how well each candidate's text answers the query. | L2 |

Decay is useful when a preference changes gradually. In news search, for example, older articles can lose weight step by step rather than hitting a sharp cutoff.

![Figure 4: Exponential decay turns product age into a freshness score: 1.00 when newly listed, 0.50 at 180 days, and 0.25 at 360 days.](https://assets.zilliz.com/Milvus_Function_Chain_image5_fd6b93db5d.gif)



The same pattern applies to other numeric fields such as distance and price. Tuning the reference point, decay scale, and weight shapes different ranking policies. A search over historical records can center on a date the user cares about, while a search for recent news can give freshness more weight.

**From Hand-Written Rules to Model-Based Reranking**

Hand-written rules are often enough when you have a few signals with clear relationships. Once ranking involves many features that interact in nonlinear ways, fixed weights struggle to capture the actual business objective.

Function Chain can run a trained XGBoost model, connecting feature computation with model scoring. In e-commerce search, you can use `num_combine` to derive popularity from clicks and sales, use `decay` to score price preference and freshness, and pass those features along with the semantic score and rating into XGBoost to produce a new ranking score.

You can train the XGBoost model offline, export it in UBJ format, register it in Milvus as a file resource, and run inference at the L0 stage. The model directly consumes features computed in the chain, so the application doesn't need to reassemble candidate data. [Rerank with XGBoost](https://milvus.io/docs/rerank-with-xgboost.md) walks through the steps.

![Figure 5: Function Chain turns product fields into features (price affinity, freshness, and popularity) and passes them, with the semantic score and rating, to an XGBoost model.](https://assets.zilliz.com/Milvus_Function_Chain_image4_1af226c61f.png)



Beyond XGBoost, you can use `rerank_model` to call a supported text reranking model or service, such as a cross-encoder, Voyage AI, or Cohere. These models read the query and each candidate's text together, so they can tell more precisely which passage actually answers the question.

The two model types address different needs. XGBoost is better suited to combining structured business features, while text rerankers focus on how well the content matches the query. Choose the functions and models that match your ranking goal.

**Choosing When Reranking Runs: L0, L1, or L2**

Along with choosing how to score a candidate, Function Chain lets you choose when to score it. A Milvus search runs in stages: each QueryNode searches its segments and combines their results, then the Proxy combines results from all QueryNodes. Function Chain can attach to three points in that flow:

| Stage | Where it runs | Use it to |
| --- | --- | --- |
| L0 | On each segment, before the QueryNode combines segment results | Rescore candidates early so business signals decide which ones survive, or score with XGBoost. |
| L1 | On each QueryNode, after it combines its segment results | Reorder or trim candidates locally before they are sent upstream. Requires Milvus 3.0.1 or later. |
| L2 | In the Proxy, after results from all QueryNodes are combined | Apply final multi-signal ranking or call an external rerank model. |

L0 and L1 run before Milvus combines results globally, and Milvus re-sorts candidates by `$score` after each of them. Introducing a business score at an earlier stage can therefore change which candidates reach the final Top-K. Think back to desk E: if its price and rating should put it in the top three, those signals need to apply while E is still in the pool.

L2 runs after Milvus has combined the results. It refines the ranking over the combined candidate pool, which can be larger than the final Top-K, but it can't recover candidates dropped at an earlier stage. For most ranking policies, a single L2 chain is enough. Reach for L0 or L1 when a signal needs to change which candidates survive.

**For the freshness rule and native XGBoost scoring above, Milvus performs the computation on the server.** The application submits one search request with a Function Chain and receives reranked results. **If you use an external reranking API, Milvus makes that call on the application's behalf.** The application still sends one request, but the external call adds its own network latency and inference cost.

![Figure 6: Application-side orchestration needs a separate reranking service and an extra round trip. With Function Chain, the app sends one search request and Milvus returns reranked results.](https://assets.zilliz.com/Milvus_Function_Chain_image7_378196bc55.png)



**Function Chain or a Built-in Ranker?**

If you already use a Milvus rerank function, such as the Weighted, RRF, Decay, Boost, or Model Ranker, it keeps working. A built-in ranker is the simpler choice when one standard strategy covers your needs. Function Chain is for when ranking outgrows a single step:

-   You want to combine several signals in sequence, such as freshness, popularity, and the semantic score.

-   You want business scoring or an external rerank model after [hybrid search](https://milvus.io/docs/rerank-hybrid-search-with-function-chain.md) fusion (Milvus 3.0.3 or later).

-   You want to rescore or trim candidates early, at L0 or L1, or score them with XGBoost.

A few rules apply. Function Chain requires Milvus 3.0 or later. In an ordinary search request, it can't be combined with a built-in ranker, a search iterator, or `order_by`. And unlike the Decay Ranker, `fn.decay` returns only the decay factor, so you combine it with `$score` yourself through `num_combine`. [Choose Between Function Chain and Rerank Functions](https://milvus.io/docs/choose-between-function-chain-and-rerank-functions.md) shows how to convert an existing ranker.

**Beyond E-Commerce Search**

Function Chain applies whenever signals beyond semantic similarity should help order results. In news and community search, publication time, content quality, and popularity help rank posts.

![Figure 7: News search that ranks articles by recency, popularity, and match with the reader's interests.](https://assets.zilliz.com/Milvus_Function_Chain_image6_ba770320de.png)



In an enterprise knowledge base, document version, update time, and source credibility can matter as much as semantic relevance.

![Figure 8: Knowledge base search where two guides are equally relevant, and the latest version should rank first.](https://assets.zilliz.com/Milvus_Function_Chain_image8_35ca7d0193.gif)



For agent tool retrieval, ranking can weigh when each tool applies, its historical success rate, and its call cost. For memory retrieval, how recent a record is and how closely it relates to the current task matter more. Across all of these scenarios, retrieval supplies the candidates, while business features and models decide the final order.

You can compare semantic-only ranking with signal-based reranking directly in the e-commerce search demo: [try the Function Chain demo](https://demos.milvus.io/function-chain-rerank/).

![](https://assets.zilliz.com/2026_12_2515_41_06_ezgif_com_video_to_gif_converter_1_5bc26d9f6a.gif)

**Conclusion**

Semantic search finds what's relevant. Function Chain lets you decide what comes first, using the signals your business already tracks, inside the same search request. Start with a simple rule such as freshness, move to XGBoost when the signals multiply, and pick the stage based on whether a signal should decide which candidates survive or only how the final results are ordered.

**Try Function Chain on Your Own Search**

-   [Try the Function Chain demo](https://demos.milvus.io/function-chain-rerank/) to see how business signals change the ranking.

-   Follow [Get Started with Function Chain](https://milvus.io/docs/get-started-with-function-chain.md) to build your first chain, and see the [Function Chain Reference](https://milvus.io/docs/function-chain-reference.md) for every operator and stage rule.

-   Join the [Milvus Slack community](https://milvus.io/slack) to share your ranking setup and ask questions.

-   [Book a free Milvus Office Hours session](https://milvus.io/office-hours) to walk through your ranking requirements with our engineers.