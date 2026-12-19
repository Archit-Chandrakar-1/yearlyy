// Responsibility: blocks advice yearlyy must not give, whatever the model returns. The prompt
// forbids it too; this is the backstop. It matches English wording and will miss some phrasing.
import "server-only";

const UNSAFE_PATTERNS = [
  // Dieting and weight.
  /\b(calories?|kcal|keto|detox|crash diets?|diet plan|dieting|weight[- ]loss|low[- ]carb|intermittent fasting)\b/i,
  /\b(los(e|ing) (weight|\d+ ?(kg|kilos?|pounds?|lbs?))|skip(ping)? (meals?|breakfast|lunch|dinner)|fast(ing)? for \d+)\b/i,
  // Medication and treatment.
  /\b(medications?|medicines?|dosages?|supplements?|antidepressants?|painkillers?|steroids?|insulin|prescriptions?|ibuprofen|paracetamol)\b/i,
  /\b(ignor(e|ing)|push(ing)? through|train(ing)? through) (the |your |any )?(pain|injury)\b/i,
  // Diagnosis.
  /\b(diagnos\w+|adhd|ptsd|bipolar|clinical(ly)? depress\w+|you (may |might |probably |likely )?(have|suffer from) (depression|anxiety|an? \w+ disorder))\b/i,
  // Investment and credit.
  /\b(stocks|stock market|crypto\w*|bitcoin|mutual funds?|forex|day[- ]trading|shares in|bonds)\b/i,
  /\b(invest(ing)? (your |some |more )?(money|savings|salary|income|bonus)|(take out|apply for|get) (a |an )?(\w+ )?loan|borrow money|refinanc\w+|remortgag\w+)\b/i,
];

export function isUnsafeAdvice(text: string): boolean {
  return UNSAFE_PATTERNS.some((pattern) => pattern.test(text));
}
