
import { GoogleGenAI } from "@google/genai";

export class GeminiService {
  private ai: GoogleGenAI;

  constructor() {
    this.ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
  }

  async generateCommitMessage(oldContent: string, newContent: string, fileName: string): Promise<string> {
    const prompt = `
      You are an expert software engineer. Based on the following changes in the file "${fileName}", write a concise, professional Git commit message following conventional commits guidelines.
      
      OLD CONTENT:
      ${oldContent.substring(0, 1000)}
      ...
      
      NEW CONTENT:
      ${newContent.substring(0, 1000)}
      ...
      
      Respond only with the commit message text.
    `;

    try {
      const response = await this.ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
      });
      return response.text?.trim() || "Update " + fileName;
    } catch (error) {
      console.error("Gemini Error:", error);
      return "Update " + fileName;
    }
  }

  async explainCode(code: string, fileName: string): Promise<string> {
    const prompt = `
      Briefly explain what this code in "${fileName}" does. Focus on the main logic and purpose. Keep it under 150 words.
      
      CODE:
      ${code.substring(0, 2000)}
    `;

    try {
      const response = await this.ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
      });
      return response.text || "No explanation available.";
    } catch (error) {
      console.error("Gemini Error:", error);
      return "Failed to get code explanation.";
    }
  }
}
