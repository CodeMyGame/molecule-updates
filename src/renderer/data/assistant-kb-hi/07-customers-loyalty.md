---
module: ग्राहक और लॉयल्टी
route: /customers
---

## ग्राहक जोड़ना, एडिट करना, पुरानी हिस्ट्री देखना और Reorder करना
id: customers-crm-reorder

1. बाईं तरफ से **Customers** खोलें (ऊपर **Total Points Balance**, **Total Customers**, और **Total Revenue** कार्ड दिखते हैं; नाम, फोन या ईमेल से खोजें)। चेकआउट पर 10 अंकों का फोन डालने पर ग्राहक अपने आप भी जुड़ जाते हैं।
2. **Add Customer** दबाकर 10 अंकों का **Phone (`*`)** और वैकल्पिक **Address** डालें *(डिफ़ॉल्ट रूप से ग्राहक का नाम उनका फोन नंबर ही सेव होता है)*।
3. किसी ग्राहक की लाइन पर क्लिक करके **Customer Details** खोलें (बदलने के लिए ऊपर **Edit** दबाएं) — यहाँ **Loyalty Points**, **Total Spent**, **Total Visits**, **Recent Orders** (आखिरी 5 ऑर्डर), और **Loyalty Transaction History** दिखती है।
4. **Recent Orders** में **Reorder** दबाने पर मौजूदा **Billing** कार्ट खाली होकर पुराने ऑर्डर के आइटम कार्ट में आ जाते हैं।

## Loyalty Coins सेट करना और बिल पर Redeem करना
id: customers-loyalty-coins

1. **Settings → Sales & Billing → Coins** में जाएं।
2. **Enable Coin Rewards** को ON करें और **Coin Slabs** (**Min Bill Amount** → **Coins Earned**, जैसे `500 → 5`, `1000 → 15`, `2000 → 35`, `3000 → 60`) सेट करें।
3. **नियम:** **1 कॉइन = ₹1** (बिल की कुल राशि तक सीमित)। नए कॉइन **कॉइन छूट घटने के बाद बची नेट राशि** पर मिलते हैं।
4. **चेकआउट पर (`Billing → Pay`):** ग्राहक का फोन नंबर डालें; पॉइंट्स होने पर **Redeem as Discount** से कॉइन या **Use Max** चुनें।
5. **मैनुअल बदलाव:** **Customers → Customer Details → Manage Loyalty Points** में पॉजिटिव या नेगेटिव संख्या (`10` या `-10`) डालकर **Add Points** दबाएं।
