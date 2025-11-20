import { GoogleGenAI } from "@google/genai";

// Initialize the Gemini API client
// Note: In a production environment, ensure process.env.API_KEY is set.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Analyzes the provided Shapefile attributes using Gemini Flash.
 * @param attributesJson A stringified JSON representation of the table data (or a subset).
 * @param userQuery The user's question about the data.
 */
export const analyzeAttributes = async (
  attributesJson: string,
  userQuery: string
): Promise<string> => {
  try {
    const model = 'gemini-2.5-flash';
    
    // We construct a prompt that includes the data context
    const prompt = `
      You are a GIS Data Analyst. I will provide you with a dataset of attributes from a Shapefile in JSON format.
      
      DATASET CONTEXT:
      ${attributesJson}
      
      USER QUESTION:
      "${userQuery}"
      
      INSTRUCTIONS:
      1. Analyze the provided JSON data to answer the user's question.
      2. Provide insights, averages, counts, or specific value lookups as requested.
      3. Keep the response concise and professional.
      4. Format the response with Markdown (bolding key figures).
    `;

    const response = await ai.models.generateContent({
      model: model,
      contents: prompt,
    });

    return response.text || "I couldn't generate a response based on that data.";
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    return "Sorry, I encountered an error while analyzing the data. Please try again.";
  }
};

/**
 * Generates a summary of the dataset columns.
 */
export const generateDatasetSummary = async (
  attributesJson: string
): Promise<string> => {
  try {
    const model = 'gemini-2.5-flash';
    const prompt = `
      Here is a sample of attributes from a Shapefile:
      ${attributesJson}

      Please provide a brief 2-sentence summary of what this dataset appears to contain based on the column names and sample values.
    `;

    const response = await ai.models.generateContent({
      model: model,
      contents: prompt,
    });

    return response.text || "Dataset loaded successfully.";
  } catch (error) {
    console.error("Gemini Summary Error:", error);
    return "Dataset loaded.";
  }
};