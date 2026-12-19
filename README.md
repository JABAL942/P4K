# Vito Design Studio: مواقع فخمة

<img src="brand/vito-logo-web.webp" width="180" alt="Vito Design Studio">

- **الستوديو:** Vito Design Studio
- **الإيميل:** vitodesignky@gmail.com

هون أرشيف الستوديو كله: كل بزنس اشتغلنا عليه، وطريقة شغلنا، وأسعارنا.
**القاعدة رقم 1:** أي شغل لأي بزنس بيتحفظ هون وبينرفع على GitHub، فما بيضيع ولا اشي.

## ترتيب المجلدات

```
P4K/
├── README.md                    ← هاد الملف (ابلش منه)
├── brand/                       ← لوقو الستوديو (الأصلي، ونسخة شفافة، ونسخ للويب)
├── playbook/                    ← طريقة الشغل والبيع (لكل البزنسات)
│   ├── packages-and-pricing.md  ← الباقات والأسعار والإضافات والاشتراكات الشهرية والشروط
│   ├── sales-playbook.md        ← كيف تعرض الشغل وتبيعه، والرد على الاعتراضات
│   ├── workflow.md              ← خطوات الشغل من اختيار البزنس للتسليم، مع الحركات التقنية
│   ├── delivery.md              ← بعد ما الزبون يوافق: الدومين، والمتجر، والإطلاق، والتسليم
│   └── free-luxury-web-resources.md ← مصادر مجانية للمواقع الفخمة
└── Designs/                     ← مجلد لكل بزنس باسمه
    ├── _template/               ← انسخه لما تبلش بزنس جديد
    └── fresh-bourbon/           ← Fresh Bourbon Distilling Co. (لكسنتون)
```

## جوّا مجلد كل بزنس

```
Designs/<اسم-البزنس>/
├── README.md        ← ملف البزنس: معلوماته، شو عملنا، الروابط، الحالة، الخطوات الجاية
├── site/            ← الموقع نفسه (الكود)
├── deliverables/    ← اللي بنبعته للزبون: المعاينة بملف واحد، الفيديوهات، صفحة العرض
├── proposal/        ← عرض الأسعار (إنجليزي للزبون، وعربي إلنا)
├── source-photos/   ← صورهم الأصلية والصور المقصوصة
└── tools/           ← السكربتات اللي استعملناها (الفيديو، صور المنتجات، السكرين شوت)
```

## قائمة البزنسات

| البزنس | المدينة | الحالة | الباقة المقترحة | الملف |
|---|---|---|---|---|
| Fresh Bourbon Distilling Co. | Lexington, KY | الكونسبت جاهز، ناطر الإرسال | Signature، $2,500 | [Designs/fresh-bourbon](Designs/fresh-bourbon/README.md) |
| Joe Rosenberg Jewelers | Lexington, KY | موقع كامل 9 صفحات | مستوى $15,000 | [Designs/joe-rosenberg](Designs/joe-rosenberg/README.md) |

## لما تبلش بزنس جديد
1. انسخ القالب: `cp -r Designs/_template Designs/<اسم-البزنس>` (حروف صغيرة مع شرطات، مثلاً `blue-door-bakery`).
2. عبّي ملف `README.md` جوّا المجلد أول بأول.
3. امشِ على الخطوات اللي بملف `playbook/workflow.md`.
4. زيد سطر للبزنس بالجدول اللي فوق.
