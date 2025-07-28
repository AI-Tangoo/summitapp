import { useState, useEffect } from 'react';

export function useScrollDirection() {
  const [scrollDirection, setScrollDirection] = useState<'up' | 'down' | null>(null);
  const [isVisible, setIsVisible] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    const updateScrollDirection = () => {
      const currentScrollY = window.scrollY;
      setScrollY(currentScrollY);
      
      // Only consider significant scroll movements (more than 5px)
      const scrollDifference = Math.abs(currentScrollY - lastScrollY);
      if (scrollDifference < 5) return;

      const direction = currentScrollY > lastScrollY ? 'down' : 'up';
      
      // Show navigation when scrolling up or at the top
      if (direction === 'up' || currentScrollY < 10) {
        setIsVisible(true);
        setScrollDirection('up');
      } else if (direction === 'down' && currentScrollY > 100) {
        // Hide navigation when scrolling down (after 100px scroll)
        // Keep header visible on mobile for better UX
        const isMobile = window.innerWidth < 768;
        if (!isMobile) {
          setIsVisible(false);
        }
        setScrollDirection('down');
      }

      setLastScrollY(currentScrollY);
    };

    const throttledUpdate = throttle(updateScrollDirection, 100);
    window.addEventListener('scroll', throttledUpdate);
    
    return () => window.removeEventListener('scroll', throttledUpdate);
  }, [lastScrollY]);

  return { scrollDirection, isVisible, scrollY };
}

// Simple throttle function
function throttle(func: Function, limit: number) {
  let inThrottle: boolean;
  return function (this: any, ...args: any[]) {
    if (!inThrottle) {
      func.apply(this, args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), limit);
    }
  };
}