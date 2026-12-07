import type { EmotionCategory, SupportedLanguage } from '../types/emogen'

export interface DemoClassificationResult {
  emotion: EmotionCategory
  /** Illustrative placeholder score for UI demo rendering only; not real ML inference. */
  simulatedConfidence: number
  matchedKeywords: string[]
  isFallback: boolean
  reply: string
  responseEmotion: EmotionCategory
}

interface EmotionRule {
  emotion: EmotionCategory
  keywords: string[]
  phrases: string[]
}

const EMOTION_RULES: EmotionRule[] = [
  {
    emotion: 'Sad',
    phrases: ['feeling down', 'very sad', 'feel sad', 'not okay', 'broke down', 'bura lag'],
    keywords: [
      'sad',
      'depressed',
      'unhappy',
      'lonely',
      'heartbroken',
      'crying',
      'cry',
      'miserable',
      'grief',
      'hopeless',
      'upset',
      'hurt',
      'dukhi',
      'udaas',
    ],
  },
  {
    emotion: 'Angry',
    phrases: ['pissed off', 'fed up', 'makes me mad', 'so frustrating', 'very angry'],
    keywords: [
      'angry',
      'mad',
      'furious',
      'frustrated',
      'frustrating',
      'annoyed',
      'annoying',
      'irritated',
      'rage',
      'hate',
      'unacceptable',
      'ridiculous',
      'gussa',
      'naraz',
    ],
  },
  {
    emotion: 'Worried',
    phrases: ['worried about', 'stressed out', 'feeling anxious', 'nervous about', 'what if'],
    keywords: [
      'worried',
      'worry',
      'anxious',
      'anxiety',
      'nervous',
      'stressed',
      'stress',
      'scared',
      'afraid',
      'fear',
      'overwhelmed',
      'panic',
      'tense',
      'exam',
      'deadline',
      'chinta',
      'dar',
    ],
  },
  {
    emotion: 'Excited',
    phrases: ["can't wait", 'cannot wait', 'looking forward', 'so excited', 'big news'],
    keywords: [
      'excited',
      'thrilled',
      'ecstatic',
      'pumped',
      'eager',
      'celebrate',
      'milestone',
      'promotion',
      'launched',
      'won',
      'utsaahit',
    ],
  },
  {
    emotion: 'Happy',
    phrases: ['very happy', 'feeling good', 'great day', 'really glad', 'so happy'],
    keywords: [
      'happy',
      'glad',
      'joy',
      'joyful',
      'great',
      'wonderful',
      'good',
      'grateful',
      'pleased',
      'delighted',
      'cheerful',
      'smiling',
      'khush',
      'badhiya',
      'achha',
    ],
  },
  {
    emotion: 'Calm',
    phrases: ['feeling calm', 'at peace', 'doing fine', 'all good', 'pretty chill'],
    keywords: [
      'calm',
      'relaxed',
      'peaceful',
      'serene',
      'steady',
      'composed',
      'chill',
      'balanced',
      'focused',
      'quiet',
      'shant',
    ],
  },
]

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function containsTerm(normalizedText: string, term: string): boolean {
  const pattern = new RegExp(`\\b${escapeRegex(term)}\\b`, 'i')
  return pattern.test(normalizedText)
}

function buildReply(
  emotion: EmotionCategory,
  normalizedText: string,
  language: SupportedLanguage,
  isFallback: boolean
): { reply: string; responseEmotion: EmotionCategory } {
  if (isFallback) {
    return {
      reply:
        language === 'Hindi'
          ? 'Aapka sandesh mil gaya hai. Kripya batayein ki aap kis vishay par baat karna chahte hain.'
          : 'I received your message. Tell me a bit more about what you would like to discuss or work through.',
      responseEmotion: 'Calm',
    }
  }

  switch (emotion) {
    case 'Sad':
      return {
        reply:
          "I'm sorry you're feeling this way. Would you like to talk about what's been bothering you? I'm here to listen.",
        responseEmotion: 'Calm',
      }
    case 'Happy':
      return {
        reply:
          'It is good to hear that you are feeling positive today. What has been going well for you?',
        responseEmotion: 'Happy',
      }
    case 'Worried': {
      if (/\b(exam|test|interview|deadline|presentation)\b/i.test(normalizedText)) {
        return {
          reply:
            'It is completely understandable to feel anxious ahead of an important deadline or exam. Would it help to break down what you still need to cover into smaller steps?',
          responseEmotion: 'Calm',
        }
      }
      return {
        reply:
          'It makes sense to feel concerned when something weighs on your mind. Take a steady breath—we can walk through it one step at a time.',
        responseEmotion: 'Calm',
      }
    }
    case 'Angry':
      return {
        reply:
          'I hear how frustrating this situation is. Let us slow down for a moment and look at what happened so we can address it constructively.',
        responseEmotion: 'Calm',
      }
    case 'Excited':
      return {
        reply:
          'That sounds like a meaningful milestone. Tell me more about what you are looking forward to next.',
        responseEmotion: 'Excited',
      }
    case 'Calm':
      return {
        reply:
          'Good to hear things feel steady. Let me know what topic or task you would like to focus on.',
        responseEmotion: 'Calm',
      }
  }
}

/**
 * Deterministic keyword-based demo classifier and response generator.
 * Note: This is strictly a client-side mock helper—not an AI or ML emotion detector.
 */
export function generateDemoEmotionResponse(
  text: string,
  language: SupportedLanguage
): DemoClassificationResult {
  const normalized = text.trim().toLowerCase()

  if (!normalized) {
    const fallback = buildReply('Calm', '', language, true)
    return {
      emotion: 'Calm',
      simulatedConfidence: 0.35,
      matchedKeywords: [],
      isFallback: true,
      reply: fallback.reply,
      responseEmotion: fallback.responseEmotion,
    }
  }

  let bestMatch: {
    emotion: EmotionCategory
    score: number
    matched: string[]
  } | null = null

  for (const rule of EMOTION_RULES) {
    const matched: string[] = []
    let score = 0

    for (const phrase of rule.phrases) {
      if (normalized.includes(phrase)) {
        matched.push(phrase)
        score += 2
      }
    }

    for (const keyword of rule.keywords) {
      if (containsTerm(normalized, keyword)) {
        // Basic negation guard for "not <emotion>" (e.g., "not happy")
        const negatedPattern = new RegExp(`\\b(not|no|never|don't|dont|isn't)\\s+${escapeRegex(keyword)}\\b`, 'i')
        if (!negatedPattern.test(normalized)) {
          matched.push(keyword)
          score += 1
        }
      }
    }

    if (score > 0 && (!bestMatch || score > bestMatch.score)) {
      bestMatch = {
        emotion: rule.emotion,
        score,
        matched,
      }
    }
  }

  if (!bestMatch) {
    const fallback = buildReply('Calm', normalized, language, true)
    return {
      emotion: 'Calm',
      simulatedConfidence: 0.4,
      matchedKeywords: [],
      isFallback: true,
      reply: fallback.reply,
      responseEmotion: fallback.responseEmotion,
    }
  }

  const { reply, responseEmotion } = buildReply(bestMatch.emotion, normalized, language, false)
  const simulatedConfidence = Math.min(0.85, 0.58 + bestMatch.score * 0.08)

  return {
    emotion: bestMatch.emotion,
    simulatedConfidence,
    matchedKeywords: bestMatch.matched,
    isFallback: false,
    reply,
    responseEmotion,
  }
}
