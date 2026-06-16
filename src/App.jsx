import React, { useState, useEffect, useRef } from 'react';
import { Send, User, Bot, Sparkles, AlertCircle, Square } from 'lucide-react';
import { sendMessageStreamToGemini } from './gemini';
import './App.css';

function App() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const abortControllerRef = useRef(null);

  useEffect(() => {
    // Add the initial greeting
    setMessages([
      {
        role: 'model',
        text: "Hello! How can I help you scale your architecture or interior design studio today?"
      }
    ]);
    
    // Focus input on load
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput('');
    
    // Create the updated conversation history with the new user message
    const updatedHistory = [...messages, { role: 'user', text: userMessage }];
    
    // Update state to include user message and an empty placeholder for the bot's streamed reply
    setMessages([...updatedHistory, { role: 'model', text: '' }]);
    
    setIsLoading(true);
    setError('');

    abortControllerRef.current = new AbortController();

    try {
      // Pass the entire updated history (excluding the empty placeholder we just added to state)
      const stream = await sendMessageStreamToGemini(updatedHistory);
      
      for await (const chunk of stream) {
        if (abortControllerRef.current.signal.aborted) {
          break; // Stop appending if user cancelled
        }
        const chunkText = chunk.text();
        setMessages(prev => {
          const newMessages = [...prev];
          const lastIndex = newMessages.length - 1;
          newMessages[lastIndex] = {
            ...newMessages[lastIndex],
            text: newMessages[lastIndex].text + chunkText
          };
          return newMessages;
        });
      }
    } catch (err) {
      if (!abortControllerRef.current.signal.aborted) {
        setError(err.message);
      }
    } finally {
      if (!abortControllerRef.current.signal.aborted) {
        setIsLoading(false);
        if (inputRef.current) {
          inputRef.current.focus();
        }
      }
    }
  };

  const handleStop = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setIsLoading(false);
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend(e);
    }
  };

  return (
    <div className="app-container">
      <header className="header">
        <div className="header-icon">
          <Sparkles size={24} />
        </div>
        <div className="header-text">
          <h1>ArchScale AI</h1>
          <p>Your Design Studio Growth Partner</p>
        </div>
      </header>

      {error && (
        <div className="error-banner">
          <AlertCircle size={20} />
          <span>{error}</span>
        </div>
      )}

      <main className="chat-container">
        <div className="messages-area">
          {messages.map((msg, idx) => (
            <div key={idx} className={`message-wrapper ${msg.role === 'user' ? 'user' : 'bot'}`}>
              <div className={`avatar ${msg.role === 'user' ? 'user' : 'bot'}`}>
                {msg.role === 'user' ? <User size={20} /> : <Bot size={20} />}
              </div>
              <div className="message-content">
                {msg.text || (isLoading && idx === messages.length - 1 ? (
                  <span className="typing-dots" style={{ margin: 0 }}>
                    <span></span><span></span><span></span>
                  </span>
                ) : null)}
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>

        <div className="input-area">
          <form className="input-form" onSubmit={handleSend}>
            <textarea
              ref={inputRef}
              className="input-field"
              placeholder="Ask me how to grow your studio..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isLoading || error.includes("Missing VITE_GEMINI_API_KEY")}
              rows={1}
            />
            {isLoading ? (
              <button 
                type="button" 
                className="stop-button"
                onClick={handleStop}
                title="Stop generating"
              >
                <Square fill="currentColor" size={16} />
              </button>
            ) : (
              <button 
                type="submit" 
                className="send-button"
                disabled={!input.trim() || error.includes("Missing VITE_GEMINI_API_KEY")}
              >
                <Send size={20} />
              </button>
            )}
          </form>
        </div>
      </main>
    </div>
  );
}

export default App;
