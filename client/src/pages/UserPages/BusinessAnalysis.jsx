import React, { useEffect, useRef, useState } from 'react';
import { Bot, SendHorizonal, Trash2 } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { setRefinedPrompt } from "@/store/task";
import { useNavigate } from 'react-router-dom';

export default function BusinessAnalysis() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { refinedPrompt } = useSelector((state) => state.task);
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      text: "Welcome! I'm your Business Analysis Assistant. Share your idea, and I'll ask a few key questions to craft a comprehensive business plan.",
      sender: 'ai',
      options: null,
    },
  ]);
  const chatEndRef = useRef(null);
  const textareaRef = useRef(null);

  const sendMessage = async (message) => {
    setLoading(true);
    try {
      const response = await fetch('http://localhost:2000/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
      });

      if (!response.ok) throw new Error('Failed to reach Business Analysis service');

      const data = await response.json();

      setMessages((prev) => [
        ...prev,
        {
          text: data.response,
          sender: 'ai',
          options: data.options || null,
        },
      ]);

      if (data.satisfied && data.final_prompt) {
        dispatch(setRefinedPrompt(data.final_prompt));
        
        // Auto-redirect to Development page after successful execution
        setTimeout(() => {
          navigate('/user/development');
        }, 2000); // 2 second delay to show the success message
      }
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          text: `Error: ${error.message}. Is the service on port 2000 running?`,
          sender: 'ai',
          options: null,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const value = textareaRef.current?.value?.trim();
    if (!value) return;

    setMessages((prev) => [...prev, { text: value, sender: 'user', options: null }]);
    textareaRef.current.value = '';
    textareaRef.current.style.height = 'auto';
    await sendMessage(value);
  };

  const handleOptionClick = async (option) => {
    setMessages((prev) => [...prev, { text: option, sender: 'user', options: null }]);
    await sendMessage(option);
  };

  const clearChat = async () => {
    try {
      await fetch('http://localhost:2000/reset', { method: 'POST' });
    } catch (_) {}
    setMessages([
      {
        text: "Welcome! I'm your Business Analysis Assistant. Share your idea, and I'll ask a few key questions to craft a comprehensive business plan.",
        sender: 'ai',
        options: null,
      },
    ]);
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const Message = ({ text, sender, options }) => (
    <div className={`flex ${sender === 'user' ? 'justify-end' : 'justify-start'} animate-fadeIn`}>
      <div className="flex flex-col max-w-4xl">
        <div
          className={`p-4 rounded-3xl text-white shadow-lg ${
            sender === 'user' ? 'bg-purple-700 rounded-br-none' : 'bg-black border-x-1 border-white'
          }`}
        >
          {text}
        </div>
        {options && options.length > 0 && (
          <div className="mt-3 space-y-2">
            <div className="text-sm text-gray-400 mb-2">Please select an option:</div>
            {options.map((option, index) => (
              <button
                key={index}
                onClick={() => handleOptionClick(option)}
                className="w-full text-left p-3 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors duration-200 border border-gray-600 hover:border-gray-500 text-sm"
              >
                {option}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col h-250 w-full bg-black text-gray-200">
      <div className="flex items-center justify-between p-4 pt-6 bg-black border-b border-gray-800 shadow-lg min-h-0">
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Bot size={28} className="text-purple-500" />
          Business Analysis
        </h1>
        <button
          className="p-2 text-gray-400 hover:text-red-500 transition-colors duration-200"
          title="Clear Chat"
          onClick={clearChat}
        >
          <Trash2 size={20} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-4 min-h-0">
        {messages.map((msg, idx) => (
          <Message key={idx} text={msg.text} sender={msg.sender} options={msg.options} />
        ))}
        {loading && (
          <div className="flex justify-start animate-fadeIn">
            <div className="bg-gray-800 rounded-3xl rounded-bl-none p-4 text-white">
              <div className="flex items-center gap-2">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-purple-400"></div>
                Thinking...
              </div>
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      <div className="p-4 bg-black border-t border-gray-800 shadow-lg min-h-0">
        <form className="flex gap-4" onSubmit={handleSubmit}>
          <textarea
            ref={textareaRef}
            defaultValue={refinedPrompt !== 'geyhetewery' ? refinedPrompt : ''}
            onInput={(e) => {
              e.target.style.height = 'auto';
              e.target.style.height = e.target.scrollHeight + 'px';
            }}
            className="flex-1 p-3 rounded-xl resize-none overflow-hidden bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:ring-2 focus:ring-purple-500 focus:outline-none transition-all duration-200"
            rows={1}
            placeholder="Describe your business idea..."
            disabled={loading}
          />
          <button
            type="submit"
            disabled={loading}
            className="p-3 bg-gradient-to-r from-purple-500 to-red-600 text-white rounded-xl hover:from-purple-600 hover:to-red-700 transition-all duration-200 transform hover:scale-105 disabled:opacity-50 disabled:transform-none"
          >
            <SendHorizonal size={24} />
          </button>
        </form>
      </div>
    </div>
  );
}
