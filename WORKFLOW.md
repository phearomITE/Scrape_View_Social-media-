# Dashboard workflow

## Workspace

- Link Extractor collects standalone public posts. Filters affect the results table; the sidebar count and platform mix represent all saved Link Extractor posts.
- Refresh saved posts to update metrics. Export and JSON actions use the current results.
- Executive Reports shows recorded provider credit usage and the available provider balance. Recorded usage is not a reconstruction of historical provider spending.
- User Management lets admins approve emails, assign roles, edit names, and remove accounts. The primary admin cannot be demoted or removed.

## ContentPulse

1. Configure own and competitor brands in Brand Settings.
2. Add own events in Weekly Event Matrix and competitor activities in Competitor Intelligence.
3. Add links to the appropriate Brand Page, Artist / KOL, Admin Page, or Ghost Account channel.
4. Successful lookups save video metrics; failed links remain available for retry. Already saved exact links in that channel are skipped before lookup. Rescrape existing videos to refresh metrics.
5. Overview compares the selected week. Rankings include own and competitor videos and can be filtered by source. Own brand/category/search filters apply to own events.
6. On opening ContentPulse, an empty current video week falls back to the most recent past week with videos. The reporting notice identifies the period; Current week returns to today.

## Persistence and access

- ContentPulse event, brand, and video state is saved in browser local storage by workspace email. It is not currently synchronized across devices or browsers.
- Link Extractor posts, approved users, and recorded usage are stored in D1.
- The last page is remembered for the browser session.
- When REQUIRE_AUTH is not true, unauthenticated access uses the configured default admin workspace. Access is shared and usage cannot identify individual visitors. Per-user permissions and attribution require authenticated sessions.
- Brand chart totals associate an event's full views with each assigned brand; shared events can contribute to multiple brand bars. Event-level KPI totals count each event once.
- Exact URL deduplication does not identify two different share URLs for the same video.
