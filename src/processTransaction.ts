// ============================================================
// processTransaction.ts
// Zero-Friction Expense Tracker — Core NLP Logic
// ============================================================

export type TransactionType = 'income' | 'expense';
export type ToggleValue = 'income' | 'expense' | 'auto';

export interface Transaction {
  amount: number;
  type: TransactionType;
  category: string;
  description: string;
  raw: string;
  date: string;
}

// ----------------------------------------------------------------
// 1. DIRECTION KEYWORDS
// ----------------------------------------------------------------
const INCOME_KEYWORDS: RegExp = /\b(got|received|receive|income|salary|wages|refund|bonus|dividend|profit|earned|earn|payment|deposited|transfer in|freelance|sold|sold me)\b|(?<!\d)\+(?!\d)/i;

// ----------------------------------------------------------------
// 2. CATEGORY MAP (keyword → category)
//    Order matters — first match wins.
// ----------------------------------------------------------------
const CATEGORY_MAP: Record<string, string[]> = {
  Transport: [
    'uber', 'lyft', 'bolt', 'taxi', 'cab', 'bus', 'train', 'metro',
    'subway', 'tram', 'gas', 'petrol', 'fuel', 'parking', 'toll',
    'flight', 'airline', 'airfare', 'ferry', 'bike', 'scooter',
    'danfo', 'brt', 'keke', 'indriver',
  ],
  Food: [
    'starbucks', 'mcdonalds', 'mcdonald', 'kfc', 'pizza', 'dominos',
    'burger', 'sushi', 'ramen', 'noodle', 'kebab', 'chicken',
    'lunch', 'dinner', 'breakfast', 'brunch', 'snack', 'coffee',
    'cafe', 'restaurant', 'eat', 'food', 'meal', 'groceries',
    'grocery', 'supermarket', 'walmart', 'tesco', 'lidl', 'aldi',
    'chicken republic', 'kilimanjaro', 'chowdeck', 'glovo', 'domino',
  ],
  Shopping: [
    'amazon', 'ebay', 'etsy', 'shein', 'zara', 'h&m', 'nike',
    'adidas', 'shoes', 'clothes', 'clothing', 'bag', 'watch',
    'shirt', 'dress', 'jacket', 'mall', 'shop', 'shopping',
    'jumia', 'konga',
  ],
  Entertainment: [
    'netflix', 'spotify', 'hulu', 'disney', 'cinema', 'movie',
    'theatre', 'concert', 'ticket', 'game', 'gaming', 'steam',
    'playstation', 'xbox', 'youtube', 'twitch', 'party', 'club',
  ],
  Health: [
    'pharmacy', 'chemist', 'doctor', 'hospital', 'clinic', 'dentist',
    'medicine', 'drug', 'prescription', 'gym', 'fitness', 'yoga',
    'supplement', 'vitamin', 'therapy',
  ],
  Utilities: [
    'electricity', 'water', 'gas bill', 'internet', 'wifi', 'broadband',
    'phone bill', 'mobile', 'rent', 'mortgage', 'insurance',
    'subscription', 'council tax',
    'nepa', 'dstv', 'gotv', 'spectranet', 'mtn', 'airtel', 'glo', '9mobile',
  ],
  Finance: [
    'opay', 'palmpay', 'kuda', 'moniepoint', 'pos', 'bank', 'transfer', 'fee', 'charge',
  ],
  Income: [
    'salary', 'wages', 'freelance', 'bonus', 'dividend', 'refund',
    'transfer in', 'payment received', 'sold', 'credit',
  ],
  Education: [
    'course', 'udemy', 'coursera', 'book', 'textbook', 'tuition',
    'school', 'college', 'university', 'tutorial', 'fees',
  ],
};

// ----------------------------------------------------------------
// 3. NOISE WORDS to strip from description
// ----------------------------------------------------------------
const NOISE_WORDS: string[] = [
  'got', 'received', 'receive', 'income', 'salary', 'wages', 'refund',
  'bonus', 'dividend', 'profit', 'earned', 'earn', 'payment', 'deposited',
  'transfer in', 'freelance', 'sold', 'for', 'on', 'at', 'the', 'a', 'an',
  'spent', 'bought', 'paid', 'paid for', 'expense',
];

// ----------------------------------------------------------------
// 4. AMOUNT EXTRACTION (math-aware, currency-aware)
// ----------------------------------------------------------------

/**
 * Evaluates a simple additive/subtractive expression like "10+5" or "20-3".
 * Handles optional $ prefix and decimal values.
 */
function evaluateMathExpression(expr: string): number | null {
  // Match a chain of numbers (with optional ₦/$ or decimal) joined by + or -
  const mathPattern = /^[₦Nn\$]?(\d+(?:\.\d+)?)(?:\s*([+\-])\s*[₦Nn\$]?(\d+(?:\.\d+)?))*$/;
  if (!mathPattern.test(expr.replace(/\s/g, ''))) return null;

  // Replace all currency signs, then eval safely with reduce
  const clean = expr.replace(/[₦Nn\$]/g, '');
  const tokens = clean.split(/([+\-])/);
  let result = 0;
  let op = '+';
  for (const token of tokens) {
    const trimmed = token.trim();
    if (trimmed === '+' || trimmed === '-') {
      op = trimmed;
    } else {
      const num = parseFloat(trimmed);
      if (!isNaN(num)) {
        result = op === '+' ? result + num : result - num;
      }
    }
  }
  return result;
}

/**
 * Extracts the primary numeric amount from the input string.
 * Supports:
 * - "$5.50", "£20", "€15"
 * - "10 bucks / dollars / quid"
 * - Math: "10+5", "20-3"
 * - Plain: "50"
 */
function extractAmount(input: string): number {
  // 1. Math expression with operator (e.g. "10+5 lunch" → 15)
  const mathMatch = input.match(/[₦Nn\$]?(\d+(?:\.\d+)?)\s*([+\-])\s*[₦Nn\$]?(\d+(?:\.\d+)?)/);
  if (mathMatch) {
    const result = evaluateMathExpression(mathMatch[0]);
    if (result !== null) return result;
  }

  // 2. Currency symbol prefix: ₦5000, $5.50, £20, €15
  const currencyMatch = input.match(/[₦$£€Nn]\s*(\d+(?:[.,]\d{1,2})?)/);
  if (currencyMatch) {
    return parseFloat(currencyMatch[1].replace(',', '.'));
  }

  // 3. Number followed by currency word: "5000 naira", "10 bucks"
  const wordCurrencyMatch = input.match(/(\d+(?:\.\d+)?)\s*(?:naira|kobo|ngn|bucks?|dollars?|quid|euros?|pounds?|usd|gbp|eur)/i);
  if (wordCurrencyMatch) {
    return parseFloat(wordCurrencyMatch[1]);
  }

  // 4. Plain number (first occurrence)
  const plainMatch = input.match(/(\d+(?:[.,]\d{1,2})?)/);
  if (plainMatch) {
    return parseFloat(plainMatch[1].replace(',', '.'));
  }

  return 0;
}

// ----------------------------------------------------------------
// 5. SMART CATEGORIZATION
// ----------------------------------------------------------------
function detectCategory(input: string): string {
  // 1. Hashtag support
  const hashMatch = input.match(/#(\w+)/);
  if (hashMatch) {
    const word = hashMatch[1];
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  }

  // 2. Keyword matching
  const lower = input.toLowerCase();
  for (const [category, keywords] of Object.entries(CATEGORY_MAP)) {
    for (const keyword of keywords) {
      // Use word boundary for single words, substring for multi-word
      const pattern = keyword.includes(' ')
        ? keyword
        : `\\b${keyword}\\b`;
      if (new RegExp(pattern, 'i').test(lower)) {
        return category;
      }
    }
  }
  return 'Uncategorized';
}

// ----------------------------------------------------------------
// 6. DESCRIPTION CLEANING
// ----------------------------------------------------------------
function cleanDescription(input: string): string {
  let desc = input;

  // Remove hashtags
  desc = desc.replace(/#\w+/g, '');

  // Remove currency + math expressions
  desc = desc.replace(/[₦$£€Nn]\s*\d+(?:[.,]\d{1,2})?(?:\s*[+\-]\s*[₦Nn\$]?\d+(?:\.\d+)?)*/gi, '');
  desc = desc.replace(/\d+(?:[.,]\d{1,2})?\s*(?:[+\-]\s*\d+(?:[.,]\d{1,2})?)*\s*(?:naira|kobo|ngn|bucks?|dollars?|quid|euros?|pounds?|usd|gbp|eur)?/gi, '');

  // Remove noise words (longest first to handle multi-word phrases)
  const sortedNoise = [...NOISE_WORDS].sort((a, b) => b.length - a.length);
  for (const word of sortedNoise) {
    const pattern = new RegExp(`\\b${word}\\b`, 'gi');
    desc = desc.replace(pattern, '');
  }

  // Remove standalone + or - signs left over
  desc = desc.replace(/\s*[+\-]\s*/g, ' ');

  // Collapse whitespace
  desc = desc.replace(/\s+/g, ' ').trim().toLowerCase();

  // Remove leading/trailing punctuation
  desc = desc.replace(/^[^a-z0-9]+|[^a-z0-9]+$/gi, '').trim();

  return desc;
}

// ----------------------------------------------------------------
// 7. MAIN FUNCTION
// ----------------------------------------------------------------

/**
 * Parses a natural-language expense/income string into a structured Transaction.
 *
 * @param input       - Raw user input, e.g. "Coffee 5" or "got salary 3000"
 * @param toggleValue - Override for transaction type.
 *                      'auto' = infer from keywords (default).
 *                      'income' | 'expense' = force that type.
 */
export function processTransaction(
  input: string,
  toggleValue: ToggleValue = 'auto'
): Transaction {
  const raw = input.trim();

  // --- Amount ---
  const amount = extractAmount(raw);

  // --- Type ---
  let type: TransactionType;
  if (toggleValue !== 'auto') {
    type = toggleValue; // Manual override wins
  } else {
    type = INCOME_KEYWORDS.test(raw) ? 'income' : 'expense';
  }

  // --- Category ---
  // Income-type entries may get Income category unless something more specific matches
  const category = detectCategory(raw);

  // --- Description ---
  const description = cleanDescription(raw);

  // --- Date ---
  const date = new Date().toISOString();

  return { amount, type, category, description, raw, date };
}
