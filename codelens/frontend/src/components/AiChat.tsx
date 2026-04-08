/**
 * AiChat Component - Streaming chat interface for AI conversations.
 */

import React, { useState, useRef, useEffect } from 'react';
import { Send, X, StopCircle } from 'lucide-react';
import { clsx } from '../lib/utils';
import useStream from '../hooks/useStream';
import { ChatMessage } from '../api/client';

interface AiChatProps {
  fileHash: string;
  onClose: () => void;
}

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export function AiChat({ fileHash, onClose }: AiChatProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const { output, streaming, error, start, stop, clear } = useStream();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Scroll to bottom when new message arrives
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, output]);

  // Handle streaming output
  useEffect(() => {
    if (streaming && output) {
      setMessages(prev => {
        const last = prev[prev.length - 1];
        if (last?.role === 'assistant') {
          return [...prev.slice(0, -1), { ...last, content: output }];
        }
        return prev;
      });
    }
  }, [output, streaming]);

  // Complete the assistant message when streaming ends
  useEffect(() => {
    if (!streaming && output && messages[messages.length - 1]?.role === 'assistant') {
      // Message is complete
    }
  }, [streaming, output]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || streaming) return;

    const userMessage = input.trim();
    setInput('');
    clear();

    // Add user message
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);

    // Add placeholder for assistant response
    setMessages(prev => [...prev, { role: 'assistant', content: '' }]);

    // Start streaming
    start('/api/chat', {
      file_hash: fileHash,
      history: messages.map(m => ({ role: m.role, content: m.content })),
      message: userMessage,
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-end justify-end z-50" onClick={onClose}>
      <div
        className="w-[500px] h-[600px] bg-background border border-border rounded-t-lg shadow-xl flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border">
          <h3 className="font-semibold">AI Chat</h3>
          <div className="flex items-center gap-2">
            {streaming && (
              <button
                onClick={stop}
                className="p-1.5 rounded-md hover:bg-accent text-muted-foreground"
                title="Stop generating"
              >
                <StopCircle className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-md hover:bg-accent text-muted-foreground"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.length === 0 && (
            <div className="text-center text-muted-foreground text-sm mt-8">
              Ask questions about this file. The AI will help explain the code,
              suggest improvements, or answer technical questions.
            </div>
          )}

          {messages.map((msg, i) => (
            <div
              key={i}
              className={clsx(
                'flex',
                msg.role === 'user' ? 'justify-end' : 'justify-start'
              )}
            >
              <div
                className={clsx(
                  'max-w-[80%] rounded-lg px-3 py-2 text-sm',
                  msg.role === 'user'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-accent text-accent-foreground'
                )}
              >
                <pre className="whitespace-pre-wrap font-sans">{msg.content}</pre>
              </div>
            </div>
          ))}

          {streaming && !messages[messages.length - 1]?.content && (
            <div className="flex justify-start">
              <div className="bg-accent text-accent-foreground rounded-lg px-3 py-2 text-sm">
                <div className="flex gap-1">
                  <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" />
                  <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce [animation-delay: 0.1s]" />
                  <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce [animation-delay: 0.2s]" />
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="text-center text-red-500 text-sm">{error}</div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <form onSubmit={handleSubmit} className="p-4 border-t border-border">
          <div className="flex gap-2">
            <textarea
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about this file..."
              rows={2}
              disabled={streaming}
              className="flex-1 resize-none rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!input.trim() || streaming}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default AiChat;
