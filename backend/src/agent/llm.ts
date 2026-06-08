import { GoogleGenerativeAI } from '@google/generative-ai';

export interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export class LLMClient {
  private genAI: GoogleGenerativeAI;
  private primaryModel: string;
  private fallbackModel: string;

  constructor() {
    this.primaryModel = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    this.fallbackModel = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
    
    const geminiKey = process.env.GEMINI_API_KEY || '';
    this.genAI = new GoogleGenerativeAI(geminiKey);
  }

  public async chat(messages: Message[]): Promise<string> {
    try {
      return await this.callGemini(messages);
    } catch (error: any) {
      console.warn(`⚠️ Gemini failed: ${error.message}. Falling back to Groq...`);
      return await this.callGroq(messages);
    }
  }

  private async callGemini(messages: Message[]): Promise<string> {
    const model = this.genAI.getGenerativeModel({ model: this.primaryModel });
    
    // Format messages for Gemini
    const systemInstruction = messages.filter(m => m.role === 'system').map(m => m.content).join('\n');
    
    const history = messages
      .filter(m => m.role !== 'system')
      .map(m => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));

    if (systemInstruction) {
      // Gemini JS SDK handles system instructions in model config or first prompt, we append it if history is empty
      if (history.length === 0) {
        history.push({ role: 'user', parts: [{ text: systemInstruction }] });
      } else {
        // Alternatively, prepend to the first user message
        const firstUser = history.find(m => m.role === 'user');
        if (firstUser) {
          firstUser.parts[0].text = `System Instruction:\n${systemInstruction}\n\n${firstUser.parts[0].text}`;
        }
      }
    }

    const lastMessage = history.pop()?.parts[0].text || '';
    
    const chatSession = model.startChat({ history });
    const result = await chatSession.sendMessage(lastMessage);
    
    return result.response.text();
  }

  private async callGroq(messages: Message[]): Promise<string> {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) throw new Error('Groq API Key not found');

    const formattedMessages = messages.map(m => ({
      role: m.role,
      content: m.content
    }));

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.fallbackModel,
        messages: formattedMessages,
        temperature: 0.2,
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      throw new Error(`Groq API Error: ${err}`);
    }

    const data = await response.json();
    return data.choices[0]?.message?.content || '';
  }
}
