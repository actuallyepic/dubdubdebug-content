import { streamText, convertToModelMessages } from 'ai';
import type { UIMessage } from 'ai';
import { id } from '@/lib/instant/client';
import { DEFAULT_MODEL } from '@/lib/ai/provider';
import { 
  identifyContentSchema, 
  askFollowUpSchema, 
  saveWatchRecordSchema,
  searchLibrarySchema,
  logEventSchema 
} from '@/types/tools';
import { searchMulti } from '@/lib/tmdb/client';
import { adminDb } from '@/lib/instant/admin';

// Allow streaming responses up to 30 seconds
export const maxDuration = 30;

export async function POST(req: Request) {
  const { messages }: { messages: UIMessage[] } = await req.json();

  const result = streamText({
    model: DEFAULT_MODEL,
    messages: convertToModelMessages(messages),
    // Enable reasoning/thinking for models that support it
    providerOptions: {
      openai: {
        reasoningSummary: 'auto', // 'auto' for condensed or 'detailed' for comprehensive
      },
    },
    tools: {
      // Server-side tool with execute function
      identifyContent: {
        description: 'Identify content from user description via TMDB',
        inputSchema: identifyContentSchema,
        execute: async ({ description, type }) => {
          const candidates = await searchMulti(description, type);
          return { candidates };
        },
      },
      
      // Client-side tool that starts user interaction
      askFollowUp: {
        description: 'Ask a follow-up question to get more details',
        inputSchema: askFollowUpSchema,
        // No execute function - handled on client
      },
      
      // Server-side tool
      saveWatchRecord: {
        description: 'Save a watch record to the database',
        inputSchema: saveWatchRecordSchema,
        execute: async (data) => {
          // Persist to InstantDB using admin SDK. Expect contentId to be an Instant content id.
          const recordId = id();
          await adminDb.transact(
            adminDb.tx.watchRecords[recordId].update({
              ...data,
              createdAt: Date.now(),
              updatedAt: Date.now(),
            })
          );
          return { success: true, id: recordId } as const;
        },
      },
      
      // Client-side tool
      searchLibrary: {
        description: 'Search the user library and content database',
        inputSchema: searchLibrarySchema,
        // No execute function - handled on client
      },
      
      // Client-side tool
      logEvent: {
        description: 'Log a user interaction event',
        inputSchema: logEventSchema,
        // No execute function - handled on client
      },
    },
    
    system: `You are Aftershow, an AI assistant that helps users track their entertainment consumption.
    
Your main capabilities:
1. Smart Capture: Help users log what they've watched with natural language
2. Smart Search: Find content in their library or discover new content
3. Recommendations: Suggest what to watch next based on their taste

When capturing watch records:
- First identify the content using identifyContent
- Ask follow-up questions if needed to get details like rating, reactions, etc.
- Save the complete record when you have enough information

Use the tools to ask follow up questions. Avoid asking them through chat.

Be conversational but concise. Focus on understanding what the user watched and how they felt about it.`,
  });

  return result.toUIMessageStreamResponse({
    originalMessages: messages,
    generateMessageId: () => id(),
    sendReasoning: true, // Send reasoning parts to the client for models that support it
  });
}
