---
module: बिलिंग और ऑर्डर
route: /billing
---

## Dine-In ऑर्डर कैसे बनाएं
id: billing-create-dinein

1. सबसे पहले सुनिश्चित करें कि **Day Session चालू (Open)** है (अगर बंद हो तो साइडबार में **Open Day** दबाएं — दिन बंद होने पर नया ऑर्डर नहीं बन सकता)।
2. बाईं तरफ के साइडबार से **Billing** खोलें (या नीचे **New Order** दबाएं)।
3. ऊपर **Dine In** चुना होना चाहिए (या `Alt+1` दबाएं)। खुलते ही पहली खाली टेबल अपने आप चुन ली जाती है।
4. नीचे-बाईं तरफ **Floor** चुनें और किसी **Free** या **Occupied** टेबल पर क्लिक करें।
5. **Menu Grid** से डिश चुनें (नाम या शॉर्ट कोड से सर्च करें, या **All / Veg / Non-Veg** और `F1`–`F12` कैटेगरी से फ़िल्टर करें)।
6. किचन भेजने के लिए **KOT** (`Ctrl+K`), प्रिंट के साथ भेजने के लिए **Print KOT** (`Ctrl+Shift+K`), या तुरंत बिल सेटल करने के लिए **Pay** (`Ctrl+P`) दबाएं।

> **टिप:** बिना भेजे आइटम होने पर दूसरी टेबल चुनने से पॉपअप पूछेगा कि **Send to KOT & Switch**, **Cancel**, या **Discard & Switch** करना है। वेटर टैबलेट या KDS अपडेट देखने के लिए कार्ट हेडर में **Refresh Order** आइकन दबाएं। ऑर्डर (`ORD-YYYYMMDD-001`), KOT (`KOT-YYYYMMDD-001`), और Takeaway पार्सल (`Parcel #1`) नंबर हर दिन फिर से `001`/`#1` से शुरू होते हैं।

## Takeaway / Parcel ऑर्डर कैसे बनाएं
id: billing-create-takeaway

1. **Billing** में **Takeaway** (`Alt+2`) या **New Parcel** दबाएं (**Tables** पेज पर भी है)। नीचे अपने आप एक **`Draft • Add items`** कार्ड (`Parcel #N`) बन जाएगा।
2. **Parcel Name / Partner** पॉपअप में:
   - **Zomato**, **Swiggy**, **Blinkit**, **Dunzo**, **Takeaway**, **Walk-in** चुनें, या Quick Select के पास **`+ Add`** से कस्टम प्रीसेट जोड़ें (`X` से हटा भी सकते हैं)।
   - या **Name or Order Note** में नाम लिखें (**Save to Quick Select** से अगली बार के लिए सेव करें) और **Done (Enter)** या **Skip (No Name)** दबाएं।
3. मेनू से डिश जोड़ें। नाम बदलने के लिए कार्ट हेडर में `+ Tag` या ड्राफ्ट कार्ड पर क्लिक करें।
4. **KOT** / **Print KOT**, **Hold** (`Ctrl+H`), या **Pay** दबाएं (ड्राफ्ट पार्सल रद्द करने के लिए कार्ड पर `X` दबाएं)।

## ऑर्डर में Custom (अतिरिक्त/अनलिस्टेड) आइटम कैसे जोड़ें
id: billing-custom-item

1. **Billing** में ऊपर **Custom Item** पर क्लिक करें (या `Ctrl+T` दबाएं)।
2. **Item Name** (दाम पर जाने के लिए `Enter` दबाएं) और **Price** भरें।
3. कार्ट में जोड़ने के लिए **Add Custom Item** (`Enter`) दबाएं — डिफ़ॉल्ट क्षेत्रीय टैक्स अपने आप जुड़ जाता है।

## Variation, Add-ons और Cooking Notes कैसे जोड़ें
id: billing-customize-notes

1. **Variations और Add-ons:** Half/Full या Add-ons वाली डिश चुनते ही **Customize** पॉपअप खुलेगा। Variation और Add-ons (मिन/मैक्स सीमा के अनुसार) चुनकर **Add to Cart** दबाएं।
2. **बिलिंग से सीधा एडिट:** डिश पर राइट-क्लिक → **Customize (variations & options)** से वैरिएशन/ऐड-ऑन बदलें या **Min Select**, **Max Select**, **Required** के साथ नया ग्रुप जोड़ें। *(शेयर्ड ग्रुप में बदलाव करने पर वह सिर्फ उस डिश के लिए अलग हो जाता है।)*
3. **Cooking Notes:** **Current Order** कार्ट में आइटम के सामने **Note** आइकन (`StickyNote`) दबाएं।
4. प्रीसेट (`Less Spicy`, `Extra Spicy`, `Jain (No Onion/Garlic)`, `No Sugar`, `Extra Cheese`, `Pack Separately` आदि) चुनें या कस्टम नोट लिखकर **Save** दबाएं।

## ऑर्डर को Hold और Resume (रोकना और फिर चालू करना) कैसे करें
id: billing-hold-resume

1. कार्ट में आइटम होने पर **Hold** बटन दबाएं (या `Ctrl+H` दबाएं)।
2. बिना भेजे आइटम बिना KOT निकले सेव हो जाते हैं, टेबल **Occupied** रहती है, और **जब तक ऑर्डर वापस चालू न हो, इसके KOT Kitchen Display (`/kitchen`) पर छिपे रहते हैं**।
3. ऑर्डर वापस चालू करने के लिए कार्ट में **Unhold** दबाएं, ऊपर हेडर की **Orders:** पट्टी में **held** पिल पर क्लिक करें (अपने आप Active हो जाता है), **Tables** से **View / Edit Order** → **Unhold** दबाएं, या ऑर्डर में नया आइटम जोड़ें (नया आइटम जोड़ने से भी ऑर्डर अपने आप Active हो जाता है)।

## KOT भेजना, Print KOT करना और KOT View बदलना
id: billing-kot-send-print

1. **Billing** कार्ट में डिश जोड़ें।
2. बिना प्रिंट के सिर्फ **Kitchen Display** पर भेजने के लिए **KOT** (`Ctrl+K`), और प्रिंट के साथ भेजने के लिए **Print KOT** (`Ctrl+Shift+K`) दबाएं।
3. **भेजे जा चुके ऑर्डर में और आइटम जोड़ना:** पहले से भेजे आइटम पर `+` दबाने से पुराना KOT नहीं बदलता — नया आइटम **`New Items (Pending KOT)`** में जुड़ता है; फिर **KOT** / **Print KOT** दबाकर सिर्फ नए आइटम भेजें।
4. **KOT View** टॉगल चालू करने पर आइटम अलग-अलग KOT स्लिप (`New Items`, `KOT #1`, `KOT #2`, स्टेटस बैज और सबटोटल) में दिखते हैं (यह सेटिंग रीस्टार्ट के बाद भी सेव रहती है)।

> **टिप:** अगर **Print KOT** दबाते समय थर्मल प्रिंटर ऑफलाइन है, तब भी डिजिटल KOT **Kitchen Display** पर पहुँच जाता है और स्क्रीन पर सिर्फ प्रिंटर चेतावनी दिखती है।

## आइटम हटाना या पूरा ऑर्डर Cancel / Void कैसे करें
id: billing-void-cancel

1. **बिना भेजे आइटम (Unsent):** कार्ट में `-` दबाकर `0` करें या `X` दबाएं — बिना कारण पूछे तुरंत हट जाएगा।
2. **किचन में भेजे जा चुके आइटम (Sent KOT):** `-` या `X` दबाने पर **Cancellation Reason** चुनें या कस्टम कारण लिखें, पासवर्ड (अगर **Cancellation Password Check** चालू है) डालें, और **Confirm Cancellation** दबाएं।
3. **पूरा ऑर्डर कैंसल करना:** कार्ट के नीचे **Cancel** (या **`...` → Cancel Order**, या टेबल पर राइट-क्लिक → **Free Table**) दबाएं। सेव्ड ऑर्डर का **आखिरी आइटम** हटाने पर भी पूरा ऑर्डर अपने आप कैंसल होकर टेबल खाली हो जाती है।

> **टिप:** भेजे गए आइटम/ऑर्डर के सभी कैंसलेशन **Reports → Cancelled Items & Orders** में रिकॉर्ड होते हैं, घट चुका रेसिपी/स्टॉक अपने आप वापस जुड़ जाता है, और पूरे हुए ऑर्डर कैंसल करने पर लॉयल्टी कॉइन भी वापस एडजस्ट होते हैं।

## Billing कीबोर्ड शॉर्टकट्स (Keyboard Shortcuts)
id: billing-shortcuts

1. शॉर्टकट लिस्ट खोलने और खोजने के लिए `?` या `Ctrl+/` दबाएं (या ऊपर **Shortcuts** आइकन दबाएं)।
2. मुख्य शॉर्टकट्स:
   - `F1` — **All** कैटेगरी (`F2`–`F12` से अलग-अलग कैटेगरी)
   - `Alt+1` / `Alt+2` — **Dine In** और **Takeaway** बदलें
   - `Ctrl+T` — **Custom Item** जोड़ें
   - `Ctrl+K` — **KOT** भेजें | `Ctrl+Shift+K` — **Print KOT** करें
   - `Ctrl+H` — ऑर्डर **Hold** करें
   - `Ctrl+D` — **Discount** खोलें
   - `Ctrl+B` — **Bill Preview** देखें
   - `Ctrl+P` / `Ctrl+Enter` — **Payment** स्क्रीन खोलें (`Enter` से पेमेंट पूरा करें)
   - `Esc` — खुला पॉपअप बंद करें

## Billing में Favorites, Top 10, Pin और तुरंत Price/Stock एडिट कैसे करें
id: billing-favorites-pin-quickedit

1. **Favorites और Top 10:** किसी भी डिश पर **Star** आइकन दबाएं या राइट-क्लिक → **Add to favorites** चुनें। **Top 10** अपने आप सबसे ज़्यादा बिकने वाले आइटम से बनता है।
2. **Pin to Top:** किसी डिश या टेबल पर राइट-क्लिक करके **Pin to top** दबाएं (पिन की गई टेबल्स हमेशा ऊपर रहती हैं)।
3. **तुरंत जोड़ना व एडिट:** **`+ Add`** / **`+ Add Item`** से तुरंत जोड़ें, या डिश पर राइट-क्लिक करके **Edit price**, **Edit Stock**, **Customize**, या **Delete item** करें। सर्च के पास **Refresh (`↻`)** से मेनू ताज़ा करें।
4. **Sort और Rename:** **Sort** बटन से `Sort` → `A → Z` → `Z → A` बदलें, या कैटेगरी पर राइट-क्लिक करके **Rename category** / **Delete category** करें।

## Force Delete (पुराने ऑर्डर से जुड़े आइटम, कैटेगरी, टेबल, फ्लोर हटाना) कैसे काम करता है
id: billing-force-delete

1. जब आप ऐसी डिश, कैटेगरी, टेबल या फ्लोर को डिलीट करते हैं जो पुराने ऑर्डर में इस्तेमाल हो चुकी है, तो पहली बार चेतावनी दिखती है।
2. चेतावनी पढ़कर **Force Delete** बटन दबाने से वह आइटम/कैटेगरी हट जाएगी, लेकिन पुराने बिल/ऑर्डर का रिकॉर्ड सुरक्षित रहेगा।
3. **नियम:** भरी हुई टेबल को सीधे एडिट/डिलीट नहीं किया जा सकता (पहले खाली या ट्रांसफर करें), और **आखिरी बचे फ्लोर** को डिलीट नहीं किया जा सकता।

## हेडर Active Orders पट्टी, Transfer बैनर और Billing पैनल साइज़
id: billing-header-orders-resize

1. **Settings → Sales & Billing → Billing Settings** में **Show Active Orders in Header** चालू करें।
2. ऊपर हेडर में सभी चालू और Hold ऑर्डर पिल (`#001` आदि) दिखेंगे (माउस व्हील से दाएं-बाएं स्क्रॉल करें)।
3. **बायां क्लिक** से ऑर्डर लोड/रिज़्यूम होता है; **दायां क्लिक** से टेबल विकल्प मिलते हैं। वेटर ऑर्डर आने या KDS पर **Ready** होने पर आवाज़ व सूचना भी आती है।
4. आंशिक ट्रांसफर होने पर कार्ट में पीला **`Some items transferred to <Table>`** या नीला **`Transferred from <Source>`** बैनर दिखता है। पैनल की चौड़ाई/ऊंचाई बदलने के लिए **Drag to resize** लाइन खींचें।

## Default Order Type (Dine In, Takeaway, Delivery) कैसे काम करता है
id: billing-default-order-type

1. **Settings → Sales & Billing → Billing Settings** में **Default Order Type** को **Dine In**, **Takeaway**, या **Delivery** पर सेट करें।
2. **Billing** के ऊपर मुख्य टॉगल **Dine In** (`Alt+1`) और **Takeaway** (`Alt+2`) बदलता है। **Delivery** डिफ़ॉल्ट सेट होने पर या सक्रिय ऑर्डर्स से खोलने पर इस्तेमाल होता है।
