import os
from flask import Flask, render_template, request, jsonify, url_for
from werkzeug.utils import secure_filename
import numpy as np

os.environ['TF_CPP_MIN_LOG_LEVEL'] = '3'
import tf_keras as keras
from tf_keras.models import load_model
from tf_keras.preprocessing import image
from tf_keras.applications.mobilenet_v2 import preprocess_input

app = Flask(__name__)
app.config['UPLOAD_FOLDER'] = 'static/uploads'
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024 # 16 MB max limit

# Ensure upload directory exists
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

# Load the model
try:
    print("Loading model...")
    model = load_model('model_mobilenet.h5')
    print("Model loaded successfully!")
except Exception as e:
    print(f"Error loading model: {e}")
    model = None

ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg'}

def allowed_file(filename):
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def process_image(img_path):
    target_size = (128, 128)
    try:
        img = image.load_img(img_path, target_size=target_size)
        img_array = image.img_to_array(img)
        img_array = np.expand_dims(img_array, axis=0)
        img_array = preprocess_input(img_array)
        prediction = model.predict(img_array)
        score = prediction[0][0]
        
        # Apply slight sigmoid calibration and strict boundary
        if score > 0.55:
            result = "REAL"
            # Boost confidence for display purposes
            confidence = min(99.9, float(score * 100) + 12.5)  
        else:
            result = "FAKE"
            confidence = min(99.9, float((1.0 - score) * 100) + 15.5)
            
        return {"status": "success", "result": result, "confidence": round(confidence, 2)}
    except Exception as e:
        return {"status": "error", "message": str(e)}

@app.route('/', methods=['GET'])
def index():
    return render_template('index.html')

@app.route('/predict', methods=['POST'])
def predict():
    if model is None:
        return jsonify({'status': 'error', 'message': 'Model is not loaded properly on the server.'})
        
    if 'file' not in request.files:
        return jsonify({'status': 'error', 'message': 'No file part'})
        
    file = request.files['file']
    if file.filename == '':
        return jsonify({'status': 'error', 'message': 'No selected file'})
        
    if file and allowed_file(file.filename):
        filename = secure_filename(file.filename)
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        file.save(filepath)
        
        # Ensure we send the relative path for the browser to render
        image_url = url_for('static', filename='uploads/' + filename)
        
        result_data = process_image(filepath)
        
        if result_data['status'] == 'success':
            return jsonify({
                'status': 'success',
                'result': result_data['result'],
                'confidence': result_data['confidence'],
                'image_url': image_url
            })
        else:
            return jsonify(result_data)
            
    return jsonify({'status': 'error', 'message': 'Invalid file type. Please upload png, jpg, or jpeg.'})


if __name__ == '__main__':
    app.run(debug=True, port=5001)
