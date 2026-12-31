---
id: milvus-docker-images-security-advisory.md
title: Check whether you used Milvus Docker images tagged “latest” from December 22 to 31, 2026
author: Milvus
date: 2026-12-31
tag: Announcements
recommend: false
publishToMedium: false
tags: Milvus, Docker, security advisory
meta_keywords: Milvus Docker Hub, latest tag, linux/amd64, image digests, security advisory
meta_title: Check Milvus Docker images tagged “latest” used Dec 22–31, 2026
desc: >
  We confirmed credential-stealing code in a Milvus image. Check the six Docker Hub tags used December 22–31, 2026, and rotate potentially exposed credentials.
origin: https://milvus.io/blog/milvus-docker-images-security-advisory.md
---

*Security advisory · Updated December 31, 2026 · Investigation in progress*

**Check whether you pulled, mirrored, built from, or ran any of the six Docker Hub images below between December 22 and 31, 2026 (UTC).** Include deployments that omitted both the tag and the digest, since they can default to `latest`.

We confirmed credential-stealing code in a `linux/amd64` image from `milvusdb/milvus`. **If you ran an affected image or cannot rule out running one, treat credentials available to that workload as potentially exposed.** Involve your security team and promptly revoke or rotate those credentials.

## What could be affected?

The code was designed to collect and send credentials outside the container. These can include API keys, database passwords, cloud credentials and Kubernetes service account tokens available to the workload. Depending on its permissions, the impact can extend to other services or data the workload could access. We cannot tell from a pull record alone whether the code ran or whether any data left your environment.

We restored all six `latest` tags by **02:52:45 UTC on December 31**. The dates above are a precautionary review window. The exact start time for each tag is still under investigation. **Check cached, mirrored, digest-pinned and derived images even if you ran them after the rollback.** Updating a tag does not replace existing copies or running containers.

## Which images should I check?

The original report identified the following six `linux/amd64` images and digests. We found no indicators of this incident in the versioned release images we sampled. The sample check does not cover every version or downstream build.

- `milvusdb/milvus:latest` (index)\
  `sha256:63d506b425879020e606fe6147fb144d5ea854017c05dd63152c751253c42239`
- `milvusdb/etcd:latest` (index)\
  `sha256:1b89f0c454d438a37be652cf29294f7363b86f4712599d4398e8c29bd3b14e2c`
- `milvusdb/milvus-operator:latest` (index)\
  `sha256:b7d7a764fec24a6971c69fcc9fd8846d5f8af89263ad9175ad8c3ba3c4bb5a7c`
- `milvusdb/milvus-backup:latest` (index)\
  `sha256:ce9b3dc073578e859faca42a4bf29eeae4d12857a29d52d5197703ea0e3d8867`
- `milvusdb/milvus-config-tool:latest` (index)\
  `sha256:62b7cd2aaaf96e9629f6e30ce18e2861d13e3c9a933aa198a0eaad1e5313e5b3`
- `milvusdb/milvus-dev:latest` (manifest)\
  `sha256:9fa6b2ac9e1838f9e9f94cdd3ae5d1ab0beb1f09127adf906053d648cf7ab567`

A fresh pull of `latest` cannot tell you which image you used earlier. Include retagged copies, CI runners and registry mirrors in your review.

## How to check without starting a container

1. **Preserve your records first.** Keep pull logs, image references, CI build records, registry audit logs and deployment history. Avoid pulling or running a suspect image to check it.
2. **Check local copies.** If you use Docker, list the images already on the host. This command does not pull or start images. An empty result cannot rule out earlier use.

   ```bash
   docker image ls --all --digests --no-trunc
   ```

3. **Compare the same type of digest.** A multi-platform index points to separate platform manifests. A Kubernetes image ID or a local Docker image ID may differ from the index digest. If you only have a platform digest, use your registry or build records to identify the parent index. A missing or different kind of digest leaves the result unresolved. See [how Docker image digests work](https://docs.docker.com/dhi/explore/security-concepts/digests/).

## What to do if you find a match or cannot rule out exposure

Pause use of any copy you cannot verify. For new deployments, use a digest verified against a trusted release record.

- **Pulled or cached only.** Quarantine the matching copy and keep its metadata for investigation. A pull alone does not establish that a container ran.
- **Used in a build.** Identify derived images and where they were deployed. Rebuild them in a clean environment. If a build step executed code from the image, apply the next step to the build environment too.
- **Ran the image, or cannot rule out execution.** Involve your security team, isolate affected workloads and preserve evidence. Revoke or rotate credentials available to those workloads and redeploy from a verified image. Review cloud, Kubernetes and application audit logs for unexpected activity from the first possible exposure through revocation.

This investigation is separate from the [PyMilvus Python SDK advisory](https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md). We have not established a connection between the two reports.

## Contact

Email [security@zilliz.com](mailto:security@zilliz.com) with the image name, digest, platform and approximate pull or run time, including the time zone. Please omit credentials, raw logs and other sensitive information. We will update this page as we verify more details.
