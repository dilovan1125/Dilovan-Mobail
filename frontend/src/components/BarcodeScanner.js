import React, { useState, useRef, useEffect } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { Camera, CameraOff, Flashlight, FlashlightOff, X } from 'lucide-react';
import { Button } from './ui/button';
import { Card, CardContent } from './ui/card';

const BarcodeScanner = ({ isOpen, onClose, onScanSuccess }) => {
  const [isScanning, setIsScanning] = useState(false);
  const [isTorchOn, setIsTorchOn] = useState(false);
  const [error, setError] = useState('');
  const [devices, setDevices] = useState([]);
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [lastScannedCode, setLastScannedCode] = useState('');
  const [debouncing, setDebouncing] = useState(false);
  
  const videoRef = useRef(null);
  const readerRef = useRef(null);
  const streamRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      initializeScanner();
    } else {
      stopScanning();
    }

    return () => {
      stopScanning();
    };
  }, [isOpen]);

  const initializeScanner = async () => {
    try {
      setError('');
      
      // Initialize the reader
      readerRef.current = new BrowserMultiFormatReader();
      
      // Get available video devices
      const videoDevices = await readerRef.current.listVideoInputDevices();
      setDevices(videoDevices);
      
      // Find back camera (usually has 'back' or 'rear' in the label, or is the last one)
      const backCamera = videoDevices.find(device => 
        device.label.toLowerCase().includes('back') || 
        device.label.toLowerCase().includes('rear') ||
        device.label.toLowerCase().includes('environment')
      ) || videoDevices[videoDevices.length - 1]; // Fallback to last camera
      
      if (backCamera) {
        setSelectedDevice(backCamera);
      } else if (videoDevices.length > 0) {
        setSelectedDevice(videoDevices[0]);
      } else {
        setError('لا توجد كاميرا متاحة على هذا الجهاز');
      }
    } catch (err) {
      console.error('Error initializing scanner:', err);
      setError('خطأ في الوصول إلى الكاميرا. تأكد من السماح بالوصول للكاميرا');
    }
  };

  const startScanning = async () => {
    if (!selectedDevice || !videoRef.current) return;
    
    try {
      setError('');
      setIsScanning(true);
      
      // Get camera stream
      const constraints = {
        video: {
          deviceId: selectedDevice.deviceId,
          facingMode: 'environment', // Prefer back camera
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
      };
      
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      
      // Start scanning
      readerRef.current.decodeFromVideoDevice(selectedDevice.deviceId, videoRef.current, (result, error) => {
        if (result && !debouncing) {
          const scannedCode = result.text;
          
          // Prevent duplicate scans
          if (scannedCode !== lastScannedCode) {
            setLastScannedCode(scannedCode);
            setDebouncing(true);
            
            // Play beep sound
            playBeepSound();
            
            // Call success callback
            onScanSuccess(scannedCode);
            
            // Reset debounce after 2 seconds
            setTimeout(() => {
              setDebouncing(false);
              setLastScannedCode('');
            }, 2000);
          }
        }
        
        if (error && error.name !== 'NotFoundException') {
          console.error('Scanning error:', error);
        }
      });
      
    } catch (err) {
      console.error('Error starting camera:', err);
      setError('خطأ في تشغيل الكاميرا. تأكد من السماح بالوصول للكاميرا');
      setIsScanning(false);
    }
  };

  const stopScanning = () => {
    setIsScanning(false);
    setIsTorchOn(false);
    
    // Stop reader
    if (readerRef.current) {
      readerRef.current.reset();
    }
    
    // Stop video stream
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  const toggleTorch = async () => {
    if (!streamRef.current) return;
    
    try {
      const videoTrack = streamRef.current.getVideoTracks()[0];
      const capabilities = videoTrack.getCapabilities();
      
      if (capabilities.torch) {
        const newTorchState = !isTorchOn;
        await videoTrack.applyConstraints({
          advanced: [{ torch: newTorchState }]
        });
        setIsTorchOn(newTorchState);
      } else {
        setError('الفلاش غير متاح على هذا الجهاز');
      }
    } catch (err) {
      console.error('Error toggling torch:', err);
      setError('خطأ في تشغيل الفلاش');
    }
  };

  const playBeepSound = () => {
    // Create a short beep sound
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillator.frequency.setValueAtTime(800, audioContext.currentTime);
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.2);
    
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.2);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-90 z-50 flex items-center justify-center">
      <div className="relative w-full h-full max-w-md mx-auto">
        {/* Header */}
        <div className="absolute top-4 left-4 right-4 z-10 flex justify-between items-center">
          <Button
            variant="outline"
            size="sm"
            onClick={onClose}
            className="bg-white/10 border-white/20 hover:bg-white/20 text-white"
          >
            <X className="w-4 h-4" />
          </Button>
          
          <h2 className="text-white text-lg font-semibold">مسح الباركود</h2>
          
          <div className="flex space-x-2">
            {/* Torch Toggle */}
            <Button
              variant="outline"
              size="sm"
              onClick={toggleTorch}
              disabled={!isScanning}
              className="bg-white/10 border-white/20 hover:bg-white/20 text-white"
            >
              {isTorchOn ? <FlashlightOff className="w-4 h-4" /> : <Flashlight className="w-4 h-4" />}
            </Button>
          </div>
        </div>

        {/* Camera View */}
        <div className="relative w-full h-full flex items-center justify-center">
          {error ? (
            <Card className="mx-4">
              <CardContent className="p-6 text-center">
                <div className="text-red-600 mb-4">⚠️</div>
                <p className="text-red-600 mb-4">{error}</p>
                <Button onClick={initializeScanner} variant="outline">
                  إعادة المحاولة
                </Button>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Video Element */}
              <video
                ref={videoRef}
                className="w-full h-full object-cover"
                playsInline
                muted
              />
              
              {/* Scanning Frame Overlay */}
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="relative">
                  {/* Scanning frame - rounded rectangle */}
                  <div className="w-64 h-40 border-2 border-white rounded-xl relative overflow-hidden">
                    {/* Corner decorations */}
                    <div className="absolute top-0 left-0 w-6 h-6 border-t-4 border-l-4 border-green-400 rounded-tl-xl"></div>
                    <div className="absolute top-0 right-0 w-6 h-6 border-t-4 border-r-4 border-green-400 rounded-tr-xl"></div>
                    <div className="absolute bottom-0 left-0 w-6 h-6 border-b-4 border-l-4 border-green-400 rounded-bl-xl"></div>
                    <div className="absolute bottom-0 right-0 w-6 h-6 border-b-4 border-r-4 border-green-400 rounded-br-xl"></div>
                    
                    {/* Animated scanning line */}
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-full h-0.5 bg-green-400 animate-pulse"></div>
                    </div>
                  </div>
                  
                  {/* Instructions */}
                  <div className="absolute -bottom-16 left-1/2 transform -translate-x-1/2 text-center">
                    <p className="text-white text-sm">
                      {debouncing ? 'تم المسح بنجاح!' : 'ضع الباركود داخل الإطار'}
                    </p>
                    {debouncing && (
                      <div className="mt-2 text-green-400 text-xs">
                        انتظار 2 ثانية قبل المسح التالي...
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Controls */}
        <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2">
          <Button
            onClick={isScanning ? stopScanning : startScanning}
            disabled={!selectedDevice}
            className={`px-8 py-3 rounded-full text-lg font-semibold ${
              isScanning 
                ? 'bg-red-600 hover:bg-red-700 text-white' 
                : 'bg-green-600 hover:bg-green-700 text-white'
            }`}
          >
            {isScanning ? (
              <>
                <CameraOff className="w-5 h-5 mr-2" />
                إيقاف المسح
              </>
            ) : (
              <>
                <Camera className="w-5 h-5 mr-2" />
                بدء المسح
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default BarcodeScanner;