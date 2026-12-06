/* نصوص الواجهة باللهجة السودانية + أيقونات SVG.
   الأسئلة وجمل المحاضرة تبقى كما هي في content.js */
(function (root) {
  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  var ICON = {
    path: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2l2.4 7.2H22l-6 4.4 2.3 7L12 16.8 5.7 20.6 8 13.6 2 9.2h7.6z"/></svg>',
    play: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>',
    check: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9.2 16.6L4.8 12.2l1.4-1.4 3 3 8-8 1.4 1.4z"/></svg>',
    lock: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17 8h-1V6a4 4 0 10-8 0v2H7a2 2 0 00-2 2v8a2 2 0 002 2h10a2 2 0 002-2v-8a2 2 0 00-2-2zm-7-2a2 2 0 114 0v2h-4V6zm2 11a2 2 0 110-4 2 2 0 010 4z"/></svg>',
    review: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 5a7 7 0 00-7 7H3l3.5 3.5L10 12H7a5 5 0 115 5v2a7 7 0 000-14z"/></svg>',
    exam: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 3h10a2 2 0 012 2v16l-7-3-7 3V5a2 2 0 012-2zm2 5v2h6V8H9zm0 4v2h6v-2H9z"/></svg>',
    points: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2l2.1 6.5H21l-5.4 3.9 2.1 6.5L12 15.9 6.3 18.9l2.1-6.5L3 8.5h6.9z"/></svg>',
    streak: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13 2s1 3-1 6c2 0 5 2 5 6a6 6 0 11-12 0c0-3 2-5 3-7-1 2 0 4 1 5 0-3 2-6 4-10z"/></svg>',
    heart: '<svg class="ico heart-ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 21s-7.2-4.5-9.5-8.2C.5 9.6 2.2 6 5.5 6c1.8 0 3.2 1 4 2.2C10.3 7 11.7 6 13.5 6c3.3 0 5 3.6 3 6.8C19.2 16.5 12 21 12 21z"/></svg>',
    sound: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 10v4h3l5 4V6L7 10H4zm11.5 2a3.5 3.5 0 00-1.8-3.1v6.2A3.5 3.5 0 0015.5 12zm0-7.5v2.1a6 6 0 010 10.8v2.1a8 8 0 000-15z"/></svg>',
    mute: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 10v4h3l5 4V6L7 10H4zm12.5 1.6l2.1-2.1 1.4 1.4-2.1 2.1 2.1 2.1-1.4 1.4-2.1-2.1-2.1 2.1-1.4-1.4 2.1-2.1-2.1-2.1 1.4-1.4 2.1 2.1z"/></svg>',
    exit: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M10 4v2H5v12h5v2H3V4h7zm4.5 4.5l5 3.5-5 3.5V13H9v-2h5.5V8.5z"/></svg>',
    wrong: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.4 6.4l1.4-1.4L12 9.2l4.2-4.2 1.4 1.4L13.4 10.6l4.2 4.2-1.4 1.4L12 12l-4.2 4.2-1.4-1.4 4.2-4.2z"/></svg>',
    celebrate: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 20l2-7 4 1-1 4-5 2zm8.5-9.5l1.2-3.5 1.6 1.2-1.5 3.2-1.3-.9zm5.2-5.3l.9-2.7 2.1.7-.9 2.7-2.1-.7zM9 4l.8 2.4-2.2.8L6.8 4.8 9 4zm7 7l2.5.9-.8 2.3-2.5-.9.8-2.3z"/></svg>'
  };

  function icon(name, cls) {
    var svg = ICON[name] || "";
    if (!svg) return "";
    return cls ? svg.replace('class="ico"', 'class="ico ' + cls + '"') : svg;
  }

  var COPY = {
    credit: "تم التصميم بواسطة Sunammi",
    homeHintDone: "وصلت أعلى رتبة، ما شاء الله",
    homeHintExam: "الاختبار بيفتح رتبة ",
    homeHintRank: "بعد ",
    homeHintRankTail: " دروس: ",
    startLesson: "يلا نبدأ: ",
    startExam: "يلا اختبار الإتقان",
    startReview: "راجع أخطاك",
    points: "النقاط",
    streak: "السلسلة",
    day: " يوم",
    ofToday: " اليوم",
    soundOn: "الصوت شغال",
    soundOff: "الصوت مطفي",
    reviewCount: " مراجعة",
    reviewTitle: "مراجعة اليوم",
    reviewBusy: "أخطاء مستنياك تثبّتها",
    reviewEmpty: "ما في أخطاء اليوم، تمام",
    reviewEmptyCard: "ما في أخطاء معلّقة",
    reviewEmptyBody: "كمّل درس، وأي حاجة تغلط فيها بترجع هنا.",
    statusDone: "خلّصتها",
    statusNow: "ابدأ الحين",
    statusOpen: "مفتوح",
    statusLocked: "كمّل اللي قبله",
    statusFlag: "راجعه بعد الاختبار",
    examTitle: "اختبار الإتقان",
    examDone: "خلّصته",
    examReady: "15 سؤال · النجاح من 80٪",
    examLocked: "بعد ما تكمّل ",
    examLockedTail: " دروس",
    exit: "اطلع",
    home: "المسار",
    continueNext: "الدرس الجاي: ",
    goExam: "يلا الاختبار",
    retryWeak: "ثبّت الباقي",
    modalTitle: "تطلع من الدرس؟",
    modalBody: "نقاطك محفوظة، بس الدرس ما بيتسجّل متقن إلا لما تكمّله.",
    modalYes: "اطلع",
    modalNo: "كمّل",
    toastLocked: "كمّل الدرس اللي قبله أول.",
    toastExam: "الاختبار بيفتح بعد ما تكمّل ",
    toastExamTail: " دروس.",
    fromLecture: "من المحاضرة",
    fixInfo: "نثبّت المعلومة",
    partReview: "مراجعة الجزء ده",
    weakPart: "الجزء الضعيف",
    heartsOut: "القلوب خلصت",
    understood: "تمام، اختبرني",
    check: "ثبّت",
    next: "يلا التالي",
    again: "أعد السؤال",
    reviewLines: "راجع الجمل",
    fixWeak: "ثبّت الجزء الضعيف",
    restoreHearts: "رجّع القلوب",
    result: "النتيجة",
    bridge: "ما وصلت 80٪ بعد. بنرجع للجزء الضعيف بس، مش الدرس كله.",
    recoveryHint: "اقرأ الجملة وبعدين كمّل عشان ترجع القلوب.",
    bridgeTitle: "ثبّت الجزء الضعيف بس",
    orderHint: "اضغط المراحل بالترتيب من الأولى للأخيرة.",
    matchHint: "اختار الاسم وبعدين اختار اللي يقابله.",
    orderReveal: "الترتيب الصح: ",
    feedbackOkTitle: "ما شاء الله",
    feedbackBadTitle: "ما عليه، من نص المحاضرة",
    recoveryTitle: "جملة ",
    ofWord: " من ",
    partWord: "جزء ",
    reviewWord: "راجع",
    resultReview: "خلصت المراجعة",
    resultPass: "خلّصتها يا وحش",
    resultFail: "لسه محتاج تثبيت",
    fixedCards: "ثبّتنا ",
    fixedCardsTail: " بطاقة.",
    masteryLine: "الإتقان ",
    pointsRound: " نقطة",
    firstRound: "الجولة الأولى كانت ",
    missLessons: "راجع الدروس دي وبعدين أعد الاختبار:",
    examBanner: "من كل دروس المحاضرة",
    examName: "اختبار الإتقان",
    reviewBanner: "لحد إجابتين صح ورا بعض",
    reviewName: "مراجعة اليوم",
    stepQ: "سؤال ",
    stepFix: "تثبيت ",
    stepPart: "جزء ",
    okPicks: [
      "زيك يا بطل",
      "ما شاء الله، ثبّتت",
      "كده الشغل تمام",
      "أحسنت، كمّل كده",
      "يا سلام، إجابة نضيفة"
    ],
    badPicks: [
      "ما عليه، نرجع للكتاب",
      "غلطة بسيطة، نثبّتها",
      "عادي، ركّز ونكمّل",
      "ما في مشكلة، نقرأ ونرجع"
    ],
    passPicks: [
      "خلّصتها يا وحش",
      "تمّت بنجاح، يلا الدرس الجاي",
      "ما شاء الله عليك",
      "كده المسار ماشي معاك"
    ],
    failPicks: [
      "لسه شوية، نثبّت ونرجع",
      "ما خلصت بعد، بس قريب",
      "كمّل التثبيت وهتمشي"
    ]
  };

  function okLine() { return pick(COPY.okPicks); }
  function badLine() { return pick(COPY.badPicks); }
  function passLine() { return pick(COPY.passPicks); }
  function failLine() { return pick(COPY.failPicks); }

  root.UI = { COPY: COPY, icon: icon, okLine: okLine, badLine: badLine, passLine: passLine, failLine: failLine };
})(typeof window !== "undefined" ? window : globalThis);
