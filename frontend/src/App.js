import React, { useState, useEffect, useRef, useCallback } from "react";
import "@/App.css";
import axios from "axios";
import { Toaster, toast } from "sonner";
import { 
  BookOpen, 
  Send, 
  Copy, 
  Share2, 
  Star, 
  Plus, 
  History, 
  MessageSquare,
  Menu,
  X,
  Trash2,
  ChevronRight
} from "lucide-react";
import { Button } from "./components/ui/button";
import { ScrollArea } from "./components/ui/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./components/ui/tooltip";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "./components/ui/alert-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./components/ui/tabs";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

function App() {
  const [conversations, setConversations] = useState([]);
  const [currentConversation, setCurrentConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [favorites, setFavorites] = useState([]);
  const [activeTab, setActiveTab] = useState("history");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [conversationToDelete, setConversationToDelete] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  // Fetch conversations on mount
  useEffect(() => {
    fetchConversations();
    fetchFavorites();
  }, []);

  // Scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "48px";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 192)}px`;
    }
  }, [inputValue]);

  const fetchConversations = async () => {
    try {
      const response = await axios.get(`${API}/conversations`);
      setConversations(response.data);
    } catch (error) {
      console.error("Failed to fetch conversations:", error);
    }
  };

  const fetchFavorites = async () => {
    try {
      const response = await axios.get(`${API}/favorites`);
      setFavorites(response.data);
    } catch (error) {
      console.error("Failed to fetch favorites:", error);
    }
  };

  const loadConversation = async (conversationId) => {
    try {
      const response = await axios.get(`${API}/conversations/${conversationId}`);
      setCurrentConversation(response.data);
      setMessages(response.data.messages || []);
      setMobileMenuOpen(false);
    } catch (error) {
      console.error("Failed to load conversation:", error);
      toast.error("Failed to load conversation");
    }
  };

  const startNewConversation = () => {
    setCurrentConversation(null);
    setMessages([]);
    setInputValue("");
    setMobileMenuOpen(false);
  };

  const sendMessage = async () => {
    if (!inputValue.trim() || isLoading) return;

    const userMessage = {
      id: `temp-${Date.now()}`,
      role: "user",
      content: inputValue.trim(),
      timestamp: new Date().toISOString(),
      is_favorite: false
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue("");
    setIsLoading(true);

    try {
      const response = await axios.post(`${API}/chat`, {
        conversation_id: currentConversation?.id || null,
        message: userMessage.content
      });

      const { conversation_id, message, conversation_title } = response.data;

      // Update messages with actual IDs
      setMessages(prev => {
        const updated = prev.filter(m => m.id !== userMessage.id);
        return [...updated, { ...userMessage, id: `user-${Date.now()}` }, message];
      });

      // Update current conversation
      setCurrentConversation(prev => ({
        ...prev,
        id: conversation_id,
        title: conversation_title
      }));

      // Refresh conversations list
      fetchConversations();
    } catch (error) {
      console.error("Chat error:", error);
      toast.error("Failed to send message. Please try again.");
      // Remove the temp user message on error
      setMessages(prev => prev.filter(m => m.id !== userMessage.id));
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const copyMessage = useCallback(async (content) => {
    try {
      await navigator.clipboard.writeText(content);
      toast.success("Copied to clipboard");
    } catch (error) {
      toast.error("Failed to copy");
    }
  }, []);

  const shareMessage = useCallback(async (content) => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "KJV Bible Study",
          text: content
        });
      } catch (error) {
        if (error.name !== "AbortError") {
          copyMessage(content);
          toast.success("Copied to clipboard for sharing");
        }
      }
    } else {
      copyMessage(content);
      toast.success("Copied to clipboard for sharing");
    }
  }, [copyMessage]);

  const toggleFavorite = async (messageId) => {
    if (!currentConversation?.id) return;
    
    try {
      const response = await axios.post(`${API}/favorites/toggle`, {
        conversation_id: currentConversation.id,
        message_id: messageId
      });

      // Update local state
      setMessages(prev => prev.map(msg => 
        msg.id === messageId ? { ...msg, is_favorite: response.data.is_favorite } : msg
      ));

      // Refresh favorites
      fetchFavorites();
      
      toast.success(response.data.is_favorite ? "Added to favorites" : "Removed from favorites");
    } catch (error) {
      console.error("Toggle favorite error:", error);
      toast.error("Failed to update favorite");
    }
  };

  const confirmDeleteConversation = (conv) => {
    setConversationToDelete(conv);
    setDeleteDialogOpen(true);
  };

  const deleteConversation = async () => {
    if (!conversationToDelete) return;
    
    try {
      await axios.delete(`${API}/conversations/${conversationToDelete.id}`);
      fetchConversations();
      fetchFavorites();
      
      if (currentConversation?.id === conversationToDelete.id) {
        startNewConversation();
      }
      
      toast.success("Conversation deleted");
    } catch (error) {
      console.error("Delete error:", error);
      toast.error("Failed to delete conversation");
    } finally {
      setDeleteDialogOpen(false);
      setConversationToDelete(null);
    }
  };

  const formatMessageContent = (content) => {
    // Simple formatting: detect scripture references and quotes
    const lines = content.split('\n');
    return lines.map((line, i) => {
      // Check if line looks like a scripture quote (starts with " and contains book:verse)
      const isScriptureQuote = line.match(/^[""].*[""].*—.*\d+:\d+/) || 
                               line.match(/^\*\*[""].*[""].*—.*\d+:\d+/);
      
      if (isScriptureQuote) {
        return (
          <div key={i} className="scripture-quote font-scripture text-lg my-4">
            {line.replace(/^\*\*/, '').replace(/\*\*$/, '')}
          </div>
        );
      }
      
      return <p key={i} className="mb-3 last:mb-0">{line}</p>;
    });
  };

  // Sidebar component
  const Sidebar = ({ mobile = false }) => (
    <div 
      className={`
        ${mobile ? 'fixed inset-0 z-50 bg-black/50' : 'hidden md:flex'}
        ${mobile && !mobileMenuOpen ? 'hidden' : ''}
      `}
      onClick={mobile ? () => setMobileMenuOpen(false) : undefined}
    >
      <aside 
        className={`
          w-[320px] h-full flex flex-col bg-[#FFFFFF] border-r border-[#E5D9C5]
          ${mobile ? 'relative' : ''}
        `}
        onClick={e => e.stopPropagation()}
        data-testid="sidebar"
      >
        {/* Header */}
        <div className="p-6 border-b border-[#E5D9C5] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#722F37] rounded-sm flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-[#D4AF37]" />
            </div>
            <h1 className="font-headings text-xl font-semibold text-[#722F37]">KJV Study</h1>
          </div>
          {mobile && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileMenuOpen(false)}
              data-testid="close-sidebar-btn"
            >
              <X className="w-5 h-5" />
            </Button>
          )}
        </div>

        {/* New Chat Button */}
        <div className="p-4">
          <Button
            className="w-full bg-[#722F37] hover:bg-[#58181F] text-white rounded-sm py-3"
            onClick={startNewConversation}
            data-testid="new-chat-button"
          >
            <Plus className="w-4 h-4 mr-2" />
            New Conversation
          </Button>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col">
          <TabsList className="mx-4 bg-[#F4EFE6]">
            <TabsTrigger value="history" className="flex-1 data-[state=active]:bg-white">
              <History className="w-4 h-4 mr-2" />
              History
            </TabsTrigger>
            <TabsTrigger value="favorites" className="flex-1 data-[state=active]:bg-white">
              <Star className="w-4 h-4 mr-2" />
              Favorites
            </TabsTrigger>
          </TabsList>

          <TabsContent value="history" className="flex-1 mt-0">
            <ScrollArea className="h-[calc(100vh-220px)]">
              <div className="p-4 space-y-1">
                {conversations.length === 0 ? (
                  <p className="text-sm text-[#5C5C5C] text-center py-8">
                    No conversations yet
                  </p>
                ) : (
                  conversations.map(conv => (
                    <div
                      key={conv.id}
                      className={`
                        group flex items-center gap-3 p-3 rounded-sm cursor-pointer
                        transition-colors text-sm
                        ${currentConversation?.id === conv.id 
                          ? 'bg-[#F4EFE6] text-[#722F37] font-medium' 
                          : 'hover:bg-[#F4EFE6] text-[#5C5C5C] hover:text-[#1A1A1A]'}
                      `}
                      onClick={() => loadConversation(conv.id)}
                      data-testid={`conversation-item-${conv.id}`}
                    >
                      <MessageSquare className="w-4 h-4 flex-shrink-0" />
                      <span className="flex-1 truncate">{conv.title}</span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="w-7 h-7 opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={(e) => {
                          e.stopPropagation();
                          confirmDeleteConversation(conv);
                        }}
                        data-testid={`delete-conversation-${conv.id}`}
                      >
                        <Trash2 className="w-3.5 h-3.5 text-[#5C5C5C] hover:text-red-600" />
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="favorites" className="flex-1 mt-0">
            <ScrollArea className="h-[calc(100vh-220px)]">
              <div className="p-4 space-y-3">
                {favorites.length === 0 ? (
                  <p className="text-sm text-[#5C5C5C] text-center py-8">
                    No favorites yet
                  </p>
                ) : (
                  favorites.map((fav, idx) => (
                    <div
                      key={`${fav.conversation_id}-${fav.message.id}-${idx}`}
                      className="p-3 rounded-sm bg-[#F4EFE6] hover:bg-[#E5D9C5] cursor-pointer transition-colors"
                      onClick={() => loadConversation(fav.conversation_id)}
                      data-testid={`favorite-item-${idx}`}
                    >
                      <p className="text-xs text-[#722F37] font-medium mb-1 truncate">
                        {fav.conversation_title}
                      </p>
                      <p className="text-sm text-[#1A1A1A] line-clamp-2 font-scripture">
                        {fav.message.content}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </aside>
    </div>
  );

  // Empty state component
  const EmptyState = () => (
    <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
      <img
        src="https://images.pexels.com/photos/4372319/pexels-photo-4372319.jpeg"
        alt="Open Bible on desk"
        className="empty-state-image mb-8 w-full max-w-xs object-cover aspect-[4/3]"
      />
      <h2 className="font-headings text-3xl md:text-4xl font-bold text-[#722F37] mb-4">
        Study to shew thyself approved
      </h2>
      <p className="font-scripture text-lg text-[#5C5C5C] max-w-md leading-relaxed mb-2">
        "Study to shew thyself approved unto God, a workman that needeth not to be ashamed, 
        rightly dividing the word of truth."
      </p>
      <p className="text-sm text-[#722F37] font-medium">— 2 Timothy 2:15 (KJV)</p>
      <div className="mt-8 flex items-center gap-2 text-sm text-[#5C5C5C]">
        <ChevronRight className="w-4 h-4" />
        <span>Ask any question about the King James Bible</span>
      </div>
    </div>
  );

  // Message component
  const Message = ({ message }) => {
    const isUser = message.role === "user";
    
    return (
      <div 
        className={`
          w-full py-8 px-6 md:px-12 flex gap-4 md:gap-6 animate-fade-in-up
          ${isUser ? 'bg-[#FFFFFF] border-b border-[#E5D9C5]' : 'bg-[#F9F6F0] border-b border-[#E5D9C5] group'}
        `}
        data-testid={`message-${message.id}`}
      >
        {/* Avatar */}
        <div 
          className={`
            w-8 h-8 flex-shrink-0 flex items-center justify-center
            ${isUser 
              ? 'rounded-full bg-[#F4EFE6] text-[#5C5C5C] border border-[#E5D9C5] text-sm font-ui' 
              : 'rounded-sm bg-[#722F37] text-[#D4AF37]'}
          `}
        >
          {isUser ? "You" : <BookOpen className="w-4 h-4" />}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div 
            className={`
              message-content pt-1
              ${isUser ? 'font-ui text-[#1A1A1A] leading-relaxed' : 'font-scripture text-lg text-[#1A1A1A] leading-loose'}
            `}
          >
            {isUser ? message.content : formatMessageContent(message.content)}
          </div>

          {/* Actions - only for assistant messages */}
          {!isUser && (
            <div className="flex gap-2 mt-4 opacity-0 group-hover:opacity-100 transition-opacity">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-[#5C5C5C] hover:text-[#722F37] hover:bg-[#F4EFE6]"
                      onClick={() => copyMessage(message.content)}
                      data-testid={`copy-message-${message.id}`}
                    >
                      <Copy className="w-4 h-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Copy</TooltipContent>
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-[#5C5C5C] hover:text-[#722F37] hover:bg-[#F4EFE6]"
                      onClick={() => shareMessage(message.content)}
                      data-testid={`share-message-${message.id}`}
                    >
                      <Share2 className="w-4 h-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Share</TooltipContent>
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      className={`
                        hover:bg-[#F4EFE6]
                        ${message.is_favorite ? 'text-[#D4AF37]' : 'text-[#5C5C5C] hover:text-[#722F37]'}
                      `}
                      onClick={() => toggleFavorite(message.id)}
                      data-testid={`favorite-message-${message.id}`}
                    >
                      <Star className={`w-4 h-4 ${message.is_favorite ? 'fill-current' : ''}`} />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{message.is_favorite ? 'Remove from favorites' : 'Add to favorites'}</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
          )}
        </div>
      </div>
    );
  };

  // Loading indicator
  const LoadingIndicator = () => (
    <div className="w-full py-8 px-6 md:px-12 flex gap-4 md:gap-6 bg-[#F9F6F0] border-b border-[#E5D9C5]">
      <div className="w-8 h-8 flex-shrink-0 flex items-center justify-center rounded-sm bg-[#722F37] text-[#D4AF37]">
        <BookOpen className="w-4 h-4" />
      </div>
      <div className="flex items-center gap-1.5 pt-2">
        <span className="w-2 h-2 rounded-full bg-[#722F37] loading-dot"></span>
        <span className="w-2 h-2 rounded-full bg-[#722F37] loading-dot"></span>
        <span className="w-2 h-2 rounded-full bg-[#722F37] loading-dot"></span>
      </div>
    </div>
  );

  return (
    <TooltipProvider>
      <div className="flex h-screen w-full bg-[#F9F6F0] overflow-hidden" data-testid="app-container">
        {/* Desktop Sidebar */}
        <Sidebar mobile={false} />

        {/* Mobile Sidebar Overlay */}
        <Sidebar mobile={true} />

        {/* Main Chat Area */}
        <main className="flex-1 flex flex-col relative h-full">
          {/* Mobile Header */}
          <div className="md:hidden flex items-center justify-between p-4 border-b border-[#E5D9C5] bg-[#FFFFFF]">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileMenuOpen(true)}
              data-testid="open-sidebar-btn"
            >
              <Menu className="w-5 h-5" />
            </Button>
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#722F37]" />
              <span className="font-headings text-lg font-semibold text-[#722F37]">KJV Study</span>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={startNewConversation}
              data-testid="mobile-new-chat-btn"
            >
              <Plus className="w-5 h-5" />
            </Button>
          </div>

          {/* Messages Area */}
          <ScrollArea className="flex-1">
            <div className="max-w-5xl mx-auto">
              {messages.length === 0 ? (
                <EmptyState />
              ) : (
                <>
                  {messages.map(message => (
                    <Message key={message.id} message={message} />
                  ))}
                  {isLoading && <LoadingIndicator />}
                </>
              )}
              <div ref={messagesEndRef} className="h-32" />
            </div>
          </ScrollArea>

          {/* Input Area */}
          <div className="p-4 md:p-6 bg-gradient-to-t from-[#F9F6F0] via-[#F9F6F0] to-transparent absolute bottom-0 w-full">
            <div 
              className="relative max-w-3xl mx-auto bg-[#FFFFFF] border border-[#E5D9C5] rounded-sm shadow-[0_4px_24px_rgba(0,0,0,0.04)] overflow-hidden focus-within:ring-1 focus-within:ring-[#D4AF37]"
              data-testid="chat-input-container"
            >
              <textarea
                ref={textareaRef}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask about the King James Bible..."
                className="w-full auto-resize-textarea bg-transparent p-4 pr-14 font-ui text-[#1A1A1A] placeholder:text-[#5C5C5C] outline-none resize-none"
                disabled={isLoading}
                data-testid="chat-input"
              />
              <Button
                className="absolute right-2 bottom-2 p-2 bg-[#722F37] text-white hover:bg-[#58181F] rounded-sm disabled:opacity-50"
                onClick={sendMessage}
                disabled={!inputValue.trim() || isLoading}
                data-testid="send-button"
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
            <p className="text-center text-xs text-[#5C5C5C] mt-3 font-ui">
              KJV Bible AI Assistant — Rightly dividing the word of truth
            </p>
          </div>
        </main>

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <AlertDialogContent data-testid="delete-dialog">
            <AlertDialogHeader>
              <AlertDialogTitle className="font-headings text-xl">Delete Conversation</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete "{conversationToDelete?.title}"? This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel data-testid="cancel-delete-btn">Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={deleteConversation}
                className="bg-red-600 hover:bg-red-700"
                data-testid="confirm-delete-btn"
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <Toaster 
          position="bottom-center" 
          toastOptions={{
            style: {
              background: '#FFFFFF',
              border: '1px solid #E5D9C5',
              color: '#1A1A1A'
            }
          }}
        />
      </div>
    </TooltipProvider>
  );
}

export default App;
