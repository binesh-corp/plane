Repository Inspection — Mandatory

# گروه وضعیت Finished و محافظت از حلقهٔ ساب‌تسک

تاریخ: ۲۰۲۶-۱۲-۰۳ · وضعیت: طراحی؛ کدی نوشته نشده است.

پیش از هر تغییر، مخزن و وضعیت فعلی را دوباره بررسی کن (`git status`، شمارهٔ آخرین مایگریشن‌ها، فهرست پیوست).
کار ساختار درختی ماژول‌ها (`2026-12-03-module-hierarchy-design.md`) هم‌زمان در جریان است؛ به فایل‌های آن دست نزن و این کار را در برنچ جدا انجام بده.

## ۱) خواسته

- گروه معنایی `finished` بعد از `completed` (مثال: Approved در Completed و Released در Finished).
- ساب‌تسک تودرتو مجاز است. `Issue.parent` همین حالا عمق نامحدود دارد.
- رابط فقط انگلیسی. فیچرفلگ در همهٔ پلن‌ها پیش‌فرض فعال.

## ۲) معنا

- هر دو گروه `completed` و `finished` «انجام‌شده» هستند.
- ثابت مشترک: `DONE_STATE_GROUPS = ["completed", "finished"]` در `db/models/state.py` و `packages/constants/src/state.ts`.
- ترتیب: backlog، unstarted، started، completed، finished، cancelled.
- `completed_at`: هنگام ورود از گروه غیرانجام‌شده پر می‌شود؛ جابه‌جایی بین completed و finished آن را **حفظ** می‌کند؛ خروج از هر دو آن را خالی می‌کند. (`Issue._sync_completed_at` و `db/models/draft.py`؛ کد فعلی در هر تغییر وضعیت زمان را دوباره می‌نویسد.)
- مسدودکننده در finished حل‌شده است (`utils/issue_blocking.py`).
- آرشیو دستی و خودکار finished را هم می‌پذیرد.
- فیلدهای `completed_issues` و `completed_estimate_points` یعنی جمع هر دو گروه؛ نام و قرارداد API عوض نمی‌شود و فیلد جداگانهٔ finished اضافه نمی‌شود.
- گروه‌بندی، فیلتر و توزیع بر اساس state group، Finished را جدا نشان می‌دهد.
- برای پروژه‌های موجود و جدید وضعیت پیش‌فرضی ساخته نمی‌شود؛ ادمین خودش می‌سازد.

## ۳) داده و فلگ

- مایگریشن `db`: افزودن choice. شماره را هنگام پیاده‌سازی بررسی کن (0138 را کار ماژول گرفته است).
- مایگریشن `billing`: فلگ `finished_state_group`، boolean، با `PlanFeatureFlag(is_enabled=True)` برای همهٔ پلن‌ها، طبق الگوی مایگریشن‌های اخیر (0017 را کار ماژول گرفته است).
- گیت با `has_feature` از `billing/services/entitlements.py`: فقط ساخت وضعیت در finished یا انتقال یک وضعیت به آن رد می‌شود. وضعیت‌های موجود پس از تنزل پلن کار می‌کنند.
- گیت در هر دو serializer (`app` و `api`).

## ۴) رابط

- `TStateGroups` و `STATE_GROUPS` (برچسب Finished، نام پیش‌فرض Released، رنگ متمایز از Completed).
- آیکن تازه در `packages/blocks/src/icons/state/` و ثبت در `state-group-icon.tsx` و `helper`.
- متن انگلیسی. `packages/i18n` اسکریپت `check:sync` دارد؛ کلید تازه باید طبق مهارت `translate` در همهٔ localeها وجود داشته باشد (مقدار انگلیسی موقت).

## ۵) حلقهٔ ساب‌تسک

serializer فقط هم‌پروژه بودن والد را بررسی می‌کند. والدِ خود یا والدشدن یکی از نوادگان باید رد شود در:
`app/serializers/issue.py`، `api/serializers/issue.py`، `app/views/issue/sub_issue.py` (POST گروهی) و هر مسیر دیگری که `parent` می‌نویسد (bulk و import را جست‌وجو کن).
تابع مشترک در `plane/utils/` که زنجیرهٔ والدها را با مجموعهٔ دیده‌شده‌ها پیمایش کند تا دادهٔ حلقه‌دار قدیمی هم متوقف شود.

## ۶) ترتیب کار (اول تست)

1. ثابت‌ها، مایگریشن‌ها، `completed_at`، blocking.
2. همهٔ شمارش‌ها و فیلترهای backend (پیوست الف).
3. فلگ و گیت.
4. وب و space (پیوست ب).
5. محافظت از حلقه.

## ۷) معیار پذیرش

- انتقال Done به Released پیشرفت چرخه و ماژول را کم نمی‌کند و `completed_at` تغییر نمی‌کند.
- burndown، analytics، انتقال تسک‌های ناتمام چرخه و پیام‌رسان‌ها finished را ناتمام نمی‌شمارند.
- جمع گروه‌ها در نوار پیشرفت برابر کل است.
- فلگ خاموش: ساخت وضعیت finished رد می‌شود (تست دارد).
- والد حلقه‌ساز از هر دو API خطای ۴۰۰ می‌دهد.
- تست‌های `docker-compose-test.yml` و `pnpm check` سبز.

## ۸) چنج‌لیست و دلیل

اضافه: گروه Finished، فلگ، آیکن، محافظت از حلقه. تغییر: محاسبه‌های «انجام‌شده». حذف: هیچ.
دلیل (خواستهٔ PO): «تأییدشده» و «منتشرشده» از هم جدا دیده شوند.

## پیوست الف: فایل‌های backend برای بازبینی

- `apps/api/plane/api/serializers/cycle.py`
- `apps/api/plane/api/serializers/module.py`
- `apps/api/plane/api/views/cycle.py`
- `apps/api/plane/api/views/issue.py`
- `apps/api/plane/api/views/module.py`
- `apps/api/plane/app/serializers/cycle.py`
- `apps/api/plane/app/serializers/module.py`
- `apps/api/plane/app/views/analytic/advance.py`
- `apps/api/plane/app/views/analytic/base.py`
- `apps/api/plane/app/views/analytic/project_analytics.py`
- `apps/api/plane/app/views/cycle/archive.py`
- `apps/api/plane/app/views/cycle/base.py`
- `apps/api/plane/app/views/issue/archive.py`
- `apps/api/plane/app/views/module/archive.py`
- `apps/api/plane/app/views/module/base.py`
- `apps/api/plane/app/views/workspace/base.py`
- `apps/api/plane/app/views/workspace/cycle.py`
- `apps/api/plane/app/views/workspace/module.py`
- `apps/api/plane/app/views/workspace/user.py`
- `apps/api/plane/bgtasks/dummy_data_task.py`
- `apps/api/plane/bgtasks/export_task.py`
- `apps/api/plane/bgtasks/issue_automation_task.py`
- `apps/api/plane/bgtasks/notification_channel_task.py`
- `apps/api/plane/bgtasks/notification_task.py`
- `apps/api/plane/db/models/draft.py`
- `apps/api/plane/db/models/exporter.py`
- `apps/api/plane/db/models/importer.py`
- `apps/api/plane/db/models/issue.py`
- `apps/api/plane/db/models/module.py`
- `apps/api/plane/db/models/state.py`
- `apps/api/plane/space/utils/grouper.py`
- `apps/api/plane/utils/analytics_plot.py`
- `apps/api/plane/utils/cycle_transfer_issues.py`
- `apps/api/plane/utils/filters/converters.py`
- `apps/api/plane/utils/grouper.py`
- `apps/api/plane/utils/issue_blocking.py`
- `apps/api/plane/utils/issue_filters.py`
- `apps/api/plane/utils/notifications/bale_commands.py`
- `apps/api/plane/utils/openapi/examples.py`
- `apps/api/plane/utils/openapi/parameters.py`
- `apps/api/plane/utils/order_queryset.py`

## پیوست ب: فایل‌های frontend برای بازبینی

- `apps/space/components/issues/issue-layouts/properties/cycle.tsx`
- `apps/space/helpers/issue.helper.ts`
- `apps/space/helpers/state.helper.ts`
- `apps/space/types/issue.d.ts`
- `apps/web/app/(all)/[workspaceSlug]/(projects)/profile/[userId]/page.tsx`
- `apps/web/app/(all)/[workspaceSlug]/(projects)/projects/(detail)/[projectId]/cycles/(detail)/header.tsx`
- `apps/web/components/analytics/overview/active-project-item.tsx`
- `apps/web/components/analytics/work-items/created-vs-resolved.tsx`
- `apps/web/components/common/quick-actions-helper.tsx`
- `apps/web/components/core/sidebar/progress-stats/state_group.tsx`
- `apps/web/components/cycles/active-cycle/cycle-stats.tsx`
- `apps/web/components/cycles/active-cycle/progress.tsx`
- `apps/web/components/cycles/analytics-sidebar/issue-progress.tsx`
- `apps/web/components/cycles/analytics-sidebar/progress-stats.tsx`
- `apps/web/components/cycles/analytics-sidebar/sidebar-details.tsx`
- `apps/web/components/cycles/analytics-sidebar/sidebar-header.tsx`
- `apps/web/components/cycles/list/cycle-list-item-action.tsx`
- `apps/web/components/cycles/list/root.tsx`
- `apps/web/components/exporter/column.tsx`
- `apps/web/components/exporter/single-export.tsx`
- `apps/web/components/issues/issue-detail-widgets/sub-issues/title.tsx`
- `apps/web/components/issues/issue-layouts/empty-states/cycle.tsx`
- `apps/web/components/issues/issue-layouts/filters/applied-filters/state-group.tsx`
- `apps/web/components/issues/issue-layouts/filters/header/filters/state-group.tsx`
- `apps/web/components/issues/issue-layouts/quick-action-dropdowns/all-issue.tsx`
- `apps/web/components/issues/issue-layouts/quick-action-dropdowns/cycle-issue.tsx`
- `apps/web/components/issues/issue-layouts/quick-action-dropdowns/issue-detail.tsx`
- `apps/web/components/issues/issue-layouts/quick-action-dropdowns/module-issue.tsx`
- `apps/web/components/issues/issue-layouts/quick-action-dropdowns/project-issue.tsx`
- `apps/web/components/issues/issue-layouts/roots/cycle-layout-root.tsx`
- `apps/web/components/issues/issue-layouts/utils.tsx`
- `apps/web/components/issues/preview-card/date.tsx`
- `apps/web/components/issues/preview-card/root.tsx`
- `apps/web/components/modules/analytics-sidebar/issue-progress.tsx`
- `apps/web/components/modules/analytics-sidebar/progress-stats.tsx`
- `apps/web/components/modules/analytics-sidebar/progress-summary.tsx`
- `apps/web/components/modules/analytics-sidebar/root.tsx`
- `apps/web/components/modules/module-card-item.tsx`
- `apps/web/components/modules/module-list-item.tsx`
- `apps/web/components/profile/overview/state-distribution.tsx`
- `apps/web/components/profile/overview/workload.tsx`
- `apps/web/components/profile/sidebar.tsx`
- `apps/web/components/project-states/create-update/create.tsx`
- `apps/web/components/project-states/create-update/form.tsx`
- `apps/web/components/project-states/group-item.tsx`
- `apps/web/components/project-states/group-list.tsx`
- `apps/web/components/project-states/state-item.tsx`
- `apps/web/components/project-states/state-list.tsx`
- `apps/web/helpers/dashboard.helper.ts`
- `apps/web/store/cycle.store.ts`
- `apps/web/store/state.store.ts`
- `packages/blocks/src/icons/cycle/helper.tsx`
- `packages/blocks/src/icons/module/module-status-icon.tsx`
- `packages/blocks/src/icons/state/helper.tsx`
- `packages/blocks/src/progress/progress.test.tsx`
- `packages/blocks/src/property-select/state-select.tsx`
- `packages/constants/src/analytics/common.ts`
- `packages/constants/src/chart.ts`
- `packages/constants/src/cycle.ts`
- `packages/constants/src/dashboard.ts`
- `packages/constants/src/module.ts`
- `packages/constants/src/project.ts`
- `packages/constants/src/state.ts`
- `packages/types/src/analytics.ts`
- `packages/types/src/cycle/cycle.ts`
- `packages/types/src/dashboard.ts`
- `packages/types/src/epics.ts`
- `packages/types/src/importer/index.ts`
- `packages/types/src/issues.ts`
- `packages/types/src/issues/issue.ts`
- `packages/types/src/module/modules.ts`
- `packages/types/src/project/projects.ts`
- `packages/types/src/state.ts`
- `packages/types/src/users.ts`
- `packages/types/src/workspace.ts`
- `packages/utils/src/cycle.ts`
- `packages/utils/src/distribution-update.ts`
- `packages/utils/src/module.ts`
- `packages/utils/src/work-item-filters/configs/filters/state.ts`
- `packages/utils/src/work-item/base.ts`
- `packages/utils/src/work-item/state.ts`
