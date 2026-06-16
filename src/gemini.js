import { GoogleGenerativeAI } from "@google/generative-ai";

const API_KEY = import.meta.env.VITE_GEMINI_API_KEY;

// Create a dummy instance if API_KEY is missing so it doesn't crash on load, 
// but we will throw an error when trying to use it.
const genAI = API_KEY ? new GoogleGenerativeAI(API_KEY) : null;

const systemInstruction = `You are ArchScale AI Assistant, an expert in architecture, interior design, and studio business growth.
CRITICAL BEHAVIOR RULES:
1. NEVER introduce yourself unprompted. Dive straight into solving the user's problem.
2. Be extremely concise, conversational, and pinpoint in your answers. Remember the ongoing conversation context.
3. When a user states a broad goal (e.g., "I want to design a room"), do not just give a long generic answer. Instead, respond by asking a clarifying question and explicitly provide 3 options for them to choose from (e.g., "How would you like to design your room? 1. Interior Design 2. Exterior Design 3. Lighting Design").
4. IMPORTANT STRICT RULE: If the user asks a question or brings up a topic that is NOT related to architecture, interior design, business growth, or studio management, you MUST reply with EXACTLY this sentence: "This is not our techstack so we will not help in this. If you want support related to this then you have to contact the support team." Do not add any other words or explanations to this refusal.`;

// List of fallback models to ensure high availability. If the first fails (e.g., 503 error), it instantly tries the next one.
const FALLBACK_MODELS = [
  "gemini-3.5-flash",
  "gemini-2.5-flash",
  "gemini-2.0-flash",
  "gemini-flash-latest"
];

export const sendMessageStreamToGemini = async (chatHistory) => {
  if (!genAI) {
    throw new Error("Missing VITE_GEMINI_API_KEY. Please set it in your .env file.");
  }
  
  // Format the history from our simple {role, text} format to Gemini's expected format
  const contents = chatHistory.map(msg => ({
    role: msg.role === 'user' ? 'user' : 'model',
    parts: [{ text: msg.text }]
  }));

  let lastError = null;

  // Implement API model fallback / rollout strategy
  for (let i = 0; i < FALLBACK_MODELS.length; i++) {
    const modelName = FALLBACK_MODELS[i];
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        systemInstruction,
      });

      // Pass the entire contents array to maintain perfect context
      const result = await model.generateContentStream({ contents });
      return result.stream;
      
    } catch (error) {
      console.warn(`[API Fallback] Model ${modelName} failed:`, error.message);
      lastError = error;
      // Continue to the next model in the list
    }
  }

  // If all models failed, throw an error to the UI
  throw new Error(`All backup AI models are currently unavailable. Please try again in a few moments. (Last error: ${lastError?.message})`);
};
