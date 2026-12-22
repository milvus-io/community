---
id: ecommerce-search-with-milvus.md
title: "How to Build a Production-Grade E-Commerce Search Engine with Milvus"
author: Cheney Zhang
date: 2026-12-22
cover: assets.zilliz.com/ecommerce_search_with_milvus_cover_997a3fa97b.png
tag: Use Cases
recommend: false
publishToMedium: true
tags: ecommerce, product search, structArray, rerank, phrase match, milvus, vector database
meta_keywords: ecommerce, product search, structArray, rerank, phrase match, milvus, vector database
meta_title: "How to Build a Production-Grade E-Commerce Search Engine with Milvus"
desc: "Learn how to build a production-ready e-commerce search engine with Milvus using multimodal search, filtering, reranking, and aggregation."
origin: https://milvus.io/blog/ecommerce-search-with-milvus.md
---

E-commerce is one of the most demanding use cases for search engines, requiring a broad range of capabilities. On one side are shoppers who expect to find the right products in a fraction of a second, even across a catalog of millions of items. On the other are merchants who want to help shoppers find what they need while also surfacing products they wish to promote. Deciding which products to show and in what order means weighing relevance, price, customer ratings, and a host of other business considerations.

Meeting these demands at scale presents four key challenges for e-commerce search teams. Milvus addresses them by combining retrieval, filtering, reranking, and aggregation in a single engine.

| **E-Commerce Search Challenge** | **How Milvus Helps** |
| --- | --- |
| Shoppers often express what they want with just a few keywords or an uploaded photo. | **Multimodal retrieval** lets shoppers search product photos using text or an image. For text queries, hybrid search can also match keywords in product titles. |
| Strict filtering rules are often needed to exclude products in the wrong category or with the wrong attributes. | **Attribute and text filters** can restrict results by category, enforce a width limit, or require a phrase in the product description. |
| Ranking often involves complex business rules that weigh relevance alongside price, customer ratings, and listing date. | **Function Chain** computes business signals and passes them to a ranking model alongside the relevance score. |
| Brand counts and starting prices need to reflect the shopper's current filters. | **Search aggregation** groups filtered candidates by brand and calculates the count and minimum price for each group. |

Let's see what happens when a shopper types *compact dark walnut desk* into the Milvus-powered search box on a furniture retailer's website.

## 1. Searching Product Photos and Titles

Consider the *Timbermark Custom Walnut Studio Desk* (SKU 101) in the store's catalog. Its title contains *walnut* and *desk* but says little about how dark the finish is. That's where the product photo helps.

A CLIP-style model maps text and images into a shared vector space, so shoppers can search the same index of product photos with a description or an uploaded image.

In our example, we encode the product photos when we load the catalog and the shopper's text at search time. Milvus compares the query vector with the photo embeddings and uses BM25 to search product titles.

![Product photo and title retrieval for a compact dark walnut desk](https://assets.zilliz.com/ecommerce_example_3eef614c4f.PNG)

BM25 and cosine similarity use different scoring scales. Reciprocal rank fusion (RRF) combines the results based on where each product ranks in the two lists.

```python
schema = client.create_schema(auto_id=False)
# ... primary key, title, category, tags, specs (JSON attributes), price, sales columns omitted
schema.add_field("description", DataType.VARCHAR, max_length=1024, enable_analyzer=True, enable_match=True, analyzer_params={"type": "english"})  # Enables keyword and phrase filtering
schema.add_field("image_vec", DataType.FLOAT_VECTOR, dim=512)
schema.add_field("title_sparse", DataType.SPARSE_FLOAT_VECTOR)
schema.add_function(Function("title_bm25", FunctionType.BM25, ["title"], ["title_sparse"]))

# Run text-to-image, BM25 text recall, and basic attribute filtering together
base_filter = 'category == "desk" and style_tag == "small_space"'
hits = client.hybrid_search(
    "ecommerce_products",
    reqs=[
        AnnSearchRequest([query_text_vec], "image_vec", {"metric_type": "COSINE"}, limit=20, expr=base_filter),
        AnnSearchRequest(["compact dark walnut desk"], "title_sparse", {"metric_type": "BM25"}, limit=20, expr=base_filter),
    ],
    ranker=RRFRanker(), limit=6, output_fields=["sku_id", "title", "display_price_usd"],
)[0]
```

## 2. Filtering by Category, Product Attributes, and Text

E-commerce search often requires precise filtering by product category and attributes such as size and material. Milvus supports several ways to apply these filters during retrieval, depending on how the product information is stored in the catalog.

| **Filter** | **Use case** | **Example** |
| --- | --- | --- |
| Scalar | Categories and tags | `category == "desk"` |
| JSON | Product specifications | `specs["width_cm"] <= 120` |
| `TEXT_MATCH` | Keywords in descriptions | `TEXT_MATCH(description, "walnut")` |
| `PHRASE_MATCH` | Phrases in descriptions | `PHRASE_MATCH(description, "solid wood desk", 2)` |

Suppose the shopper has only 120 cm of space for a desk. With dimensions stored in a JSON field, a simple range filter on width rules out anything wider.

Material is a little trickier. Some sellers specify it in a dedicated field, while others mention it only in the product description.

For a shopper looking for a *solid wood desk*, a keyword filter might return a *laminate desk with solid wood legs*. The description contains all three words, but *solid wood* describes only the legs. A phrase filter also checks word order and spacing, so it rules out that listing in this example.

![Keyword and phrase matching for solid wood desks](https://assets.zilliz.com/ecommerce_phrase_match_46a03a5dff.png)

The `slop` parameter limits how far words can shift from their positions in an exact match. Setting it to 2 also allows descriptions such as *solid wood home office desk*.

```python
# Allow up to two token-position shifts when matching the phrase.
f_slop = "PHRASE_MATCH(description, 'solid wood desk', 2)"
matched = client.query("ecommerce_products", filter=f_slop, output_fields=["sku_id", "title"])
```

## 3. Reranking Products with Business Signals

When two desks match the query equally well, should the cheaper one outrank the one with better reviews?

Suppose the retailer has trained an XGBoost model to make that trade-off. With Function Chain, Milvus prepares the inputs and runs the model on the server during search.

The model uses five inputs, including the semantic similarity score and customer rating. Function Chain computes the remaining three from catalog data.

![Five inputs to the XGBoost reranking model](https://assets.zilliz.com/ecommerce_rerank_15e1daf235.png)

- **Popularity** combines clicks and sales over the past 30 days, with a separate weight for each.
- **Price affinity** favors lower prices. In the demo, this feature drops linearly to 0.5 at $500 and stays flat above that price.
- **Freshness** gives newer listings a higher score.

The first three `.map()` calls compute these features. The final call passes all five inputs to XGBoost and writes the model's prediction to `$score`.

```python
# Chain initialization, model registration, and search setup are omitted.
# Feature weights and decay parameters follow the model's training configuration.
business_chain = (
    chain
    .map("popularity", fn.num_combine(col("clicks_30d"), col("sales_30d"), mode="weighted", weights=popularity_weights))
    .map("price_affinity", fn.decay(col("display_price_usd"), function="linear", **price_decay_params))
    .map("freshness", fn.decay(col("release_epoch"), function="exp", **freshness_decay_params))
    .map("$score", fn.xgboost(col("$score"), col("rating"), col("popularity"), col("price_affinity"), col("freshness"), model_resource="ecom_xgb_rerank"))
)

business_results = client.search(**search_args, function_chains=business_chain)[0]
```

When ranked by semantic similarity alone, the $7,999 desk (SKU 101) comes first.

![Desk rankings by semantic similarity and after XGBoost reranking](https://assets.zilliz.com/ecommerce_desk_reranking_14a7c358fc.gif)

Once XGBoost factors in price, customer ratings, and other business signals, that desk drops to sixth, and the $155.90 desk (SKU 102) moves from second to first.

### How Function Chain Makes Ranking Logic Easier to Maintain

In Elasticsearch's native Learning to Rank workflow, the search request references the deployed model by ID. To check how a feature like popularity is calculated, developers need to look up its query template in the model configuration.

With Milvus, developers can see how clicks and sales are combined into a popularity score and how that score is passed to XGBoost, all within the same Function Chain. This makes the ranking logic easier to understand and maintain. XGBoost reranking with Function Chain is built into open-source Milvus.

## 4. Building Brand Filters with Search Aggregation

On the results page for *compact dark walnut desk*, the sidebar helps shoppers compare brands before narrowing their search. Each brand name appears alongside a match count and a starting price.

The product list shows the highest-ranked desks, while the brand filters summarize a broader pool of candidates. For the sidebar, we run a separate vector search over the product photos using the same category and attribute filters. `SearchAggregation` groups the candidates by brand.

In this example, `TopHits(size=2)` keeps up to two candidates per brand.

```python
brand_agg = SearchAggregation(
    fields=["brand"], size=4,
    metrics={"sku_count": {"count": "*"}, "min_price": {"min": "display_price_usd"}, "avg_price": {"avg": "display_price_usd"}},
    order=[{"sku_count": "desc"}, {"min_price": "asc"}],
    top_hits=TopHits(size=2, sort=[{"rating_stars": "desc"}, {"_score": "desc"}]),
)
agg_resp = client.search("ecommerce_products", [query_text_vec], anns_field="image_vec", filter=base_filter, limit=20, search_aggregation=brand_agg)
```

For Timbermark, the lower of the two prices becomes the starting price shoppers see in the sidebar.

![Brand filters with matching product counts and starting prices](https://assets.zilliz.com/ecommerce_brand_filter_dd423b2cb2.png)

## How Milvus Reduces End-to-End Search Latency

In a traditional e-commerce search architecture, the application often fetches far more products than it displays. It needs data on each candidate to calculate facet counts and prepare inputs for a separate scoring service. As the candidate pool grows, moving that data between services takes up more of the latency budget.

![Data flow in e-commerce search with and without server-side reranking and aggregation](https://assets.zilliz.com/ecommerce_dataflow_2999ed0c4e.png)

Running retrieval, filtering, reranking, and aggregation inside Milvus keeps intermediate results on the server and eliminates the round trip to a separate scoring service.

For e-commerce teams, the time saved on data transfer leaves more room to improve search quality. They could use that time to evaluate a broader set of products or run a more sophisticated ranking model while meeting the same latency target.

## References

- [Interactive E-Commerce Reranking Demo](https://demos.milvus.io/function-chain-rerank/)
- [Demo Source Repository](https://github.com/zc277584121/milvus3-demos/tree/main/demos/function-chain-rerank)
- [Function Chain Reference](https://milvus.io/docs/function-chain-reference.md)
- [Keyword Match](https://milvus.io/docs/keyword-match.md), [Phrase Match](https://milvus.io/docs/phrase-match.md)
- [JSON Fields](https://milvus.io/docs/use-json-fields.md), [JSON Operators](https://milvus.io/docs/json-operators.md), [JSON Indexing](https://milvus.io/docs/json-indexing.md)
- [Search Aggregation Reference](https://milvus.io/docs/search-aggregation.md)
