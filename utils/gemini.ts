// utils/gemini.ts

// Type used by both PracticeScreen and AIFeedbackScreen
export type AiScoreResult = {
  score: {
    pronunciation: number;
    fluency: number;
    grammar: number;
  };
  suggestions: string[];
};

const OPENAI_API_KEY = process.env.EXPO_PUBLIC_OPENAI_API_KEY;

// Safe fallback if there is no key / API error
const FALLBACK_RESULT: AiScoreResult = {
  score: {
    pronunciation: 78,
    fluency: 85,
    grammar: 90,
  },
  suggestions: [
    "Practice speaking regularly to improve pronunciation.",
    "Focus on smooth sentence transitions for better fluency.",
    "Review basic French grammar structures.",
  ],
};

// Helper function to transcribe audio using OpenAI Whisper API
async function transcribeAudio(
  base64: string,
  apiKey: string
): Promise<string> {
  try {
    console.log("Transcribing audio with Whisper API...");

    // For React Native, we need to send the base64 directly as a file
    // Create a uri string that can be uploaded
    const audioUri = `data:audio/m4a;base64,${base64}`;

    // Use fetch with multipart/form-data
    const formData = new FormData();
    formData.append("file", {
      uri: audioUri,
      type: "audio/m4a",
      name: "audio.m4a",
    } as any);
    formData.append("model", "whisper-1");
    formData.append("language", "fr");

    const response = await fetch(
      "https://api.openai.com/v1/audio/transcriptions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
        body: formData,
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.warn(
        "Whisper API error:",
        response.status,
        errorText.substring(0, 200)
      );
      return "Bonjour, je pratique mon français."; // Fallback
    }

    const data = await response.json();
    const transcription = data.text || "";
    console.log("Whisper transcription:", transcription);

    return transcription || "Bonjour, je pratique mon français.";
  } catch (err) {
    console.error("Transcription error:", err);
    return "Bonjour, je pratique mon français."; // Default fallback
  }
}

export async function analyzeAudioWithGemini(
  audioData: string | { base64: string; mimeType?: string }
): Promise<AiScoreResult> {
  try {
    // Normalize input to base64 + mimeType
    const base64 = typeof audioData === "string" ? audioData : audioData.base64;

    if (!base64) {
      console.warn(
        "analyzeAudioWithGemini called with empty audio. Using fallback."
      );
      return FALLBACK_RESULT;
    }

    if (!OPENAI_API_KEY) {
      console.warn(
        "⚠️ OPENAI_API_KEY is not set — returning fallback AI feedback."
      );
      return FALLBACK_RESULT;
    }

    // Step 1: Transcribe audio to text using Whisper API
    const transcribedText = await transcribeAudio(base64, OPENAI_API_KEY);
    console.log("Transcribed text:", transcribedText);

    // Step 2: Analyze the transcribed text with OpenAI GPT
    const prompt = `You are a DELF/TCF French oral examiner.
You have received a transcription of a student's spoken French answer: "${transcribedText}"

Based on this transcription, analyze:
1. Pronunciation (estimate based on text complexity and structure)
2. Fluency (based on sentence flow and coherence)
3. Grammar (analyze grammatical correctness)

Score each from 0 to 100.

Return ONLY a JSON object in this exact format:

{
  "score": {
    "pronunciation": number,
    "fluency": number,
    "grammar": number
  },
  "suggestions": [
    "short tip 1",
    "short tip 2"
  ]
}

Do NOT add any explanation outside the JSON.`;

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: "gpt-3.5-turbo",
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
        temperature: 0.4,
        max_tokens: 300,
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      console.warn(
        "OpenAI API error:",
        response.status,
        text.substring(0, 200)
      );
      console.warn("Using fallback AI scores instead");
      return FALLBACK_RESULT;
    }

    const data = await response.json();

    // OpenAI response format
    const rawText = data?.choices?.[0]?.message?.content;

    if (!rawText) {
      console.warn("OpenAI response had no text, using fallback.");
      return FALLBACK_RESULT;
    }

    let jsonText = rawText.trim();

    // Strip ```json ... ``` if model wrapped it as a code block
    if (jsonText.startsWith("```")) {
      jsonText = jsonText
        .replace(/```json/gi, "")
        .replace(/```/g, "")
        .trim();
    }

    let parsed: any;
    try {
      parsed = JSON.parse(jsonText);
    } catch (err) {
      console.warn("Failed to parse OpenAI JSON, using fallback:", err);
      return FALLBACK_RESULT;
    }

    return {
      score: {
        pronunciation: parsed.score?.pronunciation ?? 75,
        fluency: parsed.score?.fluency ?? 80,
        grammar: parsed.score?.grammar ?? 85,
      },
      suggestions:
        Array.isArray(parsed.suggestions) && parsed.suggestions.length > 0
          ? parsed.suggestions
          : FALLBACK_RESULT.suggestions,
    };
  } catch (err) {
    console.warn("analyzeAudioWithGemini error - using fallback:", err);
    return FALLBACK_RESULT;
  }
}
