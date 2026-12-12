// Parent tour slides. Each slide can specify:
//   navigate() — switches top-level tabs by calling window.__pearTourNavigate(target)
//   targetId — data-tour-id attribute of the element to spotlight (omit for centered card)
//   title, body, cta — copy

const nav = (target) => () => window.__pearTourNavigate?.(target);

export const PARENT_TOUR_SLIDES = [
  {
    title: 'Welcome to Family Control',
    body: "Control which apps your child's phone can open. It works directly between the two phones: no servers, no accounts.",
    navigate: nav('dashboard'),
  },
  {
    title: "Pair with your child's phone",
    body: "Tap Add Child on Home. A QR code appears: scan it with your child's phone. It works once, for 10 minutes.",
    targetId: 'dashboard-add-child',
    navigate: nav('dashboard'),
  },
  {
    title: 'Home',
    body: "Each child shows whether protection is working, whether your last change was applied, and when the phone was last connected. Tap a child to open it.",
    targetId: 'dashboard-child-card',
    navigate: nav('dashboard'),
  },
  {
    title: 'Apps',
    body: 'Block or allow each app, or several at once. Give temporary access for 15, 30, 60 or 120 minutes.',
    targetId: 'child-tab-apps',
    navigate: nav('child:apps'),
  },
  {
    title: 'Alerts',
    body: "You are told when protection is turned off, when the phone has not connected for a while, and when your child asks for time.",
    targetId: 'child-tab-activity',
    navigate: nav('child:activity'),
  },
  {
    title: "You're ready",
    body: 'You can replay this tour from Settings, About.',
    navigate: nav('dashboard'),
    cta: 'Get Started',
  },
];

// Auto-tour after first successful pairing skips the Welcome and Pair slides since
// the parent has already dismissed the welcome card and just finished pairing.
export const PARENT_TOUR_AFTER_PAIR_SLIDES = PARENT_TOUR_SLIDES.slice(2);
