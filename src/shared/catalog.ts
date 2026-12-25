export type SupportedLanguage =
  | 'Auto'
  | 'English'
  | 'Tamil'
  | 'Tanglish'
  | 'Malayalam'
  | 'Hindi';

export type AssistantStyle =
  | 'Friendly'
  | 'Playful'
  | 'Calm'
  | 'Concise'
  | 'Respectful';

export type VoiceCategory = 'girl' | 'boy';

export interface VoiceProfile {
  id: string;
  name: string;
  category: VoiceCategory;
  styleLabel: string;
  description: string;
  geminiVoice: 'Kore' | 'Zephyr' | 'Puck' | 'Charon' | 'Fenrir';
  styleDirection: string;
  accent: string;
  supportedLanguages: string[];
  sampleLine: Record<string, string>;
}

export const VOICE_LIBRARY: VoiceProfile[] = [
  // A. 8 Teen Girl Voices (real Gemini TTS speakers + speech_metadata style direction)
  {
    id: 'girl_soft_sweet',
    name: 'Soft & Sweet Girl Voice',
    category: 'girl',
    styleLabel: 'Soft & Sweet',
    description: 'Gentle, warm, and reassuring tone ideal for daily conversations.',
    geminiVoice: 'Zephyr',
    styleDirection: 'Soft, sweet, warm youthful female voice speaking naturally with gentle kindness and clear pronunciation.',
    accent: 'Neutral Warm',
    supportedLanguages: ['en-IN', 'en-US', 'ta-IN', 'ml-IN', 'hi-IN'],
    sampleLine: {
      'en-IN': 'Hey! I am ZOYA. Tell me what you need on your phone, and I will take care of it.',
      'en-US': 'Hey! I am ZOYA. Tell me what you need on your phone, and I will take care of it.',
      'ta-IN': 'வணக்கம்! நான் ZOYA. உங்க போன்ல என்ன பண்ணனும்னு சொல்லுங்க, நான் பாத்துக்குறேன்.',
      'ml-IN': 'ഹായ്! ഞാൻ ZOYA ആണ്. നിങ്ങളുടെ ഫോണിൽ എന്താണ് വേണ്ടതെന്ന് പറയൂ.',
      'hi-IN': 'नमस्ते! मैं ZOYA हूँ। बताइए आज आपके फोन पर क्या मदद करूँ?',
    },
  },
  {
    id: 'girl_cute_cheerful',
    name: 'Cute & Cheerful Girl Voice',
    category: 'girl',
    styleLabel: 'Cute & Cheerful',
    description: 'Upbeat, smiling, and lively cadence for energetic check-ins.',
    geminiVoice: 'Kore',
    styleDirection: 'Cute, cheerful, upbeat young female voice with a bright smile and lively natural rhythm.',
    accent: 'Bright Youthful',
    supportedLanguages: ['en-IN', 'en-US', 'ta-IN', 'ml-IN', 'hi-IN'],
    sampleLine: {
      'en-IN': 'Yay, good to hear you! Ready to open your apps or set a quick reminder?',
      'en-US': 'Yay, good to hear you! Ready to open your apps or set a quick reminder?',
      'ta-IN': 'சூப்பர்! என்ன ஆப் ஓபன் பண்ணலாம்? சொல்லுங்க!',
      'ml-IN': 'ഹലോ! ഇന്ന് എന്താണ് പ്ലാൻ? ഞാൻ സഹായിക്കാൻ തയ്യാറാണ്!',
      'hi-IN': 'अरे वाह! बताइए कौन सा ऐप खोलूँ या अलार्म सेट करूँ?',
    },
  },
  {
    id: 'girl_calm_friendly',
    name: 'Calm & Friendly Girl Voice',
    category: 'girl',
    styleLabel: 'Calm & Friendly',
    description: 'Steady, soothing, and approachable tone without rush.',
    geminiVoice: 'Zephyr',
    styleDirection: 'Calm, friendly, relaxed young female voice speaking at an easy, reassuring conversational pace.',
    accent: 'Balanced Natural',
    supportedLanguages: ['en-IN', 'en-US', 'ta-IN', 'ml-IN', 'hi-IN'],
    sampleLine: {
      'en-IN': 'Everything is set and quiet. Let me know whenever you want to adjust volume or alarms.',
      'en-US': 'Everything is set and quiet. Let me know whenever you want to adjust volume or alarms.',
      'ta-IN': 'எல்லாம் அமைதியா ரெடியா இருக்கு. எப்ப வேணாலும் கூப்பிடுங்க.',
      'ml-IN': 'എല്ലാം സമാധാനപരമായി തയ്യാറാണ്. എപ്പോഴെങ്കിലും സഹായം വേണമെങ്കിൽ പറയൂ.',
      'hi-IN': 'सब कुछ शांति से तैयार है। जब भी ज़रूरत हो, बस मुझे बुलाइए।',
    },
  },
  {
    id: 'girl_energetic_expressive',
    name: 'Energetic & Expressive Girl Voice',
    category: 'girl',
    styleLabel: 'Energetic & Expressive',
    description: 'Dynamic intonation with crisp enthusiasm for fast commands.',
    geminiVoice: 'Kore',
    styleDirection: 'Energetic, expressive, spirited young female voice with crisp articulation and vibrant inflection.',
    accent: 'Dynamic Clear',
    supportedLanguages: ['en-IN', 'en-US', 'ta-IN', 'ml-IN', 'hi-IN'],
    sampleLine: {
      'en-IN': 'Got it! Sending that command straight to your Android device right now.',
      'en-US': 'Got it! Sending that command straight to your Android device right now.',
      'ta-IN': 'ஓகே, இதோ இப்பவே உங்க ஆண்ட்ராய்டு போனுக்கு கமாண்ட் அனுப்புறேன்!',
      'ml-IN': 'സെറ്റ്! ഇതാ ഇപ്പോൾ തന്നെ നിങ്ങളുടെ ഫോണിലേക്ക് നിർദ്ദേശം അയക്കുന്നു!',
      'hi-IN': 'समझ गई! अभी आपके एंड्रॉइड फोन पर यह कमांड भेज रही हूँ!',
    },
  },
  {
    id: 'girl_natural_conversational',
    name: 'Natural Conversational Girl Voice',
    category: 'girl',
    styleLabel: 'Natural Conversational',
    description: 'Everyday human-like pacing tailored for bilingual Tanglish chats.',
    geminiVoice: 'Zephyr',
    styleDirection: 'Natural conversational young female voice, unscripted and effortless, warm everyday speaking style.',
    accent: 'Everyday Casual',
    supportedLanguages: ['en-IN', 'en-US', 'ta-IN', 'ml-IN', 'hi-IN'],
    sampleLine: {
      'en-IN': 'I heard you clearly. Should I set your morning alarm for six AM or six thirty?',
      'en-US': 'I heard you clearly. Should I set your morning alarm for six AM or six thirty?',
      'ta-IN': 'நல்லா கேட்டுச்சு. காலைல ஆறு மணிக்கு அலாரம் வைக்கட்டுமா, இல்ல ஆறரைக்கா?',
      'ml-IN': 'വ്യക്തമായി കേട്ടു. രാവിലെ ആറ് മണിക്കാണോ അതോ ആറരയ്ക്കാണോ അലാറം വെക്കേണ്ടത്?',
      'hi-IN': 'हाँ, साफ़ सुनाई दिया। सुबह छह बजे का अलार्म लगाऊँ या साढ़े छह का?',
    },
  },
  {
    id: 'girl_clear_professional',
    name: 'Clear & Professional Girl Voice',
    category: 'girl',
    styleLabel: 'Clear & Professional',
    description: 'Articulate and precise voice great for reading summaries and status.',
    geminiVoice: 'Kore',
    styleDirection: 'Clear, poised, articulate young female voice with crisp diction and calm professionalism.',
    accent: 'Crisp Studio',
    supportedLanguages: ['en-IN', 'en-US', 'ta-IN', 'ml-IN', 'hi-IN'],
    sampleLine: {
      'en-IN': 'Command validated and queued. Your connected device will report back once executed.',
      'en-US': 'Command validated and queued. Your connected device will report back once executed.',
      'ta-IN': 'உங்க கமாண்ட் சரிபார்க்கப்பட்டது. போனில் இயங்கியதும் தகவல் சொல்கிறேன்.',
      'ml-IN': 'നിർദ്ദേശം പരിശോധിച്ചു. ഫോണിൽ പൂർത്തിയാകുമ്പോൾ അറിയിക്കാം.',
      'hi-IN': 'कमांड सत्यापित हो गई है। फोन पर पूरा होते ही मैं आपको सूचित करूँगी।',
    },
  },
  {
    id: 'girl_gentle_relaxed',
    name: 'Gentle & Relaxed Girl Voice',
    category: 'girl',
    styleLabel: 'Gentle & Relaxed',
    description: 'Unwinding, hushed late-night tone with smooth pacing.',
    geminiVoice: 'Zephyr',
    styleDirection: 'Gentle, relaxed, softly spoken young female voice suited for quiet evening conversations.',
    accent: 'Soft Ambient',
    supportedLanguages: ['en-IN', 'en-US', 'ta-IN', 'ml-IN', 'hi-IN'],
    sampleLine: {
      'en-IN': 'Winding down for the night? I can lower your media volume whenever you are ready.',
      'en-US': 'Winding down for the night? I can lower your media volume whenever you are ready.',
      'ta-IN': 'தூங்க போறீங்களா? சொல்லுங்க, வால்யூம் குறைத்து வைக்கிறேன்.',
      'ml-IN': 'ഉറങ്ങാൻ സമയമായോ? പറഞ്ഞാൽ വോളിയം കുറച്ച് വെക്കാം.',
      'hi-IN': 'क्या सोने का समय हो गया? कहें तो वॉल्यूम कम कर दूँ।',
    },
  },
  {
    id: 'girl_playful_bright',
    name: 'Playful & Bright Girl Voice',
    category: 'girl',
    styleLabel: 'Playful & Bright',
    description: 'Sparkling, witty, and approachable personality for casual chats.',
    geminiVoice: 'Kore',
    styleDirection: 'Playful, bright, witty young female voice with warm lighthearted energy and clean clarity.',
    accent: 'Lively Modern',
    supportedLanguages: ['en-IN', 'en-US', 'ta-IN', 'ml-IN', 'hi-IN'],
    sampleLine: {
      'en-IN': 'Flashlight on? Turning your phone into a mini lighthouse on your command!',
      'en-US': 'Flashlight on? Turning your phone into a mini lighthouse on your command!',
      'ta-IN': 'ஃப்ளாஷ்லைட் ஆன் பண்ணவா? இதோ உடனே வெளிச்சம் போடுறேன்!',
      'ml-IN': 'ഫ്ലാഷ്‌ലൈറ്റ് ഓൺ ചെയ്യണോ? ഇതാ ഇപ്പോൾ തന്നെ തെളിക്കാം!',
      'hi-IN': 'फ्लैशलाइट ऑन करूँ? बस एक सेकंड में रोशनी कर देती हूँ!',
    },
  },

  // B. 8 Teen Boy Voices (real Gemini TTS speakers + speech_metadata style direction)
  {
    id: 'boy_soft_friendly',
    name: 'Soft & Friendly Boy Voice',
    category: 'boy',
    styleLabel: 'Soft & Friendly',
    description: 'Approachable, kind, and easygoing tone for everyday help.',
    geminiVoice: 'Puck',
    styleDirection: 'Soft, friendly, warm youthful male voice with polite and natural conversational tone.',
    accent: 'Neutral Warm',
    supportedLanguages: ['en-IN', 'en-US', 'ta-IN', 'ml-IN', 'hi-IN'],
    sampleLine: {
      'en-IN': 'Hey! ZOYA here. Just say the command and I will handle your Android controls safely.',
      'en-US': 'Hey! ZOYA here. Just say the command and I will handle your Android controls safely.',
      'ta-IN': 'ஹாய்! நான் ZOYA. என்ன ஹெல்ப் வேணும்னு சொல்லுங்க, பண்ணிறேன்.',
      'ml-IN': 'ഹായ്! ഞാൻ ZOYA ആണ്. എന്ത് സഹായമാണ് വേണ്ടതെന്ന് പറയൂ.',
      'hi-IN': 'हे! मैं ZOYA हूँ। बताइए क्या कमांड देना है, मैं तुरंत मदद करूँगा।',
    },
  },
  {
    id: 'boy_cool_casual',
    name: 'Cool & Casual Boy Voice',
    category: 'boy',
    styleLabel: 'Cool & Casual',
    description: 'Effortless, laid-back confidence suited for quick mobile commands.',
    geminiVoice: 'Fenrir',
    styleDirection: 'Cool, casual, confident young male voice speaking smoothly with laid-back ease.',
    accent: 'Modern Casual',
    supportedLanguages: ['en-IN', 'en-US', 'ta-IN', 'ml-IN', 'hi-IN'],
    sampleLine: {
      'en-IN': 'Easy. Say the app name or volume percentage and we are good to go.',
      'en-US': 'Easy. Say the app name or volume percentage and we are good to go.',
      'ta-IN': 'சில்! ஆப் பேர் மட்டும் சொல்லுங்க, உடனே ஓபன் பண்ணிறேன்.',
      'ml-IN': 'എളുപ്പമാണ്. ആപ്പിന്റെ പേര് പറഞ്ഞാൽ മാത്രം മതി.',
      'hi-IN': 'आसान है। बस ऐप का नाम या वॉल्यूम बताइए, काम हो जाएगा।',
    },
  },
  {
    id: 'boy_energetic_expressive',
    name: 'Energetic & Expressive Boy Voice',
    category: 'boy',
    styleLabel: 'Energetic & Expressive',
    description: 'Upbeat, crisp, and engaging delivery for rapid voice control.',
    geminiVoice: 'Puck',
    styleDirection: 'Energetic, expressive, enthusiastic young male voice with lively pacing and clear diction.',
    accent: 'Dynamic Clear',
    supportedLanguages: ['en-IN', 'en-US', 'ta-IN', 'ml-IN', 'hi-IN'],
    sampleLine: {
      'en-IN': 'Awesome! Opening Settings and checking your quick controls right away.',
      'en-US': 'Awesome! Opening Settings and checking your quick controls right away.',
      'ta-IN': 'கலக்கலாம்! இதோ உடனே செட்டிங்ஸ் ஓபன் பண்ணிறேன்!',
      'ml-IN': 'അടിപൊളി! ഇപ്പോൾ തന്നെ സെറ്റിംഗ്സ് തുറക്കുകയാണ്!',
      'hi-IN': 'बढ़िया! अभी सेटिंग्स खोलकर चेक कर रहा हूँ!',
    },
  },
  {
    id: 'boy_calm_deep',
    name: 'Calm & Deep Boy Voice',
    category: 'boy',
    styleLabel: 'Calm & Deep',
    description: 'Composed, resonant, and grounded voice for clear focus.',
    geminiVoice: 'Charon',
    styleDirection: 'Calm, deep, composed young male voice with rich clarity and steady unhurried cadence.',
    accent: 'Grounded Studio',
    supportedLanguages: ['en-IN', 'en-US', 'ta-IN', 'ml-IN', 'hi-IN'],
    sampleLine: {
      'en-IN': 'Your device connection is secured. Sensitive actions will always ask for confirmation first.',
      'en-US': 'Your device connection is secured. Sensitive actions will always ask for confirmation first.',
      'ta-IN': 'உங்க சாதன இணைப்பு பாதுகாப்பாக உள்ளது. முக்கியமான செயல்களுக்கு அனுமதி கேட்பேன்.',
      'ml-IN': 'നിങ്ങളുടെ ഫോൺ കണക്ഷൻ സുരക്ഷിതമാണ്. പ്രധാന കാര്യങ്ങൾക്ക് അനുവാദം ചോദിക്കും.',
      'hi-IN': 'आपका डिवाइस सुरक्षित रूप से जुड़ा है। ज़रूरी कार्यों से पहले हमेशा पुष्टि माँगी जाएगी।',
    },
  },
  {
    id: 'boy_natural_conversational',
    name: 'Natural Conversational Boy Voice',
    category: 'boy',
    styleLabel: 'Natural Conversational',
    description: 'Authentic everyday tone ideal for mixed-language chats.',
    geminiVoice: 'Fenrir',
    styleDirection: 'Natural conversational young male voice, authentic everyday tone, relaxed and clear.',
    accent: 'Everyday Natural',
    supportedLanguages: ['en-IN', 'en-US', 'ta-IN', 'ml-IN', 'hi-IN'],
    sampleLine: {
      'en-IN': 'Sure thing. Want me to keep volume at fifty percent or turn it a bit higher?',
      'en-US': 'Sure thing. Want me to keep volume at fifty percent or turn it a bit higher?',
      'ta-IN': 'கண்டிப்பா. வால்யூம் அம்பது பர்சன்ட் வைக்கவா, இல்ல கொஞ்சம் அதிகம் பண்ணவா?',
      'ml-IN': 'തീർച്ചയായും. വോളിയം അമ്പത് ശതമാനം വെക്കണോ അതോ കൂട്ടണോ?',
      'hi-IN': 'बिल्कुल। वॉल्यूम पचास प्रतिशत रखूँ या थोड़ा और बढ़ा दूँ?',
    },
  },
  {
    id: 'boy_clear_professional',
    name: 'Clear & Professional Boy Voice',
    category: 'boy',
    styleLabel: 'Clear & Professional',
    description: 'Sharp, direct, and dependable delivery for command feedback.',
    geminiVoice: 'Charon',
    styleDirection: 'Clear, professional, concise young male voice with crisp articulation and balanced tone.',
    accent: 'Crisp Studio',
    supportedLanguages: ['en-IN', 'en-US', 'ta-IN', 'ml-IN', 'hi-IN'],
    sampleLine: {
      'en-IN': 'All parameters validated. Ready for your next Android instruction.',
      'en-US': 'All parameters validated. Ready for your next Android instruction.',
      'ta-IN': 'எல்லா விவரங்களும் சரிபார்க்கப்பட்டது. அடுத்த கமாண்ட் சொல்லுங்க.',
      'ml-IN': 'എല്ലാ വിവരങ്ങളും ശരിയാണ്. അടുത്ത നിർദ്ദേശം നൽകാം.',
      'hi-IN': 'सभी पैरामीटर सत्यापित हैं। अगले निर्देश के लिए तैयार हूँ।',
    },
  },
  {
    id: 'boy_cheerful_playful',
    name: 'Cheerful & Playful Boy Voice',
    category: 'boy',
    styleLabel: 'Cheerful & Playful',
    description: 'Friendly, light, and energetic tone that keeps things fun.',
    geminiVoice: 'Puck',
    styleDirection: 'Cheerful, playful, bright young male voice with warm smiling inflection and friendly clarity.',
    accent: 'Bright Youthful',
    supportedLanguages: ['en-IN', 'en-US', 'ta-IN', 'ml-IN', 'hi-IN'],
    sampleLine: {
      'en-IN': 'Hey friend! Six AM alarm queued up so you definitely do not miss the morning!',
      'en-US': 'Hey friend! Six AM alarm queued up so you definitely do not miss the morning!',
      'ta-IN': 'நண்பா! காலைல ஆறு மணி அலாரம் செட் பண்ணியாச்சு, மிஸ் பண்ணிடாதீங்க!',
      'ml-IN': 'കൂട്ടുകാരാ! രാവിലെ ആറ് മണിയുടെ അലാറം വെച്ചിട്ടുണ്ട്, ഉറങ്ങിക്കിടക്കല്ലേ!',
      'hi-IN': 'अरे दोस्त! सुबह छह बजे का अलार्म सेट है, अब सुबह मिस नहीं होगी!',
    },
  },
  {
    id: 'boy_gentle_relaxed',
    name: 'Gentle & Relaxed Boy Voice',
    category: 'boy',
    styleLabel: 'Gentle & Relaxed',
    description: 'Warm, mellow, and easy cadence for calm evening use.',
    geminiVoice: 'Charon',
    styleDirection: 'Gentle, relaxed, soft young male voice speaking slowly and warmly.',
    accent: 'Soft Ambient',
    supportedLanguages: ['en-IN', 'en-US', 'ta-IN', 'ml-IN', 'hi-IN'],
    sampleLine: {
      'en-IN': 'Take it easy tonight. I am here whenever you need a quick hand with your phone.',
      'en-US': 'Take it easy tonight. I am here whenever you need a quick hand with your phone.',
      'ta-IN': 'நிதானமா இருங்க. எப்ப தேவைப்பட்டாலும் நான் உதவ தயாரா இருக்கேன்.',
      'ml-IN': 'സമാധാനമായിരിക്കൂ. എപ്പോഴെങ്കിലും ആവശ്യമെങ്കിൽ ഞാൻ ഇവിടെയുണ്ട്.',
      'hi-IN': 'आराम से रहिए। जब भी फोन में कोई मदद चाहिए हो, मैं यहीं हूँ।',
    },
  },
];

export const VOICE_BY_ID = new Map(VOICE_LIBRARY.map((v) => [v.id, v]));

export type AllowedCommandAction =
  | 'OPEN_APP'
  | 'TOGGLE_FLASHLIGHT'
  | 'SET_VOLUME'
  | 'OPEN_SETTINGS'
  | 'SET_ALARM'
  | 'OPEN_DIALER'
  | 'NAVIGATE_SCREEN'
  | 'SCROLL_SCREEN'
  | 'INPUT_TEXT'
  | 'PRESS_BACK'
  | 'GO_HOME';

export interface CommandDefinition {
  action: AllowedCommandAction;
  label: string;
  description: string;
  requiresAccessibility: boolean;
  sensitiveByDefault: boolean;
  requiredParams: string[];
}

export const COMMAND_REGISTRY: Record<AllowedCommandAction, CommandDefinition> = {
  OPEN_APP: {
    action: 'OPEN_APP',
    label: 'Open App',
    description: 'Launch an installed Android application via package intent.',
    requiresAccessibility: false,
    sensitiveByDefault: false,
    requiredParams: ['appName'],
  },
  TOGGLE_FLASHLIGHT: {
    action: 'TOGGLE_FLASHLIGHT',
    label: 'Flashlight',
    description: 'Turn the device camera torch on or off via CameraManager.',
    requiresAccessibility: false,
    sensitiveByDefault: false,
    requiredParams: ['enabled'],
  },
  SET_VOLUME: {
    action: 'SET_VOLUME',
    label: 'Media Volume',
    description: 'Adjust STREAM_MUSIC volume percentage (0–100) via AudioManager.',
    requiresAccessibility: false,
    sensitiveByDefault: false,
    requiredParams: ['level'],
  },
  OPEN_SETTINGS: {
    action: 'OPEN_SETTINGS',
    label: 'Open Settings',
    description: 'Open Android system Settings or a supported settings section.',
    requiresAccessibility: false,
    sensitiveByDefault: false,
    requiredParams: [],
  },
  SET_ALARM: {
    action: 'SET_ALARM',
    label: 'Set Alarm',
    description: 'Create an alarm using official AlarmClock.ACTION_SET_ALARM intent.',
    requiresAccessibility: false,
    sensitiveByDefault: false,
    requiredParams: ['hour', 'minute'],
  },
  OPEN_DIALER: {
    action: 'OPEN_DIALER',
    label: 'Open Dialer',
    description: 'Open the Android phone dialer (never places calls silently).',
    requiresAccessibility: false,
    sensitiveByDefault: true,
    requiredParams: [],
  },
  NAVIGATE_SCREEN: {
    action: 'NAVIGATE_SCREEN',
    label: 'Navigate UI',
    description: 'Navigate permitted UI labels using user-enabled Accessibility Service.',
    requiresAccessibility: true,
    sensitiveByDefault: true,
    requiredParams: ['target'],
  },
  SCROLL_SCREEN: {
    action: 'SCROLL_SCREEN',
    label: 'Scroll Screen',
    description: 'Scroll accessible content up or down via Accessibility Service.',
    requiresAccessibility: true,
    sensitiveByDefault: false,
    requiredParams: ['direction'],
  },
  INPUT_TEXT: {
    action: 'INPUT_TEXT',
    label: 'Input Text',
    description: 'Insert text into a focused editable field after explicit confirmation.',
    requiresAccessibility: true,
    sensitiveByDefault: true,
    requiredParams: ['text'],
  },
  PRESS_BACK: {
    action: 'PRESS_BACK',
    label: 'Press Back',
    description: 'Trigger global Back navigation via Accessibility Service.',
    requiresAccessibility: true,
    sensitiveByDefault: false,
    requiredParams: [],
  },
  GO_HOME: {
    action: 'GO_HOME',
    label: 'Go Home',
    description: 'Return to the Android Home screen via Accessibility Service.',
    requiresAccessibility: true,
    sensitiveByDefault: false,
    requiredParams: [],
  },
};

export const OFFICIAL_CREATORS = [
  {
    name: 'Rathesh B',
    initials: 'RB',
    role: 'Creator & Super Admin',
    defaultEmail: 'ratheshb60@gmail.com',
    note: 'Equal Super Admin authority alongside Palpandian I.',
  },
  {
    name: 'Palpandian I',
    initials: 'PI',
    role: 'Creator & Super Admin',
    defaultEmail: 'palpandian@zoya.app',
    note: 'Equal Super Admin authority alongside Rathesh B.',
  },
] as const;

export const SUPPORTED_LANGUAGES: Array<{
  id: SupportedLanguage;
  label: string;
  locale: string;
  example: string;
}> = [
  { id: 'Auto', label: 'Auto Detect', locale: 'en-IN', example: 'Hey ZOYA, YouTube open pannu.' },
  { id: 'Tanglish', label: 'Tanglish', locale: 'ta-IN', example: 'Flashlight on pannu.' },
  { id: 'Tamil', label: 'தமிழ் (Tamil)', locale: 'ta-IN', example: 'காலை 6 மணிக்கு அலாரம் வை.' },
  { id: 'English', label: 'English', locale: 'en-IN', example: 'Set media volume to 50%.' },
  { id: 'Malayalam', label: 'മലയാളം (Malayalam)', locale: 'ml-IN', example: 'സെറ്റിംഗ്സ് തുറക്കൂ.' },
  { id: 'Hindi', label: 'हिन्दी (Hindi)', locale: 'hi-IN', example: 'इंस्टाग्राम खोलो।' },
];

export const DEFAULT_DEVICE_PERMISSIONS = [
  {
    key: 'APP_LAUNCH',
    label: 'Launch Installed Apps',
    description: 'Required to open supported applications via Android package intents.',
    required: true,
  },
  {
    key: 'CAMERA_TORCH',
    label: 'Flashlight / Torch Control',
    description: 'Uses CameraManager.setTorchMode without opening camera preview.',
    required: false,
  },
  {
    key: 'AUDIO_VOLUME',
    label: 'Media Volume Control',
    description: 'Adjusts media stream volume via Android AudioManager.',
    required: false,
  },
  {
    key: 'ALARM_CLOCK',
    label: 'Set Alarms',
    description: 'Creates alarms through SET_ALARM permission and AlarmClock intent.',
    required: false,
  },
  {
    key: 'MICROPHONE',
    label: 'Microphone (Push-to-Talk)',
    description: 'Used only when you explicitly activate voice input. Never listens silently.',
    required: false,
  },
  {
    key: 'ACCESSIBILITY_SERVICE',
    label: 'Accessibility Service (Optional)',
    description: 'Enables permitted screen scrolling, back/home navigation, and confirmed text input.',
    required: false,
  },
] as const;

export const GENERATED_ASSETS = {
  heroDark: '/src/assets/images/zoya_glass_dark_1798189625286.jpg',
  heroLight: '/src/assets/images/zoya_glass_light_1798189628335.jpg',
  androidDevice: '/src/assets/images/zoya_android_device_1798189628965.jpg',
  voiceGirl: '/src/assets/images/voice_girl_motif_1798189628418.jpg',
  voiceBoy: '/src/assets/images/voice_boy_motif_1798189630039.jpg',
} as const;
