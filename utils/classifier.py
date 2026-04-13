def classify_issue(msg):
    msg = msg.lower()

    # ---------------- ROAD ISSUES ----------------
    if any(word in msg for word in [
        "pothole", "road", "சாலை", "potholes", "roads"
    ]):
        return "road"

    # ---------------- ELECTRICITY / STREETLIGHT ----------------
    elif any(word in msg for word in [
        "light", "streetlight", "electric", "விளக்கு"
    ]):
        return "electricity"

    # ---------------- DRAINAGE / SEWAGE ----------------
    elif any(word in msg for word in [
        "drain", "drainage", "sewage", "கழிவு", "சாக்கடை", "kalivuneer"
    ]):
        return "drainage"

    # ---------------- WATER / PIPE / LEAK ----------------
    elif any(word in msg for word in [
        "water", "pipe", "leak", "தண்ணீர்"
    ]):
        return "water"

    return "other"


# ---------------- PRIORITY ----------------
def assign_priority(msg):
    msg = msg.lower()

    if any(word in msg for word in [
        "hospital", "school", "accident", "danger", "அவசரம்"
    ]):
        return "high"
    elif any(word in msg for word in [
        "main road", "traffic", "busy", "பெரிய சாலை"
    ]):
        return "medium"
    return "low"