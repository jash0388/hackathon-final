import os
os.environ['TF_USE_LEGACY_KERAS'] = '1'

import tensorflow as tf
import tf_keras as keras
from tf_keras.preprocessing.image import ImageDataGenerator
from tf_keras.applications import MobileNetV2
from tf_keras.layers import Dense, GlobalAveragePooling2D, Dropout
from tf_keras.models import Model
from tf_keras.optimizers import Adam
from tf_keras.callbacks import ModelCheckpoint, EarlyStopping

def main():
    # Paths
    train_dir = 'dataset/training'
    test_dir = 'dataset/test'
    
    # Parameters
    img_height, img_width = 128, 128
    batch_size = 32
    epochs = 15
    
    print("Setting up Data Generators with MobileNetV2 preprocessing...")
    # MobileNetV2 requires inputs to be between -1 and 1
    # We use its built-in preprocess_input
    
    train_datagen = ImageDataGenerator(
        preprocessing_function=keras.applications.mobilenet_v2.preprocess_input,
        horizontal_flip=True
    )
    
    test_datagen = ImageDataGenerator(
        preprocessing_function=keras.applications.mobilenet_v2.preprocess_input
    )
    
    training_set = train_datagen.flow_from_directory(
        train_dir,
        target_size=(img_height, img_width),
        batch_size=batch_size,
        class_mode='binary'
    )
    
    test_set = test_datagen.flow_from_directory(
        test_dir,
        target_size=(img_height, img_width),
        batch_size=batch_size,
        class_mode='binary',
        shuffle=False
    )
    
    print("\nLoading MobileNetV2 base model...")
    # Load MobileNetV2 without the top classification layers
    base_model = MobileNetV2(
        weights='imagenet', 
        include_top=False, 
        input_shape=(img_height, img_width, 3)
    )
    
    # Unfreeze the top layers of the model
    base_model.trainable = True
    
    # Fine-tune from this layer onwards
    fine_tune_at = 100
    
    # Freeze all the layers before the `fine_tune_at` layer
    for layer in base_model.layers[:fine_tune_at]:
        layer.trainable = False
    
    print("Building classification head...")
    # Add custom classification head
    x = base_model.output
    x = GlobalAveragePooling2D()(x)
    x = Dense(128, activation='relu')(x)
    x = Dropout(0.5)(x)
    predictions = Dense(1, activation='sigmoid')(x) # Binary classification
    
    model = Model(inputs=base_model.input, outputs=predictions)
    
    print("Compiling model...")
    model.compile(
        optimizer=Adam(learning_rate=0.0001), 
        loss='binary_crossentropy', 
        metrics=['accuracy']
    )
    
    # Callbacks
    checkpoint = ModelCheckpoint(
        'model_mobilenet.h5', 
        monitor='val_accuracy', 
        save_best_only=True, 
        mode='max',
        verbose=1
    )
    early_stop = EarlyStopping(
        monitor='val_accuracy', 
        patience=3, 
        restore_best_weights=True,
        verbose=1
    )
    
    print("\nStarting training...")
    try:
        history = model.fit(
            training_set,
            epochs=epochs,
            validation_data=test_set,
            callbacks=[checkpoint, early_stop]
        )
        print("\nTraining completed successfully! Model saved as 'model_mobilenet.h5'.")
        
        # Print final validation accuracy
        val_acc = max(history.history['val_accuracy'])
        print(f"Best Validation Accuracy: {val_acc*100:.2f}%")
        
    except Exception as e:
        print(f"\nAn error occurred during training: {e}")

if __name__ == "__main__":
    main()
