---
module: इन्वेंटरी और रेसिपी
route: /inventory
---

## कच्चा माल (Raw Materials) जोड़ना, बदलना, हटाना और Low Stock देखना
id: inventory-stock-overview

1. बाईं तरफ से **Inventory** खोलें (**Stock Overview** टैब; ऊपर चमकती **Low Stock** पिल पर क्लिक करके सीधे कम स्टॉक वाले आइटम देखें)।
2. **Add Item** दबाएं और **Name (`*`)**, **SKU**, **Unit (`*`)** (`kg`, `g`, `L`, `ml`, `pcs`, `dozen`, `box`, `pack`), **Category**, **Opening Stock**, **Min Stock (`*`)**, और **Cost per Unit (`*`)** भरकर **Add Item** दबाएं।
3. **Edit (`✏️`)** से स्टॉक या दाम बदलें और **Delete (`🗑️`)** से आइटम निष्क्रिय करें। **Name / SKU** से सर्च करें या **Category / Low Stock / Out of Stock** से फ़िल्टर करें।

> **टिप:** **Min Stock** से कम होने पर ऊपर हेडर की **Daily Heads-Up** घंटी में भी अलर्ट दिखता है।

## Stock Adjustment या Wastage (बर्बादी) कैसे दर्ज करें
id: inventory-adjust-wastage

1. **तुरंत स्टॉक बदलना:** **Inventory** में **Stock Adjustment** दबाएं, **Item** चुनें, **Quantity** (जोड़ने के लिए + और घटाने के लिए -) डालें, **Type** (`Purchase`, `Adjustment`, या `Wastage`) चुनें और **Save Adjustment** दबाएं।
2. **Wastage लॉग:** **Wastage** टैब खोलकर **Log Wastage** दबाएं, **Item**, **Quantity Wasted** और **Reason / Notes** (`Expired, spilled, burnt` आदि) लिखकर सेव करें।

## Suppliers और Purchase Orders (PO) बनाना, देखना और Receive करना
id: inventory-suppliers-po

1. **Supplier मैनेज करें:** **Inventory → Suppliers** में **Add Supplier** (या लाइन पर **Edit**) से नाम, फोन, ईमेल, Tax ID, पता और **Active / Inactive** स्थिति सेट करें *(Inactive सप्लायर नए PO में नहीं दिखते)*।
2. **PO बनाएं:** **Inventory → Purchase Orders** में **Create Purchase Order** दबाएं, **Supplier** चुनें, **+ Add Item** से आइटम व कीमत जोड़कर **Create Purchase Order** दबाएं।
3. **PO देखें या Receive करें:** किसी भी PO की पूरी सूची देखने के लिए **Eye (`View Details`)** दबाएं। `ordered` PO के सामने **Receive (`✓`)** दबाएं, प्राप्त मात्रा (`0` से ऑर्डर मात्रा तक) कन्फ़र्म करें — स्टॉक अपने आप बढ़ जाएगा।

## डिश से Recipe जोड़ना, अपने आप स्टॉक घटना और Consumption Report देखना
id: inventory-recipes-consumption

1. **Inventory → Recipes** में जाएं और बाईं तरफ **Menu Items** से सर्च या स्क्रॉल करके डिश चुनें (**Recipe Configured** या **No Recipe**)।
2. **Add Ingredient** दबाएं, **Inventory Item** (**Unit** अपने आप आ जाएगी) और प्रति प्लेट **Quantity Used** डालकर **Add Ingredient** दबाएं (`🗑️` से हटाएं)।
3. ऊपर **Menu Price**, **Recipe Cost**, और **Food Cost %** देखें (`≤25%` हरा, `25–35%` पीला, `>35%` लाल)। **ऑर्डर/KOT या पेमेंट होने पर रेसिपी और सीमित `X Stock` आइटम अपने आप घटते हैं** (कॉम्बो डिश सहित)।
4. **Consumption Report टैब:** **Today**, **Yesterday**, **Last 7 Days**, **This Month**, **All Time**, या **Custom** (`From`/`To` + **Apply**) चुनें, डिश/सामग्री/`Order #` से खोजें, **By Menu Item / Date-Wise / By Ingredient** में लाइन पर क्लिक करके विवरण खोलें, और **Export CSV** डाउनलोड करें।
