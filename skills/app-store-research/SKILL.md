---
name: app-store-research
description: Research Apple App Store data with the App Store MCP. Use for discovering apps; inspecting metadata or monetization; analyzing ratings or reviews; auditing privacy or releases; researching developers or charts; or comparing apps for ASO.
---

# App Store Research

Use the `app_store_*` MCP tools. Treat results as live public App Store data that can vary by country and change over time.

## Narrowest path

1. Fix the store country. Omit `country` when US results are acceptable; otherwise use one country consistently. This is complete when every country-sensitive call has an explicit or shared store.
2. Resolve each app once. Reuse a known numeric `id` or bundle `appId` instead of searching again. This is complete when every target has an identifier or a confirmed no-result.
3. Select the narrowest calls and smallest useful result sets. This is complete when every call supplies evidence required by the request.
4. Report only relevant fields. State the country for rankings, prices, ratings, and reviews; report errors or missing data without filling gaps. This is complete when facts from tools are distinguishable from conclusions.

## Choose tools

- Discover apps: call `app_store_search`. Prefer `idsOnly: true` when only an ID is needed. Start with `num: 5` or fewer.
- Inspect one app: call `app_store_app` with `id` or `appId`. Set `ratings: true` when metadata and the rating histogram are both needed; avoid a separate ratings call.
- Read ratings only: call `app_store_ratings` with numeric `id`.
- Read reviews: call `app_store_reviews`. Start at page 1; request more pages only when the user needs a larger sample. Use `mostRecent` or `mostHelpful` explicitly when order matters.
- Inspect privacy or releases: call `app_store_privacy` or `app_store_version_history` with numeric `id`.
- Inspect monetization: call `app_store_in_app_purchases` with numeric `id`. Treat prices as localized display strings; Apple does not expose product identifiers or numeric amounts here.
- Find related apps: call `app_store_similar` with `id` or `appId`.
- Inspect a publisher: call `app_store_developer` with numeric `devId` from app metadata.
- Read charts: call `app_store_list`. Keep `num` small and set `fullDetail: false` unless every result needs full metadata.
- Complete a partial query: call `app_store_suggest` only when suggestions themselves help answer the request.

## Comparisons and analysis

For comparisons, fetch the same fields for every app in one country. Current metadata cannot support claims about historical rankings, downloads, revenue, or unreported privacy behavior.
