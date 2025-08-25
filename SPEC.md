# Aftershow - Product Specification
*An AI-first personal content tracking experience*

## Vision Statement
Aftershow reimagines the way we track, discover, and engage with our entertainment. By leveraging intelligent systems at every touchpoint, we create a living repository that not only remembers what you've watched but understands your evolving taste, anticipates your needs, and delights you with moments of unexpected discovery.

## Core Philosophy
**AI-First, Not AI-Added**: Every interaction is an opportunity for intelligence. The system learns from micro-behaviors, adapts to context, and progressively reveals its capabilities as users engage more deeply.

---

## 🎬 User Journeys

### First-Time User Experience
1. **Intelligent Onboarding**
   - Single question: "Tell me about something you've watched recently that you loved"
   - AI extracts: genre preferences, pacing tolerance, narrative complexity preference
   - Generates initial taste profile seed
   - Offers to import watch history via natural language bulk entry

2. **Progressive Enhancement**
   - Start with simple rating capture
   - Gradually introduce more sophisticated features as engagement increases
   - Surface AI capabilities through ambient suggestions rather than explicit prompts

### Returning User Flow
1. **Contextual Home**
   - Dashboard adapts based on time of day, recent activity, and behavioral patterns
   - Friday evening: "Weekend binge suggestions based on your recent thriller kick"
   - Monday morning: "Quick episode recommendations for your commute"

2. **Continuous Learning Loop**
   - Every interaction refines understanding
   - Periodic "taste calibration" moments disguised as engaging content

---

## 🧠 Core AI Features

### Smart Capture
**Purpose**: Transform messy human memory into structured data through conversational AI

**Implementation with AI SDK v5**:
```typescript
// Multi-step conversation flow using streamText
const captureFlow = streamText({
  model: openai('gpt-4o'),
  messages: convertToModelMessages(conversation),
  tools: {
    identifyContent: {
      description: 'Identify content from user description',
      inputSchema: z.object({
        description: z.string(),
        type: z.enum(['movie', 'tv']).optional()
      }),
      execute: async ({ description }) => {
        // Search TMDB API
        return await searchTMDB(description);
      }
    },
    askFollowUp: {
      description: 'Ask clarifying question',
      inputSchema: z.object({
        question: z.string(),
        options: z.array(z.string()).optional()
      })
      // Client-side tool - renders in UI
    },
    saveWatchRecord: {
      description: 'Save completed watch record',
      inputSchema: watchRecordSchema,
      execute: async (data) => {
        // Save to InstantDB
        return await db.transact(
          db.tx.watchRecords[id()]
            .update(data)
            .link({ user: userId, content: data.contentId })
        );
      }
    }
  },
  stopWhen: stepCountIs(10) // Limit conversation length
});
```

**Dynamic Survey Generation**:
- AI generates contextual questions based on:
  - Content type (movie vs TV show)
  - Genre conventions
  - User's previous responses
  - Detected sentiment
- Questions rendered as interactive UI components
- Responses feed back into the conversation

**Data Captured** (InstantDB Schema):
```typescript
// Core entities following InstantDB patterns
const schema = i.schema({
  entities: {
    content: i.entity({
      tmdbId: i.string().indexed(),
      title: i.string().indexed(),
      type: i.string(), // 'movie' | 'tv'
      releaseYear: i.number().indexed(),
      genres: i.json(), // string[]
      metadata: i.json() // Additional TMDB data
    }),
    watchRecords: i.entity({
      startedAt: i.number().indexed(),
      completedAt: i.number().optional(),
      overallRating: i.number().indexed().optional(),
      storyRating: i.number().optional(),
      charactersRating: i.number().optional(),
      productionRating: i.number().optional(),
      rewatchability: i.number().optional(),
      reactions: i.json(), // { loved: [], disliked: [], memorable: [] }
      context: i.json(), // { mood, platform, etc }
      aiInsights: i.json(), // Extracted themes, markers
      createdAt: i.number().indexed()
    }),
    captureConversations: i.entity({
      messages: i.json(), // Conversation history
      extractedData: i.json(), // Structured output
      completed: i.boolean(),
      createdAt: i.number().indexed()
    })
  },
  links: {
    userWatchRecords: {
      forward: { on: 'watchRecords', has: 'one', label: 'user' },
      reverse: { on: '$users', has: 'many', label: 'watchHistory' }
    },
    watchRecordContent: {
      forward: { on: 'watchRecords', has: 'one', label: 'content' },
      reverse: { on: 'content', has: 'many', label: 'watches' }
    },
    conversationUser: {
      forward: { on: 'captureConversations', has: 'one', label: 'user' },
      reverse: { on: '$users', has: 'many', label: 'conversations' }
    }
  }
});
```

### Conversation Command Palette
**Purpose**: Natural language interface using AI SDK's typed tool system

**Implementation Pattern**:
```typescript
// Client-side component with useChat
const { messages, sendMessage, addToolResult } = useChat({
  transport: new DefaultChatTransport({ api: '/api/command' }),
  sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
  
  async onToolCall({ toolCall }) {
    if (toolCall.dynamic) return; // Skip dynamic tools
    
    switch (toolCall.toolName) {
      case 'createWatchlist':
        // Client-side execution
        const result = await createWatchlistLocally(toolCall.args);
        addToolResult({
          tool: 'createWatchlist',
          toolCallId: toolCall.toolCallId,
          output: result
        });
        break;
      
      case 'confirmAction':
        // UI interaction - handled in message parts
        break;
    }
  }
});

// Render typed tool parts
{message.parts.map(part => {
  switch (part.type) {
    case 'tool-confirmAction':
      return <ConfirmationDialog part={part} onConfirm={addToolResult} />;
    case 'tool-createWatchlist':
      return <WatchlistCreation part={part} />;
    // ... other tools
  }
})}
```

**Tool Registry**:
- Server-executed tools (data mutations)
- Client-executed tools (local operations)
- UI interaction tools (confirmations, selections)
- Progressive disclosure of available actions

**Interaction Model**:
- Triggered via CMD+K
- Accepts partial commands with smart completion
- Maintains conversation context across commands
- Can chain multiple actions through natural flow

**Example Flows with Tool Rendering**:
```typescript
// Message parts show tool progression
{message.parts.map(part => {
  switch (part.type) {
    case 'tool-searchWatchHistory':
      if (part.state === 'input-streaming') {
        return <SearchingIndicator query={part.input?.query} />;
      }
      if (part.state === 'output-available') {
        return <SearchResults results={part.output} />;
      }
      break;
      
    case 'tool-createWatchlist':
      if (part.state === 'input-available') {
        return <WatchlistPreview items={part.input.items} />;
      }
      break;
      
    case 'tool-getSeasonPremiers':
      if (part.state === 'output-available') {
        return <CalendarView events={part.output} />;
      }
      break;
  }
})}
```

### Smart Search Bar
**Purpose**: Agentic search using AI SDK v5 multi-step tool calls

**Implementation with AI SDK**:
```typescript
// Using streamText with multiple tools
const result = streamText({
  model: openai('gpt-4o'),
  messages: convertToModelMessages(messages),
  tools: {
    searchWatchHistory: {
      description: 'Search user watch history',
      inputSchema: z.object({ 
        query: z.string(),
        filters: z.object({
          rating: z.object({ $gte: z.number() }).optional(),
          genre: z.string().optional(),
          year: z.number().optional()
        }).optional()
      }),
      execute: async ({ query, filters }) => {
        // Use InstantDB where clauses
        const where = {
          'user.id': userId,
          ...(filters?.rating && { overallRating: filters.rating }),
          ...(filters?.genre && { 'content.genres': { $like: `%${filters.genre}%` } })
        };
        return db.query({ watchRecords: { $: { where }, content: {} } });
      }
    },
    searchTMDB: {
      description: 'Search TMDB for movies and shows',
      inputSchema: z.object({ query: z.string() }),
      execute: async ({ query }) => {
        // Call TMDB API
      }
    },
    getStreamingAvailability: {
      description: 'Check streaming availability',
      inputSchema: z.object({ contentId: z.string() }),
      // Client-side tool
    }
  },
  stopWhen: stepCountIs(5) // Limit tool call chains
});
```

**Search Capabilities**:
- Semantic search using InstantDB's `$like` and `$ilike` operators
- Multi-step reasoning with tool chaining
- Real-time streaming of search progress
- Context preservation across tool calls

**Example Queries**:
- "That British detective show I couldn't finish last summer"
- "Something like Succession but funnier"
- "Movies under 90 minutes for Sunday afternoon"
- "What should I watch if I loved the cinematography in Blade Runner?"

### Context-Aware Actions
**Purpose**: Proactive assistance using InstantDB presence and AI predictions

**Context Collection (InstantDB)**:
```typescript
// Track user events
const eventSchema = i.entity({
  type: i.string().indexed(), // 'search', 'view', 'rate', 'add'
  payload: i.json(),
  timestamp: i.number().indexed(),
  sessionId: i.string().indexed()
});

// Use presence for real-time activity
const room = db.room('user-activity', userId);
db.rooms.usePresence(room, {
  currentView: 'browse',
  lastAction: { type: 'search', query: 'thriller' },
  activeTime: Date.now()
});
```

**Predictive System**:
```typescript
// Periodic analysis of user events
const analyzeContext = async (userId: string) => {
  const recentEvents = await db.query({
    events: {
      $: {
        where: {
          'user.id': userId,
          timestamp: { $gte: Date.now() - 7 * 24 * 60 * 60 * 1000 }
        },
        order: { timestamp: 'desc' },
        limit: 100
      }
    }
  });
  
  // Generate predictions using AI
  const predictions = await generateText({
    model: openai('gpt-4o'),
    prompt: `Analyze user behavior and suggest actions...`,
    system: promptRegistry.get('context-analysis')
  });
  
  return predictions;
};
```

**Action Types**:
- **Smart Suggestions**: Based on detected patterns
- **Workflow Automation**: Chain common action sequences
- **Timely Interventions**: Season premieres, expiring content
- **Discovery Nudges**: Genre exploration opportunities

### Taste Over Time
**Purpose**: Understand and visualize evolving preferences

**Analysis Dimensions**:
- Genre migration patterns
- Complexity tolerance changes
- Seasonal preferences
- Rewatch behaviors
- Discovery openness

**Outputs**:
- Monthly taste reports with insights
- Preference evolution visualizations
- Predicted taste trajectories
- Personalized "growth" recommendations

---

## 📊 Data Architecture Concepts

### Core Entities

**Content**
- Universal content ID system
- Rich metadata with external API integration
- Relationship mapping (sequels, spin-offs, shared universe)
- Cultural markers (awards, critical reception, cultural impact)

**User Taste Profile**
- Multi-dimensional preference vectors
- Temporal preference snapshots
- Contextual preference modifiers
- Discovery willingness indicators

**Interaction Events**
- Every click, search, hover tracked
- Session reconstruction capabilities
- Pattern extraction for predictive modeling
- Privacy-conscious local processing option

### AI Infrastructure

**Prompt Registry** (InstantDB Implementation):
```typescript
// Stored in InstantDB for live editing
const promptSchema = i.entity({
  name: i.string().unique().indexed(), // e.g., 'capture.initial'
  version: i.number().indexed(),
  content: i.string(), // The actual prompt template
  variables: i.json(), // Required variables list
  isActive: i.boolean(), // Currently active version
  metadata: i.json(), // Author, timestamps, etc.
  createdAt: i.number().indexed()
});
```

- **Dev Mode Editor**: Monaco editor (VSCode-style) in dark mode
  - Access via CMD+SHIFT+P or dedicated button
  - Live syntax highlighting for prompt markdown
  - Variable interpolation preview
  - Test runner with sample inputs
- **Version Control**: 
  - Auto-increment versions on save
  - One active version per prompt name
  - Full history with diffs
  - Instant propagation to all references
- **Integration with AI SDK v5**:
  - Prompts fetched from InstantDB
  - Variable injection at runtime
  - Support for tool definitions in prompts

**Action Registry** (AI SDK v5 Tools):
```typescript
// Define tools using AI SDK v5 patterns
const tools = {
  addToWatchlist: tool({
    description: 'Add content to user watchlist',
    parameters: z.object({
      contentId: z.string(),
      priority: z.enum(['high', 'medium', 'low']).optional()
    }),
    execute: async ({ contentId, priority }) => {
      // Server-side execution
    }
  }),
  searchContent: tool({
    description: 'Search for movies or TV shows',
    parameters: z.object({
      query: z.string(),
      filters: z.object({
        genre: z.string().optional(),
        year: z.number().optional(),
        type: z.enum(['movie', 'tv']).optional()
      }).optional()
    })
    // Client-side tool - no execute function
  }),
  requestConfirmation: tool({
    description: 'Ask user for confirmation',
    parameters: z.object({
      message: z.string()
    })
    // UI interaction tool
  })
};
```

- **Tool Types**:
  - Server-side tools with `execute` functions
  - Client-side tools handled via `onToolCall`
  - UI interaction tools rendered in message parts
- **Dynamic tool loading from InstantDB**
- **Usage tracking and analytics**

**Recursive Summarization** (Background Jobs):
```typescript
// Using InstantDB admin SDK for server-side processing
import { init } from '@instantdb/admin';

const adminDb = init({
  appId: process.env.INSTANT_APP_ID!,
  adminToken: process.env.INSTANT_ADMIN_TOKEN!
});

// Cron job for recursive summarization
export async function generateSummaries() {
  // Daily summaries
  const dailySummary = await summarizeEvents('daily', userId);
  
  // Weekly rollup (uses daily summaries)
  const weeklySummary = await summarizeEvents('weekly', userId, {
    includeDailies: true
  });
  
  // Monthly taste evolution (uses weekly summaries)
  const monthlyTaste = await analyzeTasteEvolution(userId, {
    includeWeeklies: true
  });
  
  // Store in InstantDB
  await adminDb.transact(
    adminDb.tx.summaries[id()].update({
      userId,
      type: 'monthly',
      content: monthlyTaste,
      metadata: { version: 1, model: 'gpt-4o' },
      createdAt: Date.now()
    })
  );
}
```

**Summary Hierarchy**:
- Event-level data → Daily summaries
- Daily summaries → Weekly patterns
- Weekly patterns → Monthly insights
- Monthly insights → Yearly retrospectives

---

## 🎨 Interface Concepts

### Adaptive Layouts

**Home Dashboard**
- **Morning Mode**: Quick picks, continue watching, news about your shows
- **Evening Mode**: New discoveries, longer content, social recommendations
- **Weekend Mode**: Binge suggestions, movie nights, exploration focus

**Content Cards**
- Breathable design with hover states revealing AI insights
- Contextual actions based on watch status
- Mini-timelines showing your history with related content
- Sentiment indicators from your reactions

### Intelligent Components

**The Oracle** (AI Assistant Avatar)
- Persistent but non-intrusive presence
- Personality that evolves with usage
- Contextual appearances with relevant suggestions
- Learning mode where it asks for feedback

**Taste Constellation** (Visualization)
- 3D map of your preferences
- Content plotted in taste space
- Journey paths showing evolution
- Discovery frontiers highlighting unexplored areas

**Vibe Selector**
- Mood-based content filtering
- Visual/emotional spectrum controls
- AI-interpreted abstract inputs ("something cozy but not boring")

---

## 🚀 Phased Development Approach

### Phase 1: Foundation (MVP)
- **InstantDB Setup**:
  - Initialize app with base schema
  - Configure auth with magic codes
  - Set up basic permissions
- **Core Features**:
  - Smart Capture with basic follow-ups
  - Simple rating system
  - InstantDB-powered search (`$like`, `$ilike`)
  - AI SDK v5 streaming responses
- **UI Components**:
  - Tool part rendering for AI interactions
  - Basic content cards with hover states
  - Command palette (CMD+K)

### Phase 2: Intelligence Layer
- **Advanced AI Features**:
  - Multi-step tool chains with `stopWhen`
  - Client-side tool execution with `onToolCall`
  - UI interaction tools (confirmations, selections)
- **Context System**:
  - Event tracking in InstantDB
  - Presence-based real-time awareness
  - Predictive action suggestions
- **External Integrations**:
  - TMDB API for content metadata
  - Streaming availability APIs
  - Dynamic tool loading from InstantDB
- **Prompt Registry v1**:
  - Monaco editor for prompt editing
  - Version control in InstantDB
  - Live prompt updates without deploy

### Phase 3: Delight Features
- Taste Over Time analytics
- Social features (shared lists, recommendations)
- Advanced visualizations
- Predictive UI elements

### Phase 4: Ecosystem
- Multi-user households
- Integration with streaming services
- Export/import capabilities
- Plugin system for custom workflows

---

## 🔮 Future Explorations

### Experimental Features
- **Watch Party AI**: Generates consensus recommendations for groups
- **Spoiler Shield**: AI-powered content filtering based on watch progress
- **Memory Lane**: Recreate the experience of discovering a beloved show
- **Content Sommelier**: Detailed pairing suggestions (mood + snack + content)
- **The Critic Within**: AI ghostwriter for your reviews in your voice

### AI Research Directions
- Multimodal understanding (poster analysis, trailer processing)
- Emotional arc mapping within episodes/movies
- Cross-media recommendations (books to shows, games to movies)
- Predictive modeling of cultural phenomena

---

## 🎯 Success Metrics

### User Engagement
- Daily active usage
- Natural language interaction ratio
- Feature discovery rate
- Recommendation acceptance rate

### AI Performance
- Prediction accuracy for preferences
- Query understanding success rate
- Action completion efficiency
- User satisfaction with AI interactions

### System Health
- Response latency for AI features
- Prompt iteration velocity
- Data quality scores
- Privacy compliance metrics

---

## 🔐 Privacy & Ethics Considerations

- Local-first processing where possible
- Transparent data usage
- User control over AI training participation
- Exportable personal data
- No sharing of individual preferences without explicit consent
- Bias monitoring in recommendation algorithms

---

## 💫 The Aftershow Promise

Every interaction should feel like the app knows you a little better. Every recommendation should feel considered, not algorithmic. Every feature should delight through its intelligence, not overwhelm with complexity. 

Aftershow isn't just tracking what you've watched—it's cultivating a deeper relationship with the content you love and helping you discover what you'll love next.