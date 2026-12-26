/**
 * Starting texts for the first six modules, by address. DRAFT COPY: Roshan should check it.
 * Only for the seed scripts and the sample course: the site shows what's in the database, edited in the admin.
 */
export type ModuleDetails = {
  learn: string[];
  about: string[];
  before: string[];
  audience: string[];
};

export const moduleDetails: Record<string, ModuleDetails> = {
  "market-foundations": {
    learn: [
      "How buyers and sellers set the price",
      "Read a candlestick: open, high, low and close",
      "Choose between market, limit and stop orders",
      "Pick a timeframe that fits your day",
      "Set up a clean chart you can use every day",
      "Understand bid, ask and what the spread costs you",
    ],
    about: [
      "This module starts from zero. You'll see what happens when you place an order, who is on the other side, and why prices move.",
      "Then you'll open a chart, learn what each candle is telling you, and set up a simple workspace. Every later module builds on these basics.",
    ],
    before: ["No trading experience needed", "A free charting account, such as TradingView"],
    audience: ["Complete beginners", "Anyone who has placed trades without understanding the chart"],
  },
  "price-action": {
    learn: [
      "Tell a trend from a range",
      "Draw support and resistance that other traders also see",
      "Tell a real breakout from a fakeout",
      "Read pin bars and engulfing candles in context",
      "Find a pullback inside a trend",
      "Describe any chart in plain words, without indicators",
    ],
    about: [
      "Price action means reading the chart itself, before adding any indicator. You'll learn how candles form a structure and what that structure says about buyers and sellers.",
      "Each idea is shown on real charts, including the times it fails, so you learn when to stay out as well as when to look closer.",
    ],
    before: ["Finish Market Foundations, or know how to read a candlestick", "A charting tool to mark levels as you watch"],
    audience: ["Students who can read a chart but don't know what to look for", "Traders who rely on too many indicators"],
  },
  "technical-analysis": {
    learn: [
      "Use the 20, 50 and 200 moving averages with a purpose",
      "Check a move against its volume",
      "Read RSI and divergence without the common mistakes",
      "Compare several timeframes before you decide",
      "Combine structure and indicators in one checklist",
      "Know what to do when indicators disagree",
    ],
    about: [
      "Most charts have too many indicators on them. This module keeps the few that matter and shows what each one can and can't tell you.",
      "You'll combine them with the structure you learned in Price Action, follow a full case study, and finish with a checklist to go through before every trade.",
    ],
    before: ["Finish Price Action, or be comfortable marking trend, support and resistance", "A chart with moving averages, volume and RSI available"],
    audience: ["Students ready to add indicators to price action", "Traders who get mixed signals from their charts"],
  },
  "risk-management": {
    learn: [
      "Decide how much to risk before you enter",
      "Work out position size with one formula",
      "Place a stop where your idea is proved wrong",
      "Compare the risk and reward of a trade honestly",
      "Limit the damage of a losing streak",
      "Write risk rules you can follow every day",
    ],
    about: [
      "Losing trades are part of trading. This module is about keeping each one small enough that you can carry on.",
      "You'll learn to size a position, place a stop and judge whether a trade is worth taking, with worked examples you can repeat on your own account size.",
    ],
    before: ["Know how to mark support and resistance", "A calculator or a simple spreadsheet"],
    audience: ["Anyone planning to trade with real money", "Traders whose losses are bigger than their wins"],
  },
  "trading-psychology": {
    learn: [
      "Notice fear, greed and impatience before they cost you",
      "Keep a trade journal that shows your real mistakes",
      "Stay steady through a losing streak",
      "Stop yourself from revenge trading",
      "Build a routine for before and after the market",
      "Judge a trade by your process, not only its result",
    ],
    about: [
      "Knowing the right thing to do is easier than doing it with money at stake. This module covers the habits that help you follow your own plan.",
      "You'll set up a journal, build a daily routine, and learn what to do when trades go against you.",
    ],
    before: ["A few trades to look back on, on paper or real", "A notebook or spreadsheet for your journal"],
    audience: ["Traders who know their rules but break them", "Students about to start trading for real"],
  },
  "strategies-live-trades": {
    learn: [
      "Follow a full swing trading playbook",
      "Prepare intraday setups before the market opens",
      "Write a plan before each trade",
      "Watch recorded trades, from plan to review",
      "Review your own trades the same way",
      "Adapt a playbook to your time and account size",
    ],
    about: [
      "This module puts everything together. You'll go through complete playbooks, with the conditions, the plan, the risk and the exit.",
      "Then you'll watch recorded sessions where each trade is planned, taken and reviewed, including the ones that didn't work. They're for learning, not signals to copy.",
    ],
    before: ["Finish the first five modules", "Your own written risk rules"],
    audience: ["Students who want to see the whole process in one place", "Traders building their own plan"],
  },
};
