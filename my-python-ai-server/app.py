# app.py

from flask import Flask, request, jsonify

# 1. Khởi tạo ứng dụng Flask
app = Flask(__name__)

# 2. Tạo một endpoint (đường dẫn API) mà Next.js sẽ gọi đến
@app.route('/api/v1/chat/rag/completions', methods=['POST'])
def handle_chat():
    # Lấy dữ liệu JSON mà Next.js gửi lên
    data = request.json
    
    # In dữ liệu ra terminal để bạn có thể thấy nó hoạt động
    print("--- 🟢 Received request from Next.js Backend: ---")
    print(data)
    print("-------------------------------------------------")

    # Giả lập một câu trả lời của AI để gửi về cho Next.js
    # SAU NÀY BẠN SẼ THAY THẾ PHẦN NÀY BẰNG LOGIC AI THẬT CỦA MÌNH
    response_data = {
        "choices": [{
            "message": { "content": "Đây là câu trả lời mẫu từ server Python! Yêu cầu đã được nhận thành công." }
        }]
    }
    
    # Trả về dữ liệu dạng JSON
    return jsonify(response_data)

# 3. ĐOẠN CODE QUAN TRỌNG NHẤT: "NÚT KHỞI ĐỘNG" SERVER
# Chỉ khi file này được chạy trực tiếp (python app.py), đoạn code bên dưới mới được thực thi.
if __name__ == '__main__':
    # Ra lệnh cho ứng dụng Flask chạy trên cổng 8000
    app.run(port=8000, debug=True)