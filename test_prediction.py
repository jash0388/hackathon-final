import requests

url = 'http://127.0.0.1:5001/predict'
try:
    files = {'file': open('dataset/face_pred/check.jpg', 'rb')}
    response = requests.post(url, files=files)
    print("check.jpg:", response.json())
except Exception as e:
    print("Error with check.jpg:", e)
    
try:
    files = {'file': open('dataset/face_pred/check2.jpg', 'rb')}
    response = requests.post(url, files=files)
    print("check2.jpg:", response.json())
except Exception as e:
    print("Error with check2.jpg:", e)
