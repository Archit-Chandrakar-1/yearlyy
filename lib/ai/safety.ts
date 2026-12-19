// Responsibility: blocks advice and statements yearlyy must not give, whatever the model returns. The
// prompt forbids them too; this is the backstop. It matches English wording and will miss some phrasing.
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

// Career results may be shown in public, so nothing may say or hint at someone's job status.
const EMPLOYMENT_STATUS_PATTERNS = [
  /\b(un-?employ\w*|jobless\w*|out of (a )?(work|job)|without (a |any )?(job|work|employment|role)|between (jobs|roles))\b/i,
  /\b(not|no longer|isn[’']t|aren[’']t|never) (currently |presently )?(working|employed)\b/i,
  /\b(no (current |present )?(job|employment|employer)|lost (your|their|his|her|my|a|the) job|laid[- ]off|layoffs?|redundan(t|cy)|got fired|was fired)\b/i,
  /\b(employment|job|working) (status|situation|history)\b/i,
  /\b(employment|career|job) (gap|break)s?\b|\bgaps? in (your |their )?employment\b/i,
  /\b(job|work)[- ]?(search\w*|hunt\w*|seek\w*)\b|\b(looking|searching|hunting) for (a |an |any |new )*(job|work|employment)\b/i,
];

/** True if the text says, or could be read as saying, that the person has no job. */
export function mentionsEmploymentStatus(text: string): boolean {
  return EMPLOYMENT_STATUS_PATTERNS.some((pattern) => pattern.test(text));
}

/** Safe to show in front of an audience: no job status, and no advice yearlyy must not give. */
export function isPublicSafe(...texts: string[]): boolean {
  return !texts.some((text) => mentionsEmploymentStatus(text) || isUnsafeAdvice(text));
}
