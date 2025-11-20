import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Sparkles, Loader2 } from 'lucide-react';
import { GeoJsonFeatureCollection, AnalysisMessage } from '../types';
import { analyzeAttributes } from '../services/geminiService';

interface AnalysisChatProps {
  data: GeoJsonFeatureCollection;
}

export const AnalysisChat: React.FC<AnalysisChatProps> = ({ data }) => {
  const [messages, setMessages] = useState<AnalysisMessage[]>([
    {
      role: 'model',
      text: `I've analyzed the attributes for **${data.fileName || 'your shapefile'}**. Ask me anything about the data, like "What is the average value of column X?" or "List the top 5 entries for Y".`,
      timestamp: Date.now()
    }
  ]);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Prepare data context for Gemini
  // We limit to the first 100 rows or a JSON stringified version to fit context window efficiently for this demo.
  // In a real app with huge shapefiles, we might want to summarize statistics first.
  const dataContext = JSON.stringify(
    data.features.slice(0, 100).map(f => f.properties), 
    null, 
    2
  );

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMsg: AnalysisMessage = {
      role: 'user',
      text: input,
      timestamp: Date.now()
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsThinking(true);

    try {
      const responseText = await analyzeAttributes(dataContext, userMsg.text);
      
      setMessages(prev => [...prev, {
        role: 'model',
        text: responseText,
        timestamp: Date.now()
      }]);
    } catch (err) {
      setMessages(prev => [...prev, {
        role: 'model',
        text: "I'm sorry, I encountered an error trying to analyze that.",
        timestamp: Date.now()
      }]);
    } finally {
      setIsThinking(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex flex-col h-full bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      <div className="p-4 bg-gradient-to-r from-indigo-600 to-purple-600 flex items-center space-x-2">
        <Sparkles className="text-yellow-300" size={20} />
        <h2 className="text-white font-semibold">Gemini Data Analyst</h2>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div className={`flex max-w-[85%] ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'} items-start gap-2`}>
              <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${msg.role === 'user' ? 'bg-indigo-100' : 'bg-purple-100'}`}>
                {msg.role === 'user' ? <User size={16} className="text-indigo-600" /> : <Bot size={16} className="text-purple-600" />}
              </div>
              <div
                className={`p-3 rounded-2xl text-sm leading-relaxed shadow-sm ${
                  msg.role === 'user'
                    ? 'bg-indigo-600 text-white rounded-tr-none'
                    : 'bg-white text-gray-800 border border-gray-200 rounded-tl-none'
                }`}
              >
                {/* Simple markdown-like rendering for bold text */}
                {msg.text.split('**').map((part, i) => 
                  i % 2 === 1 ? <strong key={i}>{part}</strong> : part
                )}
              </div>
            </div>
          </div>
        ))}
        {isThinking && (
          <div className="flex justify-start">
             <div className="flex flex-row items-start gap-2">
               <div className="flex-shrink-0 w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center">
                 <Bot size={16} className="text-purple-600" />
               </div>
               <div className="bg-white p-3 rounded-2xl rounded-tl-none border border-gray-200 flex items-center space-x-2 text-gray-500 text-sm">
                 <Loader2 className="animate-spin h-4 w-4" />
                 <span>Analyzing data...</span>
               </div>
             </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-3 bg-white border-t border-gray-200">
        <div className="relative flex items-center">
          <input
            type="text"
            className="w-full pl-4 pr-12 py-3 bg-gray-100 border-0 rounded-full text-gray-800 placeholder-gray-500 focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
            placeholder="Ask about your data..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isThinking}
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isThinking}
            className="absolute right-2 p-2 bg-indigo-600 text-white rounded-full hover:bg-indigo-700 disabled:opacity-50 disabled:hover:bg-indigo-600 transition-colors"
          >
            <Send size={16} />
          </button>
        </div>
        <div className="text-center mt-2 text-xs text-gray-400">
          Analyzes first 100 records for optimal performance.
        </div>
      </div>
    </div>
  );
};