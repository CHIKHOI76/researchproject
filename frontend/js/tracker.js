// ✅ Tracker system is running
console.log("🚀 Tracker system is starting...");

function saveTrackerLog({ url, action, time, is_malicious = 0, confidence = 0 }) {
    return fetch('http://localhost:4000/api/save-log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, action, time, is_malicious, confidence })
    })
    .then(response => response.json())
    .then(result => console.log("💾 Tracker log saved:", result.message))
    .catch(err => console.error('❌ Error saving tracker log:', err));
}

function sendToAI(url, action) {
    const timestamp = new Date().toISOString();

    fetch('http://127.0.0.1:5000/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url })
    })
    .then(response => {
        if (!response.ok) throw new Error('AI server not responding');
        return response.json();
    })
    .then(aiData => {
        console.log("=== AI ANALYSIS RESULT ===");
        console.log("Status:", aiData.is_malicious ? "🔴 MALICIOUS" : "🟢 SAFE");

        if (aiData.is_malicious) {
            alert("⚠️ ALERT: Malicious tracker detected!");
        }

        return saveTrackerLog({
            url,
            action,
            time: timestamp,
            is_malicious: aiData.is_malicious,
            confidence: aiData.confidence
        });
    })
    .catch(error => {
        console.error('❌ System error:', error);
        saveTrackerLog({ url, action, time: timestamp, is_malicious: 0, confidence: 0 });
    });
}

// Track all click actions
document.addEventListener('click', function(e) {
    const target = e.target;
    const actionText = target.innerText ? target.innerText.trim() : '';
    if (actionText) {
        const urlLog = window.location.href;
        sendToAI(urlLog, actionText);
    }
});
