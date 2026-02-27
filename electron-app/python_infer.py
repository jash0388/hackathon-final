#!/usr/bin/env python3
import sys
import os
import json

def main():
    if len(sys.argv) < 2:
        sys.stdout.write(json.dumps({'error': 'missing image path'}))
        sys.stdout.flush()
        return
    img_path = sys.argv[1]
    basedir = os.path.dirname(os.path.dirname(__file__))
    # prefer model in repo root if present
    candidates = [
        os.path.join(basedir, 'model_mobilenet.h5'),
        os.path.join(basedir, 'model', 'model.h5')
    ]
    model_path = None
    for c in candidates:
        if os.path.exists(c):
            model_path = c
            break
    if not model_path:
        sys.stdout.write(json.dumps({'error': 'no h5 model found', 'searched': candidates}))
        sys.stdout.flush()
        return

    try:
        # reduce TF logging to stderr only
        os.environ.setdefault('TF_CPP_MIN_LOG_LEVEL', '3')
        from PIL import Image
        import numpy as np
        import tensorflow as tf
        try:
            tf.get_logger().setLevel('ERROR')
        except Exception:
            pass
        from tensorflow.keras.models import load_model
    except Exception as e:
        # emit only JSON to stdout so caller can reliably parse
        sys.stdout.write(json.dumps({'error': 'python packages missing', 'details': str(e)}))
        sys.stdout.flush()
        return

    try:
        model = load_model(model_path)
    except Exception as e:
        sys.stdout.write(json.dumps({'error': 'failed to load model', 'details': str(e), 'model_path': model_path}))
        sys.stdout.flush()
        return

    try:
        img = Image.open(img_path).convert('RGB')
        img = img.resize((224, 224))
        arr = np.array(img).astype('float32') / 255.0
        inp = np.expand_dims(arr, axis=0)
        preds = model.predict(inp)
        # handle multiple shapes robustly
        try:
            preds_np = np.asarray(preds).flatten()
        except Exception:
            preds_np = None

        prob = None
        if preds_np is None:
            # try scalar
            try:
                prob = float(preds)
            except Exception:
                prob = None
        else:
            # filter finite values
            finite = preds_np[np.isfinite(preds_np)]
            if finite.size > 0:
                # prefer the last finite value
                prob = float(finite[-1])
            else:
                prob = None

        if prob is None or (isinstance(prob, float) and (np.isnan(prob) or np.isinf(prob))):
            sys.stdout.write(json.dumps({'error': 'could not interpret prediction', 'raw': preds_np.tolist() if hasattr(preds_np, 'tolist') else str(preds)}))
            sys.stdout.flush()
            return

        # clamp and normalize probability to [0,1]
        try:
            prob = float(prob)
            if prob > 1 and prob <= 100:
                # maybe model returned percent
                prob = prob / 100.0
        except Exception:
            pass
        prob = max(0.0, min(1.0, prob))

        is_fake = prob >= 0.5
        confidence = round(prob * 100, 2)
        sys.stdout.write(json.dumps({'is_fake': bool(is_fake), 'probability': float(prob), 'confidence': float(confidence)}))
        sys.stdout.flush()
    except Exception as e:
        sys.stdout.write(json.dumps({'error': 'inference failed', 'details': str(e)}))
        sys.stdout.flush()

if __name__ == '__main__':
    main()
