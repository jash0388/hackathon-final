import os
os.environ['TF_CPP_MIN_LOG_LEVEL'] = '3'

import tf_keras as keras
from tf_keras.models import load_model

try:
    model = load_model('model_checkpoint.hdf5', compile=False)
    model.summary()
except Exception as e:
    print(f"Error: {e}")
