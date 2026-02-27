import sys
import os
import argparse
import numpy as np

# Suppress tensorflow warnings
os.environ['TF_CPP_MIN_LOG_LEVEL'] = '3'

import tf_keras as keras
from tf_keras.models import load_model
from tf_keras.preprocessing import image

def main():
    parser = argparse.ArgumentParser(description='Detect Real or Fake face from an image.')
    parser.add_argument('image_path', type=str, help='Path to the image file to test')
    parser.add_argument('--model', type=str, default='model_checkpoint.hdf5', help='Path to the trained model (.hdf5)')
    
    args = parser.parse_args()

    if not os.path.exists(args.image_path):
        print(f"Error: Image '{args.image_path}' not found.")
        sys.exit(1)
        
    if not os.path.exists(args.model):
        print(f"Error: Model '{args.model}' not found.")
        sys.exit(1)

    print(f"Loading model '{args.model}'...")
    try:
        model = load_model(args.model)
    except Exception as e:
        print(f"Failed to load model: {e}")
        sys.exit(1)

    print(f"Processing image '{args.image_path}'...")
    # The input shape from the Jupyter notebook is (128, 128, 3)
    target_size = (128, 128)
    
    try:
        # Load image
        img = image.load_img(args.image_path, target_size=target_size)
        # Convert to numpy array
        img_array = image.img_to_array(img)
        # Rescale the image (the notebook uses rescale=1./255)
        img_array = img_array / 255.0
        # Expand dimensions to match batch shape (1, 128, 128, 3)
        img_array = np.expand_dims(img_array, axis=0)
        
        # Predict
        prediction = model.predict(img_array)
        
        # The class mode is binary: 0 or 1
        # From the dataset: `dataset/test/` has two classes `fake` and `real`.
        # Keras flow_from_directory assigns indices based on alphabetical order:
        # 'fake' -> 0
        # 'real' -> 1
        
        score = prediction[0][0]
        
        if score > 0.5:
            # Usually score closer to 1 means the second class (index 1) which is 'real'
            result = "Real Face"
            confidence = score * 100
        else:
            result = "Fake Face"
            confidence = (1.0 - score) * 100
            
        print("-" * 30)
        print(f"Prediction: {result}")
        print(f"Confidence: {confidence:.2f}%")
        print("-" * 30)
        
    except Exception as e:
        print(f"Error processing image: {e}")
        sys.exit(1)

if __name__ == "__main__":
    main()
