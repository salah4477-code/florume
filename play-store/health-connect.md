# استمارة Health Connect (Health apps declaration)

جوجل بيراجع أي تطبيق بيطلب أذونات Health Connect. في Play Console ← **Policy ← App content ← Health apps** (أو **Health Connect permissions**)، اختار الأذونات واكتب السبب.

## الأذونات اللي التطبيق بيطلبها
| الإذن | النوع |
|---|---|
| `android.permission.health.READ_STEPS` | قراءة بس |
| `android.permission.health.READ_WEIGHT` | قراءة بس |

مفيش أي إذن كتابة، ومفيش أذونات تانية (اتشالت كلها من المانيفست واتأكدت منها في الـ APK).

## نوع التطبيق
**Fitness / Weight management** (متابعة السعرات والوزن).

## سبب استخدام كل إذن (انسخه)
**READ_STEPS**
```
سعراتي بيحسب السعرات اللي المستخدم حرقها في اليوم عشان يحدد هدفه اليومي من الأكل. لما المستخدم يدوس «هات خطوات اليوم من Health Connect» التطبيق بيقرا مجموع خطوات اليوم المفتوح بس، ويحوّلها لسعرات محروقة في نشاط «خطوات اليوم كله». القراءة بتحصل بطلب المستخدم بس، والرقم بيتحفظ على الموبايل ومبيتبعتش لأي حد.
Soraaty calculates the calories a user burns each day to set their daily food target. When the user taps "Get today's steps from Health Connect", the app reads the total step count for the selected day only and converts it into burned calories. Reading happens only on user request; the value stays on the device and is never transmitted.
```

**READ_WEIGHT**
```
التطبيق بيتابع وزن المستخدم كل 14 يوم عشان يحسب ميعاد وصوله لهدفه ويعدّل حرقه اليومي. لما المستخدم يدوس «هات وزنك من Health Connect» التطبيق بيقرا آخر وزن متسجل (من ميزان ذكي مثلاً) في آخر 30 يوم، ويحطه في خانة الوزن والمستخدم هو اللي بيحفظه. الوزن بيفضل على الموبايل ومبيتبعتش لأي حد.
The app tracks the user's weight to estimate when they will reach their goal and to update their daily energy needs. When the user taps "Get my weight from Health Connect", the app reads the most recent weight recorded in the last 30 days (e.g. from a smart scale) and fills it into the weight field; the user confirms saving it. The value stays on the device and is never transmitted.
```

## سياسة الخصوصية
- جوه التطبيق: «أنا ← الإعدادات ← سياسة الخصوصية»، وكمان شاشة Health Connect بتفتحها لما المستخدم يدوس «سياسة الخصوصية».
- رابط عام (مطلوب في الاستمارة): شوف خطوة GitHub Pages في `README.md`.

## فيديو (ممكن يطلبوه)
جوجل أحياناً بيطلب فيديو قصير بيوضح استخدام الإذن. صوّر شاشة الموبايل وانت بتدوس «هات خطوات اليوم» وبعدين «هات وزنك»، وارفعه على YouTube كـ Unlisted.
