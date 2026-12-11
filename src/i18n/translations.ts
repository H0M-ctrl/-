import type { AvatarId, LanguageCode, QuestionCategory, VoiceMode } from '../../shared/types';

export interface TranslationStrings {
  brandName: string;
  brandBy: string;
  tagline: string;
  startPlaying: string;
  createRoom: string;
  joinRoom: string;
  howToPlayTitle: string;
  howToPlaySteps: [string, string, string];
  back: string;
  settings: string;
  playerNameLabel: string;
  playerNamePlaceholder: string;
  chooseAvatar: string;
  roomCodeLabel: string;
  roomCodePlaceholder: string;
  gameModeLabel: string;
  modeTruthOnly: string;
  modeTruthOrDare: string;
  createRoomSubmit: string;
  joinRoomSubmit: string;
  waitingLobbyTitle: string;
  roomCodeTitle: string;
  copyCode: string;
  copied: string;
  copyInviteLink: string;
  inviteCopied: string;
  playersConnected: string;
  minPlayersNotice: string;
  startGame: string;
  waitingForOwner: string;
  leaveRoom: string;
  ownerBadge: string;
  online: string;
  offline: string;
  kickPlayer: string;
  roundLabel: string;
  spinButton: string;
  spinningLabel: string;
  spinAgain: string;
  nextRound: string;
  skipQuestion: string;
  changeQuestion: string;
  returnToFreeChat: string;
  questionerLabel: string;
  answererLabel: string;
  mouthPointerHint: string;
  bottomPointerHint: string;
  readyToSpinPrompt: string;
  voiceChatTitle: string;
  enableMic: string;
  disableMic: string;
  muteIncoming: string;
  unmuteIncoming: string;
  speakingNow: string;
  micMuted: string;
  micPermissionDenied: string;
  voiceConnectedLiveKit: string;
  voiceConnectedP2P: string;
  voiceConnecting: string;
  voiceModeLabel: string;
  voiceModes: Record<VoiceMode, string>;
  playerVolumes: string;
  soundSettings: string;
  soundEffects: string;
  soundVolume: string;
  micSettings: string;
  micDevice: string;
  testMic: string;
  stopMicTest: string;
  micTestActiveHint: string;
  languageSettings: string;
  arabicEgypt: string;
  englishOption: string;
  categoriesLabel: string;
  customQuestionsLabel: string;
  addCustomQuestionPlaceholder: string;
  addQuestionBtn: string;
  gameRulesLabel: string;
  allowAnyPlayerToSpin: string;
  ownerControlsVoice: string;
  endGameToLobby: string;
  truthTag: string;
  dareTag: string;
  kickedNotice: string;
  categories: Record<QuestionCategory, string>;
  avatars: Record<AvatarId, string>;
}

const AR: TranslationStrings = {
  brandName: 'H0M SPIN & TRUTH',
  brandBy: 'بتطوير H0M',
  tagline: 'لفّ الزجاجة ثلاثية الأبعاد، اسأل بصراحة، وتكلّم مع أصحابك لايف بالمايك.',
  startPlaying: 'ابدأ اللعب الآن',
  createRoom: 'إنشاء غرفة',
  joinRoom: 'دخول غرفة',
  howToPlayTitle: 'طريقة اللعب في ٣ خطوات',
  howToPlaySteps: [
    'أنشئ غرفة خاصة في ثانية وابعت رابط الدعوة لأصحابك من غير تسجيل حساب.',
    'افتح المايك وتكلّموا لايف حوالين الترابيزة الدائرية، واضغط على لفّ الزجاجة.',
    'الجهة الخلفية للزجاجة بتختار السائل، والفوهة بتختار المجيب — وبس كده!',
  ],
  back: 'رجوع',
  settings: 'الإعدادات',
  playerNameLabel: 'اسمك في القعدة',
  playerNamePlaceholder: 'اكتب اسمك (مثال: أحمد)',
  chooseAvatar: 'اختار شخصيتك',
  roomCodeLabel: 'كود الغرفة',
  roomCodePlaceholder: 'مثال: H0M74K',
  gameModeLabel: 'نظام اللعبة',
  modeTruthOnly: 'صراحة فقط',
  modeTruthOrDare: 'صراحة وجرأة (تحديات)',
  createRoomSubmit: 'إنشاء الغرفة والبدء',
  joinRoomSubmit: 'دخول الغرفة',
  waitingLobbyTitle: 'صالة الانتظار',
  roomCodeTitle: 'كود الغرفة',
  copyCode: 'نسخ الكود',
  copied: 'تم النسخ',
  copyInviteLink: 'نسخ رابط الدعوة',
  inviteCopied: 'تم نسخ رابط الدعوة',
  playersConnected: 'اللاعبون المتصلون',
  minPlayersNotice: 'محتاجين لاعبين اتنين على الأقل عشان نبدأ اللعب',
  startGame: 'ابدأ اللعبة',
  waitingForOwner: 'في انتظار مالك الغرفة لبدء اللعبة...',
  leaveRoom: 'مغادرة الغرفة',
  ownerBadge: 'المالك',
  online: 'متصل',
  offline: 'غير متصل',
  kickPlayer: 'طرد',
  roundLabel: 'الجولة',
  spinButton: 'لفّ الزجاجة',
  spinningLabel: 'الزجاجة بتلف...',
  spinAgain: 'لفّ تاني',
  nextRound: 'الجولة الجاية',
  skipQuestion: 'تخطي السؤال',
  changeQuestion: 'سؤال تاني',
  returnToFreeChat: 'رجوع للشات الحر',
  questionerLabel: 'السائل (القاعدة)',
  answererLabel: 'المجيب (الفوهة)',
  mouthPointerHint: 'فوهة الزجاجة تحدد المجيب',
  bottomPointerHint: 'قاعدة الزجاجة تحدد السائل',
  readyToSpinPrompt: 'اضغط "لفّ الزجاجة" عشان نعرف مين هيسأل ومين هيجاوب',
  voiceChatTitle: 'الصوت المباشر',
  enableMic: 'افتح المايك',
  disableMic: 'اقفل المايك',
  muteIncoming: 'كتم صوت الآخرين',
  unmuteIncoming: 'تشغيل صوت الآخرين',
  speakingNow: 'يتكلم الآن',
  micMuted: 'المايك مقفول',
  micPermissionDenied: 'يرجى السماح بصلاحية المايكروفون من المتصفح',
  voiceConnectedLiveKit: 'LiveKit صوت مباشر',
  voiceConnectedP2P: 'WebRTC صوت مباشر',
  voiceConnecting: 'جاري توصيل الصوت...',
  voiceModeLabel: 'وضع التحدث',
  voiceModes: {
    open: 'شات مفتوح للجميع',
    question: 'دور السائل فقط',
    answer: 'دور المجيب فقط',
    discussion: 'نقاش حر للجميع',
  },
  playerVolumes: 'مستوى صوت اللاعبين',
  soundSettings: 'إعدادات المؤثرات الصوتية',
  soundEffects: 'أصوات لفّ الزجاجة والتنبيهات',
  soundVolume: 'مستوى صوت المؤثرات',
  micSettings: 'إعدادات المايكروفون والصوت',
  micDevice: 'جهاز المايكروفون',
  testMic: 'اختبار المايك',
  stopMicTest: 'إيقاف الاختبار',
  micTestActiveHint: 'اتكلم دلوقتي عشان تسمع صوتك وتتأكد إن المايك شغال تمام',
  languageSettings: 'اللغة والاتجاه',
  arabicEgypt: 'العربية (مصر)',
  englishOption: 'English',
  categoriesLabel: 'تصنيفات الأسئلة',
  customQuestionsLabel: 'أسئلة مخصصة من اللاعبين',
  addCustomQuestionPlaceholder: 'اكتب سؤالك أو التحدي بالمصري...',
  addQuestionBtn: 'إضافة السؤال',
  gameRulesLabel: 'قوانين وصلاحيات الغرفة',
  allowAnyPlayerToSpin: 'السماح لأي لاعب بلفّ الزجاجة',
  ownerControlsVoice: 'تطبيق أدوار الكلام حسب وضع الصوت',
  endGameToLobby: 'العودة لصالة الانتظار',
  truthTag: 'صراحة',
  dareTag: 'تحدي وجرأة',
  kickedNotice: 'تم إخراجك من الغرفة بواسطة مالك الغرفة.',
  categories: {
    embarrassing: 'صراحة محرجة',
    funny: 'صراحة مضحكة',
    romance: 'حب ورومانسية',
    friends: 'أسئلة بين الأصحاب',
    personal: 'أسئلة شخصية',
    deep: 'أسئلة عميقة',
    secrets: 'أسرار واعترافات',
    bold: 'أسئلة جريئة',
    dares: 'تحديات مضحكة',
  },
  avatars: {
    crown: 'التاج الملكي',
    moon: 'هلال الليل',
    bolt: 'شرارة',
    flame: 'شعلة',
    diamond: 'ألماس',
    mask: 'قناع الغموض',
    comet: 'نيزك',
    lotus: 'لوتس',
    falcon: 'صقر',
    vinyl: 'نغمة',
    compass: 'بوصلة',
    sphinx: 'أبو الهول',
  },
};

const EN: TranslationStrings = {
  brandName: 'H0M SPIN & TRUTH',
  brandBy: 'Developed by H0M',
  tagline: 'Spin the 3D glass bottle, ask bold questions, and talk live with friends.',
  startPlaying: 'Start Playing',
  createRoom: 'Create Room',
  joinRoom: 'Join Room',
  howToPlayTitle: 'How to Play in 3 Steps',
  howToPlaySteps: [
    'Create a private room in seconds and share the invite link—no account needed.',
    'Turn on your mic around the circular table and press Spin Bottle.',
    'The bottle base picks the Questioner and the mouth picks the Answerer!',
  ],
  back: 'Back',
  settings: 'Settings',
  playerNameLabel: 'Display Name',
  playerNamePlaceholder: 'Enter your name (e.g. Ahmed)',
  chooseAvatar: 'Choose Avatar',
  roomCodeLabel: 'Room Code',
  roomCodePlaceholder: 'e.g. H0M74K',
  gameModeLabel: 'Game Mode',
  modeTruthOnly: 'Truth Only',
  modeTruthOrDare: 'Truth or Dare',
  createRoomSubmit: 'Create Private Room',
  joinRoomSubmit: 'Join Room',
  waitingLobbyTitle: 'Waiting Lobby',
  roomCodeTitle: 'Room Code',
  copyCode: 'Copy Code',
  copied: 'Copied',
  copyInviteLink: 'Copy Invite Link',
  inviteCopied: 'Invite Link Copied',
  playersConnected: 'Connected Players',
  minPlayersNotice: 'Need at least 2 players to start the match',
  startGame: 'Start Game',
  waitingForOwner: 'Waiting for the room owner to start the game...',
  leaveRoom: 'Leave Room',
  ownerBadge: 'Owner',
  online: 'Online',
  offline: 'Offline',
  kickPlayer: 'Kick',
  roundLabel: 'Round',
  spinButton: 'Spin Bottle',
  spinningLabel: 'Spinning...',
  spinAgain: 'Spin Again',
  nextRound: 'Next Round',
  skipQuestion: 'Skip Question',
  changeQuestion: 'Change Question',
  returnToFreeChat: 'Return to Free Chat',
  questionerLabel: 'Questioner (Base)',
  answererLabel: 'Answerer (Mouth)',
  mouthPointerHint: 'Bottle mouth selects Answerer',
  bottomPointerHint: 'Bottle bottom selects Questioner',
  readyToSpinPrompt: 'Press "Spin Bottle" to pick who asks and who answers',
  voiceChatTitle: 'Live Voice',
  enableMic: 'Enable Mic',
  disableMic: 'Mute Mic',
  muteIncoming: 'Mute Incoming',
  unmuteIncoming: 'Unmute Incoming',
  speakingNow: 'Speaking',
  micMuted: 'Mic Off',
  micPermissionDenied: 'Please allow microphone access in your browser settings',
  voiceConnectedLiveKit: 'LiveKit Voice Active',
  voiceConnectedP2P: 'WebRTC Live Voice',
  voiceConnecting: 'Connecting voice...',
  voiceModeLabel: 'Voice Mode',
  voiceModes: {
    open: 'Open Chat',
    question: 'Question Mode',
    answer: 'Answer Mode',
    discussion: 'Free Discussion',
  },
  playerVolumes: 'Player Volumes',
  soundSettings: 'Sound Effects',
  soundEffects: 'Bottle spin & chime audio',
  soundVolume: 'Effects Volume',
  micSettings: 'Microphone & Audio',
  micDevice: 'Microphone Input',
  testMic: 'Test Microphone',
  stopMicTest: 'Stop Test',
  micTestActiveHint: 'Speak now to hear your mic loopback and verify input levels',
  languageSettings: 'Language & Layout',
  arabicEgypt: 'العربية (مصر)',
  englishOption: 'English',
  categoriesLabel: 'Question Categories',
  customQuestionsLabel: 'Custom Questions',
  addCustomQuestionPlaceholder: 'Write a custom question or dare...',
  addQuestionBtn: 'Add Question',
  gameRulesLabel: 'Game Rules & Room Permissions',
  allowAnyPlayerToSpin: 'Allow any player to spin the bottle',
  ownerControlsVoice: 'Enforce speaking turns per voice mode',
  endGameToLobby: 'Return to Lobby',
  truthTag: 'Truth',
  dareTag: 'Dare',
  kickedNotice: 'You were removed from the room by the owner.',
  categories: {
    embarrassing: 'Embarrassing',
    funny: 'Funny Truth',
    romance: 'Love & Romance',
    friends: 'Between Friends',
    personal: 'Personal',
    deep: 'Deep Talks',
    secrets: 'Secrets & Confessions',
    bold: 'Bold Questions',
    dares: 'Funny Dares',
  },
  avatars: {
    crown: 'Crown',
    moon: 'Crescent',
    bolt: 'Spark',
    flame: 'Flame',
    diamond: 'Diamond',
    mask: 'Mask',
    comet: 'Comet',
    lotus: 'Lotus',
    falcon: 'Falcon',
    vinyl: 'Sound',
    compass: 'Compass',
    sphinx: 'Sphinx',
  },
};

export function getTranslations(lang: LanguageCode): TranslationStrings {
  return lang === 'en' ? EN : AR;
}
