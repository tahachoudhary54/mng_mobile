import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as SecureStore from 'expo-secure-store';

const LANGUAGE_KEY = 'mngwell_display_language';

const DICTIONARY = {
  hi: {
    Home: 'होम', Documents: 'दस्तावेज़', 'Smart Helper': 'स्मार्ट हेल्पर',
    'MngWell AI': 'MngWell AI', Reminders: 'रिमाइंडर',
    Notifications: 'सूचनाएँ', Profile: 'प्रोफ़ाइल', 'My Documents': 'मेरे दस्तावेज़',
    'Upload Document': 'दस्तावेज़ अपलोड करें', 'My Folders': 'मेरे फ़ोल्डर',
    'Ask Helper': 'हेल्पर से पूछें', 'Total Documents': 'कुल दस्तावेज़',
    'Active Records': 'सक्रिय रिकॉर्ड', 'Expiring Soon': 'जल्द समाप्त होने वाले',
    'Needs Attention': 'ध्यान देने की ज़रूरत', 'Upcoming Dates': 'आने वाली तारीखें',
    'Get started with MngWell': 'MngWell का उपयोग शुरू करें',
    'Add Your First Document': 'अपना पहला दस्तावेज़ जोड़ें',
    'Search documents and folders': 'दस्तावेज़ और फ़ोल्डर खोजें',
    'No documents yet': 'अभी कोई दस्तावेज़ नहीं है',
    'Upload your first document': 'अपना पहला दस्तावेज़ अपलोड करें',
    'Manage Reminder Settings': 'रिमाइंडर सेटिंग प्रबंधित करें',
    'Reminder Delivery Channels': 'रिमाइंडर भेजने के तरीके',
    'Email Reminders': 'ईमेल रिमाइंडर', 'Website Notifications': 'वेबसाइट सूचनाएँ',
    'Website & In-App Alerts': 'वेबसाइट और ऐप सूचनाएँ', 'WhatsApp Reminders': 'WhatsApp रिमाइंडर',
    'Receive reminders through WhatsApp.': 'WhatsApp पर रिमाइंडर पाएँ।',
    'Email reminders': 'ईमेल रिमाइंडर', 'Save Reminder': 'रिमाइंडर सेव करें',
    'Save Reminder Settings': 'रिमाइंडर सेटिंग सेव करें', 'Set Reminder': 'रिमाइंडर सेट करें',
    'Expiry & Renewal': 'समाप्ति और नवीनीकरण', 'Expiry Date': 'समाप्ति तिथि',
    'Expired': 'समाप्त', 'Expiring Soon': 'जल्द समाप्त होने वाला', 'Valid': 'मान्य',
    'Missing expiry date': 'समाप्ति तिथि उपलब्ध नहीं', 'Try Again': 'फिर कोशिश करें',
    'Cancel': 'रद्द करें', 'Save': 'सेव करें', 'Done': 'हो गया', 'Close': 'बंद करें',
    'Search': 'खोजें', 'Create Folder': 'फ़ोल्डर बनाएँ', 'Rename Folder': 'फ़ोल्डर का नाम बदलें',
    'Delete Folder': 'फ़ोल्डर हटाएँ', 'View Details': 'विवरण देखें',
    'Document Details': 'दस्तावेज़ का विवरण', 'Extracted Information': 'निकाली गई जानकारी',
    'Full Name': 'पूरा नाम', 'Care Of': 'देखभालकर्ता', 'Address': 'पता',
    'Document Number': 'दस्तावेज़ संख्या', 'Date of Birth': 'जन्म तिथि', 'Age': 'आयु',
    'Folder': 'फ़ोल्डर', 'Status': 'स्थिति', 'Date Added': 'जोड़ने की तारीख',
    'Account': 'खाता', 'Preferences': 'प्राथमिकताएँ', 'Edit Profile': 'प्रोफ़ाइल संपादित करें',
    'Password & Security': 'पासवर्ड और सुरक्षा', 'Log Out': 'लॉग आउट',
    'Free Plan': 'मुफ़्त प्लान', 'Premium Plan': 'प्रीमियम प्लान', 'Upgrade': 'अपग्रेड करें',
    'History': 'इतिहास', 'New conversation': 'नई बातचीत', 'New Chat': 'नई चैट',
    'No archived conversations': 'कोई संग्रहित बातचीत नहीं', 'Retry': 'फिर कोशिश करें',
    'Set security password for document access': 'दस्तावेज़ देखने के लिए सुरक्षा पासवर्ड सेट करें',
    'From your records': 'आपके रिकॉर्ड से', 'General guidance': 'सामान्य जानकारी',
    'Good morning': 'सुप्रभात', 'Good afternoon': 'नमस्कार', 'Good evening': 'शुभ संध्या',
    'Know what matters. Do what’s next.': 'ज़रूरी बातें जानें। अगला कदम उठाएँ।',
  },
  mr: {
    Home: 'मुख्यपृष्ठ', Documents: 'कागदपत्रे', 'Smart Helper': 'स्मार्ट हेल्पर',
    'MngWell AI': 'MngWell AI', Reminders: 'स्मरणपत्रे',
    Notifications: 'सूचना', Profile: 'प्रोफाइल', 'My Documents': 'माझी कागदपत्रे',
    'Upload Document': 'कागदपत्र अपलोड करा', 'My Folders': 'माझे फोल्डर',
    'Ask Helper': 'हेल्परला विचारा', 'Total Documents': 'एकूण कागदपत्रे',
    'Active Records': 'सक्रिय नोंदी', 'Expiring Soon': 'लवकरच संपणारी',
    'Needs Attention': 'लक्ष देणे आवश्यक', 'Upcoming Dates': 'आगामी तारखा',
    'Get started with MngWell': 'MngWell वापरण्यास सुरुवात करा',
    'Add Your First Document': 'पहिले कागदपत्र जोडा',
    'Search documents and folders': 'कागदपत्रे आणि फोल्डर शोधा',
    'No documents yet': 'अद्याप कागदपत्रे नाहीत',
    'Upload your first document': 'पहिले कागदपत्र अपलोड करा',
    'Manage Reminder Settings': 'स्मरणपत्र सेटिंग्ज व्यवस्थापित करा',
    'Reminder Delivery Channels': 'स्मरणपत्र पाठवण्याचे मार्ग',
    'Email Reminders': 'ईमेल स्मरणपत्रे', 'Website Notifications': 'वेबसाइट सूचना',
    'Website & In-App Alerts': 'वेबसाइट आणि अॅप सूचना', 'WhatsApp Reminders': 'WhatsApp स्मरणपत्रे',
    'Receive reminders through WhatsApp.': 'WhatsApp वर स्मरणपत्रे मिळवा.',
    'Email reminders': 'ईमेल स्मरणपत्रे', 'Save Reminder': 'स्मरणपत्र जतन करा',
    'Save Reminder Settings': 'स्मरणपत्र सेटिंग्ज जतन करा', 'Set Reminder': 'स्मरणपत्र सेट करा',
    'Expiry & Renewal': 'मुदत समाप्ती आणि नूतनीकरण', 'Expiry Date': 'मुदत समाप्ती तारीख',
    'Expired': 'मुदत संपली', 'Expiring Soon': 'लवकरच मुदत संपेल', 'Valid': 'वैध',
    'Missing expiry date': 'मुदत समाप्ती तारीख उपलब्ध नाही', 'Try Again': 'पुन्हा प्रयत्न करा',
    'Cancel': 'रद्द करा', 'Save': 'जतन करा', 'Done': 'पूर्ण', 'Close': 'बंद करा',
    'Search': 'शोधा', 'Create Folder': 'फोल्डर तयार करा', 'Rename Folder': 'फोल्डरचे नाव बदला',
    'Delete Folder': 'फोल्डर हटवा', 'View Details': 'तपशील पहा',
    'Document Details': 'कागदपत्राचा तपशील', 'Extracted Information': 'काढलेली माहिती',
    'Full Name': 'पूर्ण नाव', 'Care Of': 'मार्फत', 'Address': 'पत्ता',
    'Document Number': 'कागदपत्र क्रमांक', 'Date of Birth': 'जन्मतारीख', 'Age': 'वय',
    'Folder': 'फोल्डर', 'Status': 'स्थिती', 'Date Added': 'जोडल्याची तारीख',
    'Account': 'खाते', 'Preferences': 'प्राधान्ये', 'Edit Profile': 'प्रोफाइल संपादित करा',
    'Password & Security': 'पासवर्ड आणि सुरक्षा', 'Log Out': 'लॉग आउट',
    'Free Plan': 'मोफत योजना', 'Premium Plan': 'प्रीमियम योजना', 'Upgrade': 'अपग्रेड करा',
    'History': 'इतिहास', 'New conversation': 'नवीन संभाषण', 'New Chat': 'नवीन चॅट',
    'No archived conversations': 'संग्रहित संभाषण नाही', 'Retry': 'पुन्हा प्रयत्न करा',
    'Set security password for document access': 'कागदपत्रांसाठी सुरक्षा पासवर्ड सेट करा',
    'From your records': 'तुमच्या नोंदींमधून', 'General guidance': 'सामान्य मार्गदर्शन',
    'Good morning': 'शुभ सकाळ', 'Good afternoon': 'शुभ दुपार', 'Good evening': 'शुभ संध्याकाळ',
    'Know what matters. Do what’s next.': 'महत्त्वाचे जाणून घ्या. पुढचे पाऊल उचला.',
  },
};

const LanguageContext = createContext({ language: 'en', setLanguage: async () => {}, t: (value) => value });

export function translateText(value, language) {
  if (typeof value !== 'string' || language === 'en') return value;
  return DICTIONARY[language]?.[value] || value;
}

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState('en');

  useEffect(() => {
    SecureStore.getItemAsync(LANGUAGE_KEY)
      .then((saved) => {
        if (saved === 'hi' || saved === 'mr') setLanguageState(saved);
      })
      .catch(() => {});
  }, []);

  const setLanguage = useCallback(async (nextLanguage) => {
    if (!['en', 'hi', 'mr'].includes(nextLanguage)) return;
    setLanguageState(nextLanguage);
    try {
      await SecureStore.setItemAsync(LANGUAGE_KEY, nextLanguage);
    } catch {
      // The current session still uses the selected language if storage is unavailable.
    }
  }, []);

  const value = useMemo(() => ({
    language,
    setLanguage,
    t: (text) => translateText(text, language),
  }), [language, setLanguage]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}
