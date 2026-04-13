
# Smart Civic Infrastructure Reporting System

## Project Overview
The Smart Civic Infrastructure Reporting System is an AI-powered platform that helps citizens report public infrastructure issues quickly and easily through WhatsApp chat, voice messages, and location sharing. The system automatically classifies complaints, assigns priority, routes them to the correct dashboard, and notifies authorities or volunteers for faster resolution.

This project aims to bridge the gap between citizens and government authorities by making civic issue reporting transparent, intelligent, and efficient.

---

## System Data Flow
1. Citizen sends complaint through WhatsApp (text / voice / location).
2. Voice messages are converted to text using speech recognition.
3. AI analyzes the complaint and detects category.
4. Priority is assigned based on urgency and keywords.
5. Complaint is stored in database.
6. Alert appears in department dashboard.
7. If unresolved after threshold time, it moves to Volunteer Dashboard.
8. Authorities are notified through WhatsApp.
9. Once resolved, citizen receives confirmation message.

---

## Architecture
```text
Citizen Input
   ↓
WhatsApp Bot Interface
   ↓
Flask Backend API
   ↓
AI Classification Engine
   ↓
Alerts Database (JSON / MongoDB)
   ↓
Dashboards
 ├── Road
 ├── Electricity
 ├── Drainage
 ├── Garbage
 ├── Fire
 └── Volunteer
   ↓
Notifications to Authorities / Users
```
---
## Project Structure
Smart-Civic-Infrastructure-reporting/ 
│── app.py 
│── speech.py 
│── alerts.json 
│── workers.json 
│── package.json 
│── README.md 
│ 
├── templates/ 
│ ├── home.html 
│ ├── dashboard.html 
│ ├── volunteer.html 
│ ├── user.html 
│ └── map.html 
│ 
├── utils/ 
│ └── classifier.py 
│ 
└── whatsapp-bot/ 
    ├── bot.js 
    └── gemini.js


---

## Tech Stack

### Frontend
- HTML
- CSS
- JavaScript

### Backend
- Python Flask
- Node.js

### Artificial Intelligence
- Gemini API
- Rule-based Priority Engine

### Database
- JSON Storage

### Communication
- WhatsApp Web API

### Speech Processing
- Whisper

---

## How It Works

- Citizens report civic problems using WhatsApp.
- AI understands multilingual messages.
- Complaints are classified into departments automatically.
- Priority levels are generated based on urgency.
- Dashboards display real-time issues.
- Volunteers receive escalated unresolved issues.
- Users receive notifications after resolution.

---

## Running the Project

### Start Backend

```bash
python app.py
```
### Start Whatsapp Bot
```bash
cd whatsapp-bot
node bot.js
```
### Open Application
```bash
http://127.0.0.1:5001
```
## Testing the System
-Send text complaint
-Send voice complaint
-Share location
-Verify dashboard update
-Resolve issue in dashboard
-Check notification response
-Verify volunteer escalation process

## Key Features
-WhatsApp complaint reporting
-Voice input support
-Multilingual understanding
-AI complaint classification
-Automatic priority assignment
-Separate dashboards for departments
-Volunteer escalation system
-Resolution tracking
-Real-time notifications

## Future Enhancements
-Mobile Application
-Predictive analytics for issue trends
-IoT integration for smart monitoring
-Cloud deployment (AWS / Azure / GCP)

## Buisness Model
-SaaS solution for municipalities
-Government licensing
-CSR partnerships
-NGO collaborations
-Premium analytics subscription plans

## Conclusion
The Smart Civic Infrastructure Reporting System is a scalable solution for civic issue management. It improves communication between citizens and authorities, reduces response time, ensures transparency, and supports smarter communities through AI-driven automation.


