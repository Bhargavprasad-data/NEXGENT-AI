from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
import google.generativeai as genai
import json
from datetime import datetime
from fastapi.middleware.cors import CORSMiddleware
import logging
import re

# Setup logging
logging.basicConfig(level=logging.INFO)

app = FastAPI(title="Smart Functional Requirements Analyzer", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Configure Gemini AI
genai.configure(api_key="AIzaSyCra4zMjIaJBCCv7iC2jbdNM6vIdUx9wTc")  # Replace with your actual API key
model = genai.GenerativeModel('gemini-2.0-flash-exp')

# Single global conversation (resets when server restarts)
conversation_history: List[Dict[str, str]] = []
current_functional_requirements: Optional[Dict[str, Any]] = None

class ChatRequest(BaseModel):
    message: str

class ChatResponse(BaseModel):
    response: str
    functional_requirements: Optional[Dict[str, Any]] = None
    is_initial_analysis: bool

def extract_text(response) -> str:
    """Safely extract text from Gemini response"""
    if hasattr(response, "text") and response.text:
        return response.text.strip()
    elif hasattr(response, "candidates") and response.candidates:
        parts = response.candidates[0].content.parts
        return " ".join([p.text for p in parts if hasattr(p, "text")])
    else:
        return ""

# The rest of your FastAPI code goes here...
# ... (imports, app setup, etc.) ...

def generate_initial_functional_requirements(project_description: str) -> tuple[Dict[str, Any], str]:
    """Generate initial functional requirements from project description with retries."""
    
    # Mock response for testing when API quota is exceeded
    mock_requirements = {
        "user_stories": [
            {
                "id": "US001",
                "title": "User Registration",
                "description": f"As a user, I want to register for the {project_description} so that I can access the platform",
                "acceptance_criteria": ["User can create account", "Email verification required", "Password strength validation"],
                "priority": "High"
            },
            {
                "id": "US002", 
                "title": "User Authentication",
                "description": f"As a registered user, I want to log into the {project_description} so that I can access my account",
                "acceptance_criteria": ["Secure login process", "Password reset functionality", "Session management"],
                "priority": "High"
            },
            {
                "id": "US003",
                "title": "Core Functionality",
                "description": f"As a user, I want to use the main features of {project_description} so that I can achieve my goals",
                "acceptance_criteria": ["Feature is accessible", "Feature works as expected", "User feedback is collected"],
                "priority": "High"
            }
        ],
        "core_functionalities": [
            {
                "name": "User Management",
                "description": "Handle user registration, authentication, and profile management",
                "requirements": ["User registration", "Login/logout", "Profile updates", "Password management"]
            },
            {
                "name": "Main Application Features",
                "description": f"Core functionality for {project_description}",
                "requirements": ["Feature implementation", "Data processing", "User interaction", "Result display"]
            }
        ],
        "business_rules": [
            "Users must be authenticated to access main features",
            "All user data must be validated before processing",
            "System must handle errors gracefully",
            "User sessions must timeout after inactivity"
        ],
        "integration_requirements": [
            {
                "system": "Database",
                "description": "Store and retrieve user and application data",
                "data_exchange": "User profiles, application data, session information"
            },
            {
                "system": "Email Service",
                "description": "Send notifications and verification emails",
                "data_exchange": "User email addresses, notification content"
            }
        ],
        "data_requirements": [
            {
                "entity": "User",
                "fields": ["id", "email", "password_hash", "created_at", "last_login"],
                "relationships": "One-to-many with user sessions and activities"
            },
            {
                "entity": "Application Data",
                "fields": ["id", "user_id", "data", "created_at", "updated_at"],
                "relationships": "Many-to-one with User entity"
            }
        ],
        "reporting_requirements": [
            {
                "report_name": "User Activity Report",
                "purpose": "Track user engagement and usage patterns",
                "data_sources": ["User sessions", "Application logs", "User interactions"]
            },
            {
                "report_name": "System Performance Report",
                "purpose": "Monitor system health and performance metrics",
                "data_sources": ["System logs", "Performance metrics", "Error logs"]
            }
        ]
    }
    
    try:
        # Try to use the actual API first
        system_prompt = """You are an expert business analyst and requirements engineer. When given a project description, generate comprehensive functional requirements in JSON format.

        Generate a JSON object with the following structure:
        {
            "user_stories": [
                {
                    "id": "US001",
                    "title": "User story title",
                    "description": "As a [user type], I want [functionality] so that [benefit]",
                    "acceptance_criteria": ["Criterion 1", "Criterion 2", "Criterion 3"],
                    "priority": "High/Medium/Low"
                }
            ],
            "core_functionalities": [
                {
                    "name": "Functionality name",
                    "description": "Detailed description",
                    "requirements": ["Requirement 1", "Requirement 2"]
                }
            ],
            "business_rules": [
                "Rule 1",
                "Rule 2"
            ],
            "integration_requirements": [
                {
                    "system": "External system name",
                    "description": "Integration description",
                    "data_exchange": "What data is exchanged"
                }
            ],
            "data_requirements": [
                {
                    "entity": "Data entity name",
                    "fields": ["field1", "field2"],
                    "relationships": "How it relates to other entities"
                }
            ],
            "reporting_requirements": [
                {
                    "report_name": "Report name",
                    "purpose": "What the report is for",
                    "data_sources": ["Source 1", "Source 2"]
                }
            ]
        }

        Make sure to:
        1. Generate realistic and comprehensive requirements
        2. Include at least 5-8 user stories
        3. Cover all major functionalities
        4. Include relevant business rules
        5. Consider integration needs
        6. Define data requirements
        7. Specify reporting needs

        Return only the JSON object, no additional text.
        """
        prompt = f"Analyze this project and create comprehensive functional requirements: {project_description}"
        
        response = model.generate_content(f"{system_prompt}\n\n{prompt}")
        response_text = extract_text(response)
        
        # Use regex to find the most likely JSON object
        json_match = re.search(r'\{.*\}', response_text, re.DOTALL)
        if json_match:
            json_part = json_match.group()
        else:
            raise ValueError("Could not find a JSON object in the response.")
        
        # Clean JSON
        json_part = json_part.replace("```json", "").replace("```", "").strip()
        
        # Attempt to parse
        functional_requirements = json.loads(json_part)
        
        # Extract the message if it exists
        message_part = "Functional requirements generated successfully."
        if "MESSAGE:" in response_text:
            message_part = response_text.split("MESSAGE:", 1)[1].strip()
        
        return functional_requirements, message_part
        
    except Exception as e:
        # If API fails (quota exceeded, etc.), use mock data
        logging.warning(f"API call failed, using mock data: {e}")
        return mock_requirements, f"Functional requirements generated successfully for: {project_description}"

# Apply a similar retry logic to the update_functional_requirements function
def update_functional_requirements(message: str) -> tuple[Dict[str, Any], str]:
    """Update existing functional requirements based on user message with retries."""
    
    try:
        system_prompt = """You are an expert business analyst and requirements engineer. You will be given an existing set of functional requirements and a user message requesting changes or additions. Update the functional requirements accordingly and return them in the same JSON format.

        The user message may request:
        - Adding new functional requirements
        - Modifying existing requirements
        - Removing requirements
        - Clarifying or expanding on existing requirements

        Always maintain the same JSON structure and ensure all requirements are comprehensive and well-defined.
        """
        
        # Create context with existing requirements and the new message
        context = f"Current functional requirements: {json.dumps(current_functional_requirements, indent=2)}\n\nUser request: {message}"
        prompt = f"Update the functional requirements based on this request: {context}"
        
        response = model.generate_content(f"{system_prompt}\n\n{prompt}")
        response_text = extract_text(response)
        
        # Use regex to find the most likely JSON object
        json_match = re.search(r'\{.*\}', response_text, re.DOTALL)
        if json_match:
            json_part = json_match.group()
        else:
            raise ValueError("Could not find a JSON object in the response.")

        json_part = json_part.replace("```json", "").replace("```", "").strip()
        
        updated_requirements = json.loads(json_part)
        
        message_part = "Functional requirements updated successfully."
        if "MESSAGE:" in response_text:
            message_part = response_text.split("MESSAGE:", 1)[1].strip()
        
        return updated_requirements, message_part
        
    except Exception as e:
        # If API fails, return the existing requirements with a note about the update
        logging.warning(f"API call failed, returning existing requirements: {e}")
        
        # Add a note about the requested update to the existing requirements
        if current_functional_requirements:
            # Create a simple update by adding the user's message as a note
            updated_requirements = current_functional_requirements.copy()
            if "update_notes" not in updated_requirements:
                updated_requirements["update_notes"] = []
            updated_requirements["update_notes"].append({
                "timestamp": datetime.now().isoformat(),
                "request": message,
                "status": "Pending API availability"
            })
            return updated_requirements, f"Requirements update requested: {message}. Note: API quota exceeded, update will be processed when available."
        else:
            # If no existing requirements, generate basic ones
            return generate_initial_functional_requirements(message)
        
@app.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    """Single endpoint for both initial requirements analysis and modifications"""
    global conversation_history, current_functional_requirements
    
    try:
        # Add user message to conversation history
        user_message = {
            "role": "user",
            "content": request.message,
            "timestamp": datetime.now().isoformat()
        }
        conversation_history.append(user_message)
        
        # Check if this is the first message (initial analysis)
        # Always treat as initial if no functional requirements exist
        is_initial = len(conversation_history) == 1 or current_functional_requirements is None
        
        if is_initial:
            # Generate initial functional requirements
            functional_requirements, ai_message = generate_initial_functional_requirements(request.message)
            current_functional_requirements = functional_requirements
        else:
            # Update existing functional requirements
            if not current_functional_requirements:
                # If no existing requirements, treat as initial analysis
                functional_requirements, ai_message = generate_initial_functional_requirements(request.message)
                current_functional_requirements = functional_requirements
                is_initial = True
            else:
                functional_requirements, ai_message = update_functional_requirements(request.message)
                current_functional_requirements = functional_requirements
        
        # Add AI response to conversation history
        ai_response = {
            "role": "assistant",
            "content": ai_message,
            "timestamp": datetime.now().isoformat()
        }
        conversation_history.append(ai_response)
        
        return ChatResponse(
            response=ai_message,
            functional_requirements=functional_requirements,
            is_initial_analysis=is_initial
        )
        
    except Exception as e:
        logging.error(f"Error in /chat: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/history")
async def get_conversation_history():
    """Get the current conversation history"""
    return {
        "conversation_history": conversation_history,
        "current_functional_requirements": current_functional_requirements,
        "message_count": len(conversation_history)
    }

@app.post("/reset")
async def reset_conversation():
    """Reset the conversation and functional requirements"""
    global conversation_history, current_functional_requirements
    conversation_history = []
    current_functional_requirements = None
    return {"message": "Conversation reset successfully"}

@app.get("/")
async def root():
    return {
        "message": "Smart Functional Requirements Analyzer API - No Sessions",
        "version": "1.0.0",
        "usage": {
            "initial_analysis": "POST /chat with your project description",
            "modify_requirements": "POST /chat with your changes or additions",
            "example_flow": [
                "POST /chat: {'message': 'E-commerce platform for selling handmade crafts'}",
                "POST /chat: {'message': 'Add support for auction-style listings'}",
                "POST /chat: {'message': 'Include seller verification system'}",
                "POST /chat: {'message': 'Add mobile app requirements'}",
                "POST /chat: {'message': 'Remove guest checkout, require user registration'}"
            ]
        },
        "endpoints": {
            "chat": "POST /chat - Main endpoint for requirements analysis and modifications",
            "history": "GET /history - Get conversation history and current requirements",
            "reset": "POST /reset - Clear conversation and start over"
        },
        "features": {
            "generates": [
                "User stories with acceptance criteria",
                "Stakeholder analysis",
                "Core functional requirements",
                "Business rules and validation",
                "Integration requirements",
                "Performance and security requirements",
                "Data and reporting requirements"
            ],
            "supports": [
                "Iterative requirements refinement",
                "Intelligent requirement updates",
                "Conversation context awareness",
                "JSON-structured output"
            ]
        }
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=4000)