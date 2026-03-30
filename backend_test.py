import requests
import sys
import json
from datetime import datetime
import time

class KJVBibleAPITester:
    def __init__(self, base_url="https://scripture-assistant.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.tests_run = 0
        self.tests_passed = 0
        self.conversation_id = None
        self.message_id = None
        self.session_token = "test_session_1774872240886"  # From MongoDB setup
        self.user_id = "test-user-1774872240886"

    def run_test(self, name, method, endpoint, expected_status, data=None, timeout=30, with_auth=False):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}" if not endpoint.startswith('http') else endpoint
        headers = {'Content-Type': 'application/json'}
        
        # Add auth header if requested
        if with_auth and self.session_token:
            headers['Authorization'] = f'Bearer {self.session_token}'

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        if with_auth:
            print(f"   Auth: Bearer {self.session_token[:20]}...")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=timeout)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=timeout)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers, timeout=timeout)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers, timeout=timeout)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    print(f"   Response: {json.dumps(response_data, indent=2)[:200]}...")
                    return True, response_data
                except:
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_data = response.json()
                    print(f"   Error: {error_data}")
                except:
                    print(f"   Error: {response.text}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_root_endpoint(self):
        """Test root API endpoint"""
        return self.run_test("Root API Endpoint", "GET", "", 200)

    def test_auth_me_without_token(self):
        """Test /auth/me without authentication - should fail"""
        return self.run_test("Auth Me - No Token", "GET", "auth/me", 401)

    def test_auth_me_with_token(self):
        """Test /auth/me with valid session token"""
        return self.run_test("Auth Me - With Token", "GET", "auth/me", 200, with_auth=True)

    def test_auth_session_invalid(self):
        """Test /auth/session with invalid session_id"""
        return self.run_test(
            "Auth Session - Invalid",
            "POST",
            "auth/session",
            401,
            data={"session_id": "invalid_session_id"}
        )

    def test_auth_logout(self):
        """Test logout endpoint"""
        return self.run_test("Auth Logout", "POST", "auth/logout", 200, with_auth=True)

    def test_chat_new_conversation_anonymous(self):
        """Test creating a new conversation without authentication"""
        success, response = self.run_test(
            "Chat - New Conversation (Anonymous)",
            "POST",
            "chat",
            200,
            data={
                "message": "What does John 3:16 say about salvation?"
            },
            timeout=60  # AI responses can take time
        )
        
        if success and 'conversation_id' in response:
            print(f"   Created anonymous conversation: {response['conversation_id']}")
            # Wait a bit for AI response to complete
            time.sleep(2)
            
        return success

    def test_chat_new_conversation_authenticated(self):
        """Test creating a new conversation with authentication"""
        success, response = self.run_test(
            "Chat - New Conversation (Authenticated)",
            "POST",
            "chat",
            200,
            data={
                "message": "What does Romans 8:28 teach us?"
            },
            timeout=60,  # AI responses can take time
            with_auth=True
        )
        
        if success and 'conversation_id' in response:
            self.conversation_id = response['conversation_id']
            self.message_id = response.get('message', {}).get('id')
            print(f"   Created authenticated conversation: {self.conversation_id}")
            print(f"   Message ID: {self.message_id}")
            
            # Wait a bit for AI response to complete
            time.sleep(2)
            
        return success

    def test_chat_existing_conversation(self):
        """Test adding message to existing conversation"""
        if not self.conversation_id:
            print("❌ Skipped - No conversation ID available")
            return False
            
        return self.run_test(
            "Chat - Existing Conversation",
            "POST",
            "chat",
            200,
            data={
                "conversation_id": self.conversation_id,
                "message": "Can you explain more about grace?"
            },
            timeout=60,
            with_auth=True
        )[0]

    def test_get_conversations_anonymous(self):
        """Test getting conversations without authentication"""
        return self.run_test("Get Conversations (Anonymous)", "GET", "conversations", 200)[0]

    def test_get_conversations_authenticated(self):
        """Test getting conversations with authentication"""
        return self.run_test("Get Conversations (Authenticated)", "GET", "conversations", 200, with_auth=True)[0]

    def test_get_specific_conversation(self):
        """Test getting a specific conversation"""
        if not self.conversation_id:
            print("❌ Skipped - No conversation ID available")
            return False
            
        return self.run_test(
            "Get Specific Conversation",
            "GET",
            f"conversations/{self.conversation_id}",
            200,
            with_auth=True
        )[0]

    def test_toggle_favorite(self):
        """Test toggling favorite status for a message"""
        if not self.conversation_id or not self.message_id:
            print("❌ Skipped - No conversation/message ID available")
            return False
            
        return self.run_test(
            "Toggle Message Favorite",
            "POST",
            "favorites/toggle",
            200,
            data={
                "conversation_id": self.conversation_id,
                "message_id": self.message_id
            },
            with_auth=True
        )[0]

    def test_get_favorites(self):
        """Test getting all favorite messages"""
        return self.run_test("Get Favorites", "GET", "favorites", 200, with_auth=True)[0]

    def test_update_conversation_title(self):
        """Test updating conversation title"""
        if not self.conversation_id:
            print("❌ Skipped - No conversation ID available")
            return False
            
        return self.run_test(
            "Update Conversation Title",
            "PUT",
            f"conversations/{self.conversation_id}/title",
            200,
            data={"title": "Test Bible Study Session"},
            with_auth=True
        )[0]

    def test_delete_conversation(self):
        """Test deleting a conversation"""
        if not self.conversation_id:
            print("❌ Skipped - No conversation ID available")
            return False
            
        return self.run_test(
            "Delete Conversation",
            "DELETE",
            f"conversations/{self.conversation_id}",
            200,
            with_auth=True
        )[0]

    def test_error_handling(self):
        """Test error handling for invalid requests"""
        # Test invalid conversation ID
        success1 = self.run_test(
            "Error Handling - Invalid Conversation",
            "GET",
            "conversations/invalid-id",
            404
        )[0]
        
        # Test empty chat message
        success2 = self.run_test(
            "Error Handling - Empty Message",
            "POST",
            "chat",
            422,  # Validation error
            data={"message": ""}
        )[0]
        
        return success1 and success2

def main():
    print("🚀 Starting KJV Bible AI Assistant API Tests")
    print("=" * 60)
    
    tester = KJVBibleAPITester()
    
    # Run all tests in sequence
    test_results = []
    
    # Basic connectivity
    test_results.append(tester.test_root_endpoint())
    
    # Auth functionality
    test_results.append(tester.test_auth_me_without_token())
    test_results.append(tester.test_auth_me_with_token())
    test_results.append(tester.test_auth_session_invalid())
    test_results.append(tester.test_auth_logout())
    
    # Chat functionality - both anonymous and authenticated
    test_results.append(tester.test_chat_new_conversation_anonymous())
    test_results.append(tester.test_chat_new_conversation_authenticated())
    test_results.append(tester.test_chat_existing_conversation())
    
    # Conversation management - test user scoping
    test_results.append(tester.test_get_conversations_anonymous())
    test_results.append(tester.test_get_conversations_authenticated())
    test_results.append(tester.test_get_specific_conversation())
    test_results.append(tester.test_update_conversation_title())
    
    # Favorites functionality
    test_results.append(tester.test_toggle_favorite())
    test_results.append(tester.test_get_favorites())
    
    # Error handling
    test_results.append(tester.test_error_handling())
    
    # Cleanup - delete test conversation
    test_results.append(tester.test_delete_conversation())
    
    # Print final results
    print("\n" + "=" * 60)
    print(f"📊 Final Results: {tester.tests_passed}/{tester.tests_run} tests passed")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All tests passed!")
        return 0
    else:
        print(f"⚠️  {tester.tests_run - tester.tests_passed} tests failed")
        return 1

if __name__ == "__main__":
    sys.exit(main())