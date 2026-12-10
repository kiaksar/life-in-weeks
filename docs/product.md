# Life in Weeks product specification

The planner maps a life into birth-anchored weeks and connects those weeks to a civil-date agenda. The initial experience uses Persian, right-to-left layout, the Solar Hijri (Jalali) calendar, and Saturday as the first weekday. Interface language, display calendar, and first weekday are independent preferences.

## Routes and integration

| URL | Named export and inputs | User-facing destination |
| --- | --- | --- |
| `/` | `LifeGridPage()` | «هفته‌های زندگی» |
| `/onboarding` | `OnboardingPage()` | «شروع برنامه‌ریزی» |
| `/month/:year/:month` | `LifeMonthPage({ year, month })` | «ماه {ماه} از سال {سال} زندگی» |
| `/week/:date` | `AgendaWeekPage({ date })` | «برنامهٔ هفته» |
| `/day/:date` | `AgendaDayPage({ date })` | «برنامهٔ روز» |
| `/settings` | `SettingsPage()` | «تنظیمات» |
| All application screens | `ClockWidget()` | «ساعت و یادآورها» |

Route adapters pass integer `year` and `month` values and canonical Gregorian `YYYY-MM-DD` date strings as `date`. Life years and months are one-based. The life month range is 1–13 and the year range is 1 through the active profile's lifespan. A day URL represents that precise date. A week URL represents the seven dates from its exact anchor date through anchor + 6. The global «برنامهٔ هفته» link computes the current local civil week anchor with the selected first weekday. A life-month row links to the first chronological date in its birth-anchored week. Previous/next week changes the anchor by exactly seven days. First-weekday changes rotate the columns of an open week without altering the interval in its URL. Previous/next month crosses year boundaries and stops at the active lifespan boundary. Day/week views can show dates outside the life-grid horizon.

The active profile comes from application state. With no active profile, protected routes enter onboarding. Finishing onboarding activates the saved profile and opens the life grid. Invalid routes and out-of-range life months present «این نما در دسترس نیست» with «بازگشت به هفته‌های زندگی». Browser history restores the prior route. The clock opens a drawer from the header and returns focus to its trigger on close.

Use the visible action label as the accessible name. For repeated icon controls, include the item title or date in the name as shown below. Expose pressed, checked, mixed and current states through the appropriate control semantics. Confirmations preserve keyboard focus within the dialog until closed and return focus to the control that opened it.

## Calendar invariant

- The birth date is day zero in the device's civil calendar. Count civil dates independently of daylight-saving changes. For civil day offset `d >= 0`, the zero-based life week is `w = floor(d / 7)`, the life year is `floor(w / 52) + 1`, and the life month is `floor((w % 52) / 4) + 1`. Life years span 364 days and life months span 28 days. A month starts at offset `(year - 1) * 364 + (month - 1) * 28`.
- Birth at `2024-03-20` displays as «۱ فروردین ۱۴۰۳» in Persian with Jalali selected. The date begins week 1 of year 1, and `2024-03-27` begins week 2. Offsets 27, 28, 363 and 364 respectively end month 1, begin month 2, end life year 1 and begin life year 2.
- For a lifespan of `L` years, `totalWeeks = L * 52` and `elapsedWeeks = clamp(floor(d / 7), 0, totalWeeks)`. «هفته‌های باقی‌مانده» equals total minus elapsed and includes an unfinished current week. The current marker exists only when `0 <= d < L * 364`. All weeks are elapsed after the horizon. «سن» is completed Gregorian civil age, by birth anniversary in the local civil date. A February 29 birth reaches its anniversary on March 1 in non-leap years. Age continues after the grid horizon.
- Date entry converts from the selected calendar and validates the real day, including leap days. Accept Persian and ASCII digits. Displaying another calendar, language, or first weekday preserves stored Gregorian ISO keys and scheduled wall-clock times. Refresh the local date at midnight and on resume or return to the foreground. Display date boundaries follow the device time zone. Clock world zones are display-only.
- Profile data, including task dates, routine completion, paint, ratings and reminders, is scoped by profile ID. Durable operations never rely on display strings for identity. Life-grid paint and ratings use life indices, so a birth-date correction keeps those markings on the same life indices and updates the dates they represent.

## Life grid and onboarding

- The three onboarding steps collect «نام و تصویر پروفایل», «تاریخ تولد» and «طول عمر برنامه‌ریزی‌شده». A trimmed name and a valid birth date through today are required. The avatar can be selected or supplied by the user, and initials are available as a fallback. Lifespan is a whole number from 40 to 120 with 90 preselected. «قبلی», «ادامه» and «ساخت پروفایل» keep entered values while stepping back and forward. Explain invalid values next to their fields, for example «تاریخ تولد نمی‌تواند بعد از امروز باشد».
- Each life-year row has 52 dots in 13 groups of four. Display «سن», «هفته‌های گذشته» and «هفته‌های باقی‌مانده». Distinguish past, current and future by accessible state and a visible cue. Offer «دسته‌های ۵ ساله» and «دسته‌های ۱۰ ساله» without changing any week positions. Save one rating from 1 to 5 per five-year band with «امتیاز سال‌های {شروع} تا {پایان}» and allow clearing it. Ten-year grouping still exposes the two separate five-year ratings.
- In browse mode, a dot opens its containing life month. Its accessible name includes the life year, the week within that year and its state, for example «سال ۳۲ زندگی، هفتهٔ ۸، هفتهٔ جاری». «رنگ‌آمیزی هفته‌ها» enters editing. Choose a color or «پاک‌کن», then select weeks with a mouse, touch or keyboard. Pointer dragging applies the selected brush to each visited week. With keyboard focus, arrow keys move through the grid in the visually indicated direction and Enter or Space applies the brush. «ثبت تغییرات» saves the pending marks and «لغو» discards them. Editing a dot leaves the route open. Erasing restores the underlying past, current or future styling. Focus and state remain clear without relying on color.
- «چاپ جدول زندگی» produces one A4 portrait page at any supported length, including all 120 rows, 52 dots per row, labels and legend. Print preserves the selected grouping and committed colors. Navigation, editing controls and the clock drawer are absent from print.

## Life month

- Render the exact 28 dates of the selected life month in a 4 × 7 table. Each row owns seven consecutive chronological dates starting at the appropriate birth-anchored week. Place each date under its actual weekday column, starting with Saturday at the leading edge by default (right edge in Persian). Changing the first weekday rotates columns in place. A row may wrap visually when its chronological first weekday differs from the calendar's first column, while the row's stored anchor and each date stay fixed.
- Each date shows its full accessible date and a compact summary with up to five total tasks and scheduled routines. Timed entries come first by ascending time. Preserve stable ordering for ties and untimed entries. Show completion and «نمایش {تعداد} مورد دیگر» when more exist. A date heading or the overflow link opens that date's agenda. The row heading «برنامهٔ هفتهٔ {شماره}» opens the exact seven-date week. Mark today and de-emphasize past dates without disabling actions.
- Provide distinct controls «افزودن کار برای {تاریخ}» and «افزودن کار تکراری از {تاریخ}». Prefill the selected date for the task or the routine start date and weekday. Each summary has its own completion control. Quick actions stay on the month route and update counts and summaries immediately after saving. Whole-cell navigation must leave those controls usable and must not intercept their click, tap or keyboard activation.
- «چاپ برنامهٔ ماه» produces a single A4 landscape page with all 28 date cells, headings and compact summaries. Apply the same five-entry cap and overflow counts to print so dense days fit.

## Agenda

- Week view presents its seven dates and their progress. Day view presents all tasks and due routines for its ISO date. Allow adding, editing and deleting tasks, task groups and routine templates from the agenda. A task has a title, one required date, optional time and optional group. The week editor selects the target date from its represented interval by default. A day editor begins on its current date, and an explicit date change moves the task. Week/day are date views over the same records. Groups are named and profile-scoped. Deleting a group after confirmation ungroups its tasks and preserves them.
- Use «افزودن کار», «ویرایش کار», «حذف کار», «افزودن گروه», «ویرایش گروه», «حذف گروه», «افزودن زیرکار» and «افزودن کار تکراری». A task and each subtask can have subtasks at any depth. Checking or unchecking a parent applies the state to its subtree. Changing one descendant updates its ancestors. Show unchecked when none are complete, checked when all are complete, and an accessible mixed state when only some are complete. Deleting a node removes its subtree after confirmation. Daily progress is complete top-level tasks plus complete due routines divided by the combined total. Each partially complete tree counts as one incomplete task. An empty day displays «کاری برای این روز ثبت نشده است».
- Sort timed entries ascending by wall-clock time, ahead of untimed entries. Ties and untimed entries retain durable creation order across refresh. Editing a title or a completion state preserves the order key. A bell is available on timed tasks and timed routine templates with the action names «فعال‌کردن یادآور {عنوان}» and «خاموش‌کردن یادآور {عنوان}». Removing the time disables its reminder.
- «تکرار کار» makes independent copies of a saved task on selected weekdays over 1–52 weeks. Show target dates and count before «ساخت نسخه‌ها». The window starts on the day after the source date and lasts exactly `weeks * 7` dates. The source date is excluded and each chosen weekday occurs once in each seven-day block. Require at least one weekday. Each copied task and descendant gets a fresh ID, copies task text, time, group and tree shape, and starts incomplete. Copies preserve the source bell preference. Editing or removing a copy affects only that dated copy.
- A routine template has a title, start date, at least one selected weekday, optional time and optional reminder. An occurrence is due on or after the start date when its weekday matches. «انجام شد» and «بازگرداندن به انجام‌نشده» update one occurrence keyed by template ID plus ISO date. «ویرایش کار تکراری» edits the schedule/template, preserving recorded completion keys for dates already marked. «حذف کار تکراری» confirms deletion of the template and its completion records. A task copy and a routine template appear as distinct kinds of agenda entry.

## Clock and reminders

- The header shows the current digital time with the device's local time zone. «ساعت و یادآورها» opens the drawer with «ساعت جهانی», «شمارش معکوس», «زمان‌سنج» and «یادآورها». Clock zones can be added and removed and display their actual current zone time, including timezone rule changes. Zone selections persist on reload. Countdown supports entering a positive duration, «شروع», «مکث», «ادامه» and «بازنشانی». Stopwatch provides the same timing controls and «ثبت دور» to capture split and cumulative elapsed time.
- Make elapsed time depend on anchors and accumulated paused time. A delayed tick, throttled tab, or resumed device measures the correct value. Countdown stops at zero and completes once per run. Clock and drawer interaction must never change task dates.
- The reminder list contains due timed tasks and routine occurrences with an enabled bell, plus a completed countdown. Provide an in-app alert and allow sound and browser notifications to be enabled independently through user-initiated controls «فعال‌کردن صدا» and «فعال‌کردن اعلان مرورگر». A denied or unsupported browser request shows its status and leaves in-app reminders available. No permission prompts occur on page load. Audio uses device/browser support after it is enabled.
- «بستن یادآور» dismisses an occurrence without completing the task. «یادآوری دوباره بعد از ۵ دقیقه» defers that occurrence for five minutes from the current instant. Deduplicate original delivery and each snooze cycle by occurrence. Reconcile on load, resume, local date rollover, profile switch and edits to date/time, bell, completion or deletion. A restart can surface previously undelivered due items on the current local date, along with still-pending explicit snoozes. A successfully delivered item stays in the drawer until dismissed, snoozed, completed, deleted or invalidated. Completing an item cancels its pending alert. State is profile-scoped, including dismissals and snoozes. Display «برای دریافت یادآورها، برنامه باید در مرورگر باز باشد».

## Settings and backup

- «ظاهر» offers light, dark and device themes. «زبان» offers «فارسی» and «English» and determines text, numerals and application direction. «تقویم» offers «هجری خورشیدی» and «میلادی». «اول هفته» chooses the visual first weekday and top-level week anchor. A language change alone preserves the calendar preference, and a calendar change alone preserves the language and direction.
- «پروفایل‌ها» offers creation, switching, editing and confirmed deletion. Switching profiles refreshes the grid, agenda and reminder list together. A month URL uses the active profile's life indices and opens the unavailable view if the new lifespan excludes those indices. Date routes keep their ISO date on switch and display the selected profile's records. Editing a profile can shorten its lifespan after showing «هفته‌های بیرون از بازه در جدول نمایش داده نمی‌شوند» and the affected year range. Hidden paint and ratings return if the lifespan is restored. Dated agenda records remain accessible through the agenda.
- «ساخت پروفایل از ابتدا» reopens onboarding while retaining existing profiles. Leaving the flow returns to the previous profile when one is active. «پاک‌کردن همهٔ داده‌ها» requires explicit confirmation with the affected scope visible, clears all local app data and returns to onboarding. Deleting an individual profile affects only that profile. Deleting the last profile opens onboarding.
- «دریافت نسخهٔ پشتیبان» exports a versioned JSON snapshot of user data for all profiles, including profile metadata, preferences, paint, ratings, agendas and durable reminder records. «بازیابی نسخهٔ پشتیبان» validates the full file and displays version, profile names/count, task/routine counts and the scope of replacement before «تأیید و جایگزینی داده‌ها». Cancel leaves the workspace intact. Reject invalid dates, dangling references and unsupported versions with an explanation. Replace data and select the imported active profile in one operation after confirmation. A failed import keeps the existing data and active profile.

## Acceptance checks

Each ID has one owner. The route and label names above form the common integration contract.

| ID | Owner | Observable check |
| --- | --- | --- |
| SHELL-01 | ASSEMBLE | A fresh load enters Persian RTL onboarding. Route parameters, direct links, browser Back, inaccessible routes and the clock drawer honor the route contract. |
| CAL-01 | CORE | Round-trip Jalali and Gregorian birth dates including leap-day validation. Verify day offsets 0, 6, 7, 27, 28, 363 and 364 and the exact lifespan endpoint. An ISO key stays stable across DST and preference changes. |
| CAL-02 | CORE | Completed civil age, calendar display, elapsed weeks, remaining weeks and current week follow the independent calculations. A leap-day anniversary, local midnight and resume give the expected results. |
| GRID-01 | GRID | Complete all three onboarding steps, reject invalid birth/lifespan input, preserve entries when stepping back and see 90 years of 52 dots grouped in fours by default. |
| GRID-02 | GRID | Switch 5/10-year groupings and persist independent five-year ratings. Browse a dot to its month. Use keyboard and touch to paint two dots, erase one, cancel a draft and separately confirm a draft. |
| GRID-03 | GRID | Print 120 rows at default A4 settings to exactly one portrait page and visually check row and dot boundaries, labels and legend. |
| MON-01 | MONTH | Start a life month on a non-Saturday. Verify 28 unique date keys and correct weekday placement after rotation. Follow a row to its original seven days and a cell to its precise date. |
| MON-02 | MONTH | Create a task and routine from separate quick actions. Add six summary entries, see five and an overflow of one, toggle completion and verify its effect without losing the month route. |
| MON-03 | MONTH | Print a dense month to one landscape A4 page with all four rows and 28 date cells visible. |
| AG-01 | AGENDA | Create, edit and delete groups and tasks in week/day views. Verify equal-time and untimed ordering after edit and refresh. Remove a group and verify its tasks survive. |
| AG-02 | AGENDA | Create a nested tree at least three levels deep. Verify partial ancestors, subtree toggles in both directions and confirmed subtree deletion. |
| AG-03 | AGENDA | Repeat a task with descendants across a month boundary by selecting weekdays and a week count. Verify independent IDs, incomplete copied trees, exclusion of the source and acceptance of 1 and 52 as valid endpoints. |
| AG-04 | AGENDA | Create a timed routine on two weekdays. Complete one dated occurrence, verify the other remains incomplete, edit the schedule and toggle the bell with keyboard access. |
| CLK-01 | CLOCK | Open clock drawer, inspect a local and an added world zone, record laps, and verify pause/resume and countdown expiration across a delayed tick or resume. |
| CLK-02 | CLOCK | Reach a task and routine due time with bells enabled. Verify one original delivery per occurrence, explicit permission requests, supported audio/browser delivery, in-app fallback on denial, five-minute snooze and dismissal across reload. |
| CLK-03 | CLOCK | Verify deletion, time edits, completion and profile switching remove invalid alerts. Verify resume reconciliation and a closed-browser limitation visible beside reminder controls. |
| SET-01 | SETTINGS | Change theme, language, calendar and first weekday independently. Verify dates and recorded completion survive the changes. |
| SET-02 | SETTINGS | Create and switch between profiles with overlapping dates. Verify isolation of all user data, restoration of markings after re-expansion, and distinct onboarding restart, profile deletion and confirmed full reset behavior. |
| SET-03 | SETTINGS | Export a populated snapshot, preview it, cancel, then import it and verify restored data. Try invalid dates, a dangling reference and an unsupported version. Each failure leaves the workspace intact. |
| QA-01 | QA-SPECS | Automate the main browser flow below. Assert Persian labels, ISO date identity, timed task order, descendant completion, progress and reload persistence. |
| QA-02 | BROWSER | Run the main flow in a browser and inspect keyboard focus, Persian RTL, mobile navigation, and the two A4 print previews. |

## Main browser flow

1. Start with empty storage. Complete Persian onboarding with an avatar or initials, a valid Jalali birth date and the prefilled 90-year lifespan.
2. Open a week dot, then a date heading in its life month. See the same civil date rendered in the day agenda.
3. Add an untimed task, then add a task titled «مطالعه», select a time and add the subtask «خواندن فصل اول». Verify that «مطالعه» appears first. Complete its subtask and check that the task is complete.
4. See daily progress increase. Return to the month and verify the completed task summary on the same date.
5. Refresh, reopen the same day and verify the Persian interface, exact date, task, subtask, completion and progress persist.
