# خطوات الشغل والحركات التقنية

## الخطوات من البداية للنهاية
1. **مجلد جديد:** `cp -r Designs/_template Designs/<اسم-البزنس>`
2. **البحث:** موقعهم، والمتجر، وقوقل مابس، والسوشال، والأخبار. سجّل كل شي بـ `README.md`.
   - إذا موقعهم Shopify، بتلاقي الأسعار والمواصفات على `https://<الموقع>/products/<handle>.json`.
3. **الصور:** نزّل صورهم الرسمية على `source-photos/`.
4. **الموقع:** ابلش من نسخة من `Designs/fresh-bourbon/site` وعدّل عليها:
   - **التقنيات:** GSAP + ScrollTrigger + SplitText، وLenis للسكرول الناعم، وThree.js للثري دي.
   - **الخطوط:** Cormorant Garamond للعناوين، وManrope للنص.
5. **صور المنتجات بستايل ستوديو:**
   - القصّ بـ rembg:
     ```bash
     pip install "rembg[cpu]"
     python3 -c "from rembg import remove,new_session;from PIL import Image;s=new_session('isnet-general-use');remove(Image.open('in.jpg'),session=s).save('out.png')"
     ```
   - بعدها حط المقصوص بـ `source-photos/cutouts/` وشغّل `tools/product-shots/compose.py`. بيطلّع الخلفية الفخمة، والانعكاس، والظل، والحواف الذهبية.
6. **المعاينة بملف واحد:**
   ```bash
   python3 Designs/<اسم>/site/src/build-preview.py Designs/<اسم>/site Designs/<اسم>/deliverables/<اسم>-preview.html
   ```
   ⚠️ **لازم تكون أقل من 1MB**. إذا أكبر، تطبيق Claude عالآيفون بيفتحها ككود بدل ما يعرضها.
7. **السكرين شوتس:** السكربتات بـ `tools/screenshots/` (Playwright).
8. **فيديو قبل وبعد:** الأدوات بـ `tools/video/`:
   - `card.html`: البطاقات المتحركة (intro، before، after، split، end).
   - `rec.js`: بيسجّل كل المقاطع. وفي `after2.js` اللي بيسجّل مقطع الموقع الجديد بس.
   - `edit.py`: بيقصّ المقاطع وبيلزقهم مع انتقالات ناعمة (ffmpeg).
9. **عرض الأسعار:** انسخ `proposal/` وعدّل النصوص، وبعدها شغّل `python3 Designs/<اسم>/proposal/build.py`.
10. **احفظ:** `git add -A && git commit && git push`.

## مشاكل صارت معنا وحلولها
- **الملف بيفتح ككود عالآيفون:** حجمه أكبر من 1MB. صغّر الصور، أو استعمل النسخة الخفيفة بدون Three.js.
- **اللوقو ما بيطلع بالملف المحلي:** الـ CSS mask ما بيشتغل مع file:// بسبب CORS. استعمل `<img>` بصورة PNG ذهبية بدالها.
- **الزجاج بالثري دي باهت:** استبدلنا الزجاجة الثري دي بصورة حقيقية، وعملنا تأثير التعبئة بصورتين (فاضية ومليانة) مع `clip-path`.
- **مواقع محجوبة بالبيئة:** بيطلع طلب موافقة لتضيف الموقع (مثلاً freshbourbon.com).
