# إجابات «أمان البيانات» (Data safety)

في Play Console ← **Policy ← App content ← Data safety**. الإجابات دي مطابقة للي التطبيق بيعمله فعلاً.

## Data collection and security
| السؤال | الإجابة |
|---|---|
| Does your app collect or share any of the required user data types? | **No** |
| Is all of the user data collected by your app encrypted in transit? | (مش هيظهر لو اخترت No) |
| Do you provide a way for users to request that their data is deleted? | (مش هيظهر لو اخترت No) |

### ليه «No»؟
تعريف جوجل لـ «جمع البيانات» هو إن البيانات **تتبعت من الجهاز** للمطوّر أو لطرف تالت.
- كل بيانات سعراتي (الأكل، الوزن، النشاط، الخطوات، الوزن من Health Connect) **بتفضل على الموبايل** ومبتتبعتش لأي سيرفر.
- مفيش حساب ولا إعلانات ولا أدوات تحليلات (Analytics).
- **الباركود:** لما المستخدم يمسح منتج مش محفوظ، رقم الباركود بس بيتبعت لـ Open Food Facts عشان يجيب بيانات المنتج. رقم الباركود مش بيانات شخصية ومش مربوط بالمستخدم. لو عايز تبقى أحرص، تقدر تختار:
  - Yes ← App activity ← **Other actions** ← Collected، Not shared، **Processed ephemerally**، Optional، الغرض: **App functionality**.
- **النسخة الاحتياطية والتصدير:** المستخدم هو اللي بيختار يحفظ الملف أو يبعته، والتطبيق مبيبعتش حاجة لوحده.

## Health Connect
التطبيق بيقرا **الخطوات والوزن** بس، ولما المستخدم يدوس الزرار بس، ومبيكتبش حاجة. دي «بيانات صحية» بس **مبتخرجش من الموبايل**، فمش «Collected» بتعريف جوجل. هتجاوب على أسئلتها في استمارة Health Connect (شوف `health-connect.md`).
