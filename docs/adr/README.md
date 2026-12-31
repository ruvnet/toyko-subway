# Architecture decisions

These records describe the implementation in Tokyo Subway Explorer v21. Each links to the code that enforces the decision and a check you can run with Node.js 24 from the repository root.

| Record | Question |
| :--- | :--- |
| [001 · Subway routing](001-routing.md) | Why does the planner remember the arriving train? |
| [002 · Local search](002-search.md) | What can a model decide about a trip? |
| [003 · Regional service](003-regional.md) | How do scheduled and estimated legs coexist? |
| [004 · Ride privacy](004-privacy.md) | Which observations can change a rider’s progress? |
| [005 · Offline storage](005-offline.md) | What happens if an update is interrupted? |
| [006 · Shibuya rendering](006-shibuya.md) | How does the crossing run across different graphics devices? |

When a decision changes, add a record explaining why and link both records. Keep the earlier rationale available for regressions.

[Back to the project](../../README.md)
