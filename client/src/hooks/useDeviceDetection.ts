import { useState, useEffect } from 'react';

interface DeviceInfo {
  isMobile: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  isTablet: boolean;
  screenWidth: number;
  screenHeight: number;
}

export function useDeviceDetection(): DeviceInfo {
  const [deviceInfo, setDeviceInfo] = useState<DeviceInfo>({
    isMobile: false,
    isIOS: false,
    isAndroid: false,
    isTablet: false,
    screenWidth: 0,
    screenHeight: 0,
  });

  useEffect(() => {
    const detectDevice = () => {
      const userAgent = navigator.userAgent || navigator.vendor || (window as any).opera;
      const screenWidth = window.innerWidth;
      const screenHeight = window.innerHeight;
      
      // iOS detection
      const isIOS = /iPad|iPhone|iPod/.test(userAgent) && !(window as any).MSStream;
      
      // Android detection
      const isAndroid = /android/i.test(userAgent);
      
      // Mobile detection (including tablets)
      const isMobile = screenWidth <= 768 || isIOS || isAndroid;
      
      // Tablet detection (larger screens but still touch devices)
      const isTablet = (isIOS && screenWidth >= 768) || (isAndroid && screenWidth >= 768);

      setDeviceInfo({
        isMobile,
        isIOS,
        isAndroid,
        isTablet,
        screenWidth,
        screenHeight,
      });
    };

    // Initial detection
    detectDevice();

    // Listen for screen resize
    window.addEventListener('resize', detectDevice);
    window.addEventListener('orientationchange', detectDevice);

    return () => {
      window.removeEventListener('resize', detectDevice);
      window.removeEventListener('orientationchange', detectDevice);
    };
  }, []);

  return deviceInfo;
}