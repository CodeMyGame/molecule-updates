---
module: मेनू और QR स्टूडियो
route: /menu
---

## मेनू कैटेगरी और डिश (Short Code, Veg/Non-Veg, Limited Stock) कैसे जोड़ें
id: menu-categories-items

1. बाईं तरफ से **Menu** खोलें (कम/खत्म स्टॉक वाली डिश तुरंत देखने के लिए ऊपर **Low Stock** या **Out of Stock** पिल दबाएं)।
2. **कैटेगरी जोड़ें:** बाईं तरफ **CATEGORIES** के पास **Add** दबाएं (5 से ज़्यादा कैटेगरी होने पर **Filter categories...** से खोजें), **Category Name** लिखें और **Add Category** दबाएं। *(यहाँ पहले कैटेगरी की डिश खाली करनी होती हैं।)*
3. **डिश जोड़ें:** ऊपर **Add Menu Item** दबाएं और भरें:
   - **Item Name**, वैकल्पिक **Short Code** (`BC01` आदि), **Category**, **Price**, **Tax Rate**, और **Image Path**
   - **Type** (**Veg** / **Non-Veg**) और **Availability** (**In Stock** / **Out of Stock**)
   - **Total Stock:** **Unlimited** या **X Stock** चुनें (**Stock Quantity** को **Low Stock Threshold** से ज़्यादा रखें ताकि कम स्टॉक पर कार्ड लाल चमके)
   - **Kitchen Station** (`Main Kitchen`, `Tandoor`, `Bar`, `Dessert`, या `None`)
4. **Search**, **Stock Status**, **Veg/Non-Veg**, **Kitchen Station**, और **Sort** से फ़िल्टर करें, या **Table List View** में कई आइटम टिक करके **Enable / Disable** करें।

> **टिप:** अगर सीमित स्टॉक वाली डिश का स्टॉक `0` है, तो **Out of Stock** पर क्लिक करने से **Edit Menu Item** खुलता है ताकि आप स्टॉक बढ़ा सकें। पुराने ऑर्डर से जुड़ी डिश हटाने पर **Force Delete** का विकल्प आता है।

## Item Variations (Half/Full) और Add-on Groups कैसे सेट करें
id: menu-variations-addons

1. **Variations:** **Menu → Items** में डिश के सामने **Variations** आइकन दबाएं, नाम (`Half`, `Full`) और पूरा दाम लिखकर **Add** दबाएं — पहला वैरिएशन अपने आप **Default** बनता है।
2. **Add-on Groups बनाएं:** **Add-ons** टैब में ग्रुप का नाम लिखकर **Add Group** दबाएं, फिर **Add Option** से विकल्प जोड़ें। किसी विकल्प पर **Edit** दबाकर **Price per variation** (जैसे Half व Full के लिए अलग-अलग ऐड-ऑन कीमत) भी सेट की जा सकती है।
3. **डिश से जोड़ें:** **Items** टैब में डिश के सामने **Add-ons (`+`)** आइकन दबाकर लागू होने वाले Add-on ग्रुप्स चुनें। *(Min/Max/Required सीमा सेट करने के लिए Billing में डिश पर राइट-क्लिक → **Customize** इस्तेमाल करें।)*

## Combos और Packs बनाना, बदलना या हटाना
id: menu-combos

1. **Menu** में **Combos** टैब पर जाएं।
2. **Add Combo** दबाएं (या पुराने कॉम्बो पर **Edit** / **Delete** करें), **Combo Name** और **Price** लिखें।
3. **Items** में डिश सर्च करके क्लिक करें और `−`/`+` से मात्रा सेट करें (नीचे **Individual total** की तुलना दिखती है; टैक्स डिफ़ॉल्ट क्षेत्रीय दर से लगता है)।
4. सेव करने के लिए **Add Combo** / **Save** दबाएं। *(कॉम्बो बिकने पर उसके अंदर की सभी डिशों का स्टॉक/रेसिपी अपने आप घटती है।)*

## Menu Import और Export (JSON) कैसे करें
id: menu-import-export

1. **Menu** पेज खोलें।
2. **Export:** ऊपर **Export** पर क्लिक करके `menu-export.json` डाउनलोड करें *(इसमें कैटेगरी, आइटम, वैरिएशन और ऐड-ऑन ग्रुप्स आते हैं; कॉम्बो शामिल नहीं होते)*।
3. **Import:** **Import** पर क्लिक करके `.json` फ़ाइल चुनें — इससे पूरा मेनू नए मेनू से बदल जाएगा।

## Live Digital QR Menu और Menu Poster कैसे प्रिंट/पब्लिश करें
id: qr-menu-studio

1. बाईं तरफ से **QR Menu** खोलें (**Menu** में **QR Menu & Stands** या **Tables** में **Table QR Stands** से भी खोल सकते हैं)।
2. **Live Digital Menu & Cloud Sync:**
   - अपना **Customer Path Slug** (`/m/your-cafe` — सेव/सिंक होने पर स्थायी रूप से लॉक हो जाता है) सेट करके **Save** दबाएं।
   - ऑनलाइन पब्लिश करने के लिए **Sync Menu Now** दबाएं, फिर **Copy** या **Open Web Menu** उपयोग करें। दाईं तरफ **Interactive Customer Preview** में **Tablet** (दाएं-बाएं पैन करें) या **Mobile Phone** प्रीव्यू देखें।
   - *(वैकल्पिक)* नीचे **Guest Wi-Fi** का नाम व पासवर्ड सेव करें।
3. **Menu Poster Board (Print):** 9 डिज़ाइन थीम (`Modern Noir`, `Botanical Garden`, `Blush Bakery & Cafe`, `Tuscan Bistro`, `Street Burger & Chalkboard`, `Fast-Food QSR Diner`, `Vintage Ivory`, `Minimal Emerald`, `Royal Navy`) में से चुनें और **Download Menu Image (PNG)** (`1800x2600 px`) या **Print Menu (A4)** (ब्राउज़र पॉपअप अनुमति रखें) दबाएं।
4. **Standalone QR Code:** `512px`, `1024px`, या `2048px` साइज़ व पैटर्न चुनकर **Copy Menu Link** या **Download QR Image** करें।

## ग्राहक Live Digital QR Menu कैसे उपयोग करते हैं
id: customer-digital-menu-usage

1. जब ग्राहक QR कोड (`/m/<slug>`) स्कैन करते हैं, तो मोबाइल ब्राउज़र में बिना लॉगिन के रीड-ओनली डिजिटल मेनू खुल जाता है।
2. ग्राहक **Search dishes** (नाम, शॉर्ट कोड, कैटेगरी या विवरण से) खोज सकते हैं, **All / Veg / Non-Veg** फ़िल्टर लगा सकते हैं, और ऊपर **Design** बटन से 9 थीम बदल सकते हैं।
3. अगर **Guest Wi-Fi** सेव है, तो **Wi-Fi** बटन से ग्राहक पासवर्ड देख व कॉपी कर सकते हैं, तथा **Download** या **Share** भी कर सकते हैं।

> **समस्या समाधान (`Menu Not Found`):** अगर `/m/<slug>` पर `Menu Not Found` दिखे, तो **QR Menu Studio** में जाकर **Sync Menu Now** दबाएं।
