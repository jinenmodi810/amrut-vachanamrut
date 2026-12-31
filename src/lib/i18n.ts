// Words used on the Learn screens, in the three learning languages.
import type { Lang } from "./store";

const en = {
  learn: "Learn", learned: "learned", stars: "stars", of: "of", continue: "Continue", start: "Start", startJourney: "Start your journey",
  next: "NEXT", review: "Quick review", reviewSub: "5 questions from what you've learned — so you never forget",
  unit: "Unit", lessons: "lessons", complete: "Complete",
  today: "Today", goalDone: "Goal done for today 🎉", finishBy: "At this pace you'll finish all 273 by",
  preparing: "Preparing", firstTime: "The first time takes a little while. After that it opens instantly.",
  couldnt: "Couldn't open this lesson", tryAgain: "Try again",
  question: "The question in the sabha", hear: "Let's hear what Maharaj said 👇",
  story: "Story", readToMe: "Read to me", teaching: "Teaching", goDeeper: "Go deeper", goDeeperBtn: "📖 Go deeper (for older students)",
  words: "Maharaj's words · original Gujarati", listen: "Listen", satsangWords: "Satsang words · tap to flip", tap: "tap",
  inLife: "In your life", exampleNote: "An everyday example to help you understand — not part of the Vachanamrut.",
  remember: "Remember it forever", sayWithMe: "Say it with me", say3: "Say it out loud 3 times 🙌",
  quiz: "Quiz", correct: "Jay Swaminarayan! Correct 🎉", notQuite: "Not quite — keep going 💪",
  lessonDone: "Lesson complete!", right: "right", tryToday: "🌼 Try today", readFull: "📜 Read the full Vachanamrut",
  done: "Done 🙏", startQuiz: "Start the quiz", choose: "Choose an answer", reviewDone: "Review done!", remembered: "remembered",
  youRemembered: "You remembered! 🎉", hereAnswer: "Here's the answer", backToLearn: "Back to Learn",
};
type Dict = typeof en;

const gu: Dict = {
  learn: "શીખો", learned: "શીખ્યા", stars: "સ્ટાર", of: "માંથી", continue: "આગળ વધો", start: "શરૂ કરો", startJourney: "તમારી યાત્રા શરૂ કરો",
  next: "હવે", review: "ઝડપી પુનરાવર્તન", reviewSub: "શીખેલામાંથી ૫ પ્રશ્નો — જેથી ક્યારેય ભૂલાય નહીં",
  unit: "વિભાગ", lessons: "પાઠ", complete: "પૂર્ણ",
  today: "આજે", goalDone: "આજનું લક્ષ્ય પૂરું 🎉", finishBy: "આ ગતિએ તમે બધા ૨૭૩ પૂરા કરશો",
  preparing: "તૈયાર થઈ રહ્યું છે", firstTime: "પહેલી વાર થોડો સમય લાગે છે. પછી તરત ખૂલશે.",
  couldnt: "આ પાઠ ખૂલી શક્યો નહીં", tryAgain: "ફરી પ્રયત્ન કરો",
  question: "સભામાં પ્રશ્ન", hear: "ચાલો સાંભળીએ મહારાજે શું કહ્યું 👇",
  story: "વાર્તા", readToMe: "મને વાંચી સંભળાવો", teaching: "ઉપદેશ", goDeeper: "ઊંડાણમાં", goDeeperBtn: "📖 ઊંડાણમાં (મોટા વિદ્યાર્થીઓ માટે)",
  words: "મહારાજના શબ્દો · મૂળ ગુજરાતી", listen: "સાંભળો", satsangWords: "સત્સંગના શબ્દો · ફેરવવા ટેપ કરો", tap: "ટેપ",
  inLife: "તમારા જીવનમાં", exampleNote: "સમજવા માટે રોજનું ઉદાહરણ — વચનામૃતનો ભાગ નથી.",
  remember: "હંમેશાં યાદ રાખો", sayWithMe: "મારી સાથે બોલો", say3: "૩ વાર મોટેથી બોલો 🙌",
  quiz: "પ્રશ્નોત્તરી", correct: "જય સ્વામિનારાયણ! સાચું 🎉", notQuite: "થોડું ચૂક્યા — આગળ વધો 💪",
  lessonDone: "પાઠ પૂર્ણ!", right: "સાચા", tryToday: "🌼 આજે કરો", readFull: "📜 આખું વચનામૃત વાંચો",
  done: "પૂર્ણ 🙏", startQuiz: "પ્રશ્નોત્તરી શરૂ કરો", choose: "જવાબ પસંદ કરો", reviewDone: "પુનરાવર્તન પૂરું!", remembered: "યાદ રહ્યા",
  youRemembered: "તમને યાદ રહ્યું! 🎉", hereAnswer: "આ રહ્યો જવાબ", backToLearn: "શીખો પર પાછા",
};

const hi: Dict = {
  learn: "सीखें", learned: "सीखे", stars: "स्टार", of: "में से", continue: "आगे बढ़ें", start: "शुरू करें", startJourney: "अपनी यात्रा शुरू करें",
  next: "अगला", review: "झटपट दोहराव", reviewSub: "सीखे हुए में से ५ प्रश्न — ताकि कभी न भूलें",
  unit: "भाग", lessons: "पाठ", complete: "पूर्ण",
  today: "आज", goalDone: "आज का लक्ष्य पूरा 🎉", finishBy: "इस गति से आप सभी २७३ पूरे करेंगे",
  preparing: "तैयार हो रहा है", firstTime: "पहली बार थोड़ा समय लगता है। उसके बाद तुरंत खुलेगा।",
  couldnt: "यह पाठ नहीं खुल सका", tryAgain: "फिर से कोशिश करें",
  question: "सभा में प्रश्न", hear: "चलिए सुनें महाराज ने क्या कहा 👇",
  story: "कहानी", readToMe: "मुझे पढ़कर सुनाओ", teaching: "उपदेश", goDeeper: "गहराई से", goDeeperBtn: "📖 गहराई से (बड़े विद्यार्थियों के लिए)",
  words: "महाराज के वचन · मूल गुजराती", listen: "सुनें", satsangWords: "सत्संग के शब्द · पलटने के लिए टैप करें", tap: "टैप",
  inLife: "आपके जीवन में", exampleNote: "समझने के लिए रोज़ का उदाहरण — वचनामृत का भाग नहीं।",
  remember: "हमेशा याद रखें", sayWithMe: "मेरे साथ बोलें", say3: "३ बार ज़ोर से बोलें 🙌",
  quiz: "प्रश्नोत्तरी", correct: "जय स्वामिनारायण! सही 🎉", notQuite: "थोड़ा चूक गए — आगे बढ़ें 💪",
  lessonDone: "पाठ पूर्ण!", right: "सही", tryToday: "🌼 आज करें", readFull: "📜 पूरा वचनामृत पढ़ें",
  done: "पूर्ण 🙏", startQuiz: "प्रश्नोत्तरी शुरू करें", choose: "उत्तर चुनें", reviewDone: "दोहराव पूरा!", remembered: "याद रहे",
  youRemembered: "आपको याद रहा! 🎉", hereAnswer: "यह रहा उत्तर", backToLearn: "सीखें पर वापस",
};

const ALL: Record<string, Dict> = { en, gu, hi, hinglish: en };
export const t = (lang: Lang): Dict => ALL[lang] ?? en;

/** Lessons exist in English, Gujarati and Hindi; Hinglish readers get English lessons. */
export const lessonLang = (lang: Lang): "en" | "gu" | "hi" => (lang === "gu" || lang === "hi" ? lang : "en");

export type Mode = "kids" | "student" | "quick";
export const MODES: { id: Mode; emoji: string; title: string; sub: string; mins: number }[] = [
  { id: "kids", emoji: "🧒", title: "Kids", sub: "Stories read aloud, simple words, fun quizzes", mins: 3 },
  { id: "student", emoji: "🎓", title: "Student", sub: "The full lesson with deeper explanations", mins: 4 },
  { id: "quick", emoji: "⚡", title: "Quick", sub: "For busy adults — the core teachings in 90 seconds", mins: 1.5 },
];
