---
id: pymilvus-3-0-6-security-advisory.md
title: >
 Security Advisory: PyMilvus Python SDK Supply Chain Incident (3.0.6 and 3.1.0rc122)
author: Milvus
date: 2026-12-24
tag: Announcements
recommend: false
publishToMedium: false
tags: Milvus, PyMilvus, security advisory
meta_keywords: PyMilvus security advisory, pymilvus 3.0.6, pymilvus 3.1.0rc122, MAL-2026-22228, supply chain
meta_title: >
 Security Advisory: PyMilvus 3.0.6 and 3.1.0rc122
desc: >
 PyMilvus 3.0.6 and 3.1.0rc122 contained malicious code. If you installed either version, upgrade to 3.0.7 and rebuild any affected environments.
origin: https://milvus.io/blog/pymilvus-3-0-6-security-advisory.md
---

*Last updated: December 24, 2026*

On December 22, 2026, an unauthorized party used a PyMilvus CI account to publish two releases of PyMilvus, the Python SDK for Milvus, that contained malicious code. We have removed both releases, rotated the account’s credentials and strengthened our release controls.

**Based on our investigation to date, we have found no evidence that the malicious code successfully transmitted any data.**

> **If you installed `pymilvus==3.0.6` from PyPI or `pymilvus==3.1.0rc122` from TestPyPI, upgrade to PyMilvus 3.0.7 and rebuild any affected environments.**

## Impact

**Affected**

- `pymilvus==3.0.6` (PyPI), available for less than 40 minutes
- `pymilvus==3.1.0rc122` (TestPyPI)
- Source installs from the `master` branch between 07:06 and 07:25 UTC on December 22

**Not affected**

- All other PyMilvus releases, including 2.6.x
- Milvus server, including server version 3.0.6
- Java, Go and Node.js SDKs

When imported, the affected versions attempt to read environment variables and local credentials for cloud services, Git and AI tools. In our analysis, an error in the malicious code caused it to fail before sending data. [Independent sandbox testing by Upwind](https://github.com/milvus-io/pymilvus/issues/4037#issuecomment-7943235910) reached the same conclusion.

## Recommended actions

If you never installed an affected version, no action is required. Otherwise, complete the following steps.

**1. Check your installed version.** Do not import PyMilvus to check, because importing an affected version runs the malicious code.

```bash
python -m pip show pymilvus
```

Also check lockfiles, container images and build pipelines. Libraries such as `langchain-milvus` may install PyMilvus as a dependency.

**2. Upgrade to 3.0.7.**

```bash
python -m pip install --no-cache-dir --index-url https://pypi.org/simple "pymilvus==3.0.7"
```

**3. Remove remaining copies.** Update lockfiles, rebuild affected images and virtual environments, and clear package caches and internal mirrors.

**4. Rotate credentials as a precaution.** If an affected version was imported, or you are not sure, rotate any credentials that were accessible from that environment.

## Our response

We received the report at 07:41 UTC on December 22. By 08:02 UTC, we had removed both releases and rotated the CI account’s credentials.

At the time of the incident, creating a GitHub release triggered publication to PyPI without a separate approval step. Every production release now requires approval from a designated maintainer, and administrators cannot bypass this requirement. We have also restricted who can create, change or delete release tags.

For a detailed timeline, see the [PyMilvus 3.0.7 release notes](https://github.com/milvus-io/pymilvus/releases/tag/v3.0.7).

## Verification of PyMilvus 3.0.7

We built PyMilvus 3.0.7 from the unaffected `3.0` branch, verified both package files against the source code and confirmed that the malicious code was absent. To verify a downloaded file, run `python -m pip hash <file>` and compare the SHA-256 value.

| File | SHA-256 |
| --- | --- |
| `pymilvus-3.0.7-py3-none-any.whl` | `af3a7a6e87738c5565307c6570288629425b60e854f7f69069bd710ab42483ea` |
| `pymilvus-3.0.7.tar.gz` | `94012ef42a6b6ddb8fcb03e3d9a7a33d3a2aea0ac66e0480456e7e5c0f280f1e` |

## Technical details

| Item | Details |
| --- | --- |
| Network address | `131[.]162[.]125[.]176:8080` |
| Malicious file `pymilvus/__init__.py` | SHA-256: `4a15afd2e627763b22d9ccba980d8a48a32ed7169dad4df7148dab0f1e5b8bef` |
| OSV ID | [MAL-2026-22228](https://osv.dev/vulnerability/MAL-2026-22228) |
| Downloads of 3.0.6 | 2,624, according to [public PyPI download data](https://clickpy.clickhouse.com/dashboard/pymilvus). This count can include automated builds, mirrors and repeated downloads. It does not represent the number of affected users. |

Hashes of the affected packages are listed in [GitHub issue #4037](https://github.com/milvus-io/pymilvus/issues/4037). If your logs show a connection to the network address above, treat the credentials in that environment as compromised and contact us.

## Contact

For questions or to report a suspected compromise, email [security@zilliz.com](mailto:security@zilliz.com). Please do not include credentials or other sensitive data in emails or public GitHub issues.

We sincerely apologize for this incident and for the additional work it has created for our users. We thank Lidor Machluf and the Upwind security research team for their prompt report and analysis.
