import { GoogleGenAI } from "@google/genai";
import { GameState, Player } from '../types';

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const MODEL_ID = 'gemini-2.5-flash';

export const generateCommentary = async (
  gameState: GameState, 
  actionDescription: string
): Promise<string> => {
  if (!process.env.API_KEY) return "遊戲講評無法使用 (缺少 API Key)";

  try {
    // Construct a prompt based on game state
    const playedCount = gameState.playedBalls.length;
    
    const prompt = `
      你是一個充滿活力、有點幽默毒舌的撞球廳賽評。
      
      目前遊戲狀態:
      - 動作: ${actionDescription}
      - 已進球數: ${playedCount}/15
      - 剩餘玩家: ${gameState.players.length}
      
      請用繁體中文（台灣用語）給出一句反應。保持在 20 個字以內。要很興奮！
    `;

    const response = await ai.models.generateContent({
      model: MODEL_ID,
      contents: prompt,
      config: {
        temperature: 0.8,
        maxOutputTokens: 50,
      }
    });

    return response.text || "好球！";
  } catch (error) {
    console.error("Gemini Commentary Error:", error);
    return "氣氛越來越緊張了！";
  }
};

export const analyzeOdds = async (gameState: GameState): Promise<string> => {
    if (!process.env.API_KEY) return "";
    
    const prompt = `
    分析目前的 Kelly Pool 遊戲局勢。
    已進球: ${gameState.playedBalls.join(', ')}.
    有 ${gameState.players.length} 位玩家。
    用繁體中文給剩餘玩家一句簡短的策略建議。
    `;

    try {
        const response = await ai.models.generateContent({
            model: MODEL_ID,
            contents: prompt,
        });
        return response.text || "";
    } catch (e) {
        return "";
    }
}