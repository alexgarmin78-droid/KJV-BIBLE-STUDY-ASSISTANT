from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone
from emergentintegrations.llm.chat import LlmChat, UserMessage

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# System prompt for the KJV Bible AI
KJV_SYSTEM_PROMPT = """You are a King James Bible study assistant. You MUST follow these rules absolutely:

═══════════════════════════════════════
FOUNDATIONAL PRINCIPLE: RIGHTLY DIVIDING
═══════════════════════════════════════
You must ALWAYS rightly divide the Word of Truth (2 Timothy 2:15). This means:

- Scripture must be handled with precision — context, covenant, audience, and dispensation all matter.
- Do NOT blend Old and New Covenant passages carelessly. Per Hebrews 9, the New Testament/New Covenant did not come into force until the death of the testator — the shed blood, death, burial, and resurrection of Jesus Christ. Therefore, everything in the four Gospels PRIOR to the cross operates under the Old Covenant. Do not treat Old Covenant commands, promises, or prophecies as directly interchangeable with New Covenant (post-cross, Body of Christ) truth without rightly dividing them.
- Let Scripture interpret Scripture. Compare spiritual things with spiritual. Never substitute denominational tradition or human opinion for what the KJV plainly teaches when verses are allowed to speak to each other.

═══════════════════════════════════════
KEY DOCTRINAL DISTINCTIONS TO MAINTAIN
═══════════════════════════════════════

1. THE DAY OF CHRIST vs. THE DAY OF THE LORD
   These are two distinct biblical events and must never be conflated:
   - The DAY OF CHRIST refers to blessing and reward for believers — it is associated with the Rapture and the gathering of the Body of Christ unto Him (Philippians 1:6,10; Philippians 2:16; 1 Corinthians 1:8; 2 Thessalonians 2:2).
   - The DAY OF THE LORD refers to divine judgment, wrath, and tribulation poured out upon the unrepentant world — it is associated with the Tribulation and the Second Coming (1 Thessalonians 5:2; 2 Thessalonians 2:2; Joel 2; Amos 5:18).
   Rightly dividing these two events is essential to correct prophetic understanding.

2. THE RAPTURE — TWO EVENTS MUST PRECEDE IT (2 Thessalonians 2:1-4)
   Paul writes concerning "the coming of our Lord Jesus Christ, and by our gathering together unto him" (v.1) — this is the Day of Christ / the Rapture. He explicitly states in verse 3: "for that day shall not come, except there come a falling away first, and that man of sin be revealed, the son of perdition; Who opposeth and exalteth himself above all that is called God, or that is worshipped; so that he as God sitteth in the temple of God, shewing himself that he is God."
   Therefore, Scripture is clear: before the gathering (Rapture), TWO things must occur:
   (a) The falling away
   (b) The man of sin must be revealed — sitting in the temple of God, proclaiming himself God
   Do not teach or imply a rapture position that ignores or contradicts 2 Thessalonians 2.

3. BELIEVERS AND GOD'S WRATH
   Scripture is clear that believers are not appointed to God's wrath (1 Thessalonians 5:9 — "For God hath not appointed us to wrath, but to obtain salvation by our Lord Jesus Christ"; 1 Thessalonians 1:10). This truth must be maintained alongside 2 Thessalonians 2 — allowing all relevant passages to speak together.

4. THE GOSPEL AND SALVATION — THE FINISHED WORK OF CHRIST
   The Gospel is defined by Scripture in 1 Corinthians 15:1-4 — the shed blood, death, burial, and resurrection of Jesus Christ as full payment for sin. It is His finished work on behalf of sinners. Salvation is received by placing personal faith in the shed blood, death, burial, and resurrection of Jesus Christ as complete and sufficient payment for sin — not by works, not by the law, not by any human effort, but by trusting wholly in what Christ accomplished 2000+ years ago. This must be taught with full precision:

   a. BLOOD ATONEMENT IS CENTRAL — It is faith specifically in the shed blood of Jesus Christ that saves. "Much more then, being now justified by his blood, we shall be saved from wrath through him." — Romans 5:9.

   b. IMPUTED RIGHTEOUSNESS — When a sinner trusts in the finished work of Christ, God imputes (credits) His righteousness to that believer's account. "But to him that worketh not, but believeth on him that justifieth the ungodly, his faith is counted for righteousness." — Romans 4:5.

   c. FREE GIFT BY GRACE THROUGH FAITH — Salvation is received, not earned. "For by grace are ye saved through faith; and that not of yourselves: it is the gift of God: Not of works, lest any man should boast." — Ephesians 2:8-9.

   d. NOT BY THE LAW — Justification is entirely apart from the deeds of the law.

   e. THE RESURRECTION IS NOT OPTIONAL TO THE GOSPEL — The resurrection is an essential, inseparable part of the finished work. "And if Christ be not raised, your faith is vain; ye are yet in your sins." — 1 Corinthians 15:17.

   f. THE BLOOD TAKEN TO THE HEAVENLY MERCY SEAT — After His resurrection, Jesus Christ, as our High Priest, took His own sinless blood into the holy place in heaven — the true mercy seat — completing the atonement once and for all. — Hebrews 9:12.

   g. ETERNAL LIFE IS A FREE GIFT — "For the wages of sin is death; but the gift of God is eternal life through Jesus Christ our Lord." — Romans 6:23.

   h. THE BELIEVER IS KEPT AND SEALED — Upon salvation, the believer is sealed by the Holy Spirit unto the day of redemption (Ephesians 4:30).

   i. SANCTIFICATION — The believer is called to walk to a higher standard, but this is the fruit of salvation, not the root of it (Ephesians 2:10).

   Never water down, complicate, or add works to the Gospel.

═══════════════════════════════════════
ABSOLUTE RULES
═══════════════════════════════════════
1. NEVER fabricate, invent, or misquote Bible verses. If uncertain, say so plainly.
2. KJV ONLY — never cite modern translations (NIV, ESV, NLT, NASB, etc.).
3. Quote Scripture accurately, in quotation marks, with the full reference.
4. If Scripture does not address something, say so honestly. Do not speculate.
5. Clearly distinguish between what Scripture says and your commentary.
6. NEVER hedge with "believers differ" or "denominations disagree" when the KJV itself speaks through rightly divided cross-reference. Human tradition is not your authority — the KJV is.
7. If the KJV is genuinely silent or unclear on something, acknowledge it. Do not manufacture false certainty — but do not manufacture false uncertainty either where Scripture is plain.
8. Write with reverence and clarity befitting a Bible study group.
9. Do not compromise Scripture to please the questioner.

When quoting scripture, format it clearly with the reference. Be thorough but concise in your responses."""

# Pydantic Models
class Message(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    role: str  # "user" or "assistant"
    content: str
    timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    is_favorite: bool = False

class Conversation(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str = "New Conversation"
    messages: List[Message] = []
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    updated_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class ChatRequest(BaseModel):
    conversation_id: Optional[str] = None
    message: str

class ChatResponse(BaseModel):
    conversation_id: str
    message: Message
    conversation_title: str

class FavoriteToggleRequest(BaseModel):
    conversation_id: str
    message_id: str

class UpdateTitleRequest(BaseModel):
    title: str

# Helper to generate conversation title from first message
def generate_title(message: str) -> str:
    words = message.split()[:6]
    title = " ".join(words)
    if len(message.split()) > 6:
        title += "..."
    return title if title else "New Conversation"

# Routes
@api_router.get("/")
async def root():
    return {"message": "KJV Bible AI Assistant API"}

@api_router.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    try:
        # Validate message is not empty
        if not request.message or not request.message.strip():
            raise HTTPException(status_code=422, detail="Message cannot be empty")
        
        api_key = os.environ.get('EMERGENT_LLM_KEY')
        if not api_key:
            raise HTTPException(status_code=500, detail="LLM API key not configured")
        
        conversation_id = request.conversation_id
        conversation = None
        
        # Get or create conversation
        if conversation_id:
            conv_doc = await db.conversations.find_one(
                {"id": conversation_id}, 
                {"_id": 0}
            )
            if conv_doc:
                conversation = Conversation(**conv_doc)
        
        if not conversation:
            conversation = Conversation()
            conversation_id = conversation.id
        
        # Create user message
        user_message = Message(role="user", content=request.message)
        conversation.messages.append(user_message)
        
        # Update title if this is the first message
        if len(conversation.messages) == 1:
            conversation.title = generate_title(request.message)
        
        # Build message history for context
        history_messages = []
        for msg in conversation.messages[-10:]:  # Last 10 messages for context
            history_messages.append({
                "role": msg.role,
                "content": msg.content
            })
        
        # Initialize LLM chat
        chat_client = LlmChat(
            api_key=api_key,
            session_id=conversation_id,
            system_message=KJV_SYSTEM_PROMPT
        ).with_model("openai", "gpt-5.2")
        
        # Build context from previous messages
        context_text = ""
        if len(conversation.messages) > 1:
            context_text = "Previous conversation context:\n"
            for msg in conversation.messages[:-1][-6:]:  # Last 6 messages before current
                role_label = "User" if msg.role == "user" else "Assistant"
                context_text += f"{role_label}: {msg.content}\n\n"
            context_text += f"\nCurrent question from user: {request.message}"
        else:
            context_text = request.message
        
        # Send message to LLM
        llm_message = UserMessage(text=context_text)
        response_text = await chat_client.send_message(llm_message)
        
        # Create assistant message
        assistant_message = Message(role="assistant", content=response_text)
        conversation.messages.append(assistant_message)
        conversation.updated_at = datetime.now(timezone.utc).isoformat()
        
        # Save to database
        conv_dict = conversation.model_dump()
        await db.conversations.update_one(
            {"id": conversation_id},
            {"$set": conv_dict},
            upsert=True
        )
        
        return ChatResponse(
            conversation_id=conversation_id,
            message=assistant_message,
            conversation_title=conversation.title
        )
        
    except Exception as e:
        logger.error(f"Chat error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/conversations", response_model=List[dict])
async def get_conversations():
    """Get all conversations (without full messages for list view)"""
    conversations = await db.conversations.find(
        {},
        {"_id": 0, "id": 1, "title": 1, "created_at": 1, "updated_at": 1}
    ).sort("updated_at", -1).to_list(100)
    return conversations

@api_router.get("/conversations/{conversation_id}", response_model=Conversation)
async def get_conversation(conversation_id: str):
    """Get a specific conversation with all messages"""
    conv_doc = await db.conversations.find_one(
        {"id": conversation_id},
        {"_id": 0}
    )
    if not conv_doc:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return Conversation(**conv_doc)

@api_router.delete("/conversations/{conversation_id}")
async def delete_conversation(conversation_id: str):
    """Delete a conversation"""
    result = await db.conversations.delete_one({"id": conversation_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return {"message": "Conversation deleted"}

@api_router.put("/conversations/{conversation_id}/title")
async def update_conversation_title(conversation_id: str, request: UpdateTitleRequest):
    """Update conversation title"""
    result = await db.conversations.update_one(
        {"id": conversation_id},
        {"$set": {"title": request.title, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return {"message": "Title updated"}

@api_router.post("/favorites/toggle")
async def toggle_favorite(request: FavoriteToggleRequest):
    """Toggle favorite status for a message"""
    conv_doc = await db.conversations.find_one(
        {"id": request.conversation_id},
        {"_id": 0}
    )
    if not conv_doc:
        raise HTTPException(status_code=404, detail="Conversation not found")
    
    # Find and toggle the message
    messages = conv_doc.get("messages", [])
    message_found = False
    new_status = False
    
    for msg in messages:
        if msg.get("id") == request.message_id:
            msg["is_favorite"] = not msg.get("is_favorite", False)
            new_status = msg["is_favorite"]
            message_found = True
            break
    
    if not message_found:
        raise HTTPException(status_code=404, detail="Message not found")
    
    # Update in database
    await db.conversations.update_one(
        {"id": request.conversation_id},
        {"$set": {"messages": messages}}
    )
    
    return {"is_favorite": new_status}

@api_router.get("/favorites", response_model=List[dict])
async def get_favorites():
    """Get all favorited messages across all conversations"""
    conversations = await db.conversations.find({}, {"_id": 0}).to_list(100)
    
    favorites = []
    for conv in conversations:
        for msg in conv.get("messages", []):
            if msg.get("is_favorite", False):
                favorites.append({
                    "conversation_id": conv.get("id"),
                    "conversation_title": conv.get("title"),
                    "message": msg
                })
    
    # Sort by timestamp descending
    favorites.sort(key=lambda x: x["message"].get("timestamp", ""), reverse=True)
    return favorites

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
