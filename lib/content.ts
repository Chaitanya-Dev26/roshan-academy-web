// All site copy lives here so the client's real content can be swapped in later.
// Everything below is PLACEHOLDER content: names, numbers, prices and quotes are not real.

/** Section heading: the first part in white, the rest in grey */
export type Heading = { strong: string; soft: string };

export const brand = {
  name: "ROSHAN",
  suffix: "Trading Academy",
};

export const nav = {
  links: [
    { label: "About", href: "#about" },
    { label: "Curriculum", href: "#curriculum" },
    { label: "Free lesson", href: "#lesson" },
    { label: "Results", href: "#results" },
    { label: "Pricing", href: "#pricing" },
  ],
  login: { label: "Log in", href: "/login" },
  cta: { label: "Join now", href: "#pricing" },
};

export const hero = {
  // Corner layout: top-left block + bottom-right block
  topLeft: { muted: "Master the", accent: "markets" },
  bottomRight: { strong: "Trade with", muted: "clarity" },
  blurb:
    "Video lessons, live breakdowns and a proven framework to read price action, manage risk and trade with discipline.",
  cta: { label: "Join the program", href: "#pricing" },
  secondary: { label: "Watch a free lesson", href: "#lesson" },
};

// Demo market data for the hero ticker (not live).
// logo: file(s) in /public/logos. "plate" = wordmark logos shown on a white badge.
export type TickerLogo = { src: string[]; plate?: boolean };
export const tickers: {
  name: string;
  symbol: string;
  logo: TickerLogo;
  currency: string;
  base: number;
  change: number;
}[] = [
  { name: "Nifty 50", symbol: "NIFTY", logo: { src: ["/logos/nifty50.svg"], plate: true }, currency: "₹", base: 24318.45, change: 0.42 },
  { name: "Bank Nifty", symbol: "BANKNIFTY", logo: { src: ["/logos/nse.svg"], plate: true }, currency: "₹", base: 52140.1, change: -0.18 },
  { name: "Sensex", symbol: "SENSEX", logo: { src: ["/logos/sensex.svg"], plate: true }, currency: "₹", base: 80112.6, change: 0.35 },
  { name: "Bitcoin", symbol: "BTC", logo: { src: ["/logos/bitcoin.svg"] }, currency: "$", base: 96420.0, change: 1.84 },
  { name: "Ethereum", symbol: "ETH", logo: { src: ["/logos/ethereum.svg"] }, currency: "$", base: 3412.55, change: 2.11 },
  { name: "Euro / Dollar", symbol: "EURUSD", logo: { src: ["/logos/flag-eu.svg", "/logos/flag-us.svg"] }, currency: "", base: 1.0842, change: -0.07 },
  { name: "Gold", symbol: "XAUUSD", logo: { src: ["/logos/gold.svg"] }, currency: "$", base: 2648.3, change: 0.63 },
  { name: "S&P 500", symbol: "SPX", logo: { src: ["/logos/sp-global.svg"], plate: true }, currency: "$", base: 5998.7, change: 0.27 },
  { name: "Reliance", symbol: "RELIANCE", logo: { src: ["/logos/reliance.svg"], plate: true }, currency: "₹", base: 1287.4, change: -0.52 },
];

// Pinned scroll story: the chart morphs noise → structure → breakout
export const journey = {
  label: "The method",
  chartLabel: "NIFTY 50 · 1D · illustrative",
  steps: [
    {
      n: "01",
      heading: { strong: "The market looks like", soft: "chaos." },
      body: "Most traders see random candles and react emotionally. That is where accounts are lost.",
    },
    {
      n: "02",
      heading: { strong: "Learn to read its", soft: "structure." },
      body: "Trend, support, resistance and liquidity. Once you can see structure, the noise fades away.",
    },
    {
      n: "03",
      heading: { strong: "Trade with an", soft: "edge." },
      body: "A repeatable plan with defined risk. Wait for your setup, execute calmly, manage the trade.",
    },
  ],
};

export const giantWord = {
  word: "DISCIPLINE",
  tags: ["Patience", "Process", "Risk first", "Consistency"],
};

export const mentor = {
  number: "1",
  label: "About the mentor",
  heading: { strong: "A decade in the markets,", soft: "distilled for you." },
  paragraph:
    "I started trading with no plan and lost more than I care to admit. Over ten years I rebuilt everything around one idea: protect capital first, then let structure tell you when to act. This academy is the course I wish I had. No hype, no signals to copy, just a framework you understand and own.",
  name: "Roshan",
  role: "Founder & Head Trader",
  stats: [
    { value: 12000, suffix: "+", label: "Students taught", decimals: 0 },
    { value: 10, suffix: " yrs", label: "Trading experience", decimals: 0 },
    { value: 350, suffix: "+", label: "Video lessons", decimals: 0 },
    { value: 4.9, suffix: "/5", label: "Average rating", decimals: 1 },
  ],
};

export const curriculum = {
  number: "2",
  label: "Curriculum",
  heading: { strong: "Six modules.", soft: "One complete system." },
  intro: "Short, focused video lessons that build on each other, from your first chart to a full trading plan.",
  modules: [
    {
      n: "01",
      title: "Market Foundations",
      lessons: 14,
      duration: "2h 10m",
      desc: "How markets work, order types, timeframes and reading your first chart.",
      topics: ["Order types", "Timeframes", "Chart anatomy"],
    },
    {
      n: "02",
      title: "Price Action",
      lessons: 22,
      duration: "4h 05m",
      desc: "Read what buyers and sellers are doing directly from the candles.",
      topics: ["Candlestick logic", "Trend & range", "Support / resistance"],
    },
    {
      n: "03",
      title: "Technical Analysis",
      lessons: 26,
      duration: "5h 20m",
      desc: "The few indicators that matter, and how to combine them with structure.",
      topics: ["Moving averages", "Volume", "Multi-timeframe"],
    },
    {
      n: "04",
      title: "Risk Management",
      lessons: 12,
      duration: "2h 30m",
      desc: "Position sizing and stops so that no single trade can hurt you.",
      topics: ["Position sizing", "Stop placement", "Risk : reward"],
    },
    {
      n: "05",
      title: "Trading Psychology",
      lessons: 10,
      duration: "1h 50m",
      desc: "Build the habits that keep you consistent when the market tests you.",
      topics: ["Discipline", "Journaling", "Handling losses"],
    },
    {
      n: "06",
      title: "Strategies & Live Trades",
      lessons: 30,
      duration: "7h 15m",
      desc: "Complete playbooks and recorded live sessions, from plan to review.",
      topics: ["Swing setups", "Intraday playbook", "Live breakdowns"],
    },
  ],
};

export const lesson = {
  number: "3",
  label: "Free lesson",
  heading: { strong: "See how we teach.", soft: "Watch a lesson free." },
  title: "How to read price action like a professional",
  duration: "18:42",
  note: "No sign-up needed.",
  // Set to a YouTube video id (e.g. "dQw4w9WgXcQ") to play it in the modal
  youtubeId: "",
};

export const results = {
  number: "4",
  label: "Student results",
  heading: { strong: "Traders who found", soft: "their edge." },
  testimonials: [
    { name: "Aarav S.", city: "Mumbai", tag: "Beginner", quote: "I had blown two small accounts before this. The risk module alone changed how I size every trade." },
    { name: "Priya K.", city: "Bengaluru", tag: "Swing trader", quote: "Clear, calm and zero hype. I finally understand why a setup works instead of copying someone's calls." },
    { name: "Rahul M.", city: "Delhi", tag: "Options trader", quote: "The live breakdowns are gold. Seeing the plan before the trade and the review after made it click." },
    { name: "Sneha T.", city: "Pune", tag: "Part-time trader", quote: "I trade around a full-time job now, with a written plan and a journal. Less screen time, better decisions." },
    { name: "Vikram R.", city: "Hyderabad", tag: "Intraday", quote: "Structure first, entries second. My losses got a lot smaller and my confidence a lot bigger." },
    { name: "Ananya D.", city: "Chennai", tag: "Beginner", quote: "Started from zero. The foundations module explained things nobody else bothered to." },
    { name: "Karan P.", city: "Ahmedabad", tag: "Swing trader", quote: "The psychology lessons are underrated. Journaling every trade showed me my real mistakes." },
    { name: "Meera J.", city: "Kolkata", tag: "Investor", quote: "Lessons are short and practical. I rewatch the price action module before every trading week." },
  ],
  note: "Testimonials reflect individual experiences and are not indicative of future results.",
};

export const pricing = {
  number: "5",
  label: "Pricing",
  heading: { strong: "Simple, honest pricing.", soft: "Cancel anytime." },
  yearlyBadge: "2 months free",
  plans: [
    {
      name: "Starter",
      tagline: "Learn the foundations",
      monthly: 999,
      yearly: 9990,
      featured: false,
      badge: "",
      cta: "Start learning",
      features: ["Foundations & Price Action modules", "40+ video lessons", "Downloadable cheat sheets", "Community access"],
    },
    {
      name: "Pro",
      tagline: "The complete program",
      monthly: 2499,
      yearly: 24990,
      featured: true,
      badge: "Most popular",
      cta: "Join Pro",
      features: [
        "All 6 modules, 350+ lessons",
        "Weekly live market breakdowns",
        "Trade journal templates",
        "Private community & Q&A",
        "New lessons every month",
      ],
    },
    {
      name: "Mentorship",
      tagline: "Direct guidance",
      monthly: 7999,
      yearly: 79990,
      featured: false,
      badge: "",
      cta: "Apply now",
      features: [
        "Everything in Pro",
        "Monthly 1:1 review call",
        "Personal trade plan feedback",
        "Small-group live sessions",
        "Priority support",
      ],
    },
  ],
  note: "Prices in INR. Cancel anytime.",
};

export const faq = {
  number: "6",
  label: "FAQ",
  heading: { strong: "Questions,", soft: "answered." },
  items: [
    {
      q: "Is this suitable for complete beginners?",
      a: "Yes. Module 1 starts from zero: how markets work, order types and reading a chart. Every module builds on the one before it.",
    },
    {
      q: "Which markets do you cover?",
      a: "The framework applies to Indian equities and indices (NIFTY, BANKNIFTY), F&O, forex and crypto. Most examples use Indian markets.",
    },
    {
      q: "How long do I get access?",
      a: "For as long as your subscription is active. New lessons and live breakdowns are added every month.",
    },
    {
      q: "Do you give buy/sell signals or tips?",
      a: "No. The goal is to teach you to read the market and build your own plan. We do not provide investment advice or trade calls.",
    },
    {
      q: "Can I cancel anytime?",
      a: "Yes. Cancel from your account in one click and keep watching until the end of the month or year you've paid for. Payments you've already made aren't refunded.",
    },
    {
      q: "Do I need paid software?",
      a: "No. A free charting platform such as TradingView and a regular broker account are all you need.",
    },
  ],
};

export const finalCta = {
  label: "Ready when you are",
  heading: { strong: "Your journey", soft: "starts here." },
  body: "Join 12,000+ traders learning to read the market with structure, patience and risk control.",
  cta: { label: "Join the program", href: "#pricing" },
  secondary: { label: "Watch a free lesson", href: "#lesson" },
};

export const footer = {
  year: 2026,
  columns: [
    {
      title: "Learn",
      links: [
        { label: "Curriculum", href: "/#curriculum" },
        { label: "Free lesson", href: "/#lesson" },
        { label: "Pricing", href: "/#pricing" },
        { label: "FAQ", href: "/#faq" },
      ],
    },
    {
      title: "Company",
      links: [
        { label: "About", href: "/#about" },
        { label: "Results", href: "/#results" },
        { label: "Contact", href: "/contact" },
      ],
    },
    {
      // PLACEHOLDER: replace "#" with Roshan's real profile links
      title: "Social",
      links: [
        { label: "YouTube", href: "#" },
        { label: "Instagram", href: "#" },
        { label: "Telegram", href: "#" },
        { label: "X", href: "#" },
      ],
    },
  ],
  legal: [
    { label: "Privacy", href: "/privacy" },
    { label: "Terms", href: "/terms" },
    { label: "Refunds", href: "/refunds" },
    { label: "Contact", href: "/contact" },
  ],
  disclaimer:
    "Risk disclaimer: Trading in stocks, derivatives, forex and crypto involves substantial risk of loss and is not suitable for every investor. All content is for educational purposes only and does not constitute financial advice. Past performance is not indicative of future results.",
};

/**
 * Business details shown on the Contact and legal pages. Razorpay checks that the site shows these before
 * approving live payments. PLACEHOLDER: replace with Roshan's real details.
 */
export const business = {
  legalName: "Roshan Trading Academy",
  email: "support@example.com",
  phone: "+91 00000 00000",
  address: "Address line, City, State, PIN, India",
  hours: "Monday to Friday, 10:00–18:00 IST",
  jurisdiction: "courts of [City], India",
  lastUpdated: "27 December 2026",
};
