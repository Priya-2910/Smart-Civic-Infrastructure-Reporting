import requests
from google.generativeai import GenerativeModel
import google.generativeai as genai 
genai.configure(api_key="AIzaSyCrGM524b9MxwV2usoBGOPRd42N0secxrk")
model = GenerativeModel("gemini-2.5-flash")
from flask import Flask, render_template, request, jsonify
import json, os, uuid
from datetime import datetime, timedelta
import requests
from flask_cors import CORS
from utils.classifier import classify_issue, assign_priority

app = Flask(__name__)
CORS(app)

ALERTS_FILE = "alerts.json"

def translate_to_english(text):
    try:
        url = "https://translate.googleapis.com/translate_a/single"
        params = {
            "client": "gtx",
            "sl": "auto",
            "tl": "en",
            "dt": "t",
            "q": text
        }
        response = requests.get(url, params=params)
        result = response.json()
        return result[0][0][0]
    except:
        return text

def load_alerts():
    if os.path.exists(ALERTS_FILE):
        with open(ALERTS_FILE, "r") as f:
            try:
                data = json.load(f)
                check_and_update_volunteer(data)
                return data
            except:
                return []
    return []

def assign_priority_ai(msg):
    msg = msg.lower()

    high_keywords = [
        "hospital",
        "main road",
        "fire",
        "school",
        "emergency",
        "accident",
        "ambulance"
    ]

    for word in high_keywords:
        if word in msg:
            return "high"

    return "medium"


def save_alerts(data):
    with open(ALERTS_FILE, "w") as f:
        json.dump(data, f, indent=4)



def check_and_update_volunteer(alerts):
    updated = False

    for alert in alerts:
        if alert.get("status") == "pending" and alert.get("date"):
            try:
                try:
                    alert_time = datetime.strptime(alert["date"], "%Y-%m-%d %H:%M")
                except:
                    alert_time = datetime.strptime(alert["date"], "%d-%m-%Y %H:%M")

                if datetime.now() - alert_time > timedelta(days=2):
                    alert["status"] = "volunteer"
                    updated = True

            except Exception as e:
                print("Date parse error:", e)

    if updated:
        print("🚨 Volunteer alerts updated")
        save_alerts(alerts)


from datetime import datetime

def is_duplicate(new_issue, new_location, alerts):

    today = datetime.now().strftime("%Y-%m-%d")

    for alert in alerts:
        old_issue = alert.get("message", "").lower()
        old_location = alert.get("location", "")
        old_date = alert.get("date", "").split(" ")[0]

        if (
            new_issue.lower() == old_issue and
            new_location == old_location and
            old_date == today
        ):
            return True

    return False

def analyze_issue_with_ai(message):
    prompt = f"""
You are a highly intelligent AI for classifying public complaints.

User message:
"{message}"

Understand meaning even if:
- wrong grammar
- bad translation
- mixed languages (Tamil, Tanglish, Hindi)

Classify into ONE category:
- road → pothole, pallam, road damage
- electricity → street light, power issue
- drainage → sewage, blockage, overflow
- garbage → trash, waste, dustbin overflow, kuppai
- fire → fire accident, smoke, burning smell

Examples:
- "theru vilaku" → electricity
- "pallam" → road
- "kuppai" → garbage
- "garbage overflow" → garbage
- "fire in building" → fire
- "smoke coming" → fire

If the message is NOT related to infrastructure problems 
(like casual chat: hi, hello, enna panra, how are you, etc),

Return ONLY:
{{
    "valid": false
}}

Return ONLY JSON:
{{
    "valid": true,
    "category": "road/electricity/drainage/garbage/fire",
    "cleaned_issue": "short issue with word 'issue'",
    "human_emergency": true/false
}}

If people are injured, trapped, burned, or ambulance is needed → set "human_emergency": true
Otherwise → false

Rules:
- Always infer meaning
- No explanation
"""

    try:
        response = model.generate_content(
            prompt,
            generation_config={"temperature": 0.2}
        )

        text = response.text.strip()

        print("🔍 RAW AI RESPONSE:", text)   

        text = text.replace("```json", "").replace("```", "").strip()

        start = text.find("{")
        end = text.rfind("}") + 1

        if start != -1 and end != -1:
            text = text[start:end]

        return json.loads(text)

    except Exception as e:
        print("❌ AI ERROR:", e)

        return {
            "valid": False,
            "error": str(e)
        }



@app.route('/')
def home():
    return render_template("home.html")

@app.route('/dashboard/<category>')
def dashboard_category(category):
    alerts = load_alerts()
    category_lower = category.lower()

    if category_lower == "road":
        filtered = [a for a in alerts if a.get('category', '').lower() == "road"]
    elif category_lower == "electricity":
        filtered = [a for a in alerts if a.get('category', '').lower() == "electricity"]
    elif category_lower == "drainage":
        filtered = [a for a in alerts if a.get('category', '').lower() == "drainage"]
    elif category_lower == "garbage":
        filtered = [a for a in alerts if a.get('category', '').lower() == "garbage"]
    elif category_lower == "fire":
        filtered = [a for a in alerts if a.get('category', '').lower() == "fire"]
    else:
        filtered = alerts

    return render_template("dashboard.html", alerts=filtered, category=category.capitalize())

@app.route('/dashboard')
def dashboard_all():
    alerts = load_alerts()
    return render_template("dashboard.html", alerts=alerts, category="All")


@app.route('/user')
def user():
    return render_template("user.html")


@app.route('/check_status', methods=['POST'])
def check_status():
    data = request.json
    alert_id = data.get("id")

    alerts = load_alerts()

    for alert in alerts:
        if alert.get("id") == alert_id:
            return jsonify({
                "status": alert.get("status", "unknown"),
                "category": alert.get("category", "unknown"),
                "location": alert.get("location", "unknown"),
                "date": alert.get("date", "")
            })

    return jsonify({"error": "Invalid ID"}), 404


def send_alert_to_workers(category, issue, human_emergency=False):

    try:
        with open("workers.json", "r") as f:
            workers_list = json.load(f)
    except FileNotFoundError:
        print("Error: workers.json file not found.")
        return []

    # 🔹 Normal workers (fire / road / etc.)
    phone_numbers = [
        w["worker_number"] for w in workers_list 
        if w.get("department", "").lower() == category.lower()
    ]

    # 🔹 Ambulance workers
    ambulance_numbers = []

    if category == "fire" and human_emergency:
        ambulance_numbers = [
            w["worker_number"] for w in workers_list 
            if w.get("department", "").lower() == "ambulance"
        ]

    # ✅ CREATE FIRST
    all_numbers = phone_numbers + ambulance_numbers

    print("Sending alerts to workers..")
    print("📤 Sending numbers:", all_numbers)

    if human_emergency:
        dashboard_url = "http://127.0.0.1:5001/health"
    else:
        dashboard_url = f"http://127.0.0.1:5001/dashboard/{category.lower()}"

    try:
        requests.post(
            "http://127.0.0.1:3000/alert_workers",
            json={
                "numbers": all_numbers,
                "issue": issue + (" 🚑 HUMAN EMERGENCY" if human_emergency else ""),
                "url": dashboard_url
            }
        )
    except Exception as e:
        print(f"Failed to post alert: {e}")

    return all_numbers

@app.route('/alert', methods=['POST'])
def receive_alert():

    data = request.get_json()
    message = data.get("message")
    phone = data.get("phone")
    language = data.get("language", "en")

    if not message:
        return jsonify({"error": "No message"}), 400

    
    original_message = message
    translated_message = translate_to_english(message)

      
    ai_result = analyze_issue_with_ai(original_message + " | " + translated_message)
    human_emergency = ai_result.get("human_emergency", False)
    print(" FINAL AI RESULT:", ai_result)  

    if not ai_result.get("valid"):
        return jsonify({
            "status": "ignored"
        }), 200

    cleaned_message = ai_result["cleaned_issue"]
    category = ai_result["category"]
    priority = assign_priority_ai(
    original_message + " " + translated_message
    )

    alerts = load_alerts()

    alert = {
        "id": str(uuid.uuid4())[:8],
        "phone": phone,
        "message": cleaned_message,
        "full_message": original_message,
        "translated_message": translated_message,
        "location": "Pending",
        "category": category,
        "priority": priority,
        "status": "pending",
        "language": language,
        "human_emergency": human_emergency,
        "date": datetime.now().strftime("%Y-%m-%d %H:%M")
    }

    alerts.append(alert)
    save_alerts(alerts)

    send_alert_to_workers(category, cleaned_message, human_emergency)
    
    return jsonify({
        "status": "stored",
        "id": alert["id"]
    }), 200



@app.route('/update_location', methods=['POST'])
def update_location():

    data = request.get_json()
    phone = data.get("phone")
    location = data.get("location")

    alerts = load_alerts()

    for alert in reversed(alerts):

        if alert.get("phone") == phone and alert.get("location") in ["Pending", "pending", None, ""]:

           
            alert["location"] = location
            save_alerts(alerts)

            return jsonify({
                "status": "stored",
                "id": alert["id"]
            })

    return jsonify({"status": "no_pending_found"})

@app.route('/health')
def health_dashboard():
    alerts = load_alerts()

    # 🔴 Only human emergency cases
    emergency_alerts = [
        a for a in alerts if a.get("human_emergency") == True
    ]

    return render_template(
        "health.html",
        alerts=emergency_alerts,
        category="Health Emergency"
    )

@app.route('/update', methods=['POST'])
def update_status():
    data = request.get_json()

    alert_id = str(data.get('id')).strip()
    alerts = load_alerts()

    found = False

    for alert in alerts:
        if str(alert.get('id')).strip() == alert_id:

            alert['status'] = "resolved"
            found = True

            print(" FOUND ALERT:", alert_id)

            try:
                print("NOTIFYING..", alert)
                requests.post(
                    "http://127.0.0.1:3000/notify",
                    json={
                        "phone": alert.get("phone"),
                        "id": alert.get("id"),
                        "message": alert.get("message"),
                        "language": alert.get("language", "en")
                    },
                    timeout=5
                )
            except Exception as e:
                print(" Notify ERROR:", str(e))

            break

    if found:
        save_alerts(alerts)
        return jsonify({"status": "updated"}), 200

    return jsonify({"status": "not_found"}), 404


@app.route('/volunteer')
def volunteer_dashboard():
    alerts = load_alerts()

    volunteer_alerts = [a for a in alerts if a.get("status") == "volunteer"]

    road = [a for a in volunteer_alerts if a.get("category", "").lower() == "road"]
    electricity = [a for a in volunteer_alerts if a.get("category", "").lower() == "electricity"]
    fire = [a for a in volunteer_alerts if a.get("category", "").lower() == "fire"]
    drainage = [a for a in volunteer_alerts if a.get("category", "").lower() == "drainage"]
    garbage = [a for a in volunteer_alerts if a.get("category", "").lower() == "garbage"]

    return render_template(
        "volunteer.html",
        road=road,
        electricity=electricity,
        fire=fire,
        drainage=drainage,
        garbage=garbage
    )



@app.route('/speech', methods=['POST'])
def speech():
    try:
        import whisper

        file = request.files['audio']
        file_path = "temp_audio.wav"
        file.save(file_path)

        model = whisper.load_model("large")

        result = model.transcribe(
            file_path,
            task="transcribe",
            language=None
        )

        return jsonify({"text": result.get("text", "")})

    except Exception as e:
        print("❌ SPEECH ERROR:", str(e))
        return jsonify({"error": str(e)}), 500



@app.route('/map')
def map_view():
    return render_template("map.html")

@app.route('/get_alerts')
def get_alerts():
    return jsonify(load_alerts())


if __name__ == "__main__":
    app.run(debug=True, port=5001)