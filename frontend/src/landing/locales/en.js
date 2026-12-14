// Landing page copy — English.
// Keys must match tr.js. Written for English-speaking business owners,
// not translated word for word.

const en = {
  meta: {
    lang: 'en',
    locale: 'en-GB',
    title: 'RandevumTakip – Online booking for appointment-based businesses',
    description:
      'An online booking page and simple admin panel for barbers, salons, clinics and every business that runs on appointments.',
  },

  header: {
    nav: [
      { href: '#sektorler', label: 'Who it’s for' },
      { href: '#nasil-calisir', label: 'How it works' },
      { href: '#ozellikler', label: 'Features' },
      { href: '#sorular', label: 'FAQ' },
    ],
    mainMenu: 'Main menu',
    mobileMenu: 'Mobile menu',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
    panel: 'Log in',
    apply: 'Get started',
    language: 'Language',
    theme: 'Theme',
    toDark: 'Switch to dark theme',
    toLight: 'Switch to light theme',
    light: 'Light',
    dark: 'Dark',
  },

  hero: {
    pill: 'For barbers, therapists and everyone who works by appointment',
    title: 'Fewer calls. Fuller calendar.',
    lead:
      'Your clients see your open slots on their own phone and book themselves. You run the whole day from one simple panel, without putting down the scissors.',
    primary: 'Apply now',
  },

  // Promo film in the hero (muted, looping)
  heroVideo: {
    label: 'RandevumTakip promo film',
    soundOn: 'Turn sound on',
    soundOff: 'Turn sound off',
    play: 'Play the promo film',
    pause: 'Pause the promo film',
    // The video's on-screen text is Turkish
    languageTag: 'Türkçe',
    languageNote: 'This video is in Turkish',
  },

  // Product walkthrough in the "How it works" section
  usageVideo: {
    title: 'How it works',
    lead: 'A three-minute tour: how a client books, and how you run your day from the panel.',
    label: 'RandevumTakip walkthrough video',
    play: 'Play the walkthrough video',
    duration: '3 min 15 s',
    chaptersTitle: 'Chapters',
    chaptersHint: 'Tap a chapter to jump to it.',
    subtitles: 'Subtitles',
    subtitlesOn: 'On',
    subtitlesOff: 'Off',
    subtitleLabel: 'Türkçe (Turkish)',
    languageTag: 'Türkçe',
    languageNote: 'This video and its subtitles are in Turkish',
    chapters: [
      'Opening',
      'How a client books',
      'Logging in to the panel',
      'Overview',
      'Appointments: view, add, reschedule, cancel',
      'Clients and the client card',
      'Adding and editing services',
      'Team, schedules and time off',
      'Opening hours and holidays',
      'Business settings and notifications',
      'Closing',
    ],
  },

  band: {
    title: 'Built for businesses that run on time slots and appointments',
    marqueeAria: 'Industries',
    facts: [
      'We set it up together',
      'Works on any device',
      'A number you can actually call',
    ],
  },

  sectors: [
    'Barbers',
    'Hair salons',
    'Beauty salons',
    'Nails & lashes',
    'Skin care',
    'Spa & massage',
    'Dietitians',
    'Therapists',
    'Physiotherapy',
    'Dental clinics',
    'Vets',
    'Personal trainers',
    'Pilates studios',
    'Tattoo studios',
    'Car wash',
    'Photo studios',
    'Private tutors',
    'Consultants',
  ],

  pains: {
    title: 'Say goodbye to the paper diary',
    lead: 'Every business that runs on a paper diary deals with the same four headaches. Each one has a fix.',
    items: [
      {
        icon: 'phone',
        pain: 'The phone rings while you’re with a client',
        fix: 'Instead of calling to ask what’s free, clients pick an open slot themselves. Your phone goes quiet.',
      },
      {
        icon: 'bell',
        pain: 'People forget, and the chair sits empty',
        fix: 'A short message a few hours before the appointment gets them out the door.',
      },
      {
        icon: 'note',
        pain: 'Two names end up in the same slot',
        fix: 'Once a slot is taken it disappears from the list. Nobody else can even see it.',
      },
      {
        icon: 'users',
        pain: 'Who came in, when, and for what? Nobody remembers',
        fix: 'Every client’s past visits and your private notes live on one card.',
      },
    ],
  },

  notebook: {
    day: 'Thursday',
    lines: [
      { text: '10:00 Emre - cut' },
      { text: '10:00 Mert beard', struck: true },
      { text: '↳ same time?!', note: true },
      { text: '11:30 Can ????' },
      { text: '13:00 Burak', struck: true },
      { text: '14:00 Ali tel: 0532…' },
      { text: 'no-show, didn’t call', note: true },
    ],
    badge: 'No double bookings',
    screen: [
      { time: '10:00', text: 'Emre, haircut' },
      { time: '10:30', text: 'Mert, beard trim' },
      { time: '11:30', text: 'Can, cut & beard' },
      { time: '14:00', text: 'Ali, haircut' },
    ],
  },

  showcase: {
    customer: {
      for: 'What your clients see',
      title: 'Tap the link, pick a time, done',
      text:
        'Your business gets its own booking link. Add it to your Instagram bio, your Google Maps listing or your business card, and clients book from there.',
      checks: [
        'Only genuinely free slots are shown',
        'Sign-in with a one-time code sent to their phone',
        'Clients can check and cancel their own bookings',
      ],
    },
    owner: {
      for: 'What you see',
      title: 'Your whole team’s day on one screen',
      text:
        'See at a glance who’s busy and who’s free. Messages go out on their own when it’s time.',
      checks: [
        'Hours, time off and services for each team member',
        'Confirmation, reminder and change messages',
        'Client history and private notes',
      ],
    },
  },

  mini: {
    initials: 'TN',
    businessName: 'Tulip Nail Studio',
    sample: 'Sample business',
    chips: ['Gel polish', 'Extensions', 'Manicure'],
    cta: 'Book this time',
  },

  staffCalendar: {
    day: 'Tuesday',
    staff: [
      {
        name: 'Deniz',
        tone: 'green',
        blocks: [
          { label: 'Highlights', top: 0, height: 3 },
          { label: 'Cut', top: 4, height: 1 },
        ],
      },
      {
        name: 'Ece',
        tone: 'sun',
        blocks: [
          { label: 'Brows', top: 0, height: 1 },
          { label: 'Waxing', top: 2, height: 2 },
          { label: 'Facial', top: 5, height: 2 },
        ],
      },
      {
        name: 'Kaan',
        tone: 'ink',
        blocks: [
          { label: 'Beard', top: 1, height: 1 },
          { label: 'Perm', top: 3, height: 3 },
        ],
      },
    ],
    toastTitle: 'Message sent',
    toastText: 'Reminder to Ece’s 16:00 client',
  },

  features: {
    title: 'What’s inside your panel',
    lead: 'Everything you need during the day, and all of it works on your phone.',
    tablistAria: 'Feature groups',
    groups: [
      {
        key: 'booking',
        label: 'Booking',
        items: [
          { icon: 'link', title: 'Your own booking link', text: 'A web address that’s yours. Share it anywhere, and clients come in and pick their own time.' },
          { icon: 'user', title: 'Choose a team member', text: 'Clients can pick who they want or choose “anyone”. The booking goes to whoever is free.' },
          { icon: 'shield', title: 'No double bookings', text: 'Even if two people grab the same slot at the same moment, only one of them gets it.' },
          { icon: 'clock', title: 'Service durations', text: 'A haircut takes 30 minutes, colour takes 90. Only the slots that fit are shown.' },
          { icon: 'phone', title: 'Add phone bookings too', text: 'Someone called? Add their appointment from the panel in two taps.' },
          { icon: 'swap', title: 'Reschedule and cancel', text: 'Move an appointment or cancel it, and your client is told straight away.' },
        ],
      },
      {
        key: 'customers',
        label: 'Clients',
        items: [
          { icon: 'lock', title: 'No passwords', text: 'Clients don’t create an account or remember a password. They just enter a one-time code sent to their phone.' },
          { icon: 'spark', title: 'Remembered for 6 months', text: 'On the same phone, no code is needed next time. Booking takes seconds.' },
          { icon: 'list', title: 'Client list', text: 'How often each client comes, when they last visited and what they had. Search and sort included.' },
          { icon: 'note', title: 'Private client notes', text: 'Jot down things like “likes it short” or “has an allergy”. Clients never see them; you see them every visit.' },
          { icon: 'calendar', title: 'Clients see their bookings', text: 'They can keep track of upcoming and past appointments on their own page.' },
          { icon: 'off', title: 'Your cancellation policy', text: 'You decide how close to the appointment online cancellation stops.' },
        ],
      },
      {
        key: 'team',
        label: 'Team & calendar',
        items: [
          { icon: 'users', title: 'Your team side by side', text: 'Each person has their own column, so you can see who’s free at a glance.' },
          { icon: 'clock', title: 'Individual working hours', text: 'One works mornings, another afternoons? Set hours for each person separately.' },
          { icon: 'off', title: 'Time off and closures', text: 'Holidays, lunch breaks, staff leave. Blocked times never appear to clients.' },
          { icon: 'check', title: 'Who does what', text: 'Make sure colour bookings only go to your colour specialist.' },
          { icon: 'calendar', title: 'Day and list views', text: 'See today hour by hour, or scan upcoming appointments as a list.' },
          { icon: 'list', title: 'Overview', text: 'Today’s and upcoming appointments, your booking link and a quick summary on one screen.' },
        ],
      },
      {
        key: 'messages',
        label: 'Notifications',
        items: [
          { icon: 'check', title: 'Booking confirmation', text: 'Clients get a confirmation message as soon as they book.' },
          { icon: 'bell', title: 'Reminders', text: 'A reminder goes out anywhere from 1 to 48 hours before, whenever you choose.' },
          { icon: 'swap', title: 'Change and cancellation alerts', text: 'If an appointment is moved or cancelled, the client knows right away.' },
          { icon: 'phone', title: 'New booking alerts for you', text: 'Get a message yourself whenever someone books or cancels online, if you like.' },
          { icon: 'list', title: 'Message history', text: 'See which message went to which client, and when, right in your panel.' },
          { icon: 'spark', title: 'You choose what goes out', text: 'Turn each notification on or off individually.' },
        ],
      },
      {
        key: 'security',
        label: 'Security',
        items: [
          { icon: 'shield', title: 'Your data stays yours', text: 'Each business’s clients and appointments are kept separate. No other business can see them.' },
          { icon: 'lock', title: 'Passwords are never stored', text: 'Passwords and verification codes are hashed so they can’t be read back.' },
          { icon: 'user', title: 'Protection against guessing', text: 'Too many wrong passwords in a row and sign-in is locked for a while.' },
          { icon: 'clock', title: 'Access from anywhere', text: 'Phone, tablet or computer: your panel opens on any device with a browser.' },
        ],
      },
    ],
  },

  how: {
    title: 'Getting started is as easy as a phone call',
    steps: [
      { title: 'Fill in the form', text: 'Leave your details and we’ll call to show you the system live.' },
      { title: 'Set it up together', text: 'We’ll add your services, durations, team and opening hours with you.' },
      { title: 'Share your link', text: 'Send your link to your clients. Your first online booking could come in the same day.' },
    ],
    primary: 'Show me how it works',
    call: 'Call us',
  },

  faq: {
    title: 'Questions people ask',
    lead: 'Can’t find your answer? Drop us a note in the form and we’ll call you.',
    items: [
      { q: 'I’m not great with computers. Can I still use it?', a: 'Yes. We do the initial setup with you. After that, all you do is check the bookings on your phone. It’s as simple as a messaging app.' },
      { q: 'Do my clients need to download anything?', a: 'No. They tap your link, enter their number and type in the code they receive. On the same phone they won’t be asked again for 6 months.' },
      { q: 'How much does it cost?', a: 'Pricing depends on the size of your team and what you need. Fill in the form or give us a call, and we’ll give you a quote over the phone.' },
      { q: 'Can two appointments end up in the same slot?', a: 'No. The moment a slot is taken, clients stop seeing it. Even if two people choose the same time at once, only one gets it.' },
      { q: 'I have several staff. Does each get their own calendar?', a: 'Yes. Each person has their own working hours, time off and the services they offer. Clients can pick who they want if they like.' },
      { q: 'Do clients get reminder messages?', a: 'Yes. Confirmations, reminders and change or cancellation messages can all be sent. You choose which ones go out and how many hours before the appointment the reminder is sent. We set up messaging with you during onboarding.' },
      { q: 'How do I add a booking for someone who phoned?', a: 'Tap “Add appointment” in the panel, enter the client’s name and number, and pick one of the free slots. It shows up in the same calendar as online bookings.' },
      { q: 'Is my data safe?', a: 'Each business’s data is kept separate, and only that business’s admins can see it. Passwords and verification codes are stored encrypted.' },
    ],
  },

  apply: {
    title: 'Leave your details and we’ll take it from there',
    paragraphs: [
      'Pricing depends on the size of your team and what you need. Fill in the form and we’ll call you within one business day with a quote.',
      'If it’s a fit, we’ll add your services, team and opening hours together and get your booking page live the same day.',
    ],
  },

  form: {
    businessName: 'Business name',
    contactName: 'Your full name',
    phone: 'Phone number',
    phonePlaceholder: '0532 123 45 67',
    sector: 'Industry',
    staffCount: 'Team size',
    choose: 'Select',
    sectorOptions: [
      { value: 'BARBER', label: 'Barber' },
      { value: 'HAIR', label: 'Hair salon' },
      { value: 'BEAUTY', label: 'Beauty & wellness' },
      { value: 'HEALTH', label: 'Health & consulting' },
      { value: 'SPORT', label: 'Fitness & coaching' },
      { value: 'OTHER', label: 'Other' },
    ],
    staffLabel: (option) => (option === '1' ? 'Just me' : `${option} people`),
    city: 'City / area',
    cityPlaceholder: 'e.g. Istanbul, Kadıköy',
    message: 'Anything else you’d like to add? (optional)',
    messagePlaceholder: 'e.g. Afternoons are the best time to call me',
    honeypot: 'Website',
    consent:
      'I agree that my details will only be used to contact me about this request.',
    required: 'Please enter your business name, your name and your phone number.',
    consentRequired: 'Please tick the consent box to continue.',
    connectionError: 'We couldn’t connect. Please refresh the page.',
    sendError: 'Your request couldn’t be sent.',
    sending: 'Sending…',
    submit: 'Send my request',
    doneTitle: 'Thanks, we’ve got your request',
    doneText:
      'We’ll call you within one business day to talk about pricing for your business. If you’d like, we can set up your account together on the same call.',
    again: 'Send another request',
  },

  contact: {
    whatsapp: 'WhatsApp',
    call: 'Call us',
  },

  footer: {
    tagline: 'Booking page, team calendar and client book for small businesses that run on appointments.',
    pages: 'Pages',
    apply: 'Get started',
    panel: 'Log in',
    forWhom: 'Who it’s for',
    rights: 'All rights reserved.',
  },

  // "Landing only" build (no backend, no form): replaces the texts that mention the form.
  // Merged section by section with the texts above (src/landing/preferences.js).
  landingOnly: {
    header: { apply: 'Contact us' },
    hero: { primary: 'Contact us' },
    how: {
      steps: [
        { title: 'Message or call us', text: 'Send us a WhatsApp message or give us a call, and we’ll show you the system live.' },
        { title: 'Set it up together', text: 'We’ll add your services, durations, team and opening hours with you.' },
        { title: 'Share your link', text: 'Send your link to your clients. Your first online booking could come in the same day.' },
      ],
    },
    faq: {
      lead: 'Can’t find your answer? Message us on WhatsApp or give us a call.',
      answers: {
        2: 'Pricing depends on the size of your team and what you need. Message us on WhatsApp or give us a call, and we’ll give you a quote.',
      },
    },
    apply: {
      title: 'Message us on WhatsApp or give us a call',
      paragraphs: [
        'Pricing depends on the size of your team and what you need. Get in touch and we’ll answer your questions and give you a quote.',
        'If it’s a fit, we’ll add your services, team and opening hours together and get your booking page live the same day.',
      ],
    },
    contactBox: {
      title: 'Get in touch',
      text: 'We’ll show you the system live, over the phone or on a video call.',
      whatsapp: 'Message us on WhatsApp',
      call: 'Call us',
    },
    footer: { apply: 'Contact' },
  },
};

export default en;
