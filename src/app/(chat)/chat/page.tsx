'use client';

import { useChat } from '@ai-sdk/react';
import {
  DefaultChatTransport,
  lastAssistantMessageIsCompleteWithToolCalls,
} from 'ai';
import { useState, useEffect } from 'react';
import { CaptureQuestion } from '@/features/smart-capture/CaptureQuestion';
import { CommandPalette } from '@/components/CommandPalette';
import { db, id } from '@/lib/instant/client';
import { generateSessionId } from '@/lib/utils';
import type { UIMessage } from 'ai';

type NonDynamicToolCall = {
  dynamic?: false;
  toolName: string;
  toolCallId: string;
  args?: Record<string, unknown>;
};

type ControlType = 'text' | 'select' | 'multiselect' | 'chips' | 'date' | 'slider' | 'stars' | 'stepper';
type AskFollowUpUIInput = {
  question: string;
  controlType: ControlType;
  options?: string[];
  min?: number;
  max?: number;
  step?: number;
};

function isNonDynamicToolCall(value: unknown): value is NonDynamicToolCall {
  return (
    typeof value === 'object' &&
    value !== null &&
    'toolName' in value &&
    'toolCallId' in value &&
    !('dynamic' in (value as Record<string, unknown>) && (value as Record<string, unknown>).dynamic)
  );
}

export default function ChatPage() {
  const [sessionId] = useState(() => generateSessionId());
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [expandedReasoning, setExpandedReasoning] = useState<Record<string, boolean>>({});
  
  const { messages, sendMessage, addToolResult } = useChat({
    transport: new DefaultChatTransport({
      api: '/api/chat',
    }),
    
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
    
    // Handle client-side tools that are automatically executed
    async onToolCall({ toolCall }: { toolCall: unknown }) {
      if (!isNonDynamicToolCall(toolCall)) return;
      
      if (toolCall.toolName === 'searchLibrary') {
        // TODO: Implement InstantDB search properly
        const results = { watchRecords: [], content: [] };
        
        // No await - avoids potential deadlocks
        addToolResult({
          tool: 'searchLibrary',
          toolCallId: toolCall.toolCallId,
          output: results,
        });
      }
      
      if (toolCall.toolName === 'logEvent') {
        // Log event to InstantDB
        const eventId = id();
        await db.transact(
          db.tx.events[eventId].update({
            ...toolCall.args,
            userId: 'temp-user', // TODO: Get from auth
            sessionId,
            timestamp: Date.now(),
          })
        );
        
        addToolResult({
          tool: 'logEvent',
          toolCallId: toolCall.toolCallId,
          output: { success: true, eventId },
        });
      }
    },
  });
  
  const [inputValue, setInputValue] = useState('');
  
  // Keyboard shortcut for command palette
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(true);
      }
    };
    
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);
  
  return (
    <div className="flex flex-col h-screen bg-gray-50 dark:bg-gray-900">
      <CommandPalette 
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
      />
      
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((message: UIMessage) => (
          <div 
            key={message.id}
            className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div className={`max-w-2xl ${message.role === 'user' ? 'bg-blue-500 text-white' : 'bg-white dark:bg-gray-800'} rounded-lg p-4 shadow-sm`}>
              <div className="font-semibold mb-1 text-sm opacity-75">
                {message.role === 'user' ? 'You' : 'Aftershow'}
              </div>
              
              {(() => {
                // Collect all reasoning parts for this message
                const reasoningParts = message.parts.filter((p) => (p as { type?: string }).type === 'reasoning');
                const textParts = message.parts.filter((p) => (p as { type?: string }).type === 'text');
                const otherParts = message.parts.filter((p) => {
                  const t = (p as { type?: string }).type;
                  return t !== 'reasoning' && t !== 'text';
                });
                
                // Check if any reasoning part is still streaming
                const hasStreamingReasoning = reasoningParts.some((p) => (p as { state?: string }).state === 'streaming');
                const reasoningKey = `${message.id}-reasoning`;
                
                // Auto-expand if streaming, otherwise respect user preference
                let isExpanded = expandedReasoning[reasoningKey];
                if (isExpanded === undefined) {
                  isExpanded = hasStreamingReasoning;
                }
                
                return (
                  <>
                    {/* Render single reasoning toggle if there are reasoning parts */}
                    {reasoningParts.length > 0 && (
                      <div className="mb-2 rounded-md border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
                        <button
                          onClick={() => setExpandedReasoning(prev => ({
                            ...prev,
                            [reasoningKey]: !prev[reasoningKey]
                          }))}
                          className="flex w-full items-center gap-2 p-3 text-left text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700/50"
                          type="button"
                        >
                          <span className="text-xs">
                            {isExpanded ? '▼' : '▶'}
                          </span>
                          {hasStreamingReasoning && (
                            <span className="text-xs animate-pulse">●</span>
                          )}
                          <span className="text-xs font-medium">
                            Thinking{hasStreamingReasoning ? '...' : ' (click to ' + (isExpanded ? 'collapse' : 'expand') + ')'}
                          </span>
                        </button>
                        {isExpanded && (
                          <div className="border-t border-gray-200 dark:border-gray-700 px-3 pb-3 pt-2">
                            <div className="text-xs text-gray-500 dark:text-gray-400 whitespace-pre-wrap font-mono">
                              {reasoningParts.map((part, idx: number) => (
                                <span key={idx}>
                                  {(part as { text?: string }).text}
                                  {idx === reasoningParts.length - 1 && (part as { state?: string }).state === 'streaming' && (
                                    <span className="animate-pulse">▊</span>
                                  )}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                    
                    {/* Render text parts */}
                    {textParts.map((part, idx: number) => (
                      <div key={`text-${idx}`} className="whitespace-pre-wrap">{(part as { text?: string }).text}</div>
                    ))}
                    
                    {/* Render other parts (tools, etc.) */}
                    {otherParts.map((part) => {
                      const type = (part as { type?: string }).type;
                      switch (type) {
                        // Handle the askFollowUp tool UI
                        case 'tool-askFollowUp': {
                    const callId = (part as { toolCallId?: string }).toolCallId as string;
                    
                    switch ((part as { state?: string }).state) {
                      case 'input-streaming':
                        return <div key={callId}>Preparing question...</div>;
                      
                      case 'input-available':
                        return (
                          <CaptureQuestion
                            key={callId}
                            question={(part as { input?: AskFollowUpUIInput }).input?.question ?? 'Please provide details'}
                            controlType={((part as { input?: AskFollowUpUIInput }).input?.controlType ?? 'text') as ControlType}
                            options={(part as { input?: AskFollowUpUIInput }).input?.options}
                            min={(part as { input?: AskFollowUpUIInput }).input?.min}
                            max={(part as { input?: AskFollowUpUIInput }).input?.max}
                            step={(part as { input?: AskFollowUpUIInput }).input?.step}
                            onAnswer={(value) => {
                              addToolResult({
                                tool: 'askFollowUp',
                                toolCallId: callId,
                                output: value,
                              });
                            }}
                            onSkip={() => {
                              addToolResult({
                                tool: 'askFollowUp',
                                toolCallId: callId,
                                output: null,
                              });
                            }}
                          />
                        );
                      
                      case 'output-available':
                        return (
                          <div key={callId} className="text-sm text-gray-600 dark:text-gray-400">
                            Answer recorded: {JSON.stringify((part as { output?: unknown }).output)}
                          </div>
                        );
                      
                      case 'output-error':
                        return (
                          <div key={callId} className="text-red-500">
                            Error: {(part as { errorText?: string }).errorText}
                          </div>
                        );
                    }
                    break;
                  }
                  
                  // Handle other tool states
                  case 'tool-identifyContent':
                  case 'tool-saveWatchRecord':
                  case 'tool-searchLibrary':
                  case 'tool-logEvent': {
                    const callId = (part as { toolCallId?: string }).toolCallId as string;
                    
                    switch ((part as { state?: string }).state) {
                      case 'input-streaming':
                        return (
                          <div key={callId} className="text-sm text-gray-500 italic">
                            Processing...
                          </div>
                        );
                      
                      case 'input-available':
                        return (
                          <div key={callId} className="text-sm text-gray-500 italic">
                            Executing: {String(type).replace('tool-', '')}
                          </div>
                        );
                      
                      case 'output-available':
                        // Don't show internal tool outputs to user
                        return null;
                      
                      case 'output-error':
                        return (
                          <div key={callId} className="text-red-500 text-sm">
                            Error: {(part as { errorText?: string }).errorText}
                          </div>
                        );
                    }
                    break;
                  }
                  
                  default:
                    return null;
                }
              })}
                  </>
                );
              })()}
            </div>
          </div>
        ))}
      </div>
      
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (inputValue.trim()) {
            sendMessage({ text: inputValue });
            setInputValue('');
          }
        }}
        className="border-t border-gray-200 dark:border-gray-700 p-4"
      >
        <div className="flex gap-2">
          <input
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Tell me what you watched..."
            className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
          >
            Send
          </button>
        </div>
        <div className="mt-2 text-xs text-gray-500">
          Press <kbd className="px-1 py-0.5 bg-gray-200 dark:bg-gray-700 rounded">⌘K</kbd> to open command palette
        </div>
      </form>
    </div>
  );
}
