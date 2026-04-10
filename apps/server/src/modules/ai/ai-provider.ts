export interface ChatCompletionInput {
  sessionId: string;
  transcript: string;
  history: Array<{ role: "user" | "assistant"; content: string }>;
}

export interface ChatCompletionOutput {
  text: string;
}

export interface AiProvider {
  completeChat(input: ChatCompletionInput): Promise<ChatCompletionOutput>;
}
