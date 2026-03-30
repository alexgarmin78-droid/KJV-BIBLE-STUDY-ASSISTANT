import React, { useState, useEffect, useRef, useCallback, createContext, useContext } from "react";
import "@/App.css";
import axios from "axios";
import { Toaster, toast } from "sonner";
import { 
  BookOpen, 
  Send, 
  Copy, 
  Download, 
  Star, 
  Plus, 
  History, 
  MessageSquare,
  Menu,
  X,
  Trash2,
  ChevronRight,
  LogIn,
  LogOut,
  User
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "./components/ui/avatar";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Auth Context
const AuthContext = createContext(null);

const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
};

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const checkAuth = useCallback(async () => {
    // CRITICAL: If returning from OAuth callback, skip the /me check.
    // AuthCallback will exchange the session_id and establish the session first.
    if (window.location.hash?.includes('session_id=')) {
      setLoading(false);
      return;
    }

    try {
      const response = await axios.get(`${API}/auth/me`, {
        withCredentials: true
      });
      setUser(response.data);
    } catch (error) {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const login = () => {
    // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    const redirectUrl = window.location.origin;
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };

  const logout = async () => {
    try {
      await axios.post(`${API}/auth/logout`, {}, { withCredentials: true });
      setUser(null);
      toast.success("Logged out successfully");
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  const handleAuthCallback = async (sessionId) => {
    try {
      const response = await axios.post(`${API}/auth/session`, 
        { session_id: sessionId },
        { withCredentials: true }
      );
      setUser(response.data.user);
      // Clear the hash from URL
      window.history.replaceState(null, '', window.location.pathname);
      toast.success(`Welcome, ${response.data.user.name}!`);
      return true;
    } catch (error) {
      console.error("Auth callback error:", error);
      toast.error("Sign in failed. Please try again.");
      window.history.replaceState(null, '', window.location.pathname);
      return false;
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, handleAuthCallback, checkAuth }}>
      {children}
    </AuthContext.Provider>
  );
};

// Auth Callback Handler
const AuthCallbackHandler = ({ children }) => {
  const { handleAuthCallback } = useAuth();
  const hasProcessed = useRef(false);

  useEffect(() => {
    if (hasProcessed.current) return;
    
    const hash = window.location.hash;
    if (hash?.includes('session_id=')) {
      hasProcessed.current = true;
      const sessionId = hash.split('session_id=')[1]?.split('&')[0];
      if (sessionId) {
        handleAuthCallback(sessionId);
      }
    }
  }, [handleAuthCallback]);

  return children;
};

// Main App Component
const MainApp = () => {
  const { user, loading, login, logout } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [currentConversation, setCurrentConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [favorites, setFavorites] = useState([]);
  const [activeTab, setActiveTab] = useState("history");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [conversationToDelete, setConversationToDelete] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  // Fetch conversations on mount and when user changes
  useEffect(() => {
    if (!loading) {
      fetchConversations();
      fetchFavorites();
    }
  }, [loading, user]);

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
      const response = await axios.get(`${API}/conversations`, { withCredentials: true });
      setConversations(response.data);
    } catch (error) {
      console.error("Failed to fetch conversations:", error);
    }
  };

  const fetchFavorites = async () => {
    try {
      const response = await axios.get(`${API}/favorites`, { withCredentials: true });
      setFavorites(response.data);
    } catch (error) {
      console.error("Failed to fetch favorites:", error);
    }
  };

  const loadConversation = async (conversationId) => {
    try {
      const response = await axios.get(`${API}/conversations/${conversationId}`, { withCredentials: true });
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
      }, { withCredentials: true });

      const { conversation_id, message, conversation_title } = response.data;

      setMessages(prev => {
        const updated = prev.filter(m => m.id !== userMessage.id);
        return [...updated, { ...userMessage, id: `user-${Date.now()}` }, message];
      });

      setCurrentConversation(prev => ({
        ...prev,
        id: conversation_id,
        title: conversation_title
      }));

      fetchConversations();
    } catch (error) {
      console.error("Chat error:", error);
      toast.error("Failed to send message. Please try again.");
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

  const downloadAsPDF = useCallback((content) => {
    // Create a simple text-based PDF download
    const title = currentConversation?.title || "KJV Bible Study";
    const date = new Date().toLocaleDateString();
    
    // Create HTML content for printing
    const printContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>${title}</title>
        <style>
          body { font-family: Georgia, serif; padding: 40px; max-width: 800px; margin: 0 auto; }
          h1 { color: #722F37; border-bottom: 2px solid #D4AF37; padding-bottom: 10px; }
          .date { color: #5C5C5C; font-size: 14px; margin-bottom: 20px; }
          .content { line-height: 1.8; white-space: pre-wrap; }
          .scripture { border-left: 3px solid #D4AF37; padding-left: 15px; margin: 15px 0; font-style: italic; color: #722F37; }
        </style>
      </head>
      <body>
        <h1>KJV Bible Study</h1>
        <p class="date">${date}</p>
        <div class="content">${content.replace(/\n/g, '<br>')}</div>
      </body>
      </html>
    `;
    
    // Open print dialog
    const printWindow = window.open('', '_blank');
    printWindow.document.write(printContent);
    printWindow.document.close();
    printWindow.print();
    
    toast.success("Opening print dialog for PDF");
  }, [currentConversation]);

  const toggleFavorite = async (messageId) => {
    if (!currentConversation?.id) return;
    
    try {
      const response = await axios.post(`${API}/favorites/toggle`, {
        conversation_id: currentConversation.id,
        message_id: messageId
      }, { withCredentials: true });

      setMessages(prev => prev.map(msg => 
        msg.id === messageId ? { ...msg, is_favorite: response.data.is_favorite } : msg
      ));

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
      await axios.delete(`${API}/conversations/${conversationToDelete.id}`, { withCredentials: true });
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
    const lines = content.split('\n');
    return lines.map((line, i) => {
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

  // User Menu Component
  const UserMenu = () => {
    if (loading) {
      return <div className="w-8 h-8 rounded-full bg-[#F4EFE6] animate-pulse" />;
    }

    if (!user) {
      return (
        <Button
          variant="ghost"
          className="text-[#722F37] hover:bg-[#F4EFE6] gap-2"
          onClick={login}
          data-testid="login-button"
        >
          <LogIn className="w-4 h-4" />
          <span className="hidden sm:inline">Sign in with Google</span>
        </Button>
      );
    }

    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="p-0 h-auto hover:bg-transparent" data-testid="user-menu-trigger">
            <Avatar className="w-8 h-8 cursor-pointer border border-[#E5D9C5]">
              <AvatarImage src={user.picture} alt={user.name} />
              <AvatarFallback className="bg-[#722F37] text-white text-xs">
                {user.name?.charAt(0)?.toUpperCase() || <User className="w-4 h-4" />}
              </AvatarFallback>
            </Avatar>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <div className="px-3 py-2 border-b border-[#E5D9C5]">
            <p className="font-medium text-sm text-[#1A1A1A]">{user.name}</p>
            <p className="text-xs text-[#5C5C5C]">{user.email}</p>
          </div>
          <DropdownMenuItem 
            onClick={logout}
            className="text-red-600 cursor-pointer"
            data-testid="logout-button"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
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

        {/* User info when signed in */}
        {user && (
          <div className="px-4 py-3 border-b border-[#E5D9C5] bg-[#F9F6F0]">
            <div className="flex items-center gap-3">
              <Avatar className="w-8 h-8 border border-[#E5D9C5]">
                <AvatarImage src={user.picture} alt={user.name} />
                <AvatarFallback className="bg-[#722F37] text-white text-xs">
                  {user.name?.charAt(0)?.toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-[#1A1A1A] truncate">{user.name}</p>
                <p className="text-xs text-[#5C5C5C] truncate">{user.email}</p>
              </div>
            </div>
          </div>
        )}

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
            <ScrollArea className="h-[calc(100vh-300px)]">
              <div className="p-4 space-y-1">
                {conversations.length === 0 ? (
                  <p className="text-sm text-[#5C5C5C] text-center py-8">
                    {user ? "No conversations yet" : "Sign in to save your conversations"}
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
            <ScrollArea className="h-[calc(100vh-300px)]">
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
      {!user && (
        <Button
          className="mt-6 bg-[#722F37] hover:bg-[#58181F] text-white"
          onClick={login}
          data-testid="empty-state-login-btn"
        >
          <LogIn className="w-4 h-4 mr-2" />
          Sign in to save your studies
        </Button>
      )}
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
                      onClick={() => downloadAsPDF(message.content)}
                      data-testid={`download-message-${message.id}`}
                    >
                      <Download className="w-4 h-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Download PDF</TooltipContent>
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

  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-[#F9F6F0]">
        <div className="flex flex-col items-center gap-4">
          <BookOpen className="w-12 h-12 text-[#722F37] animate-pulse" />
          <p className="text-[#5C5C5C]">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div className="flex h-screen w-full bg-[#F9F6F0] overflow-hidden" data-testid="app-container">
        {/* Desktop Sidebar */}
        <Sidebar mobile={false} />

        {/* Mobile Sidebar Overlay */}
        <Sidebar mobile={true} />

        {/* Main Chat Area */}
        <main className="flex-1 flex flex-col relative h-full">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-[#E5D9C5] bg-[#FFFFFF]">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden"
                onClick={() => setMobileMenuOpen(true)}
                data-testid="open-sidebar-btn"
              >
                <Menu className="w-5 h-5" />
              </Button>
              <div className="flex items-center gap-2 md:hidden">
                <BookOpen className="w-5 h-5 text-[#722F37]" />
                <span className="font-headings text-lg font-semibold text-[#722F37]">KJV Study</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                onClick={startNewConversation}
                className="md:hidden"
                data-testid="mobile-new-chat-btn"
              >
                <Plus className="w-5 h-5" />
              </Button>
              <UserMenu />
            </div>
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
};

function App() {
  return (
    <AuthProvider>
      <AuthCallbackHandler>
        <MainApp />
      </AuthCallbackHandler>
    </AuthProvider>
  );
}

export default App;
