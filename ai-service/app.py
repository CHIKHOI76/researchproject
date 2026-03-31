from flask import Flask, request, jsonify
from flask_cors import CORS

app = Flask(__name__)
CORS(app) # Cho phép gọi API từ bên ngoài

@app.route('/predict', methods=['POST'])
def predict():
    data = request.json
    if not data:
        return jsonify({"error": "No data"}), 400
        
    url = data.get('url', '')
    # Mô phỏng thuật toán Random Forest theo bài Assignment
    # Nếu URL dài > 100 ký tự thì coi là độc hại
    is_malicious = 1 if len(url) > 100 else 0
    confidence = 0.95
    
    print(f"📡 Phân tích URL: {url[:50]}... -> {'ĐỘC HẠI' if is_malicious else 'AN TOÀN'}")
    
    return jsonify({
        "is_malicious": is_malicious,
        "confidence": confidence,
        "status": "AI analyzed"
    })

if __name__ == '__main__':
    app.run(port=5000, debug=True)