// Child tour slides. Most child actions happen on a block overlay (live UI that
// only appears when an app is attempted and blocked), so slides 3 and 4 are
// text-only center cards.

const nav = (target) => () => window.__pearTourNavigate?.(target);

export const CHILD_TOUR_SLIDES = [
  {
    title: 'مرحبًا بك في Family Control',
    body: 'يستخدم والدك هذا التطبيق لتنظيم استخدام هذا الهاتف. هنا ترى حالة الاتصال والحماية، ويمكنك طلب وقت إضافي.',
    navigate: nav('home'),
  },
  {
    title: 'شاشتك الرئيسية',
    body: 'ترى هنا هل أنت متصل بوالدك، وهل الحماية تعمل. زر «طلباتي» يعرض طلباتك وردود والدك.',
    targetId: 'child-home-status',
    navigate: nav('home'),
  },
  {
    title: 'تحتاج وقتًا إضافيًا؟',
    body: 'عندما يُحظر تطبيق أو ينتهي وقتك، اضغط «طلب» على شاشة الحظر. يصل إشعار إلى والدك ويستطيع الموافقة من هاتفه.',
    navigate: nav('home'),
  },
  {
    title: 'السماح بالرمز',
    body: 'إذا أعطاك والدك رمزًا، يمكنك إدخاله على شاشة الحظر لوقت قصير دون انتظار. كل استخدام يُسجَّل.',
    navigate: nav('home'),
    cta: 'فهمت',
  },
];

// Auto-tour after first pairing skips the welcome slide since the welcome card
// already covered that same intro.
export const CHILD_TOUR_AFTER_PAIR_SLIDES = CHILD_TOUR_SLIDES.slice(1);
