# My-os

[![Deploy My-os to GitHub Pages](https://github.com/Dhiakaddai01/My-os/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/Dhiakaddai01/My-os/actions/workflows/deploy-pages.yml)

**رابط الاختبار المباشر (GitHub Pages):**  
https://dhiakaddai01.github.io/My-os/

> يعمل الرابط بعد دفع هذا الفرع إلى المستودع وتفعيل **GitHub Pages** مرة واحدة من الإعدادات (الخطوات أدناه).

## نبذة عن المشروع
**My-os** نظام تشغيل شخصي يعمل بالكامل داخل المتصفح (SPA مبني بـ React 19 وVite 6 وTailwind CSS v4 وTypeScript)، ومتوافق مع شاشات الكمبيوتر والهاتف، ويدعم العربية (`RTL`) والإنجليزية (`LTR`) والمظهر الفاتح والداكن.

يضم النظام:
- مدير ملفات مع مجلدات، سلة مهملات، تراجع/إعادة، وسحب وإفلات ملفات من جهازك
- محرر ملاحظات مرتبط بنظام الملفات مع حفظ تلقائي
- مدير مهام وتقويم مواعيد
- طرفية تفاعلية تدعم الأنابيب (`|`) والسكريبتات (`run startup.sh`)
- آلة حاسبة مع سجل عمليات
- مدير النظام، مساحات عمل افتراضية، التصاق وتبليط النوافذ، ومركز إشعارات
- تخزين محلي عبر **IndexedDB** مع نسخ احتياطية ولقطات استعادة (تصدير/استيراد JSON)

## التشغيل المحلي
```bash
npm install
npm run dev
```

فحص الأنواع وبناء نسخة الإنتاج:
```bash
npm run lint
npm run build
```

## النشر التلقائي واليدوي عبر GitHub Pages
يحتوي المستودع على ملف Workflow في:
`.github/workflows/deploy-pages.yml`

- **النشر التلقائي:** عند كل `push` أو دمج في فرع `main` (أو `master`) يقوم GitHub تلقائياً بتثبيت الاعتماديات، وتشغيل فحص TypeScript (`npm run lint`)، وبناء المشروع بمسار المستودع (`/My-os/`)، ثم نشره إلى GitHub Pages.
- **حماية النشر:** إذا فشل فحص الأنواع أو البناء، يتوقف المسار ولا تُنشر نسخة غير صالحة، مع ظهور سبب الفشل في سجلات **Actions**.
- **النشر اليدوي:** افتح تبويب **Actions** ← اختر **Deploy My-os to GitHub Pages** ← اضغط **Run workflow**.

### إعداد مطلوب لمرة واحدة داخل GitHub
1. افتح **Settings** في المستودع.
2. انتقل إلى **Pages**.
3. تحت **Build and deployment → Source** اختر **GitHub Actions**.
4. ارفع التغييرات إلى الفرع الأساسي أو شغّل **Run workflow** يدوياً، وبعد اكتماله ستجد الرابط العام مفعّلاً هنا: `https://dhiakaddai01.github.io/My-os/`.

## ملاحظة تقنية حول GitHub Pages
يعمل **My-os** بالكامل من جهة المتصفح ولا يحتاج إلى خادم خلفي أو مفاتيح سرية، لذلك تعمل **جميع** وظائفه (بما في ذلك IndexedDB، والبحث عبر Web Worker، والتخزين والنسخ الاحتياطي، والخلفيات المضمنة) على GitHub Pages دون أي قيود. البيانات محفوظة محلياً لكل متصفح/جهاز على حدة.