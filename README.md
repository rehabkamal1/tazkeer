# تذكير (Tazkeer) — جدولك.. في موعده

تطبيق ويب تقدمي (PWA) متعدد المستخدمين لجدولة المحاضرات والتذكير بها، بواجهة عربية كاملة (RTL) ودعم للوضع الفاتح والداكن.

## نطاق المرحلة الأولى (Phase 1)
- الهوية البصرية ونظام التصميم (Primary `#7657E8`، Secondary `#A78BFA`، Background `#F8F7FC`، Surface `#FFFFFF`، Dark `#25213A`، Accent `#FFC83D`).
- الصفحة الترحيبية (Landing Page) مع الشعار والتعريف والمميزات.
- نظام مصادقة حقيقي عبر **Supabase Auth**:
  - إنشاء حساب جديد + التحقق من البريد الإلكتروني + إنشاء الملف الشخصي تلقائياً.
  - تسجيل الدخول + تذكر الجلسة + إظهار/إخفاء كلمة المرور + رسائل خطأ عربية واضحة.
  - استعادة كلمة المرور + صفحة تعيين كلمة مرور جديدة.
  - معالجة انتهاء الجلسة وحماية المسارات (`ProtectedRoute` / `GuestRoute`).
- هيكل لوحة التحكم المتجاوب (شريط جانبي لسطح المكتب + قائمة وتنقل سفلي للجوال + قائمة الملف الشخصي + تبديل الوضع + تسجيل الخروج) مع حالات الفراغ للجدول والمحاضرات.
- أساسيات صفحة الملف الشخصي (قراءة وتحديث الاسم الكامل والمنطقة الزمنية).
- جدول `public.profiles` مع سياسات أمان الصفوف (**Row Level Security**) ومحفز إنشاء الملف الشخصي تلقائياً.
- أساسيات **PWA**: Manifest عربي، أيقونات متعددة المقاسات، Service Worker، وصفحة عدم الاتصال `offline.html`.

## نطاق المرحلة الثانية (Phase 2)
- جداول `public.subjects` و`public.lectures` مع الفهارس والقيود (`end_at > start_at`) وسياسات **Row Level Security** الصارمة لكل مستخدم.
- إدارة كاملة للمحاضرات والمواد الدراسية (CRUD): إضافة، تعديل، حذف مع تأكيد، عرض التفاصيل، زر الانضمام الآمن لرابط المحاضرة، البحث والتصفية والترقيم.
- نظام المحاضرات المتكررة (`none`, `daily`, `weekly`, `biweekly`, `custom_weekdays` وتاريخ انتهاء مخصص) عبر `recurrence_group_id` وبنية JSON موثّقة في `recurrence_rule`، مع إمكانية حذف محاضرة واحدة أو السلسلة بالكامل دون التأثير العشوائي عند التعديل الفردي.
- تقويم تفاعلي متجاوب بأوضاع العرض (شهري / أسبوعي / يومي) يراعي المنطقة الزمنية للمستخدم (الافتراضي `Africa/Cairo`) ويعالج تداخل المحاضرات بأعمدة متجاورة.
- لوحة تحكم متصلة ببيانات Supabase الحقيقية (إحصائيات، محاضرات اليوم، المحاضرات القادمة، العدّ التنازلي للمحاضرة القادمة، وأحدث المحاضرات).

## نطاق المرحلة الثالثة (Phase 3)
- تحديث شامل للتصميم (2026 Premium SaaS): لوحة ألوان محدّثة (`#7251E8`, `#4930A8`, `#B9A5FF`, `#F7F5FC`, `#FFFFFF`, `#211B35`, `#F5C76A`)، تقويم بواجهة زجاجية وشريط جانبي للتقويم المصغّر وتقدّم المواد والمحاضرة القادمة، ووضع فاتح وداكن مصقولان.
- نظام التذكيرات الذكية (60 / 30 / 10 دقائق قبل المحاضرة، عند البدء، متابعة بعد 10 دقائق، فترات مخصصة، وتخصيص على مستوى كل محاضرة).
- جداول `user_notification_settings`, `push_subscriptions`, `notification_jobs`, `user_notifications` مع RLS، ومحفّزات مزامنة تلقائية عند إنشاء/تعديل/إلغاء المحاضرات، ودالة `claim_due_notification_jobs` الذرية الآمنة (`FOR UPDATE SKIP LOCKED`) ودالة `snooze_lecture_reminder`.
- دوال Supabase Edge Functions لإرسال Web Push القياسي عبر VAPID (`dispatch-reminders`, `send-test-notification`, `snooze-reminder`) مع جدولة `pg_cron` كل دقيقة.
- Service Worker مخصص (`src/sw.ts` عبر `injectManifest`) يستقبل أحداث `push` و`notificationclick` (انضمام مباشر، تأجيل 10 دقائق، تجاهل، والانتقال إلى `/lectures/:id`).
- مركز الإشعارات وإدارة الأجهزة المتعددة والإشعار التجريبي في `/notifications`.

## نطاق المرحلة الرابعة (Phase 4 — لوحة الإدارة)
- نظام صلاحيات قائم على الأدوار (**RBAC**): `user`، `admin`، `super_admin` في جدول `public.user_roles` محمي بسياسات RLS غير متداخلة ودوال `SECURITY DEFINER`.
- مسارات الإدارة المحمية: `/admin/login`، `/admin`، `/admin/users`، `/admin/lectures`، `/admin/notifications`، `/admin/settings`، `/admin/audit-logs`.
- دوال الخادم الآمنة (`admin-data` و`admin-actions`) للتحقق الصارم من الصلاحيات وإيقاف/تفعيل الحسابات عبر Supabase Auth Admin API وتسجيل سجل تدقيق غير قابل للتعديل (`admin_audit_logs`).
- إحصائيات ورسوم بيانية تفاعلية حقيقية، إدارة المستخدمين والأدوار، فحص المحاضرات مع حماية الروابط الخاصة، مراقبة الإشعارات وإعادة المحاولة الآمنة، وإعدادات المنصة ووضع الصيانة.

## متغيرات البيئة المطلوبة

انسخ `.env.example` إلى `.env` وأضف بيانات مشروع Supabase الحقيقي:

```bash
cp .env.example .env
```

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-public-key
```

> **تنبيه أمني:** لا تضع مفتاح `service_role` في ملفات الواجهة الأمامية مطلقاً.

## إعداد قاعدة البيانات (Supabase SQL Migration)

نفّذ الملفات التالية بالترتيب داخل **Supabase SQL Editor** أو عبر Supabase CLI:

1. `supabase/migrations/20261219000001_create_profiles.sql`
2. `supabase/migrations/20261219000002_create_subjects_and_lectures.sql`
3. `supabase/migrations/20261219000003_create_notifications_system.sql`
4. `supabase/migrations/20261219000004_setup_notification_cron.sql` (بعد تفعيل `pg_cron` و`pg_net` وحفظ أسرار Vault)
5. `supabase/migrations/20261219000005_create_admin_platform.sql`

## تعيين أول مدير عام (Super Admin Bootstrap)

1. أنشئ حسابك بشكل طبيعي من `/register` وفعّل بريدك الإلكتروني.
2. انسخ `User UID` الخاص بك من **Supabase Dashboard → Authentication → Users**.
3. نفّذ الأمر التالي **مرة واحدة فقط** داخل **Supabase SQL Editor**:

```sql
SELECT public.bootstrap_first_super_admin('ضع-هنا-USER-UUID-الخاص-بك');
```

> لا يمكن استدعاء هذه الدالة من الواجهة الأمامية مطلقاً، وترفض العمل تلقائياً إذا كان هناك مدير عام مسجّل بالفعل.

## إعداد مفاتيح VAPID و Edge Functions

```bash
# 1. توليد مفاتيح VAPID و CRON_SECRET
npm run vapid:generate

# 2. إضافة الأسرار في Supabase (لا تضع المفتاح الخاص في .env أبداً)
supabase secrets set VAPID_PUBLIC_KEY="..." VAPID_PRIVATE_KEY="..." VAPID_SUBJECT="mailto:support@tazkeer.app" CRON_SECRET="..."

# 3. نشر الدوال
supabase functions deploy dispatch-reminders --no-verify-jwt
supabase functions deploy send-test-notification
supabase functions deploy snooze-reminder
supabase functions deploy admin-data
supabase functions deploy admin-actions
```

وفي لوحة تحكم Supabase تأكد من إضافة الروابط التالية ضمن **Authentication → URL Configuration → Redirect URLs**:
- `http://localhost:5173/auth/callback`
- `http://localhost:5173/reset-password`
- وروابط النطاق الإنتاجي عند النشر.

## أوامر التشغيل والبناء والاختبار

```bash
npm install
npm run dev      # تشغيل بيئة التطوير
npm test         # تشغيل الاختبارات الآلية (Vitest)
npm run lint     # فحص جودة الكود (ESLint)
npm run build    # فحص TypeScript وبناء نسخة الإنتاج + PWA
npm run preview  # معاينة نسخة الإنتاج محلياً
```
