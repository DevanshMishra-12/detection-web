// DOM Elements
const video = document.getElementById('video');
const canvas = document.getElementById('canvas');
const statusElement = document.getElementById('status');
const startBtn = document.getElementById('startBtn');
const stopBtn = document.getElementById('stopBtn');
const detectionCountElement = document.getElementById('detection-count');
const lastDetectionElement = document.getElementById('last-detection');
const ctx = canvas.getContext('2d');

// Variables
let isDetecting = false;
let animationFrameId = null;
let lastDetectionTime = 0;
let detectionCount = 0;
let model = null;
let personCount = 0;
const DETECTION_COOLDOWN = 3000; // 3 seconds between announcements

// Check for speech synthesis support
const speechSupported = 'speechSynthesis' in window;
if (!speechSupported) {
    console.warn("Speech synthesis not supported in this browser");
}

// Initialize the application
async function init() {
    try {
        // Request camera access
        const stream = await navigator.mediaDevices.getUserMedia({ 
            video: { 
                width: { ideal: 1280 },
                height: { ideal: 720 }
            }, 
            audio: true 
        });
        
        video.srcObject = stream;
        statusElement.textContent = "Camera connected - Loading AI model...";
        statusElement.style.color = "#FF9800";
        
        // Load the COCO-SSD model
        statusElement.textContent = "Loading AI detection model...";
        model = await cocoSsd.load();
        
        statusElement.textContent = "System Ready - AI model loaded";
        statusElement.style.color = "#4CAF50";
    } catch (err) {
        console.error("Error accessing camera or loading model:", err);
        statusElement.textContent = "Error: " + err.message;
        statusElement.style.color = "#f44336";
    }
}

// Start detection
function startDetection() {
    if (isDetecting) return;
    
    if (!model) {
        statusElement.textContent = "Error: AI model not loaded";
        statusElement.style.color = "#f44336";
        return;
    }
    
    isDetecting = true;
    statusElement.textContent = "Detection active - Monitoring...";
    statusElement.style.color = "#2196F3";
    
    // Start the detection loop
    detectFrame();
}

// Stop detection
function stopDetection() {
    isDetecting = false;
    if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
    }
    statusElement.textContent = "Detection stopped";
    statusElement.style.color = "#FF9800";
}

// Detection loop
async function detectFrame() {
    if (!isDetecting) return;
    
    // Draw the current video frame to canvas
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    // Run detection using the COCO-SSD model
    const predictions = await model.detect(video);
    
    // Reset person count for this frame
    personCount = 0;
    
    // Check for person detections
    for (let i = 0; i < predictions.length; i++) {
        const prediction = predictions[i];
        
        // Draw bounding box
        ctx.beginPath();
        ctx.rect(prediction.bbox[0], prediction.bbox[1], prediction.bbox[2], prediction.bbox[3]);
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ff7e5f';
        ctx.fillStyle = '#ff7e5f';
        ctx.stroke();
        
        // Draw label
        ctx.font = '16px Arial';
        ctx.fillStyle = '#ff7e5f';
        ctx.fillText(
            `${prediction.class} (${Math.round(prediction.score * 100)}%)`,
            prediction.bbox[0],
            prediction.bbox[1] > 10 ? prediction.bbox[1] - 5 : 10
        );
        
        // Check if it's a person
        if (prediction.class === 'person' && prediction.score > 0.5) {
            personCount++;
        }
    }
    
    // Update person count display
    statusElement.textContent = `Monitoring... ${personCount} person(s) detected`;
    
    // If persons detected, announce
    if (personCount > 0) {
        // Check if enough time has passed since last announcement
        const currentTime = Date.now();
        if (currentTime - lastDetectionTime > DETECTION_COOLDOWN) {
            announceDetection(personCount);
            lastDetectionTime = currentTime;
            detectionCount++;
            detectionCountElement.textContent = detectionCount;
            lastDetectionElement.textContent = new Date().toLocaleTimeString();
        }
        
        // Visual feedback for detection
        statusElement.classList.add('detected');
        canvas.classList.add('detected-pulse');
        
        // Remove visual feedback after 1 second
        setTimeout(() => {
            statusElement.classList.remove('detected');
            canvas.classList.remove('detected-pulse');
        }, 1000);
    }
    
    // Continue the detection loop
    animationFrameId = requestAnimationFrame(detectFrame);
}

// Voice announcement
function announceDetection(count) {
    if (!speechSupported) {
        console.log("Speech synthesis not supported. Person detected but no voice alert.");
        return;
    }
    
    // Create speech synthesis utterance
    let message = "I found You, don't worry, help is coming";
    if (count > 1) {
        message = `I found ${count} people, don't worry, help is coming`;
    }
    
    const utterance = new SpeechSynthesisUtterance(message);
    
    // Set voice properties
    utterance.volume = 1;
    utterance.rate = 1;
    utterance.pitch = 1;
    
    // Speak the announcement
    speechSynthesis.speak(utterance);
    
    console.log(`Person(s) detected! Voice alert triggered: ${message}`);
}

// Event Listeners
startBtn.addEventListener('click', startDetection);
stopBtn.addEventListener('click', stopDetection);

// Initialize when page loads
window.addEventListener('DOMContentLoaded', init);

// Handle page visibility changes
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        stopDetection();
    }
});