# TezWallet · Cloudflare Workers va D1

Bu alohida yopiq simulyator. GitHub Pages dagi sayt va brauzerdagi hisoblar o‘zgarmaydi. Yangi hisoblar D1 bazasida yuritiladi. Bank o‘tkazmasi va haqiqiy savdo mavjud emas. Karta namunasi 0000 bilan boshlanadi. Bozor ma’lumoti tashqi xizmatga bog‘liq.

1. Cloudflare Workers Builds da loyiha nomi tezwallet-github-io. Cloudflare Access barcha trafik uchun yoqilsin. Yopiq sinovda faqat ishonchli hisob a’zolariga ruxsat bering. Preview builds ni o‘chiring.
2. GitHub tarmog‘i tw-d1. Standart main orqali birinchi marta ulaganda Build command maydoniga quyidagini kiriting.

```sh
git clone --depth 1 --branch tw-d1 https://github.com/Tezwallet/tezwallet.github.io.git tw-release
```

3. Deploy command maydoniga quyidagini kiriting.

```sh
cd tw-release/cloudflare && npx --yes wrangler@4 deploy
```

4. Workers Build sozlamasidagi Path / bo‘lib qoladi. D1 uchun DB nomli binding avtomatik yaratilishi uchun deploy tokenida D1 yozish huquqi kerak. Yangi baza ishlating. Birinchi so‘rovda jadvallar yaratiladi.
5. Worker → Settings → Variables and Secrets da Secret turini tanlang. ADMIN_CODE nomiga 12–96 belgili yangi shaxsiy kodni kiriting va saqlab deploy qiling. Kodni GitHub yoki Build command ichiga yozmang. Birinchi admin kirish urinishida server dastlabki koddan hosil qilingan xeshni D1 ga saqlaydi. Keyingi almashtirish panel orqali bajariladi. ADMIN_CODE ni almashtirish avval saqlangan kodni bekor qilmaydi.
6. Worker manzilida / orqali ism va yangi kod bilan ro‘yxatdan o‘ting, berilgan ID ni saqlang. /admin orqali alohida kiring. Boshqa qurilmada aynan shu Worker manzilini oching. Kirish uchun Cloudflare Access talab etiladi.
7. Keyingi avtomatik yangilanishlarga o‘tishda Workers Settings → Build → Branch control da tw-d1 ni tanlang va Build command ni bo‘shating. Deploy command ni cd cloudflare && npx --yes wrangler@4 deploy qilib almashtiring.
8. Node 24 muhitida cloudflare papkasida node test.mjs bilan mahalliy tekshiruvni ishga tushiring. Test bazasi xotirada ishlaydi va bozor narxlari test uchun beriladi.
