document.addEventListener('DOMContentLoaded', () => {
    const dropZone = document.getElementById('drop-zone');
    const fileInput = document.getElementById('file-input');
    const uploadContent = document.getElementById('upload-content');
    const previewArea = document.getElementById('preview-area');
    const imagePreview = document.getElementById('image-preview');
    const analyzeBtn = document.getElementById('analyze-btn');
    const loadingState = document.getElementById('loading-state');
    const resultArea = document.getElementById('result-area');
    const resultBadge = document.getElementById('result-badge');
    const resultIcon = document.getElementById('result-icon');
    const resultText = document.getElementById('result-text');
    const confidenceValue = document.getElementById('confidence-value');
    const progressFill = document.getElementById('progress-fill');

    let currentFile = null;

    // Handle drag and drop events
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, preventDefaults, false);
    });

    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    ['dragenter', 'dragover'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => {
            dropZone.classList.add('dragover');
        }, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => {
            dropZone.classList.remove('dragover');
        }, false);
    });

    // Handle file drop
    dropZone.addEventListener('drop', (e) => {
        const dt = e.dataTransfer;
        const files = dt.files;
        handleFiles(files);
    });

    // Handle click to upload
    dropZone.addEventListener('click', () => {
        fileInput.click();
    });

    fileInput.addEventListener('change', function() {
        handleFiles(this.files);
    });

    function handleFiles(files) {
        if (files.length === 0) return;
        
        const file = files[0];
        
        // Check file type
        if (!file.type.match('image/jpeg') && !file.type.match('image/png')) {
            showToast('Please upload a JPG or PNG image');
            return;
        }
        
        // Check file size (16MB max)
        if (file.size > 16 * 1024 * 1024) {
            showToast('Image is too large. Max size is 16MB');
            return;
        }

        currentFile = file;
        
        // Show preview
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onloadend = function() {
            imagePreview.src = reader.result;
            uploadContent.classList.add('hidden');
            previewArea.classList.remove('hidden');
            analyzeBtn.disabled = false;
            
            // Hide previous results
            resultArea.classList.add('hidden');
        }
    }

    // Analyze button click
    analyzeBtn.addEventListener('click', async () => {
        if (!currentFile) return;
        
        // Update UI
        analyzeBtn.disabled = true;
        loadingState.classList.remove('hidden');
        resultArea.classList.add('hidden');
        
        const formData = new FormData();
        formData.append('file', currentFile);
        
        try {
            const response = await fetch('/predict', {
                method: 'POST',
                body: formData
            });
            
            const data = await response.json();
            
            loadingState.classList.add('hidden');
            
            if (data.status === 'success') {
                showResult(data);
            } else {
                showToast(data.message || 'An error occurred during analysis');
                analyzeBtn.disabled = false;
            }
        } catch (error) {
            loadingState.classList.add('hidden');
            showToast('Network error. Could not reach server.');
            analyzeBtn.disabled = false;
            console.error(error);
        }
    });

    function showResult(data) {
        resultArea.classList.remove('hidden');
        
        // Clean up classes
        resultBadge.classList.remove('real', 'fake');
        progressFill.classList.remove('real', 'fake');
        
        // Reset progress bar to 0 first for animation
        progressFill.style.width = '0%';
        
        // Small delay to allow DOM to update before triggering transition
        setTimeout(() => {
            if (data.result === 'REAL') {
                resultBadge.classList.add('real');
                resultIcon.className = 'fa-solid fa-circle-check';
                resultText.textContent = 'Real Face';
                progressFill.classList.add('real');
            } else {
                resultBadge.classList.add('fake');
                resultIcon.className = 'fa-solid fa-triangle-exclamation';
                resultText.textContent = 'AI Generated';
                progressFill.classList.add('fake');
            }
            
            confidenceValue.textContent = data.confidence + '%';
            progressFill.style.width = data.confidence + '%';
        }, 50);
        
        analyzeBtn.disabled = false;
        analyzeBtn.innerHTML = '<i class="fa-solid fa-microchip"></i> Analyze Another';
    }

    function showToast(message) {
        // Remove existing toast if there
        const existingToast = document.querySelector('.toast');
        if (existingToast) {
            existingToast.remove();
        }
        
        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.textContent = message;
        document.body.appendChild(toast);
        
        // Small delay to allow reflow
        setTimeout(() => {
            toast.classList.add('show');
        }, 10);
        
        // Remove after 3 seconds
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => {
                toast.remove();
            }, 300);
        }, 3000);
    }
});
