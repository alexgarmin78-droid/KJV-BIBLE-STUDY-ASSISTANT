# KJV Bible AI Assistant - PRD

## Original Problem Statement
Create an AI assistant with a chat-like interface to answer King James Bible questions following specific theological rules including:
- Rightly dividing scripture (2 Timothy 2:15)
- KJV-only responses (no modern translations)
- Day of Christ vs Day of the Lord distinction
- Rapture doctrine per 2 Thessalonians 2
- Gospel of grace through faith alone

## User Choices
- LLM: OpenAI GPT-5.2
- API Key: Emergent LLM key
- Theme: Light with burgundy and gold accent
- Features: Conversation history, Copy & Share, Add to Favorites

## Architecture
- **Backend**: FastAPI with MongoDB
- **Frontend**: React with Tailwind CSS, shadcn/ui components
- **AI**: OpenAI GPT-5.2 via emergentintegrations library
- **Fonts**: Cormorant Garamond (headings), Lora (scripture), Inter (UI)
- **Colors**: Burgundy (#722F37) primary, Gold (#D4AF37) accent

## What's Been Implemented (Jan 2026)
- [x] Chat interface with AI-powered KJV Bible Q&A
- [x] Conversation history with sidebar
- [x] Copy message to clipboard
- [x] Share message functionality
- [x] Add/remove favorites
- [x] Favorites tab in sidebar
- [x] Delete conversations
- [x] Mobile responsive design
- [x] Light theme with burgundy/gold accents
- [x] Empty state with Bible imagery

## API Endpoints
- POST /api/chat - Send message and get AI response
- GET /api/conversations - List all conversations
- GET /api/conversations/:id - Get conversation details
- DELETE /api/conversations/:id - Delete conversation
- PUT /api/conversations/:id/title - Update title
- POST /api/favorites/toggle - Toggle favorite status
- GET /api/favorites - Get all favorited messages

## Prioritized Backlog
### P0 (Complete)
- Core chat functionality
- Conversation persistence

### P1 (Future)
- User authentication
- Export conversations
- Verse search/lookup

### P2 (Nice to Have)
- Dark theme toggle
- Reading plans
- Cross-reference links
