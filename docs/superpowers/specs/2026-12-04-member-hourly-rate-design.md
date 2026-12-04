# Member hourly rate

## Decisions (confirmed with the developer, 2026-12-04)

| Topic          | Decision                                                                                                                                   |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Scope          | One rate history per member per workspace                                                                                                  |
| Access         | Workspace admins set and clear. A project admin reads the rates of their projects' members. Other members see no rates, their own included |
| History        | Each rate has an "effective from" date                                                                                                     |
| Logged time    | Cost spend is worked out from finished time logs and rates                                                                                 |
| Typed spend    | A spend typed by hand wins; clearing it brings the worked-out value back                                                                   |
| Other currency | No exchange rates: that time is left out and reported next to the amount                                                                   |
| Privacy        | Worked-out cost is shown only to workspace admins and admins of the project                                                                |
| Feature flag   | `member_hourly_rate`, granted to every plan, catalogue row inactive                                                                        |

## How the cost is worked out

- Computed on read, never stored, so a corrected rate is reflected at once.
- Only finished logs count (running and paused timers do not).
- A workspace without any rate shows neither a cost nor the note on time left out.
- A log is priced with the rate in force on the day it started, in the workspace's time zone.
- Currencies and units are those of cost estimates: IRR rates and costs are both counted in millions of rials.
- A work item with sub-work items sums what is below it (with `estimate_rollup`); its own logs do not count.
- Needs both `member_hourly_rate` and `estimate_spend`.

## API

- `GET /api/workspaces/<slug>/member-rates/`
- `POST /api/workspaces/<slug>/member-rates/<user_id>/` with `amount`, `currency`, `effective_from`
- `DELETE /api/workspaces/<slug>/member-rates/<user_id>/` and `.../<rate_id>/` (allowed with the flag off)
- `spend-values` and `estimate-rollup` add `is_auto` and `uncovered_seconds` for those who may see them

## Changelist

Added:

- Model `MemberHourlyRate` (migration `db.0140`), flag `member_hourly_rate` (migration `billing.0020`)
- Rate endpoints, `plane/utils/member_rates.py`
- "Hourly rate" column and dialog in workspace member settings
- Contract tests `test_member_hourly_rates_app.py`
- Translations in all 22 locales

Modified:

- Cost spend and sub-work item sums include cost worked out from logged time
- The spend field shows that cost as a hint, with a note on time left out
- Logging time refreshes the spend rows

Removed: nothing.

## دلیل تغییر (خواستهٔ PO)

برای هر عضو دستمزد ساعتی با واحد پول تعیین می‌شود تا هزینهٔ واقعی تسک‌ها خودکار از زمان ثبت‌شده به دست بیاید. با تاریخ اثر، تغییر دستمزد هزینهٔ کارهای قبلی را عوض نمی‌کند. چون دستمزد محرمانه است، فقط ادمین‌ها آن و هزینهٔ محاسبه‌شده را می‌بینند.
